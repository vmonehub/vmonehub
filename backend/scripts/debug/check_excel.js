
const xlsx = require('xlsx');
const filename = '/Users/balamurugan/Workspace/vmark-ledger/Pin Codes of Tamil Nadu_number.xlsx';
const workbook = xlsx.readFile(filename);

const sheetName = 'Sheet1';
console.log(`Checking sheet: ${sheetName}`);
const sheet = workbook.Sheets[sheetName];
const data = xlsx.utils.sheet_to_json(sheet, { header: 1 });
console.log('First 3 rows:', data.slice(0, 3));
