import re

with open('src/products/billx/invoices/invoices.controller.ts', 'r') as f:
    content = f.read()

# Replace imports
content = re.sub(
    r"import { Roles } from '../../../core/auth/roles.decorator';\nimport { RolesGuard } from '../../../core/auth/roles.guard';\n",
    "import { TenantContextGuard } from '../../../core/tenants/tenant-context.guard';\nimport { ProductContextGuard } from '../../../core/products/product-context.guard';\nimport { FeatureGuard } from '../../../core/auth/feature.guard';\nimport { PermissionGuard } from '../../../core/auth/permission.guard';\nimport { RequireProductContext } from '../../../core/products/require-product-context.decorator';\nimport { RequirePermission } from '../../../core/auth/require-permission.decorator';\n",
    content
)

# Update class decorators
class_decorator = """@Controller('invoices')
@RequireProductContext('VMBILLX')
@UseGuards(
  JwtAuthGuard,
  TenantContextGuard,
  ProductContextGuard,
  FeatureGuard,
  PermissionGuard,
)
export class InvoicesController {"""

content = re.sub(
    r"@Controller\('invoices'\)\n@UseGuards\(JwtAuthGuard\)\nexport class InvoicesController \{",
    class_decorator,
    content
)

# A function to apply permissions
def apply_permission(func_name, permission):
    global content
    
    pattern = re.compile(
        r"(  (?:@(?:Post|Get|Patch|Delete|Throttle|UseInterceptors)[^\n]*\n)*)"
        r"(?:  @UseGuards\(RolesGuard\)\n)?(?:  @Roles\([^)]+\)\n)?"
        r"(  (?:@(?:Post|Get|Patch|Delete|Throttle|UseInterceptors)[^\n]*\n)*)"
        rf"(  {func_name}\([^)]*\) {{)"
    )
    
    def repl(m):
        return m.group(1) + m.group(2) + f"  @RequirePermission('{permission}')\n" + m.group(3)
        
    content = pattern.sub(repl, content)

route_mapping = {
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
}

for func, perm in route_mapping.items():
    apply_permission(func, perm)

with open('src/products/billx/invoices/invoices.controller.ts', 'w') as f:
    f.write(content)
