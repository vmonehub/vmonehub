import { Injectable } from '@nestjs/common';

export type TaxType = 'IGST' | 'CGST_SGST' | 'NON_GST';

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
   * If either is missing, it defaults to Intra-State logic (CGST_SGST) unless nonGst is true.
   */
  determineTaxType(sourceStateCode?: string | null, destStateCode?: string | null, isNonGst: boolean = false): TaxType {
    if (isNonGst) {
      return 'NON_GST';
    }

    if (!sourceStateCode || !destStateCode) {
      // Default to CGST/SGST if we can't definitively prove it's inter-state
      return 'CGST_SGST';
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
    taxType: TaxType
  ): TaxCalculationResult {
    const safeTaxable = Number(taxableAmount) || 0;
    const safeRate = Number(taxRate) || 0;

    const totalTaxRaw = safeTaxable * (safeRate / 100);
    const totalTax = this.round(totalTaxRaw);

    let cgst = 0;
    let sgst = 0;
    let igst = 0;

    if (taxType === 'NON_GST') {
      igst = 0;
      cgst = 0;
      sgst = 0;
    } else if (taxType === 'IGST') {
      igst = totalTax;
    } else {
      cgst = this.round(totalTaxRaw / 2);
      sgst = this.round(totalTaxRaw / 2);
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
