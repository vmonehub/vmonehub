import re


def main():
    service_path = (
        "/Users/balamurugan/Workspace/vmoneplatform/backend/src/notes/notes.service.ts"
    )
    with open(service_path, "r") as f:
        content = f.read()

    # Find where getCreditNoteById ends
    match_credit_end = re.search(r"^\s*async createCreditNote\(", content, re.MULTILINE)
    if not match_credit_end:
        print("Couldn't find createCreditNote to insert before it.")
        return

    insert_pos = match_credit_end.start()

    debit_methods = """
  async getDebitNoteRegister(tenantId: string, query: any) {
    const pageRaw = Number(query?.page ?? 1);
    const limitRaw = Number(query?.limit ?? 20);
    const page = Number.isFinite(pageRaw) && pageRaw > 0 ? Math.floor(pageRaw) : 1;
    const limit = Number.isFinite(limitRaw) ? Math.min(100, Math.max(5, Math.floor(limitRaw))) : 20;
    const skip = (page - 1) * limit;

    const status = String(query?.status || 'ALL').trim().toUpperCase();
    if (!['ALL', 'ISSUED', 'SETTLED', 'CANCELLED'].includes(status)) {
      throw new BadRequestException('Invalid debit note status filter');
    }

    const sourceType = String(query?.sourceType || 'ALL').trim().toUpperCase();
    if (!['ALL', 'SALES', 'PURCHASE'].includes(sourceType)) {
      throw new BadRequestException('Invalid debit note sourceType filter');
    }

    const search = String(query?.search || '').trim();
    const startDate = this.normalizeOptionalDate(query?.startDate ?? query?.start_date);
    const endDate = this.normalizeOptionalDate(query?.endDate ?? query?.end_date);
    const endDateInclusive = endDate ? new Date(endDate) : null;
    if (endDateInclusive) {
      endDateInclusive.setHours(23, 59, 59, 999);
    }

    const where: any = { tenantId };
    if (status !== 'ALL') where.status = status;
    if (sourceType !== 'ALL') where.sourceType = sourceType;
    if (startDate || endDateInclusive) {
      where.date = {
        ...(startDate ? { gte: startDate } : {}),
        ...(endDateInclusive ? { lte: endDateInclusive } : {}),
      };
    }
    if (search) {
      where.OR = [
        { id: { contains: search, mode: 'insensitive' } },
        { reason: { contains: search, mode: 'insensitive' } },
        { invoice: { number: { contains: search, mode: 'insensitive' } } },
        { purchase: { invoiceNo: { contains: search, mode: 'insensitive' } } },
        { customer: { name: { contains: search, mode: 'insensitive' } } },
        { supplier: { name: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const [total, rows, amountAgg, statusGroups, adjustmentAgg] = await Promise.all([
      this.prisma.debitNote.count({ where }),
      this.prisma.debitNote.findMany({
        where,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
        include: {
          invoice: { select: { id: true, number: true, grandTotal: true, status: true, paymentStatus: true, date: true } },
          purchase: { select: { id: true, invoiceNo: true, totalAmount: true, status: true, paymentStatus: true, date: true } },
          customer: { select: { id: true, name: true, phone: true } },
          supplier: { select: { id: true, name: true, phone: true } },
          createdBy: { select: { id: true, email: true, phone: true } },
          approvedBy: { select: { id: true, email: true, phone: true } },
          items: { select: { id: true, qty: true, amount: true } },
          adjustments: { select: { amount: true } },
          supplierCredit: { select: { balanceAmount: true } },
        },
      }),
      this.prisma.debitNote.aggregate({ where, _sum: { totalAmount: true, gstAmount: true } }),
      this.prisma.debitNote.groupBy({ by: ['status'], where, _count: { _all: true } }),
      this.prisma.debitAdjustment.aggregate({ where: { debitNote: where }, _sum: { amount: true } }),
    ]);

    const statusCountMap = statusGroups.reduce((acc, row) => {
      acc[row.status] = row._count._all;
      return acc;
    }, {} as Record<string, number>);

    const items = rows.map((note) => {
      const adjustedAmount = this.roundMoney(note.adjustments.reduce((sum, row) => sum + this.toNumber(row.amount), 0));
      const carryCreditAmount = this.roundMoney(this.toNumber(note.supplierCredit?.balanceAmount));
      const totalQty = this.roundMoney(note.items.reduce((sum, row) => sum + this.toNumber(row.qty), 0));

      return {
        id: note.id,
        noteNumber: `DN-${note.id.slice(0, 8).toUpperCase()}`,
        sourceType: note.sourceType,
        date: note.date,
        reason: note.reason,
        status: note.status,
        settlementType: note.settlementType || null,
        subtotal: this.roundMoney(this.toNumber(note.subtotal)),
        totalAmount: this.roundMoney(this.toNumber(note.totalAmount)),
        gstAmount: this.roundMoney(this.toNumber(note.gstAmount)),
        adjustedAmount,
        carryCreditAmount,
        itemCount: note.items.length,
        totalQty,
        invoice: note.invoice ? {
          id: note.invoice.id,
          number: note.invoice.number,
          date: note.invoice.date,
          grandTotal: this.roundMoney(this.toNumber(note.invoice.grandTotal)),
          status: note.invoice.status,
          paymentStatus: note.invoice.paymentStatus,
        } : null,
        purchase: note.purchase ? {
          id: note.purchase.id,
          invoiceNo: note.purchase.invoiceNo,
          date: note.purchase.date,
          totalAmount: this.roundMoney(this.toNumber(note.purchase.totalAmount)),
          status: note.purchase.status,
          paymentStatus: note.purchase.paymentStatus,
        } : null,
        customer: note.customer ? { id: note.customer.id, name: note.customer.name, phone: note.customer.phone } : null,
        supplier: note.supplier ? { id: note.supplier.id, name: note.supplier.name, phone: note.supplier.phone } : null,
        createdBy: note.createdBy ? { id: note.createdBy.id, name: note.createdBy.email || note.createdBy.phone || null, email: note.createdBy.email || null } : null,
        approvedBy: note.approvedBy ? { id: note.approvedBy.id, name: note.approvedBy.email || note.approvedBy.phone || null, email: note.approvedBy.email || null } : null,
        settledAt: note.settledAt,
        createdAt: note.createdAt,
      };
    });

    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items,
      pagination: { page, limit, total, totalPages },
      summary: {
        totalRecords: total,
        totalAmount: this.roundMoney(this.toNumber(amountAgg._sum.totalAmount)),
        totalGstAmount: this.roundMoney(this.toNumber(amountAgg._sum.gstAmount)),
        issuedCount: Number(statusCountMap.ISSUED || 0),
        settledCount: Number(statusCountMap.SETTLED || 0),
        cancelledCount: Number(statusCountMap.CANCELLED || 0),
        adjustedAmount: this.roundMoney(this.toNumber(adjustmentAgg._sum.amount)),
      },
      appliedFilters: {
        status, sourceType, search,
        startDate: startDate ? startDate.toISOString() : null,
        endDate: endDateInclusive ? endDateInclusive.toISOString() : null,
      },
    };
  }

  async getDebitNoteById(tenantId: string, id: string) {
    const note = await this.prisma.debitNote.findFirst({
      where: { id, tenantId },
      include: {
        invoice: { select: { id: true, number: true, grandTotal: true, status: true, paymentStatus: true, date: true } },
        purchase: { select: { id: true, invoiceNo: true, totalAmount: true, status: true, paymentStatus: true, date: true } },
        customer: { select: { id: true, name: true, phone: true, email: true, addressString: true, gstin: true } },
        supplier: { select: { id: true, name: true, phone: true, email: true, addressString: true, gstin: true } },
        createdBy: { select: { id: true, email: true, phone: true, name: true } },
        approvedBy: { select: { id: true, email: true, phone: true, name: true } },
        items: { include: { product: { select: { id: true, itemType: true, name: true } } }, orderBy: { createdAt: 'asc' } },
        adjustments: { orderBy: { createdAt: 'asc' } },
        refunds: { orderBy: { createdAt: 'asc' } },
        supplierCredit: true,
      },
    });

    if (!note) throw new NotFoundException('Debit note not found');

    const basicInfo = {
      id: note.id,
      noteNumber: `DN-${note.id.slice(0, 8).toUpperCase()}`,
      sourceType: note.sourceType,
      date: note.date,
      reason: note.reason,
      status: note.status,
      settlementType: note.settlementType || null,
      subtotal: this.roundMoney(this.toNumber(note.subtotal)),
      totalAmount: this.roundMoney(this.toNumber(note.totalAmount)),
      gstAmount: this.roundMoney(this.toNumber(note.gstAmount)),
      settledAt: note.settledAt,
      createdAt: note.createdAt,
    };

    return {
      ...basicInfo,
      items: note.items.map((it) => ({
        id: it.id,
        productId: it.productId,
        productName: it.product?.name || null,
        description: it.description,
        qty: this.roundMoney(this.toNumber(it.qty)),
        rate: this.roundMoney(this.toNumber(it.rate)),
        gstRate: this.roundMoney(this.toNumber(it.gstRate)),
        taxableAmount: this.roundMoney(this.toNumber(it.taxableAmount)),
        gstAmount: this.roundMoney(this.toNumber(it.gstAmount)),
        amount: this.roundMoney(this.toNumber(it.amount)),
      })),
      adjustments: note.adjustments.map((a) => ({
        id: a.id,
        purchaseId: a.purchaseId,
        invoiceId: a.invoiceId,
        amount: this.roundMoney(this.toNumber(a.amount)),
        date: a.createdAt,
      })),
      refunds: note.refunds.map((r) => ({
        id: r.id,
        amount: this.roundMoney(this.toNumber(r.amount)),
        mode: r.mode,
        reference: r.reference,
        date: r.date,
        createdAt: r.createdAt,
      })),
      supplierCredit: note.supplierCredit ? {
        id: note.supplierCredit.id,
        balanceAmount: this.roundMoney(this.toNumber(note.supplierCredit.balanceAmount)),
      } : null,
      invoice: note.invoice,
      purchase: note.purchase,
      customer: note.customer,
      supplier: note.supplier,
      createdBy: note.createdBy,
      approvedBy: note.approvedBy,
    };
  }
"""

    new_content = content[:insert_pos] + debit_methods + "\n  " + content[insert_pos:]

    with open(service_path, "w") as f:
        f.write(new_content)

    print("Injected getDebitNoteRegister and getDebitNoteById successfully.")


if __name__ == "__main__":
    main()
