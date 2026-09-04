import { Injectable, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../../core/prisma/prisma.service';
import { BranchInventoryService } from '../branch-inventory/branch-inventory.service';
import { InventoryTxnType } from '@prisma/client';

export interface DcItemParams {
  itemId: string;
  quantity: number;
  batchNo?: string;
}

export interface CreateDcParams {
  tenantId: string;
  customerId: string;
  invoiceId?: string;
  godownId: string;
  date: Date;
  notes?: string;
  items: DcItemParams[];
}

@Injectable()
export class DeliveryChallanService {
  constructor(
    private prisma: PrismaService,
    private branchInventoryService: BranchInventoryService,
  ) {}

  async autoCreateFromInvoice(
    tx: any,
    tenantId: string,
    invoiceId: string,
    customerId: string,
    invoiceBranchId: string,
    date: Date,
    items: any[],
  ) {
    const godownId = await this.branchInventoryService.resolveGodownIdForBranch(
      invoiceBranchId,
      tx,
    );

    const dcItems: DcItemParams[] = items
      .map((i) => ({
        itemId: i.itemId || i.linkedItemId,
        quantity: Number(i.qty) || 0,
        batchNo: i.batchNo || null,
      }))
      .filter((i) => i.itemId && i.quantity > 0 && i.itemId !== 'MANUAL');

    if (dcItems.length === 0) return null;

    const challan = await tx.deliveryChallan.create({
      data: {
        tenantId,
        invoiceId,
        customerId,
        godownId,
        status: 'DISPATCHED',
        date,
        items: {
          create: dcItems.map((i) => ({
            itemId: i.itemId,
            quantity: i.quantity,
            batchNo: i.batchNo,
          })),
        },
      },
      include: { items: true },
    });

    await this.branchInventoryService.applyRequirementMovement(tx, {
      tenantId,
      branchId: invoiceBranchId,
      requirements: dcItems,
      direction: 'OUT',
      txnType: InventoryTxnType.DELIVERY_CHALLAN,
      referenceType: 'DELIVERY_CHALLAN',
      referenceId: challan.id,
      allowNegative: true,
    });

    return challan;
  }

  async revertChallanForInvoice(
    tx: any,
    tenantId: string,
    invoiceId: string,
    invoiceBranchId: string,
  ) {
    const challans = await tx.deliveryChallan.findMany({
      where: { tenantId, invoiceId },
      include: { items: true },
    });

    for (const challan of challans) {
      if (challan.status === 'DISPATCHED' || challan.status === 'DELIVERED') {
        const mappedItems = challan.items.map((i) => ({
          itemId: i.itemId,
          quantity: Number(i.quantity) || 0,
          batchNo: i.batchNo,
        }));

        await this.branchInventoryService.applyRequirementMovement(tx, {
          tenantId,
          branchId: invoiceBranchId,
          requirements: mappedItems,
          direction: 'IN',
          txnType: InventoryTxnType.DELIVERY_CHALLAN,
          referenceType: 'DELIVERY_CHALLAN_REVERSAL',
          referenceId: challan.id,
          allowNegative: true,
        });
      }

      await tx.deliveryChallan.delete({
        where: { id: challan.id },
      });
    }
  }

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
    },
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
        ...(data.ewayBillNo ? { ewayBillDate: new Date() } : {}),
      },
    });
  }

  async generateEwayBillPayload(tenantId: string, challanId: string) {
    const challan = await this.prisma.deliveryChallan.findFirst({
      where: { id: challanId, tenantId },
      include: {
        invoice: { include: { items: true, einvoiceMeta: true } },
        customer: true,
        godown: { include: { Address: true, GstRegistration: true } },
        items: true,
      },
    });

    if (!challan) throw new BadRequestException('Delivery Challan not found');
    if (!challan.invoice)
      throw new BadRequestException('Challan is not linked to an invoice');

    const invoice = challan.invoice;
    const godown = challan.godown;
    const customer = challan.customer;
    const gAddr = godown.Address?.[0];

    let totalTaxableValue = 0;
    let cgstValue = 0;
    let sgstValue = 0;
    let igstValue = 0;
    let cessValue = 0;

    for (const dcItem of challan.items) {
      const invItem = invoice.items.find((i) => i.itemId === dcItem.itemId);
      if (invItem) {
        const ratio = Number(dcItem.quantity) / Number(invItem.quantity || 1);
        const taxable =
          (Number(invItem.total) -
            Number(invItem.cgst) -
            Number(invItem.sgst) -
            Number(invItem.igst)) *
          ratio;
        totalTaxableValue += taxable;
        cgstValue += Number(invItem.cgst || 0) * ratio;
        sgstValue += Number(invItem.sgst || 0) * ratio;
        igstValue += Number(invItem.igst || 0) * ratio;
      }
    }

    const totalInvoiceValue =
      totalTaxableValue + cgstValue + sgstValue + igstValue + cessValue;

    return {
      supplyType: 'O',
      subSupplyType: '1',
      documentType: 'INV',
      documentNo: invoice.number, // In Invoice schema, it's 'number' not 'invoiceNo'
      documentDate: invoice.date
        .toISOString()
        .split('T')[0]
        .split('-')
        .reverse()
        .join('/'),
      fromGstin: godown.GstRegistration?.gstin || 'URP',
      fromTrdName: godown.name,
      fromAddr1: gAddr?.addressLine1 || '',
      fromPlace: gAddr?.city || '',
      fromPincode: parseInt(gAddr?.pincode || '0', 10),
      fromStateCode: gAddr?.state ? parseInt(gAddr.state, 10) : 0,
      toGstin: customer.gstin || 'URP',
      toTrdName: customer.name,
      toAddr1: customer.billing || '',
      toPlace: customer.stateName || '', // fallback city
      toPincode: 0, // Fallback since customer doesn't have pincode extracted
      toStateCode: customer.stateCode ? parseInt(customer.stateCode, 10) : 0,
      totalValue: Math.round(totalTaxableValue * 100) / 100,
      cgstValue: Math.round(cgstValue * 100) / 100,
      sgstValue: Math.round(sgstValue * 100) / 100,
      igstValue: Math.round(igstValue * 100) / 100,
      cessValue: Math.round(cessValue * 100) / 100,
      totInvValue: Math.round(totalInvoiceValue * 100) / 100,
      transporterId: challan.transporterId || '',
      transporterName: challan.transporterName || '',
      transDistance: challan.distance || 0,
      transDocNo: '',
      transDocDate: '',
      vehicleNo: challan.vehicleNo || '',
      vehicleType: challan.vehicleType || 'R',
      itemList: challan.items.map((dcItem) => {
        const invItem = invoice.items.find((i) => i.itemId === dcItem.itemId);
        const taxable = invItem
          ? (Number(invItem.total) -
              Number(invItem.cgst) -
              Number(invItem.sgst) -
              Number(invItem.igst)) *
            (Number(dcItem.quantity) / Number(invItem.quantity || 1))
          : 0;
        return {
          productName: invItem?.description || 'Item',
          hsnCode: parseInt(invItem?.hsnCode || '0', 10),
          quantity: Number(dcItem.quantity),
          qtyUnit: invItem?.unit || 'NOS',
          taxableAmount: Math.round(taxable * 100) / 100,
          cgstRate:
            Number(invItem?.cgst) > 0 ? Number(invItem?.taxRate || 0) / 2 : 0,
          sgstRate:
            Number(invItem?.sgst) > 0 ? Number(invItem?.taxRate || 0) / 2 : 0,
          igstRate:
            Number(invItem?.igst) > 0 ? Number(invItem?.taxRate || 0) : 0,
          cessRate: 0,
        };
      }),
    };
  }
}
