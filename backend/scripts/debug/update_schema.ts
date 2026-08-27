import * as fs from 'fs';

let schema = fs.readFileSync('prisma/schema.prisma', 'utf8');

// The regex matches any line ending with `Decimal` or `Decimal?` or `Decimal @default...` 
// and replaces the type declaration with `Decimal @db.Decimal(14,2)`
// We'll use a replacer function to be very precise

schema = schema.replace(/(\w+\s+)Decimal(\?)?(\s*.*)/g, (match, p1, p2, p3) => {
  const isOptional = p2 || '';
  return `${p1}Decimal${isOptional} @db.Decimal(14,2)${p3}`;
});

fs.writeFileSync('prisma/schema.prisma', schema, 'utf8');
console.log('Schema updated successfully!');
