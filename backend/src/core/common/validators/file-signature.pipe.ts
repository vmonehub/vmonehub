import { PipeTransform, Injectable, BadRequestException } from '@nestjs/common';
import { extname } from 'path';
import { XMLValidator } from 'fast-xml-parser';

export const MAGIC_BYTES = {
  pdf: Buffer.from([0x25, 0x50, 0x44, 0x46]), // %PDF
  png: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  jpg: Buffer.from([0xff, 0xd8, 0xff]),
  jpeg: Buffer.from([0xff, 0xd8, 0xff]),
  webp: Buffer.from([0x52, 0x49, 0x46, 0x46]), // RIFF ... WEBP is handled in code
  zip: Buffer.from([0x50, 0x4b, 0x03, 0x04]), // PK..
};

export function validateFileSignature(
  buffer: Buffer,
  originalName: string,
  mimeType: string,
): void {
  const ext = extname(originalName || '')
    .toLowerCase()
    .replace('.', '');

  if (['jpg', 'jpeg'].includes(ext)) {
    if (!buffer.slice(0, 3).equals(MAGIC_BYTES.jpg)) {
      throw new BadRequestException(
        'Invalid JPEG signature. File upload rejected.',
      );
    }
    return;
  }

  if (ext === 'png') {
    if (!buffer.slice(0, 8).equals(MAGIC_BYTES.png)) {
      throw new BadRequestException(
        'Invalid PNG signature. File upload rejected.',
      );
    }
    return;
  }

  if (ext === 'pdf') {
    if (!buffer.slice(0, 4).equals(MAGIC_BYTES.pdf)) {
      throw new BadRequestException(
        'Invalid PDF signature. File upload rejected.',
      );
    }
    return;
  }

  if (ext === 'webp') {
    if (
      !buffer.slice(0, 4).equals(MAGIC_BYTES.webp) ||
      !buffer.slice(8, 12).equals(Buffer.from('WEBP'))
    ) {
      throw new BadRequestException(
        'Invalid WEBP signature. File upload rejected.',
      );
    }
    return;
  }

  if (ext === 'xlsx') {
    if (!buffer.slice(0, 4).equals(MAGIC_BYTES.zip)) {
      throw new BadRequestException(
        'Invalid XLSX signature. File upload rejected.',
      );
    }

    // Safely parse ZIP Local File Headers to find OOXML entries without extracting.
    let hasContentTypes = false;
    let hasWorkbook = false;
    let offset = 0;

    // Protect against infinite loops and limit parsing to the first 50 files
    let fileCount = 0;
    while (offset + 30 <= buffer.length && fileCount < 50) {
      if (buffer.readUInt32LE(offset) !== 0x04034b50) {
        break; // Not a Local File Header
      }

      const fileNameLen = buffer.readUInt16LE(offset + 26);
      const extraFieldLen = buffer.readUInt16LE(offset + 28);
      const compressedSize = buffer.readUInt32LE(offset + 18);

      const nameOffset = offset + 30;
      if (nameOffset + fileNameLen > buffer.length) break;

      const fileName = buffer.toString(
        'utf-8',
        nameOffset,
        nameOffset + fileNameLen,
      );
      if (fileName === '[Content_Types].xml') hasContentTypes = true;
      if (fileName === 'xl/workbook.xml') hasWorkbook = true;

      // Advance offset past the header, filename, extra field, and compressed data
      offset = nameOffset + fileNameLen + extraFieldLen + compressedSize;
      fileCount++;
    }

    if (!hasContentTypes || !hasWorkbook) {
      throw new BadRequestException(
        'File is a ZIP archive but not a valid OOXML XLSX structure. Upload rejected.',
      );
    }
    return;
  }

  if (ext === 'xml') {
    const str = buffer.toString('utf-8', 0, Math.min(buffer.length, 50000));

    // Explicitly reject DTDs to prevent XXE or billion laughs at any layer
    if (str.includes('<!DOCTYPE')) {
      throw new BadRequestException(
        'XML files with DTD/DOCTYPE are not permitted. Upload rejected.',
      );
    }

    try {
      // fast-xml-parser by default doesn't resolve external entities or execute code
      const result = XMLValidator.validate(str, {
        allowBooleanAttributes: true,
      });
      if (result !== true) {
        throw new Error('Invalid XML');
      }
    } catch (e) {
      throw new BadRequestException(
        'File does not contain valid XML structure. Upload rejected.',
      );
    }
    return;
  }

  if (ext === 'csv') {
    // Basic CSV structural validation. Check if it's printable ascii/utf8 without binary zeroes.
    for (let i = 0; i < Math.min(buffer.length, 500); i++) {
      if (buffer[i] === 0x00) {
        throw new BadRequestException(
          'CSV file contains binary data. Upload rejected.',
        );
      }
    }
    return;
  }
}

@Injectable()
export class FileSignaturePipe implements PipeTransform {
  transform(value: any) {
    if (!value) return value;

    // Array of files (FilesInterceptor)
    if (Array.isArray(value)) {
      for (const file of value) {
        if (file && file.buffer) {
          validateFileSignature(file.buffer, file.originalname, file.mimetype);
        }
      }
    } else if (value.buffer) {
      // Single file (FileInterceptor)
      validateFileSignature(value.buffer, value.originalname, value.mimetype);
    }

    return value;
  }
}
