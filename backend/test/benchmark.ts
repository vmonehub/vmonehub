const { Test } = require('@nestjs/testing');
const { AppModule } = require('../src/app.module');
const { JwtService } = require('@nestjs/jwt');
const { UserRole } = require('@prisma/client');
const request = require('supertest');
const { CACHE_MANAGER } = require('@nestjs/cache-manager');
const { PrismaService } = require('../src/prisma/prisma.service');

async function runBenchmark() {
  console.log('Bootstrapping application for benchmark...');
  
  // Create module, mocking DB and Redis to isolate CPU/Auth performance
  const moduleFixture = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(PrismaService)
    .useValue({
      // mock any db calls if necessary
    })
    .overrideProvider(CACHE_MANAGER)
    .useValue({
      get: async () => null, // mock redis blocklist (always returns null = not revoked)
      set: async () => {},
      del: async () => {},
    })
    .compile();

  const app = moduleFixture.createNestApplication();
  await app.init();
  const server = app.getHttpServer();

  const jwtService = app.get(JwtService);
  const token = jwtService.sign({
    sub: 'benchmark-user',
    role: UserRole.SUPER_ADMIN,
    tenantId: 'tenant-1',
    jti: 'benchmark-jti'
  });

  console.log('Starting load test: 5000 requests to protected endpoint...');
  
  const TOTAL_REQUESTS = 5000;
  const CONCURRENCY = 100;
  
  let completed = 0;
  let successful = 0;
  
  const startTime = Date.now();
  
  // Helper to make a request
  const makeRequest = async () => {
    try {
      const res = await request(server)
        .get('/auth/session') // A protected route
        .set('Authorization', `Bearer ${token}`);
      
      // We expect 404 or 401 depending on if session fetches from DB, 
      // but it MUST pass the JwtStrategy first.
      if (res.status !== 500) {
        successful++;
      }
    } catch (e) {
      // ignore
    } finally {
      completed++;
    }
  };

  // Run with concurrency
  const runBatch = async () => {
    const promises: any[] = [];
    for (let i = 0; i < CONCURRENCY; i++) {
      promises.push(makeRequest());
    }
    await Promise.all(promises);
  };

  const batches = TOTAL_REQUESTS / CONCURRENCY;
  for (let i = 0; i < batches; i++) {
    await runBatch();
    if ((i + 1) % 10 === 0) {
      console.log(`Progress: ${(i + 1) * CONCURRENCY} / ${TOTAL_REQUESTS}`);
    }
  }

  const durationMs = Date.now() - startTime;
  const rps = (TOTAL_REQUESTS / (durationMs / 1000)).toFixed(2);
  const avgLatency = (durationMs / TOTAL_REQUESTS * CONCURRENCY).toFixed(2);

  console.log('\n--- BENCHMARK RESULTS ---');
  console.log(`Total Requests : ${TOTAL_REQUESTS}`);
  console.log(`Concurrency    : ${CONCURRENCY}`);
  console.log(`Duration       : ${durationMs} ms`);
  console.log(`Success Rate   : ${((successful / TOTAL_REQUESTS) * 100).toFixed(2)}%`);
  console.log(`RPS            : ${rps} req/sec`);
  console.log(`Avg Latency    : ${avgLatency} ms`);
  console.log('-------------------------\n');

  await app.close();
}

runBenchmark().catch(err => {
  console.error(err);
  process.exit(1);
});
