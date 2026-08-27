const fs = require('fs');
const path = require('path');

function getAllFiles(dirPath, arrayOfFiles) {
  const files = fs.readdirSync(dirPath);
  arrayOfFiles = arrayOfFiles || [];
  files.forEach(function(file) {
    if (fs.statSync(path.join(dirPath, file)).isDirectory()) {
      arrayOfFiles = getAllFiles(path.join(dirPath, file), arrayOfFiles);
    } else {
      if (file.endsWith('.tsx') || file.endsWith('.ts') || file.endsWith('.css')) {
        arrayOfFiles.push(path.join(dirPath, file));
      }
    }
  });
  return arrayOfFiles;
}

const files = getAllFiles('src');
const classMap = {};

files.forEach(file => {
  const content = fs.readFileSync(file, 'utf8');
  // Match standard Tailwind class names loosely
  const regex = /(?:className=|class=)["'{\`]+([^"'}\`]+)["'}\`]+/g;
  let match;
  while ((match = regex.exec(content)) !== null) {
    const classes = match[1].split(/\s+/);
    classes.forEach(c => {
      // Remove conditional logic artifacts
      c = c.replace(/[\$\{\}\?'\:]/g, '');
      if (c.trim()) {
        classMap[c] = (classMap[c] || 0) + 1;
      }
    });
  }
});

const colors = Object.keys(classMap).filter(c => c.startsWith('text-') || c.startsWith('bg-') || c.startsWith('border-') || c.startsWith('ring-'));
colors.sort((a, b) => classMap[b] - classMap[a]);

const fonts = Object.keys(classMap).filter(c => c.startsWith('font-') || c.startsWith('text-xs') || c.startsWith('text-sm') || c.startsWith('text-base') || c.startsWith('text-md') || c.startsWith('text-lg') || c.startsWith('text-xl') || c.startsWith('text-2xl') || c.startsWith('leading-') || c.startsWith('tracking-'));
fonts.sort((a, b) => classMap[b] - classMap[a]);

console.log("--- COLORS ---");
colors.slice(0, 30).forEach(c => console.log(`${c}: ${classMap[c]}`));

console.log("\n--- FONTS ---");
fonts.slice(0, 30).forEach(c => console.log(`${c}: ${classMap[c]}`));
