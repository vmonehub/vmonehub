const fs = require('fs');
let schema = fs.readFileSync('prisma/schema.prisma', 'utf-8');

// 1. InvoiceAttachment model
const invoiceAttachmentModel = `

model InvoiceAttachment {
  id        String   @id @default(uuid())
  invoiceId String
  assetId   String
  createdAt DateTime @default(now())

  invoice   Invoice   @relation(fields: [invoiceId], references: [id], onDelete: Cascade)
  asset     FileAsset @relation(fields: [assetId], references: [id])
  
  @@unique([invoiceId, assetId])
  @@index([invoiceId])
}
`;
if (!schema.includes('model InvoiceAttachment')) {
  schema += invoiceAttachmentModel;
}

// 2. Add Invoice.attachments
if (!schema.includes('attachments         InvoiceAttachment[]')) {
  schema = schema.replace(
    /(model Invoice \{[\s\S]*?)(@@index)/,
    `$1  attachments         InvoiceAttachment[]\n\n  $2`
  );
}

// 3. Purchase
if (!schema.includes('attachmentAssetId String?')) {
  schema = schema.replace(
    /(model Purchase \{[\s\S]*?attachmentUrl         String\?[\s\S]*?)(@@index)/,
    `$1  attachmentAssetId String?\n  attachmentAsset   FileAsset? @relation("PurchaseAttachment", fields: [attachmentAssetId], references: [id])\n\n  $2`
  );
}

// 4. Expense
if (!schema.includes('attachmentAssetId String?')) {
  schema = schema.replace(
    /(model Expense \{[\s\S]*?attachmentUrl String\?[\s\S]*?)(@@index)/,
    `$1  attachmentAssetId String?\n  attachmentAsset   FileAsset? @relation("ExpenseAttachment", fields: [attachmentAssetId], references: [id])\n\n  $2`
  );
}

// 5. SalesExecutive
if (!schema.includes('profileImageAssetId String?')) {
  schema = schema.replace(
    /(model SalesExecutive \{[\s\S]*?profileImage          String\?[\s\S]*?)(@@index)/,
    `$1  profileImageAssetId String?\n  profileImageAsset   FileAsset? @relation("SalesExecutiveProfileImage", fields: [profileImageAssetId], references: [id])\n\n  $2`
  );
}

// 6. Tenant (Tenant model doesn't have an index at the end, it ends with })
if (!schema.includes('profileImageAssetId String?')) {
  schema = schema.replace(
    /(model Tenant \{[\s\S]*?)(})/,
    `$1  profileImageAssetId String?\n  profileImageAsset   FileAsset? @relation("TenantProfileImage", fields: [profileImageAssetId], references: [id])\n\n$2`
  );
}

// 7. ImportLog
if (!schema.includes('fileAssetId String?')) {
  schema = schema.replace(
    /(model ImportLog \{[\s\S]*?filePath      String\?[\s\S]*?)(@@index)/,
    `$1  fileAssetId String?\n  fileAsset   FileAsset? @relation("ImportLogFileAsset", fields: [fileAssetId], references: [id])\n\n  $2`
  );
}

// Add inverse relations to FileAsset
const fileAssetRelations = `
  invoiceAttachments InvoiceAttachment[]
  purchases          Purchase[]       @relation("PurchaseAttachment")
  expenses           Expense[]        @relation("ExpenseAttachment")
  salesExecutives    SalesExecutive[] @relation("SalesExecutiveProfileImage")
  tenants            Tenant[]         @relation("TenantProfileImage")
  importLogs         ImportLog[]      @relation("ImportLogFileAsset")
`;
if (!schema.includes('invoiceAttachments InvoiceAttachment[]')) {
  schema = schema.replace(
    /(model FileAsset \{[\s\S]*?)(@@index)/,
    `$1${fileAssetRelations}\n  $2`
  );
}

fs.writeFileSync('prisma/schema.prisma', schema);
