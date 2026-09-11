import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
const request = require('supertest');
import { AppModule } from '../src/app.module';
import { BullModule } from '@nestjs/bullmq';

class FakeQueue {
  add() {}
  on() {}
  isReady() {
    return Promise.resolve(this);
  }
}

describe('Gap 3: Multipart HTTP Limits (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideModule(BullModule)
      .useModule({ module: BullModule, providers: [], exports: [] })
      .overrideProvider('BullQueue_importQueue')
      .useValue(new FakeQueue())
      .overrideProvider('BullQueue_ocrQueue')
      .useValue(new FakeQueue())
      .overrideProvider('BullQueue_outboxQueue')
      .useValue(new FakeQueue())
      .overrideProvider('BullQueue_webhooksQueue')
      .useValue(new FakeQueue())
      .overrideProvider('BullQueue_notificationsQueue')
      .useValue(new FakeQueue())
      .compile();

    app = moduleFixture.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  const sendOversizedFile = async (
    route: string,
    field: string,
    sizeMB: number,
  ) => {
    const buffer = Buffer.alloc(sizeMB * 1024 * 1024, 'A');
    return (
      request(app.getHttpServer())
        .post(route)
        // fake auth header if needed, but Multer runs before AuthGuard inside interceptor
        .set('Authorization', 'Bearer fake-token')
        .attach(field, buffer, {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        })
    );
  };

  it('Master-data upload (limit: 5MB) - should reject 6MB', async () => {
    const res = await sendOversizedFile('/master/hsn/import', 'file', 6);
    expect(res.status).toBe(413);
  });

  it('Imports upload (limit: 20MB) - should reject 25MB', async () => {
    const res = await sendOversizedFile('/imports/upload', 'file', 25);
    expect(res.status).toBe(413);
  });

  it('Purchases attachment (limit: 20MB) - should reject 25MB', async () => {
    const res = await sendOversizedFile(
      '/purchases/123/attachment',
      'file',
      25,
    );
    expect(res.status).toBe(413);
  });

  it('Generated invoices (limit: 20MB) - should reject 25MB', async () => {
    const res = await sendOversizedFile(
      '/invoices/123/generated/upload',
      'file',
      25,
    );
    expect(res.status).toBe(413);
  });

  it('Sales profile image (limit: 5MB) - should reject 6MB', async () => {
    const res = await sendOversizedFile(
      '/sales/123/profile-image',
      'profileImage',
      6,
    );
    expect(res.status).toBe(413);
  });
});
