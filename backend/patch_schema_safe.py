import re

with open("prisma/schema.prisma", "r") as f:
    schema = f.read()

# Append FileAsset model if missing
file_asset_model = """
model FileAsset {
  id       String @id @default(uuid())
  tenantId String
  product  String // e.g., 'BILLX'
  category String // e.g., 'PURCHASE_INVOICE'

  // Physical location & Integrity
  objectKey       String  @unique
  storageProvider String  @default("S3")
  storageClass    String  @default("STANDARD")
  checksumSha256  String? // Integrity verification

  // Logical Metadata
  originalFilename String
  mimeType         String
  sizeBytes        Int

  // Hierarchy
  isOriginal     Boolean     @default(true)
  derivativeType String? // e.g., 'THUMBNAIL_WEBP'
  sourceFileId   String?
  sourceFile     FileAsset?  @relation("AssetDerivatives", fields: [sourceFileId], references: [id])
  derivatives    FileAsset[] @relation("AssetDerivatives")

  // State
  createdAt DateTime  @default(now())
  deletedAt DateTime? // Logical soft-delete

  @@index([tenantId, product, category])
  
  invoiceAttachments InvoiceAttachment[]
  purchases          Purchase[]       @relation("PurchaseAttachment")
  expenses           Expense[]        @relation("ExpenseAttachment")
  salesExecutives    SalesExecutive[] @relation("SalesExecutiveProfileImage")
  tenants            Tenant[]         @relation("TenantProfileImage")
  importLogs         ImportLog[]      @relation("ImportLogFileAsset")
}
"""
if "model FileAsset {" not in schema:
    schema += file_asset_model

# 1. InvoiceAttachment model
invoice_attachment = """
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
"""
if "model InvoiceAttachment {" not in schema:
    schema += invoice_attachment

# Helper to add fields inside a model
def add_to_model(model_name, field_name, field_str, schema_str):
    start_idx = schema_str.find(f"model {model_name} {{")
    if start_idx == -1: return schema_str
    
    end_idx = schema_str.find("}", start_idx)
    if end_idx == -1: return schema_str
    
    model_content = schema_str[start_idx:end_idx]
    if field_name in model_content:
        return schema_str
    
    # Insert right before the last closing brace
    return schema_str[:end_idx] + f"  {field_str}\n" + schema_str[end_idx:]

schema = add_to_model("Invoice", "attachments", "attachments         InvoiceAttachment[]", schema)
schema = add_to_model("Purchase", "attachmentAssetId", "attachmentAssetId String?\n  attachmentAsset   FileAsset? @relation(\"PurchaseAttachment\", fields: [attachmentAssetId], references: [id])", schema)
schema = add_to_model("Expense", "attachmentAssetId", "attachmentAssetId String?\n  attachmentAsset   FileAsset? @relation(\"ExpenseAttachment\", fields: [attachmentAssetId], references: [id])", schema)
schema = add_to_model("SalesExecutive", "profileImageAssetId", "profileImageAssetId String?\n  profileImageAsset   FileAsset? @relation(\"SalesExecutiveProfileImage\", fields: [profileImageAssetId], references: [id])", schema)
schema = add_to_model("Tenant", "profileImageAssetId", "profileImageAssetId String?\n  profileImageAsset   FileAsset? @relation(\"TenantProfileImage\", fields: [profileImageAssetId], references: [id])", schema)
schema = add_to_model("ImportLog", "fileAssetId", "fileAssetId String?\n  fileAsset   FileAsset? @relation(\"ImportLogFileAsset\", fields: [fileAssetId], references: [id])", schema)

with open("prisma/schema.prisma", "w") as f:
    f.write(schema)
