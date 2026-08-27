import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/purchases/purchases.module.ts');
if (fs.existsSync(file)) {
  let text = fs.readFileSync(file, 'utf-8');

  if (!text.includes('GrnService')) {
    text = text.replace(
      /import \{ PurchasesService \} from '\.\/purchases\.service';/,
      "import { PurchasesService } from './purchases.service';\nimport { GrnService } from './grn.service';"
    );
    
    text = text.replace(
      /providers: \[\n(\s+)PurchasesService,/,
      "providers: [\n$1PurchasesService,\n$1GrnService,"
    );
    
    text = text.replace(
      /exports: \[\n(\s+)PurchasesService,/,
      "exports: [\n$1PurchasesService,\n$1GrnService,"
    );
    // fallback if no newline formatting
    text = text.replace(/providers: \[PurchasesService\]/, "providers: [PurchasesService, GrnService]");
    text = text.replace(/exports: \[PurchasesService\]/, "exports: [PurchasesService, GrnService]");
    
    fs.writeFileSync(file, text);
  }
}
