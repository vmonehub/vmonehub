import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/purchases/purchases.service.ts');
let text = fs.readFileSync(file, 'utf-8');

if (!text.includes('GrnService')) {
  text = text.replace(
    /import \{ GstCalculationService \} from '\.\.\/gst\/gst-calculation\.service';/,
    "import { GstCalculationService } from '../gst/gst-calculation.service';\nimport { GrnService } from './grn.service';"
  );
  
  text = text.replace(
    /private gstCalculationService: GstCalculationService,/,
    "private gstCalculationService: GstCalculationService,\n    private grnService: GrnService,"
  );
  
  fs.writeFileSync(file, text);
}
