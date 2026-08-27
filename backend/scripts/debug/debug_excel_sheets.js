
const XLSX = require('xlsx');
const path = require('path');

const filePath = path.join(__dirname, '../HSN_SAC.xlsx');
try {
    const workbook = XLSX.readFile(filePath);
    console.log("Sheet Names:", workbook.SheetNames);

    workbook.SheetNames.forEach(sheetName => {
        const sheet = workbook.Sheets[sheetName];
        const data = XLSX.utils.sheet_to_json(sheet, { header: 1 });
        console.log(`\n--- Sheet: ${sheetName} ---`);
        console.log("Headers:", data[0]);
        console.log("First Row:", data[1]);
    });
} catch (e) {
    console.error("Error reading file:", e.message);
}
