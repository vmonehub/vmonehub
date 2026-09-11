import { Request } from 'express';
import { StorageService } from '../storage.service';
import { StoragePolicyEngine } from '../storage-policy.engine';
import { BadRequestException } from '@nestjs/common';

export interface StoragePlatformMulterOptions {
  product: string;
  category: string;
}

export class StoragePlatformMulterEngine {
  constructor(
    private readonly storageService: StorageService,
    private readonly policyEngine: StoragePolicyEngine,
    private readonly options: StoragePlatformMulterOptions,
  ) {}

  _handleFile(
    req: Request,
    file: Express.Multer.File,
    cb: (error?: any, info?: Partial<Express.Multer.File>) => void,
  ): void {
    const tenantId = (req as any).user?.tenantId;
    if (!tenantId) {
      return cb(
        new BadRequestException(
          'Tenant ID is required for storage platform uploads.',
        ),
      );
    }

    try {
      // Fast fail MIME validation before stream processing
      const policy = this.policyEngine.getPolicy(
        this.options.product,
        this.options.category,
      );
      this.policyEngine.validateMimeType(policy, file.mimetype);

      this.storageService
        .upload({
          tenantId,
          product: this.options.product,
          category: this.options.category,
          stream: file.stream,
          originalFilename: file.originalname,
          mimeType: file.mimetype,
        })
        .then((asset) => {
          // Return the FileAsset object dynamically merged into Multer's output
          // so the controller can directly access the asset ID.
          cb(null, {
            fieldname: file.fieldname,
            originalname: file.originalname,
            encoding: file.encoding,
            mimetype: file.mimetype,
            size: asset.sizeBytes,
            destination: asset.storageProvider,
            filename: asset.objectKey,
            path: asset.objectKey,
            buffer: undefined, // Ensure buffer is empty
            ...asset, // Spread the asset so it's accessible via @UploadedFile()
          });
        })
        .catch((err) => {
          cb(err);
        });
    } catch (err) {
      cb(err);
    }
  }

  _removeFile(
    req: Request,
    file: Express.Multer.File,
    cb: (error: Error | null) => void,
  ): void {
    // Usually invoked if there is an error in Multer (e.g. limit exceeded)
    // We would need to implement S3 cleanup if it partially uploaded,
    // but AWS lib-storage handles most aborts natively if the stream breaks.
    // For now, it's a no-op cleanup.
    cb(null);
  }
}
