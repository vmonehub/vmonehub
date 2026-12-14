const fs = require('fs');

let content = fs.readFileSync('src/products/billx/invoices/invoices.controller.ts', 'utf8');

// Replace imports
content = content.replace(
  "import { Roles } from '../../../core/auth/roles.decorator';\nimport { RolesGuard } from '../../../core/auth/roles.guard';\n",
  "import { TenantContextGuard } from '../../../core/tenants/tenant-context.guard';\nimport { ProductContextGuard } from '../../../core/products/product-context.guard';\nimport { FeatureGuard } from '../../../core/auth/feature.guard';\nimport { PermissionGuard } from '../../../core/auth/permission.guard';\nimport { RequireProductContext } from '../../../core/products/require-product-context.decorator';\nimport { RequirePermission } from '../../../core/auth/require-permission.decorator';\n"
);

// We've already replaced class decorators, let's verify
if (!content.includes("@RequireProductContext('VMBILLX')")) {
  const class_decorator = `@Controller('invoices')
@RequireProductContext('VMBILLX')
@UseGuards(
  JwtAuthGuard,
  TenantContextGuard,
  ProductContextGuard,
  FeatureGuard,
  PermissionGuard,
)
export class InvoicesController {`;

  content = content.replace(
    "@Controller('invoices')\n@UseGuards(JwtAuthGuard)\nexport class InvoicesController {",
    class_decorator
  );
}


const route_mapping = {
    'create': 'invoices.create',
    'getBranchStockAvailability': 'invoices.read',
    'getRoutingDecision': 'invoices.read',
    'createRoutedInvoice': 'invoices.create',
    'listStockTransfers': 'invoices.read',
    'createStockTransfer': 'invoices.create',
    'receiveStockTransfer': 'invoices.update',
    'findAll': 'invoices.read',
    'getCancelSettlementCheck': 'invoices.read',
    'findOne': 'invoices.read',
    'convert': 'invoices.create',
    'shareInvoice': 'invoices.send',
    'createShareLink': 'invoices.send',
    'createProforma': 'invoices.create',
    'createDeliveryChallan': 'invoices.create',
    'uploadAttachments': 'invoices.update',
    'uploadGeneratedInvoice': 'invoices.update',
    'recordPayment': 'invoices.payment',
    'cancelInvoice': 'invoices.cancel',
    'setCancelledInvoicePaidToCredit': 'invoices.payment',
    'setGstr1Status': 'invoices.update',
    'updateCompliance': 'invoices.update',
    'update': 'invoices.update',
};

// Remove all existing @RequirePermission to be safe
content = content.replace(/  @RequirePermission\('[^']+'\)\n/g, "");

// Replace legacy guards
content = content.replace(/  @UseGuards\(RolesGuard\)\n/g, "");
content = content.replace(/  @Roles\(.*?\)\n/g, "");


// Add @RequirePermission before each method
for (const [func, perm] of Object.entries(route_mapping)) {
  const regex = new RegExp(`(  ${func}\\()`, 'g');
  content = content.replace(regex, `  @RequirePermission('${perm}')\n$1`);
}

fs.writeFileSync('src/products/billx/invoices/invoices.controller.ts', content);
