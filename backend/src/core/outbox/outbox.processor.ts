import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../prisma/prisma.service';

@Processor('outbox')
export class OutboxProcessor extends WorkerHost {
  private readonly logger = new Logger(OutboxProcessor.name);

  constructor(
    private eventEmitter: EventEmitter2,
    private prisma: PrismaService,
  ) {
    super();
  }

  async process(job: Job<any, any, string>): Promise<any> {
    const {
      eventId,
      eventType,
      aggregateType,
      aggregateId,
      payload,
      tenantId,
      productId,
    } = job.data;

    this.logger.debug(`Processing outbox event: ${eventType} (ID: ${eventId})`);

    try {
      // 1. Dispatch the domain event via EventEmitter2 to any listening bounded contexts
      await this.eventEmitter.emitAsync(eventType, {
        eventId,
        eventType,
        aggregateType,
        aggregateId,
        payload,
        tenantId,
        productId,
      });

      // 2. Mark event as completed in database
      await this.prisma.outboxEvent.update({
        where: { id: eventId },
        data: {
          status: 'COMPLETED',
          attempts: { increment: 1 },
        },
      });

      this.logger.debug(`Successfully processed outbox event: ${eventId}`);
    } catch (error: any) {
      this.logger.error(
        `Failed to process outbox event: ${eventId}`,
        error.stack,
      );

      // Update database with failure info. BullMQ will handle retries based on opts.
      const isFinalAttempt = job.attemptsMade >= (job.opts.attempts || 3) - 1;

      await this.prisma.outboxEvent.update({
        where: { id: eventId },
        data: {
          status: isFinalAttempt ? 'FAILED' : 'PENDING',
          lastError: error.message || 'Unknown error',
          attempts: { increment: 1 },
        },
      });

      // Rethrow to let BullMQ know the job failed
      throw error;
    }
  }
}
