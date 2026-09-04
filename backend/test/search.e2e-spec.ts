// @ts-nocheck
/**
 * search.e2e-spec.ts
 * E2E tests for the full-text search API.
 *
 * Architecture Phase 2 — Platform Maturity
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Search E2E', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({ transform: true, whitelist: true }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /search/global — requires auth (401 without token)', () => {
    return request(app.getHttpServer())
      .get('/search/global?q=test')
      .expect(401);
  });

  it('GET /search/customers — requires auth (401 without token)', () => {
    return request(app.getHttpServer())
      .get('/search/customers?q=raj')
      .expect(401);
  });

  it('GET /search/invoices — requires auth (401 without token)', () => {
    return request(app.getHttpServer())
      .get('/search/invoices?q=INV')
      .expect(401);
  });

  it('GET /search/items — requires auth (401 without token)', () => {
    return request(app.getHttpServer())
      .get('/search/items?q=phone')
      .expect(401);
  });

  it('GET /search/suppliers — requires auth (401 without token)', () => {
    return request(app.getHttpServer())
      .get('/search/suppliers?q=tata')
      .expect(401);
  });
});
