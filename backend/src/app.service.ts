import { Injectable } from '@nestjs/common';

type RouteRecord = {
  method: string;
  path: string;
};

@Injectable()
export class AppService {
  private toAbsolutePath(prefix: string, routePath: string): string {
    const joined = `${prefix || ''}/${routePath || ''}`.replace(/\/+/g, '/');
    if (joined.length > 1 && joined.endsWith('/')) {
      return joined.slice(0, -1);
    }
    return joined || '/';
  }

  private collectRoutes(stack: any[], prefix = ''): RouteRecord[] {
    if (!Array.isArray(stack)) return [];

    const routes: RouteRecord[] = [];

    for (const layer of stack) {
      if (!layer) continue;

      if (layer.route?.path) {
        const paths = Array.isArray(layer.route.path)
          ? layer.route.path
          : [layer.route.path];
        const methods = Object.entries(layer.route.methods || {})
          .filter(([, enabled]) => Boolean(enabled))
          .map(([method]) => method.toUpperCase());

        for (const path of paths) {
          const fullPath = this.toAbsolutePath(prefix, String(path));
          for (const method of methods) {
            routes.push({ method, path: fullPath });
          }
        }
        continue;
      }

      if (layer.handle?.stack) {
        routes.push(...this.collectRoutes(layer.handle.stack, prefix));
      }
    }

    return routes;
  }

  getRouteHealth(req: any) {
    const stack = req?.app?._router?.stack;
    const routeList = this.collectRoutes(stack);
    const uniq = new Map<string, RouteRecord>();
    for (const route of routeList) {
      uniq.set(`${route.method} ${route.path}`, route);
    }

    const routes = Array.from(uniq.values()).sort((a, b) => {
      const methodCmp = a.method.localeCompare(b.method);
      if (methodCmp !== 0) return methodCmp;
      return a.path.localeCompare(b.path);
    });

    const routeKeys = new Set(routes.map((r) => `${r.method} ${r.path}`));
    const criticalRouteKeys = [
      'GET /tenants/:tenantId/branches',
      'POST /tenants/:tenantId/branches',
      'PATCH /tenants/:tenantId/branches/:branchId',
      'GET /tenants/:tenantId/users',
      'POST /tenants/:tenantId/users',
      'PATCH /tenants/:tenantId/users/:userId',
    ];

    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      routeCount: routes.length,
      criticalRoutes: criticalRouteKeys.map((key) => ({
        route: key,
        registered: routeKeys.has(key),
      })),
      tenantRoutes: routes.filter((route) =>
        route.path.startsWith('/tenants/'),
      ),
    };
  }

  getHello(): string {
    return 'Hello World!';
  }

  getHealth() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
