const fs = require('fs');
const path = require('path');

function replaceInFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  const original = content;
  
  content = content.replace(/, FileSignaturePipe\)/g, ')');
  
  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log('Fixed:', filePath);
  }
}

const files = [
  'src/core/master-data/master-data.controller.ts',
  'src/products/billx/sales/sales.controller.ts',
  'src/products/billx/invoices/invoices.controller.ts',
  'src/products/billx/purchases/purchases.controller.ts',
  'src/products/billx/imports/imports.controller.ts'
];

files.forEach(f => {
  const p = path.join(__dirname, f);
  if (fs.existsSync(p)) {
    replaceInFile(p);
  }
});
