import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../prisma/schema.prisma');
let text = fs.readFileSync(file, 'utf-8');

// 1. Add InventoryTxnType.GRN
if (!text.includes('  GRN')) {
  text = text.replace(
    /enum InventoryTxnType \{/,
    'enum InventoryTxnType {\n  GRN'
  );
}

// 2. Add GoodsReceiptNote Models
if (!text.includes('model GoodsReceiptNote {')) {
  const models = `
enum GrnStatus {
  DRAFT
  RECEIVED
}

model GoodsReceiptNote {
  id          String                 @id @default(uuid())
  tenantId    String
  purchaseId  String?
  supplierId  String
  godownId    String
  status      GrnStatus              @default(DRAFT)
  date        DateTime
  notes       String?
  createdAt   DateTime               @default(now())
  updatedAt   DateTime               @updatedAt

  tenant      Tenant                 @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  purchase    Purchase?              @relation(fields: [purchaseId], references: [id], onDelete: SetNull)
  supplier    Supplier               @relation(fields: [supplierId], references: [id], onDelete: Restrict)
  godown      Godown                 @relation(fields: [godownId], references: [id], onDelete: Restrict)
  items       GoodsReceiptNoteItem[]
}

model GoodsReceiptNoteItem {
  id         String           @id @default(uuid())
  grnId      String
  itemId     String
  batchNo    String?
  expiryDate DateTime?
  quantity   Decimal          @db.Decimal(14, 2)

  grn        GoodsReceiptNote @relation(fields: [grnId], references: [id], onDelete: Cascade)
  item       Item             @relation(fields: [itemId], references: [id], onDelete: Restrict)
}
`;
  text = text.replace(/model Purchase \{/, models + '\nmodel Purchase {');
}

// 3. Add to Tenant relations
if (!text.includes('goodsReceiptNotes GoodsReceiptNote[]')) {
  text = text.replace(
    /purchases               Purchase\[\]/,
    'purchases               Purchase[]\n  goodsReceiptNotes GoodsReceiptNote[]'
  );
}

// 4. Add to Supplier relations
if (!text.includes('goodsReceiptNotes GoodsReceiptNote[]')) {
  text = text.replace(
    /purchases Purchase\[\]/,
    'purchases Purchase[]\n  goodsReceiptNotes GoodsReceiptNote[]'
  );
}

// 5. Add to Purchase relations
if (!text.includes('goodsReceiptNotes GoodsReceiptNote[]')) {
  text = text.replace(
    /items                 PurchaseItem\[\]/,
    'items                 PurchaseItem[]\n  goodsReceiptNotes     GoodsReceiptNote[]'
  );
}

// 6. Add to Godown relations
if (!text.includes('goodsReceiptNotes GoodsReceiptNote[]')) {
  text = text.replace(
    /batchBalances GodownBatchBalance\[\]/,
    'batchBalances GodownBatchBalance[]\n  goodsReceiptNotes GoodsReceiptNote[]'
  );
}

// 7. Add to Item relations
if (!text.includes('goodsReceiptNoteItems GoodsReceiptNoteItem[]')) {
  text = text.replace(
    /purchaseItems          PurchaseItem\[\]/,
    'purchaseItems          PurchaseItem[]\n  goodsReceiptNoteItems GoodsReceiptNoteItem[]'
  );
}

fs.writeFileSync(file, text);
