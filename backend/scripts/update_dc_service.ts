import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/invoices/delivery-challan.service.ts');
let text = fs.readFileSync(file, 'utf-8');

if (!text.includes('updateLogistics')) {
  const newMethods = `
  async updateLogistics(
    tx: any,
    challanId: string,
    tenantId: string,
    data: {
      transporterName?: string;
      transporterId?: string;
      transportMode?: string;
      vehicleNo?: string;
      vehicleType?: string;
      distance?: number;
      ewayBillNo?: string;
    }
  ) {
    return await tx.deliveryChallan.update({
      where: { id: challanId, tenantId },
      data: {
        transporterName: data.transporterName,
        transporterId: data.transporterId,
        transportMode: data.transportMode,
        vehicleNo: data.vehicleNo,
        vehicleType: data.vehicleType,
        distance: data.distance,
        ewayBillNo: data.ewayBillNo,
        ...(data.ewayBillNo ? { ewayBillDate: new Date() } : {})
      }
    });
  }

  async generateEwayBillPayload(tenantId: string, challanId: string) {
    const challan = await this.prisma.deliveryChallan.findUnique({
      where: { id: challanId, tenantId },
      include: {
        invoice: { include: { items: true, eInvoiceMeta: true } },
        customer: true,
        godown: true,
        items: true
      }
    });

    if (!challan) throw new BadRequestException('Delivery Challan not found');
    if (!challan.invoice) throw new BadRequestException('Challan is not linked to an invoice');

    const invoice = challan.invoice;
    const godown = challan.godown;
    const customer = challan.customer;

    // Calculate total value based strictly on the quantities dispatched in this Challan
    let totalTaxableValue = 0;
    let cgstValue = 0;
    let sgstValue = 0;
    let igstValue = 0;
    let cessValue = 0;

    for (const dcItem of challan.items) {
      const invItem = invoice.items.find(i => i.itemId === dcItem.itemId);
      if (invItem) {
        // Proportionate values based on dispatched qty
        const ratio = Number(dcItem.quantity) / Number(invItem.qty || 1);
        totalTaxableValue += Number(invItem.taxableValue || 0) * ratio;
        cgstValue += Number(invItem.cgstAmount || 0) * ratio;
        sgstValue += Number(invItem.sgstAmount || 0) * ratio;
        igstValue += Number(invItem.igstAmount || 0) * ratio;
        cessValue += Number(invItem.cessAmount || 0) * ratio;
      }
    }

    const totalInvoiceValue = totalTaxableValue + cgstValue + sgstValue + igstValue + cessValue;

    // NIC E-Way Bill JSON Schema mapping
    return {
      supplyType: "O", // Outward
      subSupplyType: "1", // Supply
      documentType: "INV", // Tax Invoice
      documentNo: invoice.invoiceNo,
      documentDate: invoice.date.toISOString().split('T')[0].split('-').reverse().join('/'), // DD/MM/YYYY
      fromGstin: godown.gstin || invoice.tenantId, // Should use the Godown's GSTIN
      fromTrdName: godown.name,
      fromAddr1: godown.address,
      fromPlace: godown.city,
      fromPincode: parseInt(godown.pincode || "0", 10),
      fromStateCode: godown.stateCode ? parseInt(godown.stateCode, 10) : 0,
      toGstin: customer.gstin || "URP",
      toTrdName: customer.displayName,
      toAddr1: customer.billingAddress,
      toPlace: customer.billingCity,
      toPincode: parseInt(customer.billingPincode || "0", 10),
      toStateCode: customer.billingStateCode ? parseInt(customer.billingStateCode, 10) : 0,
      totalValue: Math.round(totalTaxableValue * 100) / 100,
      cgstValue: Math.round(cgstValue * 100) / 100,
      sgstValue: Math.round(sgstValue * 100) / 100,
      igstValue: Math.round(igstValue * 100) / 100,
      cessValue: Math.round(cessValue * 100) / 100,
      totInvValue: Math.round(totalInvoiceValue * 100) / 100,
      transporterId: challan.transporterId || "",
      transporterName: challan.transporterName || "",
      transDistance: challan.distance || 0,
      transDocNo: "", // Transport Document Number (LR No)
      transDocDate: "",
      vehicleNo: challan.vehicleNo || "",
      vehicleType: challan.vehicleType || "R", // R = Regular, O = ODC
      itemList: challan.items.map(dcItem => {
        const invItem = invoice.items.find(i => i.itemId === dcItem.itemId);
        return {
          productName: invItem?.name || "Item",
          hsnCode: parseInt(invItem?.hsnCode || "0", 10),
          quantity: Number(dcItem.quantity),
          qtyUnit: invItem?.uqc || "NOS",
          taxableAmount: Math.round((Number(invItem?.taxableValue || 0) * (Number(dcItem.quantity) / Number(invItem?.qty || 1))) * 100) / 100,
          cgstRate: Number(invItem?.cgstRate || 0),
          sgstRate: Number(invItem?.sgstRate || 0),
          igstRate: Number(invItem?.igstRate || 0),
          cessRate: Number(invItem?.cessRate || 0)
        };
      })
    };
  }
}
`;
  text = text.replace(/}\s*$/, newMethods);
  fs.writeFileSync(file, text);
}
