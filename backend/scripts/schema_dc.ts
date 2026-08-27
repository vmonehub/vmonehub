import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../prisma/schema.prisma');
let text = fs.readFileSync(file, 'utf-8');

// 1. Add InventoryTxnType.DELIVERY_CHALLAN
if (!text.includes('  DELIVERY_CHALLAN')) {
  text = text.replace(
    /enum InventoryTxnType \{/,
    'enum InventoryTxnType {\n  DELIVERY_CHALLAN'
  );
}

// 2. Add DeliveryChallan Models
if (!text.includes('model DeliveryChallan {')) {
  const models = `
enum DcStatus {
  DRAFT
  DISPATCHED
  DELIVERED
}

model DeliveryChallan {
  id          String                 @id @default(uuid())
  tenantId    String
  invoiceId   String?
  customerId  String
  godownId    String
  status      DcStatus               @default(DRAFT)
  date        DateTime
  notes       String?
  createdAt   DateTime               @default(now())
  updatedAt   DateTime               @updatedAt

  tenant      Tenant                 @relation(fields: [tenantId], references: [id], onDelete: Cascade)
  invoice     Invoice?               @relation(fields: [invoiceId], references: [id], onDelete: SetNull)
  customer    Customer               @relation(fields: [customerId], references: [id], onDelete: Restrict)
  godown      Godown                 @relation(fields: [godownId], references: [id], onDelete: Restrict)
  items       DeliveryChallanItem[]
}

model DeliveryChallanItem {
  id         String          @id @default(uuid())
  challanId  String
  itemId     String
  batchNo    String?
  quantity   Decimal         @db.Decimal(14, 2)

  challan    DeliveryChallan @relation(fields: [challanId], references: [id], onDelete: Cascade)
  item       Item            @relation(fields: [itemId], references: [id], onDelete: Restrict)
}
`;
  text = text.replace(/model Invoice \{/, models + '\nmodel Invoice {');
}

// 3. Add to Tenant relations
if (!text.includes('deliveryChallans DeliveryChallan[]')) {
  text = text.replace(
    /invoices                Invoice\[\]/,
    'invoices                Invoice[]\n  deliveryChallans DeliveryChallan[]'
  );
}

// 4. Add to Customer relations
if (!text.includes('deliveryChallans DeliveryChallan[]')) {
  text = text.replace(
    /invoices         Invoice\[\]/,
    'invoices         Invoice[]\n  deliveryChallans DeliveryChallan[]'
  );
}

// 5. Add to Invoice relations
if (!text.includes('deliveryChallans     DeliveryChallan[]')) {
  text = text.replace(
    /items                 InvoiceItem\[\]/,
    'items                 InvoiceItem[]\n  deliveryChallans     DeliveryChallan[]'
  );
}

// 6. Add to Godown relations
if (!text.includes('deliveryChallans DeliveryChallan[]')) {
  text = text.replace(
    /goodsReceiptNotes GoodsReceiptNote\[\]/,
    'goodsReceiptNotes GoodsReceiptNote[]\n  deliveryChallans DeliveryChallan[]'
  );
}

// 7. Add to Item relations
if (!text.includes('deliveryChallanItems DeliveryChallanItem[]')) {
  text = text.replace(
    /invoiceItems           InvoiceItem\[\]/,
    'invoiceItems           InvoiceItem[]\n  deliveryChallanItems DeliveryChallanItem[]'
  );
}

fs.writeFileSync(file, text);
