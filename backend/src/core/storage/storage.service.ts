import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ObjectStorageProvider } from './providers/object-storage.provider';
import {
  StoragePolicyEngine,
  DerivativeStrategy,
} from './storage-policy.engine';
import { ImageProcessorService } from './image-processor.service';
import { randomUUID } from 'crypto';
import * as crypto from 'crypto';
import { extname } from 'path';

export interface StorageUploadParams {
  tenantId: string;
  product: string;
  category: string;
  stream: NodeJS.ReadableStream;
  originalFilename: string;
  mimeType: string;
  sizeBytes?: number;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly objectStorage: ObjectStorageProvider,
    private readonly policyEngine: StoragePolicyEngine,
    private readonly imageProcessor: ImageProcessorService,
  ) {}

  async upload(params: StorageUploadParams) {
    // 1. Resolve & Validate Policy
    const policy = this.policyEngine.getPolicy(params.product, params.category);
    this.policyEngine.validateMimeType(policy, params.mimeType);
    if (params.sizeBytes) {
      this.policyEngine.validateSize(policy, params.sizeBytes);
    }

    // 2. Generate Object Key
    const uuid = randomUUID();
    const extension = extname(params.originalFilename).toLowerCase();
    const objectKey = `vmonehub/${params.tenantId}/${params.product.toLowerCase()}/${params.category.toLowerCase()}/${uuid}${extension}`;

    // 3. Setup Hash Stream
    const hashStream = crypto.createHash('sha256');
    let calculatedSizeBytes = 0;

    // 4. Create PassThrough branches
    const { PassThrough } = require('stream');
    const s3Stream = new PassThrough();
    const hashPassThrough = new PassThrough();

    // 5. Setup Derivative Branches
    const derivativePromises: Promise<{
      strategy: DerivativeStrategy;
      objectKey: string;
      sizeBytes: number;
    } | null>[] = [];
    const syncDerivatives = policy.derivativeStrategies.filter(
      (s) => s.processMode === 'SYNCHRONOUS',
    );

    for (const strategy of syncDerivatives) {
      const derivativePassThrough = new PassThrough();

      // If a derivative branch errors out (e.g. sharp fails), it shouldn't destroy the source stream.
      // We attach an error handler to prevent unhandled rejections or tearing down the main pipe unconditionally,
      // though Node's pipeline/pipe semantics require careful attention.
      derivativePassThrough.on('error', (err: any) => {
        this.logger.warn(
          `Derivative PassThrough error for ${strategy.type}: ${err.message}`,
        );
      });

      params.stream.pipe(derivativePassThrough);

      const derivativeObjectKey = `vmonehub/${params.tenantId}/${params.product.toLowerCase()}/${params.category.toLowerCase()}/${uuid}_${strategy.type.toLowerCase()}.webp`;

      try {
        const transform =
          this.imageProcessor.createDerivativeTransform(strategy);
        let derivativeSize = 0;

        // Measure size of the generated derivative
        const sizeTracker = new PassThrough();
        sizeTracker.on('data', (chunk) => {
          derivativeSize += chunk.length;
        });

        // Pipeline: source -> sharp -> sizeTracker
        // Handle stream errors properly to avoid crashing the process
        transform.on('error', (err: any) => {
          this.logger.warn(
            `Sharp transform error for ${strategy.type}: ${err.message}`,
          );
          sizeTracker.destroy(err); // destroy destination to propagate error to S3 upload
        });

        sizeTracker.on('error', (err: any) => {
          this.logger.warn(
            `SizeTracker error for ${strategy.type}: ${err.message}`,
          );
        });

        const processingStream = derivativePassThrough
          .pipe(transform)
          .pipe(sizeTracker);

        // We do not reject the entire upload if one derivative fails.
        const uploadPromise = this.objectStorage
          .uploadStream(
            derivativeObjectKey,
            processingStream,
            'image/webp',
            policy.storageClass,
          )
          .then(() => ({
            strategy,
            objectKey: derivativeObjectKey,
            sizeBytes: derivativeSize,
          }))
          .catch((err) => {
            this.logger.error(
              `Derivative generation failed for strategy ${strategy.type}`,
              err instanceof Error ? err.stack : String(err),
            );
            return null;
          });

        derivativePromises.push(uploadPromise);
      } catch (err) {
        this.logger.error(
          `Failed to setup derivative pipeline for ${strategy.type}`,
          err instanceof Error ? err.stack : String(err),
        );
        derivativePromises.push(Promise.resolve(null));
      }
    }

    // Pipe the main branches
    params.stream.pipe(s3Stream);
    params.stream.pipe(hashPassThrough);

    hashPassThrough.on('data', (chunk) => {
      hashStream.update(chunk);
      calculatedSizeBytes += chunk.length;
    });

    const hashPromise = new Promise<string>((resolve, reject) => {
      hashPassThrough.on('end', () => resolve(hashStream.digest('hex')));
      hashPassThrough.on('error', reject);
    });

    // Handle source stream errors to tear down branches
    params.stream.on('error', (err) => {
      s3Stream.destroy(err);
      hashPassThrough.destroy(err);
    });

    // 6. Execute Original Upload (Authoritative)
    // We await the original upload FIRST/ALONGSIDE. If original fails, it throws, terminating the whole operation.
    try {
      await this.objectStorage.uploadStream(
        objectKey,
        s3Stream,
        params.mimeType,
        policy.storageClass,
      );
    } catch (err) {
      // CRITICAL: If original upload fails, we must manually abort the entire pipeline.
      // Destroying params.stream will propagate the error to all piped branches,
      // terminating any active Sharp processing and aborting active S3 derivative multipart uploads.
      const readableStream = params.stream as import('stream').Readable;
      if (typeof readableStream.destroy === 'function') {
        readableStream.destroy(
          err instanceof Error ? err : new Error(String(err)),
        );
      }
      throw err;
    }

    // 7. Finalize Original Metadata
    const checksumSha256 = await hashPromise;
    this.policyEngine.validateSize(policy, calculatedSizeBytes);

    if (params.sizeBytes && calculatedSizeBytes !== params.sizeBytes) {
      this.logger.warn(
        `Declared size ${params.sizeBytes} did not match actual stream size ${calculatedSizeBytes}`,
      );
    }

    // 8. Wait for Derivative Uploads
    // By waiting here, we ensure concurrent uploads finished before DB insertion.
    // If original failed, we wouldn't reach here (throws on step 6).
    const derivativeResults = await Promise.all(derivativePromises);
    const successfulDerivatives = derivativeResults.filter(
      (res): res is NonNullable<typeof res> => res !== null,
    );

    if (successfulDerivatives.length !== syncDerivatives.length) {
      this.logger.warn(
        `Only ${successfulDerivatives.length}/${syncDerivatives.length} derivatives were successfully generated.`,
      );
    }

    // 9. Persist Metadata Transactionally
    // If Prisma fails, S3 objects orphan (accepted technical debt).
    const fileAsset = await this.prisma.$transaction(async (tx) => {
      const originalAsset = await tx.fileAsset.create({
        data: {
          tenantId: params.tenantId,
          product: params.product,
          category: params.category,
          objectKey,
          storageProvider: 'S3',
          storageClass: policy.storageClass,
          checksumSha256,
          originalFilename: params.originalFilename,
          mimeType: params.mimeType,
          sizeBytes: calculatedSizeBytes,
          isOriginal: true,
        },
      });

      for (const result of successfulDerivatives) {
        await tx.fileAsset.create({
          data: {
            tenantId: params.tenantId,
            product: params.product,
            category: params.category,
            objectKey: result.objectKey,
            storageProvider: 'S3',
            storageClass: policy.storageClass,
            checksumSha256: null, // Derivatives typically don't need distinct canonical tracking unless requested
            originalFilename: `${result.strategy.type.toLowerCase()}_${params.originalFilename}`,
            mimeType: 'image/webp',
            sizeBytes: result.sizeBytes,
            isOriginal: false,
            derivativeType: result.strategy.type,
            sourceFileId: originalAsset.id,
          },
        });
      }

      return originalAsset;
    });

    return fileAsset;
  }

  async getPresignedUrl(params: {
    assetId: string;
    tenantId: string;
    product: string;
    purpose: 'DOWNLOAD' | 'VIEW';
    expiresInSeconds: number;
  }): Promise<string> {
    const asset = await this.prisma.fileAsset.findUnique({
      where: { id: params.assetId },
    });

    if (!asset) {
      throw new BadRequestException('File asset not found.');
    }

    if (asset.deletedAt) {
      throw new BadRequestException('File asset has been deleted.');
    }

    if (asset.tenantId !== params.tenantId || asset.product !== params.product) {
      throw new BadRequestException(
        'Access denied. Asset does not belong to this tenant or product.',
      );
    }

    return this.objectStorage.generatePresignedUrl(
      asset.objectKey,
      params.expiresInSeconds,
    );
  }

  async downloadStream(
    assetId: string,
    tenantId: string,
    product: string,
  ): Promise<NodeJS.ReadableStream> {
    const asset = await this.prisma.fileAsset.findUnique({
      where: { id: assetId },
    });

    if (!asset || asset.deletedAt || asset.tenantId !== tenantId || asset.product !== product) {
      throw new BadRequestException('Asset not available or access denied.');
    }

    return this.objectStorage.downloadStream(asset.objectKey);
  }

  async deleteAsset(
    assetId: string,
    tenantId: string,
    product: string,
  ): Promise<void> {
    const asset = await this.prisma.fileAsset.findUnique({
      where: { id: assetId },
      include: { derivatives: true },
    });

    if (!asset) {
      throw new BadRequestException('File asset not found.'); // Could be 404, but matching existing style
    }

    if (asset.tenantId !== tenantId || asset.product !== product) {
      // Must throw 403 for unauthorized as per contract
      const { ForbiddenException } = require('@nestjs/common');
      throw new ForbiddenException('Access denied.');
    }

    // Collect all object keys to delete (original + derivatives)
    const keysToDelete = [asset.objectKey];
    if (asset.derivatives && asset.derivatives.length > 0) {
      for (const derivative of asset.derivatives) {
        keysToDelete.push(derivative.objectKey);
      }
    }

    if (!asset.deletedAt) {
      // Soft delete DB record and all derivatives in a transaction
      await this.prisma.$transaction(async (tx) => {
        await tx.fileAsset.update({
          where: { id: assetId },
          data: { deletedAt: new Date() },
        });
        
        if (asset.derivatives && asset.derivatives.length > 0) {
          await tx.fileAsset.updateMany({
            where: { sourceFileId: assetId },
            data: { deletedAt: new Date() },
          });
        }
      });
    }

    // S3 Hard Delete
    try {
      await this.objectStorage.deleteObjects(keysToDelete);
    } catch (err) {
      this.logger.error(
        `Failed to delete S3 objects for asset ${assetId}`,
        err instanceof Error ? err.stack : String(err),
      );
      // DB succeeded, S3 failed. Accept orphan.
    }
  }
}
