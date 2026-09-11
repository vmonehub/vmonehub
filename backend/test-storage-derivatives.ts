import { NestFactory } from '@nestjs/core';
import { AppModule } from './src/app.module';
import { StorageService } from './src/core/storage/storage.service';
import { PrismaService } from './src/core/prisma/prisma.service';
import { PassThrough } from 'stream';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

import { ObjectStorageProvider } from './src/core/storage/providers/object-storage.provider';
import { ImageProcessorService } from './src/core/storage/image-processor.service';

async function runTests() {
  const uploadStreamCalls: any[] = [];
  
  // Mock S3 methods
  const originalUploadStream = ObjectStorageProvider.prototype.uploadStream;
  ObjectStorageProvider.prototype.uploadStream = async function(key, stream, mimeType, storageClass) {
    uploadStreamCalls.push({ key, mimeType, storageClass });
    // Consume stream fully
    for await (const chunk of stream) {}
  };

  const app = await NestFactory.createApplicationContext(AppModule);
  const storageService = app.get(StorageService);
  const prisma = app.get(PrismaService);
  const imageProcessor = app.get(ImageProcessorService);

  console.log('--- STORAGE PLATFORM PHASE C: DERIVATIVES TESTS ---');

  const tenantId = 'tenantC-' + crypto.randomUUID().slice(0, 8);

  // Helper to create a dummy stream
  const createMockStream = (content: string) => {
    const stream = new PassThrough();
    stream.write(Buffer.from(content, 'utf-8'));
    stream.end();
    return stream;
  };

  // Helper to create a valid tiny image stream (1x1 PNG)
  const createValidImageStream = () => {
    const stream = new PassThrough();
    const pngBase64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    stream.write(Buffer.from(pngBase64, 'base64'));
    stream.end();
    return stream;
  };

  const cleanupIds: string[] = [];
  const cleanup = async () => {
    for (const id of cleanupIds) {
      await prisma.fileAsset.deleteMany({ where: { sourceFileId: id } });
      await prisma.fileAsset.delete({ where: { id } }).catch(() => {});
    }
  };

  try {
    console.log(`\n[TEST 1] Original only (No derivatives)`);
    uploadStreamCalls.length = 0;
    const asset1 = await storageService.upload({
      tenantId,
      product: 'BILLX',
      category: 'PURCHASE_INVOICE',
      stream: createValidImageStream(),
      originalFilename: 'test1.png',
      mimeType: 'image/png',
    });
    cleanupIds.push(asset1.id);
    
    const dbAsset1 = await prisma.fileAsset.findUnique({ where: { id: asset1.id }, include: { derivatives: true } });
    if (uploadStreamCalls.length === 1 && dbAsset1 && dbAsset1.isOriginal && dbAsset1.derivatives.length === 0) {
      console.log(`[PASS] Uploaded only original, no derivatives created.`);
    } else {
      console.log(`[FAIL] Test 1 logic failed. Calls: ${uploadStreamCalls.length}, Derivatives: ${dbAsset1?.derivatives.length}`);
    }

    console.log(`\n[TEST 2] Original + WEBP derivative (PROFILE_IMAGE)`);
    uploadStreamCalls.length = 0;
    const asset2 = await storageService.upload({
      tenantId,
      product: 'BILLX',
      category: 'PROFILE_IMAGE',
      stream: createValidImageStream(),
      originalFilename: 'test2.png',
      mimeType: 'image/png',
    });
    cleanupIds.push(asset2.id);

    const dbAsset2 = await prisma.fileAsset.findUnique({ where: { id: asset2.id }, include: { derivatives: true } });
    if (uploadStreamCalls.length === 2 && dbAsset2 && dbAsset2.derivatives.length === 1) {
      const deriv = dbAsset2.derivatives[0];
      if (!deriv.isOriginal && deriv.derivativeType === 'THUMBNAIL_WEBP' && deriv.sourceFileId === dbAsset2.id) {
        console.log(`[PASS] Original and derivative correctly created and linked.`);
      } else {
        console.log(`[FAIL] Derivative metadata incorrect:`, deriv);
      }
    } else {
      console.log(`[FAIL] Test 2 logic failed. Calls: ${uploadStreamCalls.length}, Derivatives: ${dbAsset2?.derivatives.length}`);
    }

    console.log(`\n[TEST 3] Multiple derivatives (VEHICLE_IMAGE)`);
    uploadStreamCalls.length = 0;
    const asset3 = await storageService.upload({
      tenantId,
      product: 'FLEETX',
      category: 'VEHICLE_IMAGE',
      stream: createValidImageStream(),
      originalFilename: 'test3.png',
      mimeType: 'image/png',
    });
    cleanupIds.push(asset3.id);

    const dbAsset3 = await prisma.fileAsset.findUnique({ where: { id: asset3.id }, include: { derivatives: true } });
    if (uploadStreamCalls.length === 3 && dbAsset3 && dbAsset3.derivatives.length === 2) {
      console.log(`[PASS] 2 derivatives and 1 original successfully created.`);
    } else {
      console.log(`[FAIL] Expected 3 upload calls and 2 derivatives. Got calls: ${uploadStreamCalls.length}, derivs: ${dbAsset3?.derivatives.length}`);
    }

    console.log(`\n[TEST 4] Invalid image`);
    uploadStreamCalls.length = 0;
    const asset4 = await storageService.upload({
      tenantId,
      product: 'BILLX',
      category: 'PROFILE_IMAGE', // policy requests derivative
      stream: createMockStream("This is not a valid image format for sharp"),
      originalFilename: 'test4.png',
      mimeType: 'image/png', // Fake it to pass validation
    });
    cleanupIds.push(asset4.id);
    
    const dbAsset4 = await prisma.fileAsset.findUnique({ where: { id: asset4.id }, include: { derivatives: true } });
    if (dbAsset4 && dbAsset4.derivatives.length === 0 && uploadStreamCalls.length === 2) {
      // S3 was called twice (original + derivative), but derivative failed sharp processing, returning null, thus 0 derivatives in DB
      console.log(`[PASS] Invalid image gracefully failed derivative generation but preserved original.`);
    } else {
      console.log(`[FAIL] Expected 0 derivatives for invalid image. Got: ${dbAsset4?.derivatives.length}`);
    }

    console.log(`\n[TEST 5] Derivative failure`);
    uploadStreamCalls.length = 0;
    // Mock derivative S3 upload failure
    const tmpUploadStream = ObjectStorageProvider.prototype.uploadStream;
    ObjectStorageProvider.prototype.uploadStream = async function(key, stream, mimeType, storageClass) {
      if (key.includes('thumbnail_webp')) {
        throw new Error('S3 Error on Derivative');
      }
      for await (const chunk of stream) {}
      uploadStreamCalls.push({ key });
    };

    const asset5 = await storageService.upload({
      tenantId,
      product: 'BILLX',
      category: 'PROFILE_IMAGE',
      stream: createValidImageStream(),
      originalFilename: 'test5.png',
      mimeType: 'image/png',
    });
    cleanupIds.push(asset5.id);
    
    const dbAsset5 = await prisma.fileAsset.findUnique({ where: { id: asset5.id }, include: { derivatives: true } });
    if (dbAsset5 && dbAsset5.derivatives.length === 0 && uploadStreamCalls.length === 1) {
      console.log(`[PASS] Mocked derivative failure did not abort original upload.`);
    } else {
      console.log(`[FAIL] Derivative failure did not preserve original correctly.`);
    }
    ObjectStorageProvider.prototype.uploadStream = tmpUploadStream;

    console.log(`\n[TEST 6] Original failure`);
    uploadStreamCalls.length = 0;
    ObjectStorageProvider.prototype.uploadStream = async function(key, stream, mimeType, storageClass) {
      if (!key.includes('thumbnail_webp')) {
        throw new Error('S3 Error on Original');
      }
      for await (const chunk of stream) {}
    };

    try {
      await storageService.upload({
        tenantId,
        product: 'BILLX',
        category: 'PROFILE_IMAGE',
        stream: createValidImageStream(),
        originalFilename: 'test6.png',
        mimeType: 'image/png',
      });
      console.log(`[FAIL] Original upload failure should have thrown exception.`);
    } catch (e: any) {
      if (e.message.includes('S3 Error on Original')) {
        console.log(`[PASS] Original failure properly rejected the whole operation.`);
      } else {
        console.log(`[FAIL] Unexpected error thrown: ${e.message}`);
      }
    }
    ObjectStorageProvider.prototype.uploadStream = tmpUploadStream;

    console.log(`\n[TEST 7] Stream errors`);
    uploadStreamCalls.length = 0;
    const brokenStream = new PassThrough();
    process.nextTick(() => {
      brokenStream.emit('error', new Error('Premature client disconnect'));
    });

    try {
      await storageService.upload({
        tenantId,
        product: 'BILLX',
        category: 'PROFILE_IMAGE',
        stream: brokenStream,
        originalFilename: 'test7.png',
        mimeType: 'image/png',
      });
      console.log(`[FAIL] Broken stream should have thrown exception.`);
    } catch (e: any) {
      if (e.message.includes('Premature client disconnect')) {
        console.log(`[PASS] Source stream error properly propagated and aborted pipeline.`);
      } else {
        console.log(`[FAIL] Unexpected error on broken stream: ${e.message}`);
      }
    }

  } catch (error) {
    console.error('[ERROR]', error);
  } finally {
    // Cleanup
    await cleanup();
    await app.close();
  }
}

runTests().catch(console.error);
