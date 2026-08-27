/**
 * notifications.microservice.ts
 *
 * Groundwork for extracting Notifications into a standalone microservice.
 * This class demonstrates how the worker can eventually be lifted out of the
 * monolith entirely and consume BullMQ jobs independently.
 *
 * Architecture Phase 3 — Platform Kernel Extraction
 */

import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { NotificationsModule } from './notifications.module';
import { Logger } from '@nestjs/common';

async function bootstrapNotificationsWorker() {
  const logger = new Logger('NotificationsWorker');
  
  // Example of starting a pure worker/microservice context
  // This does not open an HTTP port.
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    NotificationsModule,
    {
      transport: Transport.REDIS,
      options: {
        host: process.env.REDIS_HOST || 'localhost',
        port: parseInt(process.env.REDIS_PORT || '6379'),
      },
    }
  );

  await app.listen();
  logger.log('Notifications Microservice (Worker) is listening for events');
}

// In a real extraction, this file becomes `main.ts` for the extracted repository
// bootstrapNotificationsWorker();
