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
    // Search for any local declarations of formatINR
    // e.g. const formatINR = (value: number) => `₹${value.toLocaleString('en-IN')}`;
    // We want to force { minimumFractionDigits: 2, maximumFractionDigits: 2 } regardless of what's there
    regex: /(toLocaleString\('en-IN'(?:\s*,\s*\{[^}]*\})?\))/g,
    replacement: "toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })"
  },
  {
      // specific catch for formatINR in utils or similar where it's defined
      regex: /currency: 'INR'(?!\s*,\s*minimumFractionDigits)/g,
      replacement: "currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2"
  },
  {
      // catch formatting in generic toLocaleString()
      regex: /\.toLocaleString\(\)(?!\s*,\s*\{)/g,
      replacement: ".toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })"
  }
];

let modifiedCount = 0;

walkDir('./src', function(filePath) {
    if (!filePath.endsWith('.tsx') && !filePath.endsWith('.ts') && !filePath.endsWith('.js')) return;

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
