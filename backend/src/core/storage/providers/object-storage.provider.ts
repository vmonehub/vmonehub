import {
  Injectable,
  Logger,
  InternalServerErrorException,
} from '@nestjs/common';
import { S3Client, GetObjectCommand, DeleteObjectsCommand } from '@aws-sdk/client-s3';
import { Upload } from '@aws-sdk/lib-storage';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class ObjectStorageProvider {
  private readonly logger = new Logger(ObjectStorageProvider.name);
  private readonly s3Client: S3Client;
  private readonly bucket: string;
  private readonly region: string;

  constructor() {
    this.region = String(process.env.AWS_REGION || 'us-east-1').trim();
    this.bucket = String(process.env.AWS_S3_BUCKET || '').trim();
    const endpoint = String(process.env.AWS_S3_ENDPOINT || '').trim();
    const forcePathStyle = Boolean(process.env.AWS_S3_FORCE_PATH_STYLE);

    this.s3Client = new S3Client({
      region: this.region,
      ...(endpoint ? { endpoint } : {}),
      ...(forcePathStyle ? { forcePathStyle: true } : {}),
    });
  }

  async uploadStream(
    key: string,
    stream: NodeJS.ReadableStream,
    mimeType: string,
    storageClass: string = 'STANDARD',
  ): Promise<void> {
    if (!this.bucket) {
      throw new InternalServerErrorException(
        'AWS_S3_BUCKET is not configured.',
      );
    }

    try {
      const upload = new Upload({
        client: this.s3Client,
        params: {
          Bucket: this.bucket,
          Key: key,
          Body: stream as any,
          ContentType: mimeType,
          StorageClass: storageClass as any,
          // Explicitly use AWS native SHA256 checksum mechanism
          ChecksumAlgorithm: 'SHA256',
        },
      });
      await upload.done();
    } catch (error) {
      this.logger.error(
        `S3 upload failed for key: ${key}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Failed to stream file to object storage.',
      );
    }
  }

  async generatePresignedUrl(
    key: string,
    expiresInSeconds: number,
  ): Promise<string> {
    if (!this.bucket) {
      throw new InternalServerErrorException(
        'AWS_S3_BUCKET is not configured.',
      );
    }

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    try {
      return await getSignedUrl(this.s3Client, command, {
        expiresIn: expiresInSeconds,
      });
    } catch (error) {
      this.logger.error(
        `Presigned URL generation failed for key: ${key}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Failed to generate presigned URL.',
      );
    }
  }

  async downloadStream(key: string): Promise<NodeJS.ReadableStream> {
    if (!this.bucket) {
      throw new InternalServerErrorException(
        'AWS_S3_BUCKET is not configured.',
      );
    }

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });

    try {
      const response = await this.s3Client.send(command);
      if (!response.Body) {
        throw new Error('Response body is empty');
      }
      return response.Body as unknown as NodeJS.ReadableStream;
    } catch (error) {
      this.logger.error(
        `S3 download failed for key: ${key}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Failed to download object stream.',
      );
    }
  }

  async deleteObjects(keys: string[]): Promise<void> {
    if (!this.bucket) {
      throw new InternalServerErrorException(
        'AWS_S3_BUCKET is not configured.',
      );
    }
    
    if (!keys || keys.length === 0) return;

    const command = new DeleteObjectsCommand({
      Bucket: this.bucket,
      Delete: {
        Objects: keys.map(key => ({ Key: key })),
        Quiet: true,
      },
    });

    try {
      await this.s3Client.send(command);
    } catch (error) {
      this.logger.error(
        `S3 deleteObjects failed for keys: ${keys.join(', ')}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new InternalServerErrorException(
        'Failed to delete objects from storage.',
      );
    }
  }
}
