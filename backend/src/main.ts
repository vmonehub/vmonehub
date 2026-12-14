import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import * as express from 'express';
import { HttpAdapterHost } from '@nestjs/core';
import { AllExceptionsFilter } from './core/common/filters/all-exceptions.filter';
import { monitoringService } from './core/common/monitoring/monitoring.service';

async function bootstrap() {
  await monitoringService.init();
  const port = Number(process.env.PORT ?? 4000);

  process.on('unhandledRejection', (reason) => {
    monitoringService.captureException(reason, {
      tags: { layer: 'process', type: 'unhandledRejection' },
    });
  });

  process.on('uncaughtException', (error) => {
    monitoringService.captureException(error, {
      tags: { layer: 'process', type: 'uncaughtException' },
    });
  });

  const app = await NestFactory.create(AppModule);
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.set('trust proxy', 1);
  app.enableCors({
    origin: [
      'https://app.vmonehub.com',
      'https://billx.vmonehub.com',
      'https://admin.vmonehub.com',
      'http://localhost:3000',
    ],
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    credentials: true,
    allowedHeaders: 'Content-Type, Accept, Authorization, X-Tenant-Id',
  });

  // Body size limit for JSON/URL-encoded data (not for file uploads)
  // Body size limit for JSON/URL-encoded data (not for file uploads)
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  const httpDebugEnabled = process.env.DEBUG_HTTP_LOGS === 'true';
  if (httpDebugEnabled) {
    app.use((req, res, next) => {
      console.log(`[DEBUG] ${req.method} ${req.originalUrl}`);
      if (req.headers.authorization) {
        console.log(
          `[DEBUG] Authorization: ${req.headers.authorization.substring(0, 20)}...`,
        );
      } else {
        console.log('[DEBUG] No Authorization Header');
      }

      res.on('finish', () => {
        console.log(
          `[DEBUG] Response ${req.method} ${req.originalUrl} -> ${res.statusCode}`,
        );
      });

      next();
    });
  }

  // Enable Validation
  app.useGlobalPipes(new ValidationPipe({ transform: true }));

  // Serve uploaded files statically
  app.use('/uploads', express.static('uploads'));

  const config = new DocumentBuilder()
    .setTitle('VM BillX API')
    .setDescription('The SaaS Billing Platform API')
    .setVersion('1.0')
    .addBearerAuth()
    .addServer(`http://localhost:${port}`, 'Local')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api', app, document);

  // Global Exception Filter
  const httpAdapterHost = app.get(HttpAdapterHost);
  app.useGlobalFilters(new AllExceptionsFilter(httpAdapterHost));

  const server = await app.listen(port);
  server.setTimeout(300000); // 5 minutes timeout

  const shutdown = async () => {
    await monitoringService.close();
  };

  process.on('SIGINT', () => {
    void shutdown();
  });
  process.on('SIGTERM', () => {
    void shutdown();
  });
}
bootstrap();
