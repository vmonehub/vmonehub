/**
 * feature-flags.module.ts
 * Global module for runtime feature flag management.
 *
 * Architecture Phase 1 — Security & Stability Foundation
 */

import { Module, Global } from '@nestjs/common';
import { FeatureFlagsService } from './feature-flags.service';

@Global()
@Module({
  providers: [FeatureFlagsService],
  exports: [FeatureFlagsService],
})
export class FeatureFlagsModule {}
