import {
  Injectable,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';

export interface OutboxEventInput {
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  payload: any;
  tenantId?: string;
  productId?: string;
}

@Injectable()
export class OutboxService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxService.name);
  private timer: NodeJS.Timeout | null = null;
  private isPolling = false;

  constructor(
    private prisma: PrismaService,
    @InjectQueue('outbox') private outboxQueue: Queue,
  ) {}

  onModuleInit() {
    // Start polling every 5 seconds
    this.timer = setInterval(() => this.pollPendingEvents(), 5000);
  }

  onModuleDestroy() {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  /**
   * Helper to write an event to the outbox in the same transaction as the domain mutation.
   */
  async createEvent(tx: Prisma.TransactionClient, input: OutboxEventInput) {
    return tx.outboxEvent.create({
      data: {
        eventType: input.eventType,
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        payload: input.payload,
        tenantId: input.tenantId,
        productId: input.productId,
        status: 'PENDING',
      },
    });
  }

  private async pollPendingEvents() {
    if (this.isPolling) return;
    this.isPolling = true;

    try {
      // Find up to 50 pending events and lock them by setting status to PROCESSING
      const eventsToProcess = await this.prisma.$transaction(async (tx) => {
        const pending = await tx.outboxEvent.findMany({
          where: { status: 'PENDING' },
          take: 50,
          orderBy: { id: 'asc' }, // Approximate FIFO
        });

        if (pending.length === 0) return [];

        const ids = pending.map((e) => e.id);
        await tx.outboxEvent.updateMany({
          where: { id: { in: ids } },
          data: { status: 'PROCESSING' },
        });

        return pending;
      });

      if (eventsToProcess.length > 0) {
        this.logger.debug(
          `Found ${eventsToProcess.length} pending outbox events. Sending to BullMQ.`,
        );

        const jobs = eventsToProcess.map((event) => ({
          name: event.eventType,
          data: { eventId: event.id, ...event },
          opts: {
            jobId: event.id, // Idempotency key
            attempts: 3,
            backoff: {
              type: 'exponential',
              delay: 2000,
            },
          },
        }));

        await this.outboxQueue.addBulk(jobs);
      }
    } catch (error) {
      this.logger.error('Failed to poll outbox events', error);
    } finally {
      this.isPolling = false;
    }
  }
}
