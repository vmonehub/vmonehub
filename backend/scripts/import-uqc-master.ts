import * as fs from 'fs';
import * as path from 'path';
import * as xlsx from 'xlsx';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const normalize = (value: string) =>
  value.toLowerCase().replace(/[^a-z0-9]/g, '');

function pickKey(keys: string[], kinds: 'code' | 'description' | 'type') {
  if (kinds === 'code') {
    return keys.find((k) => {
      const n = normalize(k);
      return (
        n.includes('uqccode') ||
        n === 'code' ||
        n.includes('quantitycode') ||
        n === 'uqc'
      );
    });
  }

  if (kinds === 'description') {
    const quantity = keys.find((k) => {
      const n = normalize(k);
      return n === 'quantity' || n.includes('quantityname');
    });
    if (quantity) return quantity;

    return keys.find((k) => {
      const n = normalize(k);
      return n.includes('description') || n.includes('desc') || n.includes('name');
    });
  }

  return keys.find((k) => {
    const n = normalize(k);
    return n === 'quantitytype' || n.includes('qtytype') || n === 'type';
  });
}

async function main() {
  const input = process.argv[2];
  if (!input) {
    throw new Error(
      'Usage: npx ts-node scripts/import-uqc-master.ts "/absolute/path/to/file.xlsx"',
    );
  }

  const filePath = path.resolve(input);
  if (!fs.existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  const workbook = xlsx.readFile(filePath);
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows: any[] = xlsx.utils.sheet_to_json(sheet);

  if (!rows.length) {
    console.log('No rows found in sheet.');
    return;
  }

  const keys = Object.keys(rows[0] || {});
  const codeKey = pickKey(keys, 'code');
  const descKey = pickKey(keys, 'description');
  const typeKey = pickKey(keys, 'type');

  if (!codeKey || !descKey) {
    throw new Error(
      `Could not detect required columns. Found: ${keys.join(', ')}`,
    );
  }

  let created = 0;
  let updated = 0;
  const seen = new Set<string>();

  for (const row of rows) {
    const code = String(row[codeKey] ?? '').trim();
    const description = String(row[descKey] ?? '').trim();
    const type = typeKey ? String(row[typeKey] ?? '').trim() : 'UQC';

    if (!code || !description || seen.has(code)) continue;
    seen.add(code);

    const existing = await prisma.uQCMaster.findUnique({ where: { code } });

    await prisma.uQCMaster.upsert({
      where: { code },
      update: { description, type: type || 'UQC' },
      create: { code, description, type: type || 'UQC' },
    });

    if (existing) updated++;
    else created++;
  }

  const total = created + updated;
  console.log(
    `UQC import completed. Processed: ${total}, Created: ${created}, Updated: ${updated}`,
  );
}

main()
  .catch((error) => {
    console.error('UQC import failed:', error.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
