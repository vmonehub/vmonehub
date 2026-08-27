import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/invoices/delivery-challan.service.ts');
let text = fs.readFileSync(file, 'utf-8');

const targetMethod = text.substring(text.indexOf('  async generateEwayBillPayload'), text.lastIndexOf('}') + 1);

const newMethod = `  async generateEwayBillPayload(tenantId: string, challanId: string) {
    const challan = await this.prisma.deliveryChallan.findFirst({
      where: { id: challanId, tenantId },
      include: {
        invoice: { include: { items: true, einvoiceMeta: true } },
        customer: true,
        godown: { include: { addresses: true, gstRegistration: true } },
        items: true
      }
    });

    if (!challan) throw new BadRequestException('Delivery Challan not found');
    if (!challan.invoice) throw new BadRequestException('Challan is not linked to an invoice');

    const invoice = challan.invoice;
    const godown = challan.godown;
    const customer = challan.customer;
    const gAddr = godown.addresses?.[0];

    let totalTaxableValue = 0;
    let cgstValue = 0;
    let sgstValue = 0;
    let igstValue = 0;
    let cessValue = 0;

    for (const dcItem of challan.items) {
      const invItem = invoice.items.find(i => i.itemId === dcItem.itemId);
      if (invItem) {
        const ratio = Number(dcItem.quantity) / Number(invItem.quantity || 1);
        const taxable = (Number(invItem.total) - Number(invItem.cgst) - Number(invItem.sgst) - Number(invItem.igst)) * ratio;
        totalTaxableValue += taxable;
        cgstValue += Number(invItem.cgst || 0) * ratio;
        sgstValue += Number(invItem.sgst || 0) * ratio;
        igstValue += Number(invItem.igst || 0) * ratio;
      }
    }

    const totalInvoiceValue = totalTaxableValue + cgstValue + sgstValue + igstValue + cessValue;

    return {
      supplyType: "O",
      subSupplyType: "1",
      documentType: "INV",
      documentNo: invoice.number, // In Invoice schema, it's 'number' not 'invoiceNo'
      documentDate: invoice.date.toISOString().split('T')[0].split('-').reverse().join('/'),
      fromGstin: godown.gstRegistration?.gstin || "URP",
      fromTrdName: godown.name,
      fromAddr1: gAddr?.addressLine1 || "",
      fromPlace: gAddr?.city || "",
      fromPincode: parseInt(gAddr?.pincode || "0", 10),
      fromStateCode: gAddr?.stateCode ? parseInt(gAddr.stateCode, 10) : 0,
      toGstin: customer.gstin || "URP",
      toTrdName: customer.name,
      toAddr1: customer.billing || "",
      toPlace: customer.stateName || "", // fallback city
      toPincode: 0, // Fallback since customer doesn't have pincode extracted
      toStateCode: customer.stateCode ? parseInt(customer.stateCode, 10) : 0,
      totalValue: Math.round(totalTaxableValue * 100) / 100,
      cgstValue: Math.round(cgstValue * 100) / 100,
      sgstValue: Math.round(sgstValue * 100) / 100,
      igstValue: Math.round(igstValue * 100) / 100,
      cessValue: Math.round(cessValue * 100) / 100,
      totInvValue: Math.round(totalInvoiceValue * 100) / 100,
      transporterId: challan.transporterId || "",
      transporterName: challan.transporterName || "",
      transDistance: challan.distance || 0,
      transDocNo: "",
      transDocDate: "",
      vehicleNo: challan.vehicleNo || "",
      vehicleType: challan.vehicleType || "R",
      itemList: challan.items.map(dcItem => {
        const invItem = invoice.items.find(i => i.itemId === dcItem.itemId);
        const taxable = invItem ? (Number(invItem.total) - Number(invItem.cgst) - Number(invItem.sgst) - Number(invItem.igst)) * (Number(dcItem.quantity) / Number(invItem.quantity || 1)) : 0;
        return {
          productName: invItem?.description || "Item",
          hsnCode: parseInt(invItem?.hsnCode || "0", 10),
          quantity: Number(dcItem.quantity),
          qtyUnit: invItem?.unit || "NOS",
          taxableAmount: Math.round(taxable * 100) / 100,
          cgstRate: Number(invItem?.cgst) > 0 ? Number(invItem?.taxRate || 0) / 2 : 0,
          sgstRate: Number(invItem?.sgst) > 0 ? Number(invItem?.taxRate || 0) / 2 : 0,
          igstRate: Number(invItem?.igst) > 0 ? Number(invItem?.taxRate || 0) : 0,
          cessRate: 0
        };
      })
    };
  }
}`;

text = text.replace(targetMethod, newMethod);
fs.writeFileSync(file, text);
