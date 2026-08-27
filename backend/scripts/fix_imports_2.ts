import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/invoices/invoices.service.ts');
let text = fs.readFileSync(file, 'utf-8');

if (!text.includes('import { GstCalculationService }')) {
  text = text.replace(
    /import \{ PrismaService \} from '\.\.\/prisma\/prisma\.service';/,
    "import { PrismaService } from '../prisma/prisma.service';\nimport { GstCalculationService } from '../gst/gst-calculation.service';"
  );
  fs.writeFileSync(file, text);
}
