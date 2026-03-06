/* eslint-disable */
const fs = require('fs');
const glob = require('glob');

const pattern = 'src/**/*.{ts,tsx}';
glob.sync(pattern).forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    const regex = /(new\s+Date\([^)]*\)\.toLocaleString\('en-IN')(?:\s*,\s*\{\s*minimumFractionDigits:\s*2\s*,\s*maximumFractionDigits:\s*2\s*\})/g;
    
    if (regex.test(content)) {
        console.log(`Fixing ${file}`);
        content = content.replace(regex, '$1');
        fs.writeFileSync(file, content);
    }
});
