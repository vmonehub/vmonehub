import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SubscriptionsService } from '../../subscriptions/subscriptions.service';

@Injectable()
export class FeatureGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private subscriptionsService: SubscriptionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredFeature = this.reflector.get<string>(
      'feature',
      context.getHandler(),
    );
    if (!requiredFeature) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || !user.tenantId) {
      throw new ForbiddenException({
        message: 'Tenant context is required for this feature',
        featureKey: requiredFeature,
        module: this.getModuleFromFeature(requiredFeature),
        upgradeHint: this.getUpgradeHint(requiredFeature),
      });
    }

    const hasAccess = await this.subscriptionsService.checkFeatureAccess(
      user.tenantId,
      requiredFeature,
    );

    if (!hasAccess) {
      throw new ForbiddenException({
        message: `Feature '${requiredFeature}' is not included in your current plan.`,
        featureKey: requiredFeature,
        module: this.getModuleFromFeature(requiredFeature),
        upgradeHint: this.getUpgradeHint(requiredFeature),
      });
    }

    return true;
  }

  private getModuleFromFeature(featureKey: string): string {
    const key = String(featureKey || '').toLowerCase();
    if (
      key.includes('contact') ||
      key.includes('customer') ||
      key.includes('supplier')
    )
      return 'contacts';
    if (key.includes('purchase')) return 'purchases';
    if (key.includes('expense')) return 'expenses';
    if (key.includes('inventory') || key.includes('stock')) return 'inventory';
    if (key.includes('report') || key.includes('analytics')) return 'reports';
    return 'module';
  }

  private getUpgradeHint(featureKey: string): string {
    const module = this.getModuleFromFeature(featureKey);
    if (module === 'contacts' && String(featureKey).includes('bulk')) {
      return 'Upgrade to Standard or Premium plan to enable Contacts bulk import.';
    }
    if (module === 'inventory' && String(featureKey).includes('bulk')) {
      return 'Upgrade to Standard or Premium plan to enable Inventory bulk import.';
    }
    if (module === 'reports') {
      return 'Upgrade to Standard or Premium plan to unlock advanced reports.';
    }
    if (module === 'contacts') {
      return 'Upgrade to Standard or Premium plan to unlock this feature.';
    }
    return 'Upgrade your subscription plan to access this feature.';
  }
}
