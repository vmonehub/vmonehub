import { Injectable, BadRequestException } from '@nestjs/common';

export type StorageClass = 'STANDARD' | 'STANDARD_IA' | 'GLACIER';

export interface CompressionPolicy {
  mode: 'NONE' | 'GZIP_ARCHIVE';
}

export interface OptimizationPolicy {
  mode: 'NONE' | 'IMAGE_OPTIMIZE';
}

export interface DerivativeStrategy {
  type: 'THUMBNAIL_WEBP' | 'OPTIMIZED_WEBP';
  processMode: 'SYNCHRONOUS' | 'ASYNCHRONOUS';
}

export interface StoragePolicy {
  product: string;
  category: string;
  allowedMimeTypes: string[];
  maxSizeBytes: number;
  preserveOriginal: boolean;
  storageClass: StorageClass;
  compression: CompressionPolicy;
  optimization: OptimizationPolicy;
  derivativeStrategies: DerivativeStrategy[];
}

@Injectable()
export class StoragePolicyEngine {
  // Read-only map enforced at runtime to guarantee immutability
  private readonly policies: ReadonlyMap<string, Readonly<StoragePolicy>>;

  constructor() {
    const registry = new Map<string, StoragePolicy>();

    const define = (policy: StoragePolicy) => {
      registry.set(`${policy.product}_${policy.category}`, policy);
    };

    // Phase B Initial Categories

    // 1. BILLX / PURCHASE_INVOICE
    define({
      product: 'BILLX',
      category: 'PURCHASE_INVOICE',
      allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
      maxSizeBytes: 10 * 1024 * 1024, // 10MB
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'NONE' },
      optimization: { mode: 'NONE' },
      derivativeStrategies: [],
    });

    // 2. BILLX / INVOICE_ATTACHMENT
    define({
      product: 'BILLX',
      category: 'INVOICE_ATTACHMENT',
      allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
      maxSizeBytes: 10 * 1024 * 1024, // 10MB
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'NONE' },
      optimization: { mode: 'NONE' },
      derivativeStrategies: [],
    });

    // 3. BILLX / GENERATED_INVOICE
    define({
      product: 'BILLX',
      category: 'GENERATED_INVOICE',
      allowedMimeTypes: ['application/pdf'],
      maxSizeBytes: 20 * 1024 * 1024, // 20MB
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'NONE' }, // Explicitly requested no gzip
      optimization: { mode: 'NONE' },
      derivativeStrategies: [],
    });

    // 4. BILLX / PROFILE_IMAGE (Or Common Profile Image)
    define({
      product: 'BILLX',
      category: 'PROFILE_IMAGE',
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
      maxSizeBytes: 5 * 1024 * 1024, // 5MB
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'NONE' },
      optimization: { mode: 'IMAGE_OPTIMIZE' },
      derivativeStrategies: [
        { type: 'THUMBNAIL_WEBP', processMode: 'SYNCHRONOUS' },
      ],
    });

    // 5. COMMON / IMPORT_DATA
    define({
      product: 'COMMON',
      category: 'IMPORT_DATA',
      allowedMimeTypes: [
        'text/csv',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/xml',
        'text/xml',
      ],
      maxSizeBytes: 50 * 1024 * 1024, // 50MB
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'GZIP_ARCHIVE' }, // Capability declared but execution belongs to a future phase
      optimization: { mode: 'NONE' },
      derivativeStrategies: [],
    });

    // 6. TASKX / TASK_ATTACHMENT
    define({
      product: 'TASKX',
      category: 'TASK_ATTACHMENT',
      allowedMimeTypes: [
        'application/pdf',
        'image/jpeg',
        'image/png',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ],
      maxSizeBytes: 20 * 1024 * 1024, // 20MB
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'NONE' },
      optimization: { mode: 'NONE' },
      derivativeStrategies: [],
    });

    // 7. FLEETX / VEHICLE_IMAGE
    define({
      product: 'FLEETX',
      category: 'VEHICLE_IMAGE',
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
      maxSizeBytes: 20 * 1024 * 1024, // 20MB
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'NONE' },
      optimization: { mode: 'IMAGE_OPTIMIZE' },
      derivativeStrategies: [
        { type: 'OPTIMIZED_WEBP', processMode: 'SYNCHRONOUS' },
        { type: 'THUMBNAIL_WEBP', processMode: 'SYNCHRONOUS' },
      ],
    });

    // 8. FLEETX / VEHICLE_DOCUMENT
    define({
      product: 'FLEETX',
      category: 'VEHICLE_DOCUMENT',
      allowedMimeTypes: ['application/pdf'],
      maxSizeBytes: 15 * 1024 * 1024, // 15MB
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'NONE' },
      optimization: { mode: 'NONE' },
      derivativeStrategies: [],
    });

    // 9. VMBILLX / PURCHASE_INVOICE (Phase D canonical — mirrors BILLX/PURCHASE_INVOICE)
    define({
      product: 'VMBILLX',
      category: 'PURCHASE_INVOICE',
      allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
      maxSizeBytes: 10 * 1024 * 1024, // 10MB — consistent with BILLX/PURCHASE_INVOICE
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'NONE' },
      optimization: { mode: 'NONE' },
      derivativeStrategies: [],
    });

    // 10. VMBILLX / INVOICE_ATTACHMENT
    define({
      product: 'VMBILLX',
      category: 'INVOICE_ATTACHMENT',
      allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png'],
      maxSizeBytes: 10 * 1024 * 1024, // 10MB — consistent with BILLX/INVOICE_ATTACHMENT
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'NONE' },
      optimization: { mode: 'NONE' },
      derivativeStrategies: [],
    });

    // 11. VMBILLX / INVOICE_GENERATED
    define({
      product: 'VMBILLX',
      category: 'INVOICE_GENERATED',
      allowedMimeTypes: ['application/pdf'],
      maxSizeBytes: 20 * 1024 * 1024, // 20MB — consistent with BILLX/GENERATED_INVOICE
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'NONE' }, // Explicitly no gzip
      optimization: { mode: 'NONE' },
      derivativeStrategies: [],
    });

    // 12. VMBILLX / SALES_PROFILE (Sales Executive Profile Image)
    define({
      product: 'VMBILLX',
      category: 'SALES_PROFILE',
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
      maxSizeBytes: 5 * 1024 * 1024, // 5MB — consistent with BILLX/PROFILE_IMAGE
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'NONE' },
      optimization: { mode: 'IMAGE_OPTIMIZE' },
      derivativeStrategies: [
        { type: 'THUMBNAIL_WEBP', processMode: 'SYNCHRONOUS' },
      ],
    });

    // 13. VMBILLX / IMPORTS_SOURCE (Uploaded import source files)
    define({
      product: 'VMBILLX',
      category: 'IMPORTS_SOURCE',
      allowedMimeTypes: [
        'text/csv',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/xml',
        'text/xml',
      ],
      maxSizeBytes: 50 * 1024 * 1024, // 50MB — consistent with COMMON/IMPORT_DATA
      preserveOriginal: true,
      storageClass: 'STANDARD',
      compression: { mode: 'NONE' },
      optimization: { mode: 'NONE' },
      derivativeStrategies: [],
    });

    this.policies = registry;
  }

  getPolicy(product: string, category: string): Readonly<StoragePolicy> {
    const key = `${product.toUpperCase()}_${category.toUpperCase()}`;
    const policy = this.policies.get(key);

    if (!policy) {
      throw new BadRequestException(
        `No storage policy defined for Product: ${product}, Category: ${category}`,
      );
    }

    // Explicitly return a frozen copy at runtime to enforce immutability
    return Object.freeze({ ...policy });
  }

  validateMimeType(policy: Readonly<StoragePolicy>, mimeType: string): void {
    if (!policy.allowedMimeTypes.includes(mimeType)) {
      throw new BadRequestException(
        `MIME type '${mimeType}' is not allowed for category '${policy.category}'.`,
      );
    }
  }

  validateSize(policy: Readonly<StoragePolicy>, sizeBytes: number): void {
    if (sizeBytes > policy.maxSizeBytes) {
      throw new BadRequestException(
        `File size exceeds the maximum allowed size of ${policy.maxSizeBytes} bytes for category '${policy.category}'.`,
      );
    }
  }
}
