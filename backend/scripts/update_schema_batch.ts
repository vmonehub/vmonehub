import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../prisma/schema.prisma');
let text = fs.readFileSync(file, 'utf-8');

// 1. Add GodownBatchBalance model
if (!text.includes('model GodownBatchBalance')) {
  const modelDefinition = `
model GodownBatchBalance {
  id        String   @id @default(cuid())
  tenantId  String
  godownId  String
  itemId    String
  batchNo   String
  expiryDate DateTime?
  quantity  Int      @default(0)

  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  tenant    Tenant   @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  godown    Godown   @relation(fields: [godownId], references: [id], onDelete: Restrict)
  item      Item     @relation(fields: [itemId], references: [id], onDelete: Restrict)

  @@unique([godownId, itemId, batchNo])
  @@index([tenantId])
  @@index([godownId, itemId])
}
`;
  // Add it before StockLedger
  text = text.replace(/model StockLedger \{/, modelDefinition + '\nmodel StockLedger {');
}

// 2. Add batch tracking to StockLedger
if (!text.includes('batchNo   String?')) {
  text = text.replace(
    /Godown\?  @relation\("LedgerGodown", fields: \[godownId\], references: \[id\]\)/,
    'Godown?  @relation("LedgerGodown", fields: [godownId], references: [id])\n  batchNo   String?\n  expiryDate DateTime?'
  );
}

// 3. Add to Tenant relations
if (!text.includes('godownBatchBalances GodownBatchBalance[]')) {
  text = text.replace(
    /godownInventoryBalances GodownInventoryBalance\[\]/,
    'godownInventoryBalances GodownInventoryBalance[]\n  godownBatchBalances GodownBatchBalance[]'
  );
}

// 4. Add to Godown relations
if (!text.includes('batchBalances GodownBatchBalance[]')) {
  text = text.replace(
    /inventoryBalances GodownInventoryBalance\[\]/,
    'inventoryBalances GodownInventoryBalance[]\n  batchBalances GodownBatchBalance[]'
  );
}

// 5. Add to Item relations
if (!text.includes('godownBatchBalances GodownBatchBalance[]')) {
  text = text.replace(
    /godownInventoryBalances GodownInventoryBalance\[\]/,
    'godownInventoryBalances GodownInventoryBalance[]\n  godownBatchBalances GodownBatchBalance[]'
  );
}

fs.writeFileSync(file, text);
