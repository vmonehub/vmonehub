import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { TenantsService } from './tenants.service';

@Injectable()
export class TrialMaintenanceService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TrialMaintenanceService.name);
  private timer: NodeJS.Timeout | null = null;
  private isRunning = false;

  constructor(private readonly tenantsService: TenantsService) {}

  onModuleInit() {
    if (!this.isEnabled()) return;
    this.scheduleNextRun();
  }

  onModuleDestroy() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private isEnabled() {
    return (
      String(process.env.TRIAL_PURGE_ENABLED || 'false')
        .trim()
        .toLowerCase() === 'true'
    );
  }

  private getGraceDays() {
    return Math.max(
      1,
      Math.floor(Number(process.env.TRIAL_PURGE_GRACE_DAYS || 30)),
    );
  }

  private getHourUtc() {
    const hour = Math.floor(Number(process.env.TRIAL_PURGE_RUN_HOUR_UTC || 2));
    if (hour < 0 || hour > 23) return 2;
    return hour;
  }

  private getMinuteUtc() {
    const minute = Math.floor(
      Number(process.env.TRIAL_PURGE_RUN_MINUTE_UTC || 0),
    );
    if (minute < 0 || minute > 59) return 0;
    return minute;
  }

  private scheduleNextRun() {
    const now = new Date();
    const hour = this.getHourUtc();
    const minute = this.getMinuteUtc();

    const next = new Date(
      Date.UTC(
        now.getUTCFullYear(),
        now.getUTCMonth(),
        now.getUTCDate(),
        hour,
        minute,
        0,
        0,
      ),
    );

    if (next.getTime() <= now.getTime()) {
      next.setUTCDate(next.getUTCDate() + 1);
    }

    const delayMs = Math.max(1000, next.getTime() - now.getTime());
    this.logger.log(
      `Trial purge scheduler armed. Next run at ${next.toISOString()} (UTC), grace=${this.getGraceDays()} days.`,
    );

    this.timer = setTimeout(() => {
      void this.runAndReschedule();
    }, delayMs);
  }

  private async runAndReschedule() {
    try {
      await this.runOnce();
    } finally {
      this.scheduleNextRun();
    }
  }

  private async runOnce() {
    if (this.isRunning) {
      this.logger.warn(
        'Trial purge skipped because previous run is still active.',
      );
      return;
    }
    this.isRunning = true;
    try {
      const result = await this.tenantsService.purgeExpiredTrials(
        'SYSTEM_TRIAL_PURGE_CRON',
        {
          graceDays: this.getGraceDays(),
          dryRun: false,
        },
      );
      this.logger.log(
        `Trial purge completed. candidates=${result.totalCandidates}, deleted=${result.deleted}, cutoff=${new Date(result.cutoff).toISOString()}`,
      );
    } catch (error: any) {
      this.logger.error(
        `Trial purge failed: ${error?.message || 'Unknown error'}`,
        error?.stack,
      );
    } finally {
      this.isRunning = false;
    }
  }
}
