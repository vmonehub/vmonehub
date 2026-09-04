import { Injectable, BadRequestException } from '@nestjs/common';
import { CreditNoteStatus, DebitNoteStatus } from '@prisma/client';
import { PrismaService } from '../../../core/prisma/prisma.service';

/**
 * GSTR-1 JSON Payload Generator
 *
 * Generates the exact JSON schema required by the Government's
 * Offline GSTR-1 Tool as per GST Council specifications.
 *
 * Sections implemented:
 *  - B2B  : Invoices to registered businesses
 *  - B2CL : B2C inter-state invoices > Rs.2.5 lakh
 *  - B2CS : All other B2C invoices
 *  - CDNR : Credit/Debit Notes to registered buyers
 *  - HSN  : HSN-wise summary of outward supplies
 *  - DOC  : Document count summary
 */
@Injectable()
export class Gstr1Service {
  constructor(private prisma: PrismaService) {}

  private round2(n: number): number {
    if (!Number.isFinite(n)) return 0;
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  private formatDate(d: Date | string | null | undefined): string {
    if (!d) return '';
    const date = d instanceof Date ? d : new Date(d);
    if (isNaN(date.getTime())) return '';
    const dd = String(date.getDate()).padStart(2, '0');
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    const yyyy = date.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  private isInterState(
    supplierStateCode: string | null,
    placeOfSupply: string | null,
  ): boolean {
    if (!supplierStateCode || !placeOfSupply) return false;
    const pos = String(placeOfSupply).trim().toUpperCase();
    const ssc = String(supplierStateCode).trim().toUpperCase();
    if (pos.length <= 3) return pos !== ssc;
    return !pos.includes(ssc);
  }

  async generateGstr1Json(
    tenantId: string,
    month: number,
    year: number,
  ): Promise<object> {
    if (!month || month < 1 || month > 12)
      throw new BadRequestException('Month must be between 1 and 12.');
    if (!year || year < 2017 || year > 2100)
      throw new BadRequestException('Invalid year.');

    const startDate = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const endDate = new Date(year, month, 0, 23, 59, 59, 999);

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { name: true, gstin: true, stateCode: true },
    });

    let gstReg: {
      gstin: string | null;
      stateCode: string | null;
      legalName: string;
    } | null = null;
    try {
      gstReg = await this.prisma.gstRegistration.findFirst({
        where: { tenantId },
        select: { gstin: true, stateCode: true, legalName: true },
      });
    } catch (_) {}

    const sellerGstin = gstReg?.gstin || tenant?.gstin || '';
    const sellerStateCode = gstReg?.stateCode || tenant?.stateCode || '';
    const fp = `${String(month).padStart(2, '0')}${year}`;

    const invoices = await this.prisma.invoice.findMany({
      where: {
        tenantId,
        date: { gte: startDate, lte: endDate },
        status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] },
        taxMode: 'GST',
      },
      include: {
        customer: { select: { name: true, gstin: true } },
        items: {
          select: {
            hsnCode: true,
            description: true,
            quantity: true,
            unitPrice: true,
            total: true,
            cgst: true,
            sgst: true,
            igst: true,
            unit: true,
          },
        },
      },
      orderBy: { date: 'asc' },
    });

    // Credit Notes: status ISSUED or SETTLED (not CANCELLED)
    const creditNotes = await this.prisma.creditNote.findMany({
      where: {
        tenantId,
        date: { gte: startDate, lte: endDate },
        status: { in: [CreditNoteStatus.ISSUED, CreditNoteStatus.SETTLED] },
      },
      include: {
        customer: { select: { name: true, gstin: true } },
      },
    });

    // Debit Notes: status ISSUED or SETTLED (not CANCELLED)
    const debitNotes = await this.prisma.debitNote.findMany({
      where: {
        tenantId,
        date: { gte: startDate, lte: endDate },
        status: { in: [DebitNoteStatus.ISSUED, DebitNoteStatus.SETTLED] },
        customerId: { not: null }, // Only sales debit notes
      },
      include: {
        customer: { select: { name: true, gstin: true } },
      },
    });

    // ─── B2B ─────────────────────────────────────────────────────────────────
    const b2bInvoices = invoices.filter(
      (inv) =>
        inv.customer?.gstin && String(inv.customer.gstin).trim().length === 15,
    );
    const b2bByGstin = new Map<string, typeof b2bInvoices>();
    for (const inv of b2bInvoices) {
      const ctin = String(inv.customer!.gstin!).trim().toUpperCase();
      if (!b2bByGstin.has(ctin)) b2bByGstin.set(ctin, []);
      b2bByGstin.get(ctin)!.push(inv);
    }

    const b2b = Array.from(b2bByGstin.entries()).map(([ctin, invList]) => ({
      ctin,
      inv: invList.map((inv) => {
        const pos = String(inv.placeOfSupply || '').trim();
        const isInter = this.isInterState(sellerStateCode, pos);
        const itms = inv.items.map((item, idx) => {
          const cgst = Number(item.cgst || 0);
          const sgst = Number(item.sgst || 0);
          const igst = Number(item.igst || 0);
          const taxVal = this.round2(cgst + sgst + igst);
          const taxableVal = this.round2(Number(item.total || 0) - taxVal);
          const rt =
            taxableVal > 0
              ? isInter
                ? this.round2((igst / taxableVal) * 100)
                : this.round2(((cgst + sgst) / taxableVal) * 100)
              : 0;
          return {
            num: idx + 1,
            itm_det: {
              ty: 'G',
              hsn_sc: String(item.hsnCode || '').trim(),
              rt,
              txval: taxableVal,
              iamt: this.round2(igst),
              camt: this.round2(cgst),
              samt: this.round2(sgst),
              csamt: 0,
            },
          };
        });
        return {
          inum: inv.number,
          idt: this.formatDate(inv.date),
          val: this.round2(Number(inv.grandTotal || 0)),
          pos: pos.length <= 2 ? pos : sellerStateCode,
          rchrg: 'N',
          inv_typ: 'R',
          etin: null,
          diff_percent: null,
          itms,
        };
      }),
    }));

    // ─── B2CL ────────────────────────────────────────────────────────────────
    const b2clInvoices = invoices.filter((inv) => {
      const hasGstin =
        inv.customer?.gstin && String(inv.customer.gstin).trim().length === 15;
      if (hasGstin) return false;
      const pos = String(inv.placeOfSupply || '').trim();
      const isInter = this.isInterState(sellerStateCode, pos);
      return isInter && Number(inv.grandTotal || 0) > 250000;
    });
    const b2clByPos = new Map<string, typeof b2clInvoices>();
    for (const inv of b2clInvoices) {
      const pos = String(inv.placeOfSupply || sellerStateCode).trim();
      if (!b2clByPos.has(pos)) b2clByPos.set(pos, []);
      b2clByPos.get(pos)!.push(inv);
    }
    const b2cl = Array.from(b2clByPos.entries()).map(([pos, invList]) => ({
      pos,
      inv: invList.map((inv) => ({
        inum: inv.number,
        idt: this.formatDate(inv.date),
        val: this.round2(Number(inv.grandTotal || 0)),
        etin: null,
        diff_percent: null,
        itms: inv.items.map((item, idx) => {
          const igst = Number(item.igst || 0);
          const taxVal = this.round2(igst);
          const taxableVal = this.round2(Number(item.total || 0) - taxVal);
          const rt =
            taxableVal > 0 ? this.round2((igst / taxableVal) * 100) : 0;
          return {
            num: idx + 1,
            itm_det: {
              rt,
              txval: taxableVal,
              iamt: this.round2(igst),
              csamt: 0,
            },
          };
        }),
      })),
    }));

    // ─── B2CS ────────────────────────────────────────────────────────────────
    const b2csInvoices = invoices.filter((inv) => {
      const hasGstin =
        inv.customer?.gstin && String(inv.customer.gstin).trim().length === 15;
      if (hasGstin) return false;
      const pos = String(inv.placeOfSupply || '').trim();
      const isInter = this.isInterState(sellerStateCode, pos);
      return !(isInter && Number(inv.grandTotal || 0) > 250000);
    });

    type B2csAgg = {
      pos: string;
      rt: number;
      txval: number;
      iamt: number;
      camt: number;
      samt: number;
      csamt: number;
    };
    const b2csMap = new Map<string, B2csAgg>();
    for (const inv of b2csInvoices) {
      const pos = String(inv.placeOfSupply || sellerStateCode).trim();
      const isInter = this.isInterState(sellerStateCode, pos);
      for (const item of inv.items) {
        const cgst = Number(item.cgst || 0);
        const sgst = Number(item.sgst || 0);
        const igst = Number(item.igst || 0);
        const taxVal = this.round2(cgst + sgst + igst);
        const taxableVal = this.round2(Number(item.total || 0) - taxVal);
        const rt =
          taxableVal > 0
            ? isInter
              ? this.round2((igst / taxableVal) * 100)
              : this.round2(((cgst + sgst) / taxableVal) * 100)
            : 0;
        const key = `${pos}::${rt}`;
        if (!b2csMap.has(key))
          b2csMap.set(key, {
            pos,
            rt,
            txval: 0,
            iamt: 0,
            camt: 0,
            samt: 0,
            csamt: 0,
          });
        const row = b2csMap.get(key)!;
        row.txval = this.round2(row.txval + taxableVal);
        row.iamt = this.round2(row.iamt + igst);
        row.camt = this.round2(row.camt + cgst);
        row.samt = this.round2(row.samt + sgst);
      }
    }
    const b2cs = Array.from(b2csMap.values()).map((row) => ({
      sply_ty: 'INTRA',
      pos: row.pos,
      typ: 'OE',
      rt: row.rt,
      txval: row.txval,
      iamt: row.iamt,
      camt: row.camt,
      samt: row.samt,
      csamt: row.csamt,
    }));

    // ─── CDNR ────────────────────────────────────────────────────────────────
    type CdnrNt = {
      ntty: string;
      nt_num: string;
      nt_dt: string;
      rsn: string;
      p_gst: string;
      val: number;
      itms: any[];
    };
    const cdnrByGstin = new Map<string, { ctin: string; nt: CdnrNt[] }>();
    const addCdnr = (
      gstin: string,
      type: 'C' | 'D',
      num: string,
      dt: Date | null,
      val: number,
      taxableVal: number,
    ) => {
      const ctin = String(gstin).trim().toUpperCase();
      if (!cdnrByGstin.has(ctin)) cdnrByGstin.set(ctin, { ctin, nt: [] });
      cdnrByGstin.get(ctin)!.nt.push({
        ntty: type,
        nt_num: num,
        nt_dt: this.formatDate(dt),
        rsn: 'Sales Return',
        p_gst: 'N',
        val: this.round2(val),
        itms: [
          {
            num: 1,
            itm_det: {
              rt: 0,
              txval: this.round2(taxableVal),
              iamt: 0,
              camt: 0,
              samt: 0,
              csamt: 0,
            },
          },
        ],
      });
    };
    for (const cn of creditNotes) {
      if (cn.customer?.gstin?.length === 15) {
        const taxAmt = Number(cn.gstAmount || 0);
        addCdnr(
          cn.customer.gstin,
          'C',
          cn.id.slice(0, 8).toUpperCase(),
          cn.date,
          Number(cn.totalAmount || 0),
          Number(cn.totalAmount || 0) - taxAmt,
        );
      }
    }
    for (const dn of debitNotes) {
      if (dn.customer?.gstin?.length === 15) {
        const taxAmt = Number(dn.gstAmount || 0);
        addCdnr(
          dn.customer.gstin,
          'D',
          dn.id.slice(0, 8).toUpperCase(),
          dn.date,
          Number(dn.totalAmount || 0),
          Number(dn.totalAmount || 0) - taxAmt,
        );
      }
    }
    const cdnr = Array.from(cdnrByGstin.values());

    // ─── HSN Summary ─────────────────────────────────────────────────────────
    type HsnRow = {
      hsn_sc: string;
      desc: string;
      uqc: string;
      qty: number;
      val: number;
      txval: number;
      iamt: number;
      camt: number;
      samt: number;
      csamt: number;
    };
    const hsnMap = new Map<string, HsnRow>();
    for (const inv of invoices) {
      for (const item of inv.items) {
        const hsnCode = String(item.hsnCode || 'NA')
          .trim()
          .toUpperCase();
        const cgst = Number(item.cgst || 0);
        const sgst = Number(item.sgst || 0);
        const igst = Number(item.igst || 0);
        const taxVal = this.round2(cgst + sgst + igst);
        const total = Number(item.total || 0);
        const taxableVal = this.round2(total - taxVal);
        if (!hsnMap.has(hsnCode)) {
          hsnMap.set(hsnCode, {
            hsn_sc: hsnCode,
            desc: String(item.description || '')
              .trim()
              .slice(0, 30),
            uqc: String(item.unit || 'NOS')
              .trim()
              .toUpperCase(),
            qty: 0,
            val: 0,
            txval: 0,
            iamt: 0,
            camt: 0,
            samt: 0,
            csamt: 0,
          });
        }
        const row = hsnMap.get(hsnCode)!;
        row.qty = this.round2(row.qty + Number(item.quantity || 0));
        row.val = this.round2(row.val + total);
        row.txval = this.round2(row.txval + taxableVal);
        row.iamt = this.round2(row.iamt + igst);
        row.camt = this.round2(row.camt + cgst);
        row.samt = this.round2(row.samt + sgst);
      }
    }
    const hsn = { data: Array.from(hsnMap.values()) };

    // ─── DOC Summary ─────────────────────────────────────────────────────────
    const totalInvoices = invoices.length;
    const totalCreditNotes = creditNotes.length;
    const doc_issue = {
      doc_det: [
        {
          doc_num: 1,
          doc_typ: 'Invoices for outward supply',
          docs: [
            {
              num: 1,
              from: invoices[0]?.number || '',
              to: invoices[totalInvoices - 1]?.number || '',
              totnum: totalInvoices,
              cancel: 0,
              net_issue: totalInvoices,
            },
          ],
        },
        ...(totalCreditNotes > 0
          ? [
              {
                doc_num: 4,
                doc_typ: 'Credit Note',
                docs: [
                  {
                    num: 1,
                    from: '',
                    to: '',
                    totnum: totalCreditNotes,
                    cancel: 0,
                    net_issue: totalCreditNotes,
                  },
                ],
              },
            ]
          : []),
      ],
    };

    return {
      gstin: sellerGstin,
      fp,
      version: 'GST3.0.4',
      hash: 'hash',
      b2b,
      b2cl,
      b2cs,
      cdnr,
      cdnur: [],
      hsn,
      doc_issue,
    };
  }

  async getGstr1Preview(
    tenantId: string,
    month: number,
    year: number,
  ): Promise<object> {
    if (!month || month < 1 || month > 12)
      throw new BadRequestException('Month must be between 1 and 12.');
    if (!year || year < 2017 || year > 2100)
      throw new BadRequestException('Invalid year.');

    const startDate = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const endDate = new Date(year, month, 0, 23, 59, 59, 999);

    const tenant = await this.prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { stateCode: true },
    });
    const sellerStateCode = tenant?.stateCode || '';

    const [invoices, creditNotes] = await Promise.all([
      this.prisma.invoice.findMany({
        where: {
          tenantId,
          date: { gte: startDate, lte: endDate },
          status: { notIn: ['DRAFT', 'QUOTATION', 'CANCELLED'] },
          taxMode: 'GST',
        },
        include: { customer: { select: { gstin: true } } },
      }),
      this.prisma.creditNote.findMany({
        where: {
          tenantId,
          date: { gte: startDate, lte: endDate },
          status: { in: [CreditNoteStatus.ISSUED, CreditNoteStatus.SETTLED] },
        },
        select: { totalAmount: true },
      }),
    ]);

    let b2bCount = 0,
      b2bTaxable = 0,
      b2bTax = 0;
    let b2clCount = 0,
      b2clTaxable = 0,
      b2clTax = 0;
    let b2csCount = 0,
      b2csTaxable = 0,
      b2csTax = 0;

    for (const inv of invoices) {
      const hasGstin = inv.customer?.gstin?.length === 15;
      const total = Number(inv.grandTotal || 0);
      const taxable = Number(inv.subtotal || 0);
      const tax = Number(inv.taxTotal || 0);
      const isInter = this.isInterState(
        sellerStateCode,
        String(inv.placeOfSupply || ''),
      );
      if (hasGstin) {
        b2bCount++;
        b2bTaxable += taxable;
        b2bTax += tax;
      } else if (isInter && total > 250000) {
        b2clCount++;
        b2clTaxable += taxable;
        b2clTax += tax;
      } else {
        b2csCount++;
        b2csTaxable += taxable;
        b2csTax += tax;
      }
    }

    const cnTotal = creditNotes.reduce(
      (s, cn) => s + Number(cn.totalAmount || 0),
      0,
    );
    return {
      period: `${String(month).padStart(2, '0')}/${year}`,
      totalInvoices: invoices.length,
      b2b: {
        count: b2bCount,
        taxable: this.round2(b2bTaxable),
        tax: this.round2(b2bTax),
      },
      b2cl: {
        count: b2clCount,
        taxable: this.round2(b2clTaxable),
        tax: this.round2(b2clTax),
      },
      b2cs: {
        count: b2csCount,
        taxable: this.round2(b2csTaxable),
        tax: this.round2(b2csTax),
      },
      creditNotes: { count: creditNotes.length, total: this.round2(cnTotal) },
      totalTaxable: this.round2(b2bTaxable + b2clTaxable + b2csTaxable),
      totalTax: this.round2(b2bTax + b2clTax + b2csTax),
    };
  }
}
