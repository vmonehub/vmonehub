import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/purchases/purchases.service.ts');
let text = fs.readFileSync(file, 'utf-8');

// Inject import
if (!text.includes('import { GrnService }')) {
  text = text.replace(
    /import \{ GstCalculationService \} from '\.\.\/gst\/gst-calculation\.service';/,
    "import { GstCalculationService } from '../gst/gst-calculation.service';\nimport { GrnService } from './grn.service';"
  );
  
  // Inject into constructor
  text = text.replace(
    /private gstCalculationService: GstCalculationService,\n  \) \{\}/,
    "private gstCalculationService: GstCalculationService,\n    private grnService: GrnService,\n  ) {}"
  );
  
  // Refactor createPurchase logic
  // Look for the await this.branchInventoryService.applyRequirementMovement
  // Wait, my regex might be too complicated to accurately find the specific block, because purchase.service has multiple places it is called (creation, update, restore, delete).
  // Let's replace the import and constructor first, then we can do the replacing loop by loop using a safe script.
  fs.writeFileSync(file, text);
}
