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

const replaceRules = [
    {
        // Add fraction digits to any toLocaleString('en-IN') that doesn't have options
        regex: /toLocaleString\('en-IN'\)/g,
        replacement: "toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })"
    },
    {
        // Enforce 2 decimals for any toLocaleString('en-IN', { ... }) that might already exist but might have 1 or 0
        regex: /toLocaleString\('en-IN',\s*\{[^}]*\}\)/g,
        replacement: "toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })"
    }
];

let modifiedCount = 0;

walkDir('./src', function(filePath) {
    if (!filePath.endsWith('.tsx') && !filePath.endsWith('.ts')) return;

    let content = fs.readFileSync(filePath, 'utf8');
    let original = content;

    replaceRules.forEach(rule => {
        content = content.replace(rule.regex, rule.replacement);
    });

    if (content !== original) {
        fs.writeFileSync(filePath, content, 'utf8');
        console.log(`Updated: ${filePath}`);
        modifiedCount++;
    }
});

console.log(`Total files updated: ${modifiedCount}`);
