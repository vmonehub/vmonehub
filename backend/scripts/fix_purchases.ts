import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/purchases/purchases.service.ts');
let text = fs.readFileSync(file, 'utf-8');

// Inject import
if (!text.includes('import { GstCalculationService }')) {
  text = text.replace(
    /import \{ PrismaService \} from '\.\.\/prisma\/prisma\.service';/,
    "import { PrismaService } from '../prisma/prisma.service';\nimport { GstCalculationService } from '../gst/gst-calculation.service';"
  );
  
  // Inject into constructor
  text = text.replace(
    /private accountingService: AccountingService,\n  \) \{\}/,
    "private accountingService: AccountingService,\n    private gstCalculationService: GstCalculationService,\n  ) {}"
  );
  
  // Refactor loops in purchases.service.ts
  const targetTaxLogic = `      let cgst = 0,
        sgst = 0,
        igst = 0;
      if (!isGstMode) {
        // hard-zero for NON_GST
      } else if (isInterState) {
        igst = round(lineTax);
        igstTotal += igst;
      } else {
        cgst = round(lineTax / 2);
        sgst = round(lineTax / 2);
        cgstTotal += cgst;
        sgstTotal += sgst;
      }`;

  const replacementTaxLogic = `      const taxType = isGstMode ? (isInterState ? 'IGST' : 'CGST_SGST') : 'NON_GST';
      const taxResult = this.gstCalculationService.calculateLineTax(lineSubtotal, taxRate, taxType);

      let cgst = taxResult.cgst;
      let sgst = taxResult.sgst;
      let igst = taxResult.igst;
      
      igstTotal += igst;
      cgstTotal += cgst;
      sgstTotal += sgst;`;

  text = text.split(targetTaxLogic).join(replacementTaxLogic);
  
  fs.writeFileSync(file, text);
}
