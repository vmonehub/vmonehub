import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { randomUUID } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname, extname, isAbsolute, join } from 'path';

type UploadBufferInput = {
  buffer: Buffer;
  originalName?: string | null;
  contentType?: string | null;
  scope: string;
  tenantId?: string | null;
};

type StoredFileResult = {
  storage: 's3' | 'local';
  key: string;
  uri: string;
  url: string;
  size: number;
  contentType?: string;
};

@Injectable()
export class ObjectStorageService {
  private readonly logger = new Logger(ObjectStorageService.name);
  private readonly nodeEnv = String(process.env.NODE_ENV || 'development')
    .trim()
    .toLowerCase();
  private readonly isProduction = this.nodeEnv === 'production';
  private readonly region = String(
    process.env.AWS_REGION || 'us-east-1',
  ).trim();
  private readonly bucket = String(process.env.AWS_S3_BUCKET || '').trim();
  private readonly endpoint = String(process.env.AWS_S3_ENDPOINT || '').trim();
  private readonly publicBaseUrl = String(
    process.env.AWS_S3_PUBLIC_BASE_URL || '',
  ).trim();
  private readonly keyPrefix = this.normalizePrefix(
    String(process.env.AWS_S3_PREFIX || 'files').trim(),
  );
  private readonly storageDriver = String(
    process.env.FILE_STORAGE_DRIVER || '',
  ).trim();
  private readonly forcePathStyle = this.parseBoolean(
    process.env.AWS_S3_FORCE_PATH_STYLE,
    Boolean(this.endpoint),
  );
  private readonly s3Enabled = this.resolveS3Enabled();
  private readonly s3Client: S3Client | null = this.buildS3Client();

  isS3StorageEnabled() {
    return this.s3Enabled;
  }

  async uploadBuffer(params: UploadBufferInput): Promise<StoredFileResult> {
    if (!params?.buffer?.length) {
      throw new BadRequestException('Upload buffer is empty.');
    }

    const contentType =
      this.normalizeOptionalText(params.contentType) ||
      this.guessContentType(params.originalName) ||
      'application/octet-stream';
    const extension = this.resolveExtension(params.originalName, contentType);
    const key = this.buildObjectKey({
      scope: params.scope,
      tenantId: params.tenantId,
      extension,
    });

    if (this.s3Enabled) {
      if (!this.bucket || !this.s3Client) {
        throw new InternalServerErrorException(
          'S3 storage is enabled but bucket/client configuration is missing.',
        );
      }

      try {
        await this.s3Client.send(
          new PutObjectCommand({
            Bucket: this.bucket,
            Key: key,
            Body: params.buffer,
            ContentType: contentType,
          }),
        );
      } catch (error) {
        this.logger.error(
          `S3 upload failed for key '${key}'.`,
          error instanceof Error ? error.stack : String(error),
        );
        throw new InternalServerErrorException(
          'Failed to upload file to S3 storage.',
        );
      }

      return {
        storage: 's3',
        key,
        uri: `s3://${this.bucket}/${key}`,
        url: this.buildS3PublicUrl(this.bucket, key),
        size: params.buffer.length,
        contentType,
      };
    }

    return this.writeLocalFile(key, params.buffer, contentType);
  }

  async readBufferFromUri(uri: string): Promise<Buffer> {
    const normalizedUri = String(uri || '').trim();
    if (!normalizedUri) {
      throw new BadRequestException('File reference is missing.');
    }

    if (normalizedUri.startsWith('s3://')) {
      return this.readFromS3Uri(normalizedUri);
    }

    const filePath = this.resolveLocalPath(normalizedUri);
    if (!existsSync(filePath)) {
      throw new BadRequestException('Requested file is not available.');
    }
    return readFileSync(filePath);
  }

  private resolveS3Enabled() {
    const normalizedDriver = this.storageDriver.toLowerCase();
    return this.isProduction && normalizedDriver === 's3';
  }

  private buildS3Client() {
    if (!this.s3Enabled) return null;
    if (!this.bucket) {
      this.logger.error(
        'S3 storage is enabled but AWS_S3_BUCKET is missing in environment.',
      );
      return null;
    }

    const explicitAccessKey = String(
      process.env.AWS_ACCESS_KEY_ID || '',
    ).trim();
    const explicitSecretKey = String(
      process.env.AWS_SECRET_ACCESS_KEY || '',
    ).trim();
    const explicitSessionToken = String(
      process.env.AWS_SESSION_TOKEN || '',
    ).trim();

    return new S3Client({
      region: this.region,
      ...(this.endpoint ? { endpoint: this.endpoint } : {}),
      ...(this.forcePathStyle ? { forcePathStyle: true } : {}),
      ...(explicitAccessKey && explicitSecretKey
        ? {
            credentials: {
              accessKeyId: explicitAccessKey,
              secretAccessKey: explicitSecretKey,
              ...(explicitSessionToken
                ? { sessionToken: explicitSessionToken }
                : {}),
            },
          }
        : {}),
    });
  }

  private sanitizeSegment(value: unknown) {
    const cleaned = String(value || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9/_-]+/g, '-')
      .replace(/\/+/g, '/')
      .replace(/^-+|-+$/g, '');
    return cleaned || 'common';
  }

  private normalizePrefix(value: string) {
    return value.replace(/^\/+|\/+$/g, '');
  }

  private normalizeOptionalText(value: unknown) {
    const text = String(value || '').trim();
    return text || null;
  }

  private parseBoolean(value: unknown, fallback = false) {
    if (typeof value === 'boolean') return value;
    const normalized = String(value || '')
      .trim()
      .toLowerCase();
    if (!normalized) return fallback;
    return ['1', 'true', 'yes', 'on'].includes(normalized);
  }

  private encodeKeyPath(key: string) {
    return key
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/');
  }

  private buildS3PublicUrl(bucket: string, key: string) {
    const encodedKey = this.encodeKeyPath(key);
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl.replace(/\/+$/g, '')}/${encodedKey}`;
    }

    if (this.endpoint) {
      const base = this.endpoint.replace(/\/+$/g, '');
      if (this.forcePathStyle) {
        return `${base}/${bucket}/${encodedKey}`;
      }
      const host = base.replace(/^https?:\/\//, '');
      const protocol = base.startsWith('http://') ? 'http' : 'https';
      return `${protocol}://${bucket}.${host}/${encodedKey}`;
    }

    return `https://${bucket}.s3.${this.region}.amazonaws.com/${encodedKey}`;
  }

  private resolveExtension(originalName: unknown, contentType: string) {
    const rawExt = extname(String(originalName || '').trim()).toLowerCase();
    if (/^\.[a-z0-9]{1,10}$/.test(rawExt)) {
      return rawExt;
    }

    const contentTypeMap: Record<string, string> = {
      'application/pdf': '.pdf',
      'image/png': '.png',
      'image/jpeg': '.jpg',
      'image/webp': '.webp',
      'text/csv': '.csv',
      'application/vnd.ms-excel': '.xls',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
        '.xlsx',
      'text/plain': '.txt',
      'application/msword': '.doc',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
        '.docx',
      'application/xml': '.xml',
      'text/xml': '.xml',
    };

    return contentTypeMap[contentType] || '.bin';
  }

  private guessContentType(originalName: unknown) {
    const extension = extname(String(originalName || '').trim()).toLowerCase();
    const byExt: Record<string, string> = {
      '.pdf': 'application/pdf',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.txt': 'text/plain',
      '.csv': 'text/csv',
      '.doc': 'application/msword',
      '.docx':
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      '.xls': 'application/vnd.ms-excel',
      '.xlsx':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      '.xml': 'application/xml',
    };
    return byExt[extension] || null;
  }

  private buildObjectKey(params: {
    scope: string;
    tenantId?: string | null;
    extension: string;
  }) {
    const now = new Date();
    const yyyy = String(now.getUTCFullYear());
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(now.getUTCDate()).padStart(2, '0');
    const scope = this.sanitizeSegment(params.scope).replace(/^\/+|\/+$/g, '');
    const tenantPart = this.sanitizeSegment(params.tenantId || 'common');
    const base = [this.keyPrefix, scope, tenantPart, yyyy, mm, dd]
      .filter(Boolean)
      .join('/');
    return `${base}/${randomUUID()}${params.extension}`;
  }

  private writeLocalFile(
    key: string,
    content: Buffer,
    contentType: string,
  ): StoredFileResult {
    const cleanKey = key.replace(/^\/+|\/+$/g, '').replace(/\\/g, '/');
    const localPath = join(process.cwd(), 'uploads', cleanKey);
    const parentDir = dirname(localPath);
    mkdirSync(parentDir, { recursive: true });
    writeFileSync(localPath, content);

    return {
      storage: 'local',
      key: cleanKey,
      uri: localPath,
      url: `/uploads/${cleanKey}`,
      size: content.length,
      contentType,
    };
  }

  private resolveLocalPath(uri: string) {
    if (uri.startsWith('/uploads/')) {
      return join(process.cwd(), uri.replace(/^\/+/, ''));
    }
    if (isAbsolute(uri)) {
      return uri;
    }
    return join(process.cwd(), uri);
  }

  private async readFromS3Uri(uri: string) {
    if (!this.s3Client) {
      throw new InternalServerErrorException(
        'S3 storage is not configured on this server.',
      );
    }

    const withoutScheme = uri.slice('s3://'.length);
    const slashIndex = withoutScheme.indexOf('/');
    if (slashIndex <= 0) {
      throw new BadRequestException('Invalid S3 file reference.');
    }

    const bucket = withoutScheme.slice(0, slashIndex);
    const key = withoutScheme.slice(slashIndex + 1);

    const output = await this.s3Client.send(
      new GetObjectCommand({
        Bucket: bucket,
        Key: key,
      }),
    );

    return this.streamBodyToBuffer(output.Body);
  }

  private async streamBodyToBuffer(body: unknown): Promise<Buffer> {
    if (!body) return Buffer.alloc(0);
    if (Buffer.isBuffer(body)) return body;
    if (body instanceof Uint8Array) return Buffer.from(body);
    if (typeof (body as any).transformToByteArray === 'function') {
      const bytes = await (body as any).transformToByteArray();
      return Buffer.from(bytes);
    }
    if (typeof (body as any)[Symbol.asyncIterator] === 'function') {
      const chunks: Buffer[] = [];
      for await (const chunk of body as AsyncIterable<any>) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      return Buffer.concat(chunks);
    }
    throw new InternalServerErrorException(
      'Unable to read object stream from storage.',
    );
  }
}
