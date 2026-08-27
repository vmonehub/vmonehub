import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/invoices/invoices.service.ts');
let text = fs.readFileSync(file, 'utf-8');

// 1. Add import
if (!text.includes('GstCalculationService')) {
  text = text.replace(
    /import \{ Injectable, NotFoundException, BadRequestException, ForbiddenException \} from '@nestjs\/common';/,
    "import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';\nimport { GstCalculationService } from '../gst/gst-calculation.service';"
  );
  
  // 2. Inject into constructor
  text = text.replace(
    /private objectStorageService: ObjectStorageService,\n  \) \{\}/,
    "private objectStorageService: ObjectStorageService,\n    private gstCalculationService: GstCalculationService,\n  ) {}"
  );
}

// 3. Replace the isInterState definition around line 1878
// Let's find: `isInterState = Boolean(` ... `supplierStateCode !== buyerStateCode,` ... `);`
// Actually, I can just use a reliable regex for the `createInvoice` tax logic:
const targetTaxLogic = `        let cgst = 0,
          sgst = 0,
          igst = 0;
        if (!isGstMode) {
          // Keep line taxes hard-zero for NON_GST invoices.
        } else if (isInterState) {
          igst = round(lineTax);
          igstTotal += igst;
        } else {
          cgst = round(lineTax / 2);
          sgst = round(lineTax / 2);
          cgstTotal += cgst;
          sgstTotal += sgst;
        }`;

const replacementTaxLogic = `        const taxType = isGstMode ? (isInterState ? 'IGST' : 'CGST_SGST') : 'NON_GST';
        const taxResult = this.gstCalculationService.calculateLineTax(lineSubtotal, taxRate, taxType);

        let cgst = taxResult.cgst;
        let sgst = taxResult.sgst;
        let igst = taxResult.igst;
        
        igstTotal += igst;
        cgstTotal += cgst;
        sgstTotal += sgst;`;

text = text.replace(targetTaxLogic, replacementTaxLogic);

// Wait, the `updateInvoice` method also calculates this. Let's globally replace the block if it occurs multiple times.
text = text.split(targetTaxLogic).join(replacementTaxLogic);

fs.writeFileSync(file, text);
