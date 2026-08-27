import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../prisma/schema.prisma');
let text = fs.readFileSync(file, 'utf-8');

const dcTarget = `  notes      String?`;
const dcReplacement = `  notes      String?
  transporterName   String?
  transporterId     String?
  transportMode     String?
  vehicleNo         String?
  vehicleType       String?
  distance          Int?
  ewayBillNo        String?
  ewayBillDate      DateTime?
  ewayBillValidUpto DateTime?`;

if (!text.includes('ewayBillValidUpto')) {
  text = text.replace(dcTarget, dcReplacement);
  fs.writeFileSync(file, text);
}
