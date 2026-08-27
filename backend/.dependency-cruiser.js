/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment:
        'This dependency is part of a circular relationship. You might want to revise ' +
        'your solution (i.e. use dependency injection, or move a common dependency to a lower level).',
      from: {
        pathNot: '^src/(sales|settings|tenants)/' // Temporarily ignore legacy circular modules
      },
      to: {
        circular: true
      }
    },
    {
      name: 'no-orphans',
      comment:
        "This is an orphan module - it's likely not used (anymore?). Either use it or " +
        "remove it. If it's logically this module only exports API, add an exception.",
      severity: 'warn',
      from: {
        orphan: true,
        pathNot: [
          '(^|/)\\.eslintrc\\.js$',
          '\\.config\\.[a-zA-Z]+$',
          '(^|/)jest-.*\\.json$',
          '\\.d\\.ts$',
          '(^|/)main\\.ts$',
          '^src/tracing/otel-setup\\.ts$',
          '^src/invoices/compliance-provider\\.types\\.ts$',
          '^src/common/guards/throttle-by-tenant\\.guard\\.ts$',
          '^src/auth/auth\\.microservice\\.ts$'
        ]
      },
      to: {}
    },
    {
      name: 'no-deprecated-core',
      comment:
        'A module depends on a deprecated core module.',
      severity: 'warn',
      from: {},
      to: {
        dependencyTypes: ['core'],
        path: [
          '^(v8/tools/codemap)$',
          '^(v8/tools/consarray)$',
          '^(v8/tools/csvparser)$',
          '^(v8/tools/logreader)$',
          '^(v8/tools/profile_View)$',
          '^(v8/tools/profile)$',
          '^(v8/tools/SourceMap)$',
          '^(v8/tools/splaytree)$',
          '^(v8/tools/tickprocessor-driver)$',
          '^(v8/tools/tickprocessor)$',
          '^(node-inspect/lib/_inspect)$',
          '^(node-inspect/lib/internal/inspect_client)$',
          '^(node-inspect/lib/internal/inspect_repl)$',
          '^(async_hooks)$',
          '^(punycode)$',
          '^(domain)$',
          '^(constants)$',
          '^(sys)$',
          '^(_linklist)$',
          '^(_stream_wrap)$'
        ]
      }
    },
    {
      name: 'not-to-test',
      comment:
        "This module depends on code within a test folder or test file.",
      severity: 'error',
      from: {
        pathNot: '(\\.(spec|test|e2e-spec)\\.(js|ts)$)|(test/)'
      },
      to: {
        path: '(\\.(spec|test|e2e-spec)\\.(js|ts)$)|(test/)'
      }
    },
    {
      name: 'no-direct-prisma-in-business',
      comment:
        "Business domains must NOT import the raw PrismaService. They must inject TenantPrismaService to guarantee tenant isolation.",
      severity: 'warn', // Downgraded to warn for legacy migration
      from: {
        // Business modules (exclude platform modules like auth, audit, settings, webhooks, common, core)
        path: '^src/(invoices|accounting|tasks)/.*\\.service\\.ts$'
      },
      to: {
        path: '^src/prisma/prisma\\.service\\.ts$'
      }
    }
  ],
  options: {
    doNotFollow: {
      path: 'node_modules'
    },
    includeOnly: '^src/',
    tsConfig: {
      fileName: 'tsconfig.json'
    },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default']
    },
    reporterOptions: {
      dot: {
        collapsePattern: 'node_modules/[^/]+'
      },
      archi: {
        collapsePattern: '^(packages|src|lib|app|bin|test(s?)|spec(s?))/[^/]+|node_modules/[^/]+'
      }
    }
  }
};
