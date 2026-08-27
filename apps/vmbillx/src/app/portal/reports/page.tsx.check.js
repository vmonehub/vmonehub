
import fs from 'fs';

const content = fs.readFileSync('/Users/balamurugan/Workspace/vmonehub/apps/vmbillx/src/app/portal/reports/page.tsx', 'utf8');

let curly = 0;
let parens = 0;
let insideTag = false;

for (let i = 0; i < content.length; i++) {
    const char = content[i];
    if (char === '{') curly++;
    if (char === '}') curly--;
    if (char === '(') parens++;
    if (char === ')') parens--;
    
    if (curly < 0 || parens < 0) {
        console.log(`Unbalanced at index ${i} (line ${content.substring(0, i).split('\n').length}): curly=${curly}, parens=${parens}`);
        // Reset to continue searching
        if (curly < 0) curly = 0;
        if (parens < 0) parens = 0;
    }
}

console.log(`Final balance: curly=${curly}, parens=${parens}`);
