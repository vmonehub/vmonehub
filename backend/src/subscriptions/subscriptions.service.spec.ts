import { SubscriptionsService } from './subscriptions.service';

describe('SubscriptionsService', () => {
  const buildTenant = (overrides?: any) => ({
    id: 'tenant-1',
    overrides: null,
    subscription: {
      plan: { features: [] as any[] },
      addOns: [] as any[],
    },
    ...overrides,
  });

  it('resolves legacy alias keys (basic_customer -> contacts_basic)', async () => {
    const prismaMock: any = {
      tenant: {
        findUnique: jest.fn().mockResolvedValue(
          buildTenant({
            subscription: {
              plan: {
                features: [{ featureKey: 'contacts_basic', isEnabled: true }],
              },
              addOns: [],
            },
          }),
        ),
      },
    };

    const service: any = new SubscriptionsService(prismaMock);
    jest.spyOn(service, 'getLimit').mockResolvedValue(0);

    await expect(
      service.checkFeatureAccess('tenant-1', 'basic_customer'),
    ).resolves.toBe(true);
  });

  it('applies advanced -> basic implication', async () => {
    const prismaMock: any = {
      tenant: {
        findUnique: jest.fn().mockResolvedValue(
          buildTenant({
            subscription: {
              plan: {
                features: [{ featureKey: 'reports_advanced', isEnabled: true }],
              },
              addOns: [],
            },
          }),
        ),
      },
    };

    const service: any = new SubscriptionsService(prismaMock);
    jest.spyOn(service, 'getLimit').mockResolvedValue(0);

    await expect(
      service.checkFeatureAccess('tenant-1', 'reports_basic'),
    ).resolves.toBe(true);
  });

  it('unlocks capability through add-on features', async () => {
    const prismaMock: any = {
      tenant: {
        findUnique: jest.fn().mockResolvedValue(
          buildTenant({
            subscription: {
              plan: {
                features: [{ featureKey: 'reports_basic', isEnabled: true }],
              },
              addOns: [
                {
                  addOn: {
                    features: [{ featureKey: 'contacts_advanced' }],
                  },
                },
              ],
            },
          }),
        ),
      },
    };

    const service: any = new SubscriptionsService(prismaMock);
    jest.spyOn(service, 'getLimit').mockResolvedValue(0);

    await expect(
      service.checkFeatureAccess('tenant-1', 'contacts_advanced'),
    ).resolves.toBe(true);
  });

  it('applies override disable over plan/add-on', async () => {
    const prismaMock: any = {
      tenant: {
        findUnique: jest.fn().mockResolvedValue(
          buildTenant({
            overrides: {
              overrideFeatures: { reports_advanced: false },
            },
            subscription: {
              plan: {
                features: [{ featureKey: 'reports_advanced', isEnabled: true }],
              },
              addOns: [],
            },
          }),
        ),
      },
    };

    const service: any = new SubscriptionsService(prismaMock);
    jest.spyOn(service, 'getLimit').mockResolvedValue(0);

    await expect(
      service.checkFeatureAccess('tenant-1', 'reports_advanced'),
    ).resolves.toBe(false);
  });

  it('unlocks all capabilities for active trial tenants', async () => {
    const prismaMock: any = {
      tenant: {
        findUnique: jest.fn().mockResolvedValue(
          buildTenant({
            isTrial: true,
            trialExpired: false,
            trialEndDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
            subscription: null,
          }),
        ),
      },
    };

    const service: any = new SubscriptionsService(prismaMock);
    const capabilities = await service.getCapabilities('tenant-1');
    expect(capabilities.features.contacts_basic).toBe(true);
    expect(capabilities.features.inventory_bulk_import).toBe(true);
    expect(capabilities.features.reports_advanced).toBe(true);
    expect(capabilities.limits.invoiceLimit).toBe(100);
  });

  it('unlocks all capabilities for enterprise plan by default', async () => {
    const prismaMock: any = {
      tenant: {
        findUnique: jest.fn().mockResolvedValue(
          buildTenant({
            subscription: {
              plan: {
                name: 'Enterprise',
                features: [],
              },
              addOns: [],
            },
          }),
        ),
      },
    };

    const service: any = new SubscriptionsService(prismaMock);
    jest.spyOn(service, 'getLimit').mockResolvedValue(0);

    const capabilities = await service.getCapabilities('tenant-1');
    expect(capabilities.features.contacts_advanced).toBe(true);
    expect(capabilities.features.expenses_advanced).toBe(true);
    expect(capabilities.features.inventory_bulk_import).toBe(true);
    expect(capabilities.features.reports_advanced).toBe(true);
  });

  it('prefers live plan config over subscription snapshot for limits', async () => {
    const prismaMock: any = {
      tenant: {
        findUnique: jest.fn().mockResolvedValue(
          buildTenant({
            subscription: {
              status: 'ACTIVE',
              termYears: 1,
              plan: {
                name: 'Standard',
                userLimit: 2,
                branchLimit: 1,
                invoiceLimit: 1200,
                features: [],
                config: {
                  code: 'STANDARD',
                  limits: {
                    users: 9,
                    branches: 4,
                    invoicesPerYear: 7777,
                  },
                },
              },
              planSnapshot: {
                code: 'STANDARD',
                limits: {
                  users: 2,
                  branches: 1,
                  invoicesPerYear: 1200,
                },
              },
              addOns: [],
            },
          }),
        ),
      },
      featureUsageLog: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
    };

    const service: any = new SubscriptionsService(prismaMock);
    const capabilities = await service.getCapabilities('tenant-1');

    expect(capabilities.limits.userLimit).toBe(9);
    expect(capabilities.limits.branchLimit).toBe(4);
    expect(capabilities.limits.invoiceLimit).toBe(7777);
  });
});
