import re


def main():
    service_path = (
        "/Users/balamurugan/Workspace/vmoneplatform/backend/src/notes/notes.service.ts"
    )
    with open(service_path, "r") as f:
        content = f.read()

    # 1. Add requestedRefundAmount parsing
    amount_parse = """      const requestedAdjustAmount = this.roundMoney(
        this.toNumber(data?.adjust_amount ?? data?.adjustAmount),
      );
      const requestedRefundAmount = this.roundMoney(
        this.toNumber(data?.refund_amount ?? data?.refundAmount),
      );"""
    content = content.replace(
        "      const requestedAdjustAmount = this.roundMoney(\n        this.toNumber(data?.adjust_amount ?? data?.adjustAmount),\n      );",
        amount_parse,
    )

    # 2. Rewrite the else block for Purchase side.
    # We find where `if (debitNote.sourceType === 'SALES') {` block ends and `else {` begins.
    # Looking at the code:
    find_str = """      } else {
        if (!debitNote.supplierId) {
          throw new BadRequestException('Purchase-side debit note is missing supplier context');
        }

        if (!['REDUCE_PAYABLE', 'SUPPLIER_CREDIT'].includes(settlementType)) {
          throw new BadRequestException(
            'Invalid settlement type for purchase-side debit note',
          );
        }

        if (settlementType === 'REDUCE_PAYABLE') {
          const allocations =
            purchaseAllocations.length > 0
              ? purchaseAllocations
              : debitNote.purchaseId
                ? [{ purchaseId: debitNote.purchaseId, amount: totalAmount }]
                : [];

          if (allocations.length === 0) {
            throw new BadRequestException('No purchase available for payable reduction');
          }

          const totalAllocated = this.sumAmounts(allocations);
          if (Math.abs(totalAllocated - totalAmount) > 0.009) {
            throw new BadRequestException(
              'Settlement amounts must match debit note amount',
            );
          }

          await this.applyPurchaseDebitAllocations(
            tx,
            tenantId,
            debitNote.supplierId,
            debitNote.id,
            allocations,
          );

          appliedAmount = totalAllocated;
          pendingAmount = 0;
        }

        if (settlementType === 'SUPPLIER_CREDIT') {
          await tx.supplierCredit.create({
            data: {
              tenantId,
              supplierId: debitNote.supplierId,
              debitNoteId: debitNote.id,
              balanceAmount: totalAmount,
            },
          });

          appliedAmount = 0;
          pendingAmount = totalAmount;
        }
      }"""

    replacement_str = """      } else {
        if (!debitNote.supplierId) {
          throw new BadRequestException('Purchase-side debit note is missing supplier context');
        }

        if (!['REDUCE_PAYABLE', 'SUPPLIER_CREDIT', 'ADD_TO_DUE', 'NEXT_INVOICE', 'PARTIAL'].includes(settlementType)) {
          throw new BadRequestException(
            'Invalid settlement type for purchase-side debit note',
          );
        }

        if (settlementType === 'ADD_TO_DUE') {
          const refundAmount = requestedRefundAmount > 0 ? requestedRefundAmount : totalAmount;
          if (Math.abs(refundAmount - totalAmount) > 0.009) {
            throw new BadRequestException('Refund settlement must equal full debit note amount');
          }

          const mode = String(data?.mode || data?.refund_mode || 'Bank').trim() || 'Bank';
          const refundDate = this.normalizeOptionalDate(data?.date) || new Date();
          const reference = String(data?.refund_reference || data?.reference || '').trim() || null;

          await tx.refund.create({
            data: {
              debitNoteId: debitNote.id,
              amount: refundAmount,
              mode,
              reference,
              date: refundDate,
            },
          });

          // Also reduce ledger balance for supplier
          await this.ledgerService.addEntryUsingTransaction(tx, {
            tenantId,
            supplierId: debitNote.supplierId,
            type: 'CREDIT',
            refType: 'REFUND_RECEIVED',
            refId: debitNote.id,
            amount: refundAmount,
            description: `Debit note refund received (${mode})`,
            date: refundDate,
          });

          appliedAmount = refundAmount;
          pendingAmount = 0;
        }

        if (settlementType === 'NEXT_INVOICE' || settlementType === 'PARTIAL' || settlementType === 'REDUCE_PAYABLE') {
          let targetAdjustAmount = 0;
          if (purchaseAllocations.length > 0) {
            targetAdjustAmount = this.sumAmounts(purchaseAllocations);
            if (targetAdjustAmount > totalAmount + 0.009) {
              throw new BadRequestException('Adjust amount cannot exceed debit note amount');
            }
          } else if (settlementType === 'REDUCE_PAYABLE' && debitNote.purchaseId) {
            targetAdjustAmount = totalAmount;
            purchaseAllocations.push({ purchaseId: debitNote.purchaseId, amount: totalAmount });
          } else {
            targetAdjustAmount = requestedAdjustAmount;
          }

          let targetRefundAmount = 0;
          if (settlementType === 'PARTIAL') {
            targetRefundAmount = requestedRefundAmount;
            if (Math.abs(targetAdjustAmount + targetRefundAmount - totalAmount) > 0.009) {
              throw new BadRequestException('Partial settlement allocations sum must match debit note total amount');
            }
          } else if (settlementType === 'REDUCE_PAYABLE') {
            if (Math.abs(targetAdjustAmount - totalAmount) > 0.009) {
              throw new BadRequestException('Settlement amounts must match debit note amount');
            }
          }

          if (targetRefundAmount > 0) {
            const mode = String(data?.mode || data?.refund_mode || 'Bank').trim() || 'Bank';
            const refundDate = this.normalizeOptionalDate(data?.date) || new Date();
            const reference = String(data?.refund_reference || data?.reference || '').trim() || null;
            await tx.refund.create({
              data: {
                debitNoteId: debitNote.id,
                amount: targetRefundAmount,
                mode,
                reference,
                date: refundDate,
              },
            });

            await this.ledgerService.addEntryUsingTransaction(tx, {
              tenantId,
              supplierId: debitNote.supplierId,
              type: 'CREDIT',
              refType: 'REFUND_RECEIVED',
              refId: debitNote.id,
              amount: targetRefundAmount,
              description: `Debit note partial refund received (${mode})`,
              date: refundDate,
            });
          }

          if (targetAdjustAmount > 0 && purchaseAllocations.length > 0) {
            await this.applyPurchaseDebitAllocations(
              tx,
              tenantId,
              debitNote.supplierId,
              debitNote.id,
              purchaseAllocations,
            );
          }

          appliedAmount = totalAmount;
          pendingAmount = 0;
        }

        if (settlementType === 'SUPPLIER_CREDIT') {
          await tx.supplierCredit.create({
            data: {
              tenantId,
              supplierId: debitNote.supplierId,
              debitNoteId: debitNote.id,
              balanceAmount: totalAmount,
            },
          });

          appliedAmount = 0;
          pendingAmount = totalAmount;
        }
      }"""

    if find_str in content:
        content = content.replace(find_str, replacement_str)
        with open(service_path, "w") as f:
            f.write(content)
        print("Updated settleDebitNote for ADD_TO_DUE and PARTIAL.")
    else:
        print("Could not find the target codeblock!")


if __name__ == "__main__":
    main()
