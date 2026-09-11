import { memoryStorage } from 'multer';
import { BadRequestException } from '@nestjs/common';
import { extname } from 'path';

// Allowed Extensions
export const ALLOWED_IMPORT_EXTENSIONS = new Set([
  '.csv',
  '.xlsx',
  '.xls',
  '.xml',
]);
export const ALLOWED_ATTACHMENT_EXTENSIONS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.txt',
  '.csv',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
]);

// 1. Sales Image Upload (5 MB)
export const salesImageUploadConfig = {
  storage: memoryStorage(),
  fileFilter: (req: any, file: any, callback: any) => {
    if (!file.mimetype.match(/\/(jpg|jpeg|png|gif|webp)$/)) {
      return callback(
        new BadRequestException('Only image files are allowed!'),
        false,
      );
    }
    callback(null, true);
  },
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
};

// 2. Master Data Upload (5 MB)
export const masterDataUploadConfig = {
  storage: memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
};

// 3. Purchase Invoice Upload (20 MB)
export const purchaseInvoiceUploadConfig = {
  storage: memoryStorage(),
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB limit
  },
};

// 4. Imports (20 MB)
export const importUploadConfig = {
  storage: memoryStorage(),
  fileFilter: (_req: any, file: any, callback: any) => {
    const extension = extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_IMPORT_EXTENSIONS.has(extension)) {
      return callback(
        new BadRequestException(
          'Only CSV, XLSX, XLS, or XML files are supported for imports.',
        ),
        false,
      );
    }
    callback(null, true);
  },
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB limit
  },
};

// 5. Invoice Attachments (10 MB per file, max 10 files)
export const invoiceAttachmentUploadConfig = {
  storage: memoryStorage(),
  fileFilter: (_req: any, file: any, callback: any) => {
    const extension = extname(String(file.originalname || '')).toLowerCase();
    if (ALLOWED_ATTACHMENT_EXTENSIONS.has(extension)) {
      return callback(null, true);
    }
    callback(
      new BadRequestException(
        'Unsupported attachment format. Allowed: PDF, images, doc, xls, txt, csv.',
      ),
      false,
    );
  },
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit per file
    files: 10,
  },
};

// 6. Generated Invoice (20 MB)
export const generatedInvoiceUploadConfig = {
  storage: memoryStorage(),
  fileFilter: (_req: any, file: any, callback: any) => {
    const extension = extname(String(file.originalname || '')).toLowerCase();
    const mimeType = String(file.mimetype || '').toLowerCase();
    const isPdf = extension === '.pdf' || mimeType === 'application/pdf';
    if (isPdf) {
      return callback(null, true);
    }
    callback(
      new BadRequestException(
        'Generated invoice upload supports PDF files only.',
      ),
      false,
    );
  },
  limits: {
    fileSize: 20 * 1024 * 1024, // 20MB limit
    files: 1,
  },
};
