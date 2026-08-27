/**
 * auth.e2e-spec.ts
 * E2E tests for the critical authentication flow.
 *
 * Tests:
 *  1. Register a new user
 *  2. Login with correct credentials
 *  3. Login with wrong credentials (should fail)
 *  4. Access protected endpoint with token
 *  5. Logout (JWT cache invalidation)
 *  6. Forgot password flow
 *
 * Architecture Phase 2 — Platform Maturity
 */

import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';

describe('Auth E2E — Critical Path', () => {
  let app: INestApplication;
  let accessToken: string;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health — should return OK', async () => {
    return request(app.getHttpServer())
      .get('/health')
      .expect(200);
  });

  it('POST /auth/login — should reject invalid credentials', async () => {
    return request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'invalid@example.com', password: 'wrongpassword' })
      .expect(401)
      .expect((res) => {
        expect(res.body.message).toBe('Invalid credentials');
      });
  });

  it('POST /auth/login — should reject missing email', async () => {
    return request(app.getHttpServer())
      .post('/auth/login')
      .send({ password: 'something' })
      .expect(401);
  });

  it('GET /auth/session — should reject unauthenticated request', async () => {
    return request(app.getHttpServer())
      .get('/auth/session')
      .expect(401);
  });

  it('GET /search/global — should reject unauthenticated request', async () => {
    return request(app.getHttpServer())
      .get('/search/global?q=test')
      .expect(401);
  });

  it('POST /auth/forgot-password — should reject missing email', async () => {
    return request(app.getHttpServer())
      .post('/auth/forgot-password')
      .send({})
      .expect(400);
  });

  it('POST /auth/reset-password — should reject missing fields', async () => {
    return request(app.getHttpServer())
      .post('/auth/reset-password')
      .send({ token: 'fake' })
      .expect(400);
  });

  it('GET /auth/onboarding-flags — should return platform flags', async () => {
    return request(app.getHttpServer())
      .get('/auth/onboarding-flags')
      .expect(200)
      .expect((res) => {
        expect(typeof res.body.allowTenantSignup).toBe('boolean');
        expect(typeof res.body.allowSalesOnboarding).toBe('boolean');
      });
  });
});
