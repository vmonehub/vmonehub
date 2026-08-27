import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/invoices/invoices.module.ts');
if (fs.existsSync(file)) {
  let text = fs.readFileSync(file, 'utf-8');

  if (!text.includes('DeliveryChallanService')) {
    text = text.replace(
      /import \{ InvoicesService \} from '\.\/invoices\.service';/,
      "import { InvoicesService } from './invoices.service';\nimport { DeliveryChallanService } from './delivery-challan.service';"
    );
    
    text = text.replace(
      /providers: \[\n(\s+)InvoicesService,/,
      "providers: [\n$1InvoicesService,\n$1DeliveryChallanService,"
    );
    
    text = text.replace(
      /exports: \[\n(\s+)InvoicesService,/,
      "exports: [\n$1InvoicesService,\n$1DeliveryChallanService,"
    );
    // fallback if no newline formatting
    text = text.replace(/providers: \[InvoicesService\]/, "providers: [InvoicesService, DeliveryChallanService]");
    text = text.replace(/exports: \[InvoicesService\]/, "exports: [InvoicesService, DeliveryChallanService]");
    
    fs.writeFileSync(file, text);
  }
}
