
const XLSX = require('xlsx');
const path = require('path');

const filePath = path.join(__dirname, '../HSN_SAC.xlsx');
try {
    const workbook = XLSX.readFile(filePath);
    const sacSheet = workbook.Sheets['SAC_MSTR'];

    if (!sacSheet) {
        console.log("SAC_MSTR sheet NOT found!");
    } else {
        console.log("SAC_MSTR sheet found.");
        // Log first 5 rows of raw data (header: 1 means array of arrays)
        const dataArr = XLSX.utils.sheet_to_json(sacSheet, { header: 1 });
        console.log("First 5 rows (array):");
        console.log(JSON.stringify(dataArr.slice(0, 5), null, 2));

        // Log first 5 rows of object data (default)
        const dataObj = XLSX.utils.sheet_to_json(sacSheet);
        console.log("\nFirst 5 rows (object):");
        console.log(JSON.stringify(dataObj.slice(0, 5), null, 2));
    }

} catch (e) {
    console.error("Error:", e.message);
}
