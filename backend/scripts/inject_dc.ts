import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/invoices/invoices.service.ts');
let text = fs.readFileSync(file, 'utf-8');

if (!text.includes('DeliveryChallanService')) {
  text = text.replace(
    /import \{ GstCalculationService \} from '\.\.\/gst\/gst-calculation\.service';/,
    "import { GstCalculationService } from '../gst/gst-calculation.service';\nimport { DeliveryChallanService } from './delivery-challan.service';"
  );
  
  text = text.replace(
    /private gstCalculationService: GstCalculationService,/,
    "private gstCalculationService: GstCalculationService,\n    private deliveryChallanService: DeliveryChallanService,"
  );
  
  fs.writeFileSync(file, text);
}
