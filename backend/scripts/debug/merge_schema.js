const fs = require('fs');

const oldSchema = fs.readFileSync('schema_original.prisma', 'utf8');
const newSchema = fs.readFileSync('prisma/schema.prisma', 'utf8');

const getBlocks = (schema) => {
    const blocks = new Map();
    let currentBlock = [];
    let currentName = null;
    let type = null;

    schema.split('\n').forEach(line => {
        const match = line.match(/^(model|enum)\s+(\w+)\s*\{/);
        if (match) {
            type = match[1];
            currentName = match[2];
            currentBlock = [line];
        } else if (currentName) {
            currentBlock.push(line);
            if (line.match(/^\}/)) {
                blocks.set(currentName, currentBlock.join('\n'));
                currentName = null;
            }
        }
    });
    return blocks;
};

const oldBlocks = getBlocks(oldSchema);
const newBlocks = getBlocks(newSchema);

let missingBlocks = [];
oldBlocks.forEach((content, name) => {
    if (!newBlocks.has(name)) {
        console.log(`Missing block found: ${name}`);
        missingBlocks.push(content);
    }
});

if (missingBlocks.length > 0) {
    fs.appendFileSync('prisma/schema.prisma', '\n\n' + missingBlocks.join('\n\n') + '\n');
    console.log(`Appended ${missingBlocks.length} missing models/enums to prisma/schema.prisma`);
} else {
    console.log("No missing blocks found.");
}
