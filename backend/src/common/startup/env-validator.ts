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
  description: string;
}

const RULES: EnvRule[] = [
  // ── Security ────────────────────────────────────────────────────────────
  {
    key: 'JWT_SECRET',
    required: true,
    minLength: 32,
    notValue: 'dev-jwt-secret-change-me',
    description: 'JWT signing secret. Generate with: node -e "console.log(require(\'crypto\').randomBytes(64).toString(\'hex\'))"',
  },
  {
    key: 'TENANT_MESSAGING_SECRET',
    required: false,
    minLength: 16,
    notValue: 'change-this-for-tenant-channel-encryption',
    description: 'Tenant messaging channel encryption key.',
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
    const value = process.env[rule.key];
    const isEmpty = !value || value.trim() === '';

    if (rule.required && isEmpty) {
      errors.push(`  ✗ ${rule.key} is required but not set. ${rule.description}`);
      continue;
    }

    if (isEmpty) continue;

    if (rule.minLength && value!.trim().length < rule.minLength) {
      const msg = `  ✗ ${rule.key} must be at least ${rule.minLength} characters long. ${rule.description}`;
      if (IS_PRODUCTION || rule.required) {
        errors.push(msg);
      } else {
        warnings.push(`  ⚠ ${rule.key} is too short (${value!.trim().length} chars, min ${rule.minLength}) — OK for dev but not production.`);
      }
    }

    if (rule.notValue && value!.trim() === rule.notValue.trim()) {
      const msg = `  ✗ ${rule.key} is still set to the insecure default value. ${rule.description}`;
      if (IS_PRODUCTION) {
        errors.push(msg);
      } else {
        warnings.push(`  ⚠ ${rule.key} uses the default insecure value — this will be rejected in production.`);
      }
    }
  }

  if (warnings.length > 0) {
    console.warn('\n[EnvValidator] ⚠  Configuration warnings:\n' + warnings.join('\n') + '\n');
  }

  if (errors.length > 0) {
    console.error('\n[EnvValidator] ✗ FATAL: Environment validation failed:\n' + errors.join('\n'));
    console.error('\n  Fix the above issues before starting the application in production.\n');
    process.exit(1);
  }
}
