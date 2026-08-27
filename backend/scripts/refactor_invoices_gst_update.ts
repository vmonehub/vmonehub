import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/invoices/invoices.service.ts');
let text = fs.readFileSync(file, 'utf-8');

const targetTaxLogic2 = `      let cgst = 0,
        sgst = 0,
        igst = 0;
      if (isGstMode) {
        if (isInterState) {
          igst = round(lineTax);
          igstTotal += igst;
        } else {
          cgst = round(lineTax / 2);
          sgst = round(lineTax / 2);
          cgstTotal += cgst;
          sgstTotal += sgst;
        }
      }`;

const replacementTaxLogic2 = `      const taxType = isGstMode ? (isInterState ? 'IGST' : 'CGST_SGST') : 'NON_GST';
      const taxResult = this.gstCalculationService.calculateLineTax(lineSubtotal, taxRate, taxType);

      let cgst = taxResult.cgst;
      let sgst = taxResult.sgst;
      let igst = taxResult.igst;
      
      igstTotal += igst;
      cgstTotal += cgst;
      sgstTotal += sgst;`;

text = text.replace(targetTaxLogic2, replacementTaxLogic2);

fs.writeFileSync(file, text);
