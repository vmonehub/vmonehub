const fs = require('fs');

const files = [
    'apps/vmbillx/src/app/portal/reports/page.tsx',
    'apps/vmbillx/src/app/portal/subscription/page.tsx',
    'apps/vmbillx/src/app/portal/inventory/page.tsx',
    'apps/vmbillx/src/app/portal/purchases/ledger/page.tsx'
];

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    
    // Avoid double processing
    if (content.includes('fallback={<div className="p-8 text-center text-gray-500">Loading')) return;

    // Add Suspense import if missing
    if (!content.includes('Suspense')) {
        content = content.replace(/import\s+(?:React,\s*)?{\s*([^}]+)\s*}\s+from\s+['"]react['"];?/, (match, p1) => {
            return `import React, { ${p1}, Suspense } from 'react';`;
        });
        
        // If it still didn't add it, just shove it at the top after 'use client';
        if (!content.includes('Suspense')) {
            content = content.replace(/('use client';\s*)/, `$1import { Suspense } from 'react';\n`);
        }
    }

    const match = content.match(/export default function ([a-zA-Z0-9_]+)\s*\(\)\s*\{/);
    if (match) {
        const funcName = match[1];
        const newFuncName = `${funcName}Content`;
        
        content = content.replace(match[0], `function ${newFuncName}() {`);
        
        content += `\n\nexport default function ${funcName}() {\n    return (\n        <Suspense fallback={<div className="p-8 text-center text-gray-500">Loading...</div>}>\n            <${newFuncName} />\n        </Suspense>\n    );\n}\n`;
        
        fs.writeFileSync(file, content);
        console.log(`Updated ${file}`);
    } else {
        console.log(`Could not find export default in ${file}`);
    }
});
