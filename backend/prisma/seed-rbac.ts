import { PrismaClient, TenantRole } from '@prisma/client';

export async function seedRbac(prisma: PrismaClient) {
  console.log('Seeding VMBILLX RBAC Master Data...');

  // 1. Resolve VMBILLX Product
  const product = await prisma.product.findUnique({
    where: { code: 'VMBILLX' }
  });

  if (!product) {
    throw new Error('SEED FAILED: Product VMBILLX not found in the database. Cannot seed permissions.');
  }

  // 2. Canonical Permission Catalog
  const catalog = [
    // Customers
    { name: 'customers.read', description: 'View customers' },
    { name: 'customers.create', description: 'Create customers' },
    { name: 'customers.update', description: 'Update/merge customers' },
    { name: 'customers.delete', description: 'Delete customers' },

    // Items
    { name: 'items.read', description: 'View items/stock' },
    { name: 'items.create', description: 'Create items' },
    { name: 'items.update', description: 'Update items' },
    { name: 'items.delete', description: 'Delete items' },

    // Invoices
    { name: 'invoices.read', description: 'View invoices' },
    { name: 'invoices.create', description: 'Create invoices' },
    { name: 'invoices.update', description: 'Update invoices' },
    { name: 'invoices.delete', description: 'Delete invoices' },
    { name: 'invoices.cancel', description: 'Cancel invoices' },
    { name: 'invoices.payment', description: 'Record payments' },
    { name: 'invoices.send', description: 'Email/share invoices' },

    // GST
    { name: 'gst.read', description: 'View GST data' },
    { name: 'gst.reconcile', description: 'Reconcile GSTR-2B' },
    { name: 'gst.irn.generate', description: 'Generate E-Invoice' },
    { name: 'gst.ewaybill.generate', description: 'Generate E-Way Bill' },
    { name: 'gst.export', description: 'Export GST returns' },

    // Accounting
    { name: 'accounting.read', description: 'View ledgers/journals' },
    { name: 'accounting.create', description: 'Post journal entries' },
    { name: 'accounting.update', description: 'Edit journal entries' },
    { name: 'accounting.delete', description: 'Delete journal entries' },
    { name: 'accounting.reconcile', description: 'Bank reconciliation' },

    // Inventory
    { name: 'inventory.adjust', description: 'Manual stock adjust' },

    // Imports
    { name: 'imports.execute', description: 'Execute bulk imports' },

    // Reports
    { name: 'reports.read', description: 'View dashboards/reports' },
    { name: 'reports.export', description: 'Export financial data' },

    // Purchases
    { name: 'purchases.read', description: 'View purchases' },
    { name: 'purchases.create', description: 'Create purchases' },
    { name: 'purchases.update', description: 'Update purchases' },
    { name: 'purchases.delete', description: 'Delete purchases' },

    // Suppliers
    { name: 'suppliers.read', description: 'View suppliers' },
    { name: 'suppliers.create', description: 'Create suppliers' },
    { name: 'suppliers.update', description: 'Update suppliers' },
    { name: 'suppliers.delete', description: 'Delete suppliers' },

    // Expenses
    { name: 'expenses.read', description: 'View expenses' },
    { name: 'expenses.create', description: 'Create expenses' },
    { name: 'expenses.update', description: 'Update expenses' },
    { name: 'expenses.delete', description: 'Delete expenses' },

    // Ledger
    { name: 'ledger.read', description: 'View customer ledger' },
    { name: 'ledger.create', description: 'Record ledger advance' },
    { name: 'ledger.update', description: 'Update ledger entries' },

    // Credit Notes
    { name: 'credit_notes.read', description: 'View credit notes' },
    { name: 'credit_notes.create', description: 'Create credit notes' },
    { name: 'credit_notes.settle', description: 'Settle credit notes' },

    // Debit Notes
    { name: 'debit_notes.read', description: 'View debit notes' },
    { name: 'debit_notes.create', description: 'Create debit notes' },
    { name: 'debit_notes.settle', description: 'Settle debit notes' }
  ];

  if (catalog.length !== 50) {
    throw new Error(`SEED FAILED: Catalog must contain exactly 50 permissions. Found ${catalog.length}.`);
  }

  // 3. Insert/Upsert Permissions
  const permissionIdMap: Record<string, string> = {};
  for (const perm of catalog) {
    const namespacedName = `VMBILLX.${perm.name}`;
    const p = await prisma.permission.upsert({
      where: { name: namespacedName },
      update: { description: perm.description, productId: product.id },
      create: {
        name: namespacedName,
        description: perm.description,
        productId: product.id
      }
    });
    permissionIdMap[perm.name] = p.id;
  }

  // 4. Role Matrices
  const roleMatrices = {
    [TenantRole.ADMIN]: catalog.map(p => p.name),
    [TenantRole.USER]: [
      'customers.read', 'customers.create', 'customers.update',
      'items.read', 'items.create', 'items.update',
      'invoices.read', 'invoices.create', 'invoices.update', 'invoices.payment', 'invoices.send',
      'reports.read',
      'purchases.read', 'purchases.create', 'purchases.update',
      'suppliers.read', 'suppliers.create', 'suppliers.update',
      'expenses.read', 'expenses.create', 'expenses.update',
      'ledger.read', 'ledger.create',
      'credit_notes.read', 'credit_notes.create',
      'debit_notes.read', 'debit_notes.create'
    ],
    [TenantRole.CA]: [
      'customers.read',
      'items.read',
      'invoices.read', 'invoices.update',
      'gst.read', 'gst.reconcile', 'gst.irn.generate', 'gst.ewaybill.generate', 'gst.export',
      'accounting.read', 'accounting.create', 'accounting.update', 'accounting.reconcile',
      'reports.read', 'reports.export',
      'purchases.read',
      'suppliers.read',
      'expenses.read',
      'ledger.read', 'ledger.update',
      'credit_notes.read',
      'debit_notes.read'
    ],
    [TenantRole.GUEST]: [
      'customers.read',
      'items.read',
      'invoices.read',
      'reports.read',
      'purchases.read',
      'suppliers.read',
      'expenses.read',
      'ledger.read',
      'credit_notes.read',
      'debit_notes.read',
      'accounting.read'
    ]
  };

  // 5. Validation Check
  if (roleMatrices[TenantRole.ADMIN].length !== 50) throw new Error('ADMIN missing permissions');
  if (roleMatrices[TenantRole.USER].length !== 27) throw new Error(`USER length mismatch: ${roleMatrices[TenantRole.USER].length} != 27`);
  if (roleMatrices[TenantRole.CA].length !== 22) throw new Error(`CA length mismatch: ${roleMatrices[TenantRole.CA].length} != 22`);
  if (roleMatrices[TenantRole.GUEST].length !== 11) throw new Error(`GUEST length mismatch: ${roleMatrices[TenantRole.GUEST].length} != 11`);

  // 6. Insert Role Permissions
  let totalRolePerms = 0;
  for (const [role, perms] of Object.entries(roleMatrices)) {
    for (const relativeName of perms) {
      const permissionId = permissionIdMap[relativeName];
      if (!permissionId) {
        throw new Error(`SEED FAILED: Role ${role} referenced unknown permission ${relativeName}`);
      }
      
      await prisma.rolePermission.upsert({
        where: {
          role_permissionId: {
            role,
            permissionId
          }
        },
        update: {},
        create: {
          role,
          permissionId
        }
      });
      totalRolePerms++;
    }
  }

  console.log(`✅ Seeded ${catalog.length} VMBILLX Permissions.`);
  console.log(`✅ Seeded ${totalRolePerms} RolePermission mappings.`);
}
