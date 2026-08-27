import * as fs from 'fs';
import * as path from 'path';

const file = path.join(__dirname, '../prisma/schema.prisma');
let text = fs.readFileSync(file, 'utf-8');

// 1. Add fields to DeliveryChallan
const dcTarget = `  notes       String?`;
const dcReplacement = `  notes       String?
  // Transporter & Logistics
  transporterName   String?
  transporterId     String? // GSTIN or Transporter ID
  transportMode     String? // Road, Rail, Air, Ship
  vehicleNo         String?
  vehicleType       String? // Regular or ODC
  distance          Int?    // Pin-code to Pin-code distance
  
  // E-Way Bill
  ewayBillNo        String?
  ewayBillDate      DateTime?
  ewayBillValidUpto DateTime?`;

if (!text.includes('ewayBillValidUpto')) {
  text = text.replace(dcTarget, dcReplacement);
}

fs.writeFileSync(file, text);
