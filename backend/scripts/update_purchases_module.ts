import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../src/purchases/purchases.module.ts');
if (fs.existsSync(file)) {
  let text = fs.readFileSync(file, 'utf-8');

  if (!text.includes('GstModule')) {
    text = text.replace(/import \{ Module \} from '@nestjs\/common';/, "import { Module } from '@nestjs/common';\nimport { GstModule } from '../gst/gst.module';");
    
    // Find imports array
    text = text.replace(/imports: \[\n/, "imports: [\n    GstModule,\n");
    text = text.replace(/imports: \[([^G\]]+)\]/, "imports: [$1, GstModule]");
    
    fs.writeFileSync(file, text);
  }
}
