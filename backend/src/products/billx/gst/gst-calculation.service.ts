import { Injectable } from '@nestjs/common';

export type TaxType = 'IGST' | 'CGST_SGST' | 'NON_GST' | 'UNKNOWN';

export interface TaxCalculationResult {
  taxableAmount: number;
  taxRate: number;
  totalTax: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalAmount: number;
}

@Injectable()
export class GstCalculationService {
  /**
   * Determines whether the transaction is Inter-State (IGST) or Intra-State (CGST/SGST)
   * based on the 2-digit Indian State Codes.
   *
   * Returns 'UNKNOWN' if either state code is missing — callers MUST handle this case
   * explicitly and should prompt the user to provide a Place of Supply before saving.
   * Previously this silently defaulted to CGST_SGST, which could apply the wrong tax
   * type to inter-state sales and cause GSTR-1 mismatches.
   */
  determineTaxType(
    sourceStateCode?: string | null,
    destStateCode?: string | null,
    isNonGst: boolean = false,
  ): TaxType {
    if (isNonGst) {
      return 'NON_GST';
    }

    if (!sourceStateCode || !destStateCode) {
      // Return UNKNOWN so the caller can decide the appropriate action
      // (e.g., prompt the user for Place of Supply) rather than silently
      // applying the wrong tax split.
      return 'UNKNOWN';
    }

    if (sourceStateCode !== destStateCode) {
      return 'IGST';
    }

    return 'CGST_SGST';
  }

  /**
   * Calculates the exact tax split and rounds to 2 decimal places.
   */
  calculateLineTax(
    taxableAmount: number,
    taxRate: number,
    taxType: TaxType,
  ): TaxCalculationResult {
    const safeTaxable = Number(taxableAmount) || 0;
    const safeRate = Number(taxRate) || 0;

    const totalTaxRaw = safeTaxable * (safeRate / 100);
    const totalTax = this.round(totalTaxRaw);

    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    if (taxType === 'NON_GST') {
      // No tax components
    } else if (taxType === 'IGST') {
      igst = totalTax;
    } else {
      // Split CGST/SGST ensuring the two halves always sum to totalTax exactly.
      // Rounding each half independently can produce cgst+sgst ≠ totalTax for
      // odd amounts (e.g., ₹101 @ 1% → totalTax=1.01, each half=0.505 → rounds
      // to 0.51+0.51=1.02 ≠ 1.01). Instead, we assign one half as the rounded
      // value and the other half as the remainder.
      cgst = this.round(totalTaxRaw / 2);
      sgst = this.round(totalTax - cgst); // remainder — guarantees cgst+sgst == totalTax
    }

    return {
      taxableAmount: this.round(safeTaxable),
      taxRate: safeRate,
      totalTax: this.round(cgst + sgst + igst),
      cgst,
      sgst,
      igst,
      totalAmount: this.round(safeTaxable + cgst + sgst + igst),
    };
  }

  /**
   * Safe rounding to 2 decimal places for financial calculations.
   */
  round(value: number): number {
    return Math.round(value * 100) / 100;
  }
}
