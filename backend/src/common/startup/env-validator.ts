/**
 * env-validator.ts
 * Validates required environment variables on application startup.
 * Throws a clear error and exits if any required variable is missing or insecure.
 *
 * Architecture Phase 1 — Security & Stability Foundation
 */

interface EnvRule {
  key: string;
  required: boolean;
  minLength?: number;
  notValue?: string;
  notValues?: string[];
  description: string;
  /** If true, only produces errors in NODE_ENV=production; warns in dev */
  productionOnly?: boolean;
}

const RULES: EnvRule[] = [
  // ── Security ────────────────────────────────────────────────────────────
  {
    key: 'JWT_SECRET',
    required: true,
    minLength: 32,
    notValues: [
      'dev-jwt-secret-change-me',
      'super-secret-key-change-in-production',
      'secret',
      'jwt_secret',
      'changeme',
    ],
    description:
      "JWT signing secret. Generate with: node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\"",
  },
  {
    key: 'TENANT_MESSAGING_SECRET',
    required: false,
    minLength: 16,
    notValues: ['change-this-for-tenant-channel-encryption'],
    description: 'Tenant messaging channel encryption key.',
  },
  {
    key: 'EINVOICE_API_TOKEN',
    required: false,
    notValues: ['de3a3a01-273a-4a81-8b75-13fe37f14dc6'],
    description:
      'GSTZen / NIC IRP e-invoice API token. Replace with your own tenant token.',
    productionOnly: true,
  },
  {
    key: 'GSTZEN_API_TOKEN',
    required: false,
    notValues: ['65b7b364-0716-4214-b64a-e24f49c27a8e'],
    description: 'GSTZen API token. Replace with your own token.',
    productionOnly: true,
  },
  {
    key: 'RAZORPAY_KEY_SECRET',
    required: false,
    notValues: ['JDhqPYPP654RIgmVwzD17Fq5', '3l4APokbKAWJwM6iSpZUsw8b'],
    description:
      'Razorpay key secret. Use your own live credentials in production.',
    productionOnly: true,
  },

  // ── Database ────────────────────────────────────────────────────────────
  {
    key: 'DATABASE_URL',
    required: true,
    description: 'PostgreSQL connection URL (Prisma).',
  },

  // ── CORS ────────────────────────────────────────────────────────────────
  {
    key: 'ALLOWED_ORIGINS',
    required: false,
    description:
      'Comma-separated list of allowed CORS origins. Example: https://billx.domain.com,https://admin.domain.com',
  },
];

const NODE_ENV = (process.env.NODE_ENV || 'development').toLowerCase().trim();
const IS_PRODUCTION = NODE_ENV === 'production';

export function validateEnv(): void {
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const rule of RULES) {
    const enforceAsError = !rule.productionOnly || IS_PRODUCTION;
    const value = process.env[rule.key];
    const isEmpty = !value || value.trim() === '';

    if (rule.required && isEmpty) {
      errors.push(
        `  ✗ ${rule.key} is required but not set. ${rule.description}`,
      );
      continue;
    }

    if (isEmpty) continue;

    if (rule.minLength && value.trim().length < rule.minLength) {
      const msg = `  ✗ ${rule.key} must be at least ${rule.minLength} characters long. ${rule.description}`;
      if (IS_PRODUCTION || rule.required) {
        errors.push(msg);
      } else {
        warnings.push(
          `  ⚠ ${rule.key} is too short (${value.trim().length} chars, min ${rule.minLength}) — OK for dev but not production.`,
        );
      }
    }

    // Check single notValue (backward compat)
    if (rule.notValue && value.trim() === rule.notValue.trim()) {
      const msg = `  ✗ ${rule.key} is still set to the insecure default value. ${rule.description}`;
      if (enforceAsError) {
        errors.push(msg);
      } else {
        warnings.push(
          `  ⚠ ${rule.key} uses a known insecure default — this will be rejected in production.`,
        );
      }
    }

    // Check multiple notValues
    if (rule.notValues) {
      const trimmedValue = value.trim();
      const matchedInsecure = rule.notValues.find(
        (nv) => nv.trim() === trimmedValue,
      );
      if (matchedInsecure) {
        const msg = `  ✗ ${rule.key} is set to a known insecure/sample value. ${rule.description}`;
        if (enforceAsError) {
          errors.push(msg);
        } else {
          warnings.push(
            `  ⚠ ${rule.key} uses a known insecure sample value — this will be rejected in production.`,
          );
        }
      }
    }
  }

  if (warnings.length > 0) {
    console.warn(
      '\n[EnvValidator] ⚠  Configuration warnings:\n' +
        warnings.join('\n') +
        '\n',
    );
  }

  if (errors.length > 0) {
    console.error(
      '\n[EnvValidator] ✗ FATAL: Environment validation failed:\n' +
        errors.join('\n'),
    );
    console.error(
      '\n  Fix the above issues before starting the application in production.\n',
    );
    process.exit(1);
  }
}
