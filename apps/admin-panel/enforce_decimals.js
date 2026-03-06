/* eslint-disable */
const fs = require('fs');
const path = require('path');

function walkDir(dir, callback) {
    fs.readdirSync(dir).forEach(f => {
        let dirPath = path.join(dir, f);
        let isDirectory = fs.statSync(dirPath).isDirectory();
        isDirectory ? walkDir(dirPath, callback) : callback(dirPath);
    });
}

const rgx1 = /toLocaleString\('en-IN'\)/g;
const rgx2 = /toLocaleString\('en-IN',\s*\{\s*\}\)/g;
const rgx3 = /Number\(value\)\.toLocaleString\('en-IN'\)/g;

let modifiedCount = 0;

walkDir('./src', function(filePath) {
    if (!filePath.endsWith('.tsx') && !filePath.endsWith('.ts')) return;

    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    content = content.replace(rgx1, "toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })");
    content = content.replace(rgx2, "toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })");

    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`Updated: ${filePath}`);
        modifiedCount++;
    }
});

console.log(`Total files updated: ${modifiedCount}`);
