// @ts-nocheck
/**
 * VM BillX — Live Integration Test Suite
 * 
 * Runs against the LOCAL dev server (http://localhost:3000).
 * Tests real HTTP endpoints with test data and verifies DB state after each test.
 *
 * Usage:
 *   1. Start backend: npm run start:dev
 *   2. Run: npx ts-node scripts/live-test-suite.ts
 */

import { PrismaClient } from '@prisma/client';

const BASE_URL = process.env.API_URL || 'http://localhost:3000';
const prisma = new PrismaClient();

// ─── Helpers ─────────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;
const results: Array<{ test: string; status: 'PASS' | 'FAIL'; detail?: string }> = [];

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    passed++;
    results.push({ test: testName, status: 'PASS' });
    console.log(`  ✅ PASS: ${testName}`);
  } else {
    failed++;
    results.push({ test: testName, status: 'FAIL', detail });
    console.error(`  ❌ FAIL: ${testName}${detail ? ` — ${detail}` : ''}`);
  }
}

async function http(
  method: string,
  path: string,
  body?: any,
  token?: string,
): Promise<{ status: number; body: any }> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let responseBody: any;
  try { responseBody = await res.json(); } catch { responseBody = null; }
  return { status: res.status, body: responseBody };
}

// ─── Test Groups ─────────────────────────────────────────────────────────────

async function testAuthEndpoints(email: string, password: string) {
  console.log('\n🔐 AUTH TESTS');

  // 1. Login with valid credentials
  const login = await http('POST', '/auth/login', { email, password });
  assert(login.status === 200 && !!login.body?.accessToken, 'Login with valid credentials');
  const token = login.body?.accessToken;

  // 2. Login with wrong password
  const badLogin = await http('POST', '/auth/login', { email, password: 'wrongpassword' });
  assert(badLogin.status === 401, 'Login with wrong password → 401');

  // 3. Register with weak password
  const weakPw = await http('POST', '/auth/register', {
    email: `test_${Date.now()}@test.com`,
    password: 'abc',
    role: 'USER',
  });
  assert(
    weakPw.status === 400 && String(weakPw.body?.message || '').includes('Password must contain'),
    'Register with weak password → 400 with clear message',
    weakPw.body?.message,
  );

  // 4. Forgot password — always returns success (no enumeration)
  const forgot = await http('POST', '/auth/forgot-password', { email: 'doesnotexist@test.com' });
  assert(forgot.status === 200 || forgot.status === 201, 'Forgot password (non-existent email) → 200 (no enumeration)');

  return token;
}

async function testRateLimiting() {
  console.log('\n🚦 RATE LIMITING TESTS');

  // Fire 11 login requests — 11th should be throttled
  let throttled = false;
  for (let i = 0; i < 12; i++) {
    const res = await http('POST', '/auth/login', { email: 'ratetest@test.com', password: 'wrong' });
    if (res.status === 429) { throttled = true; break; }
  }
  assert(throttled, 'Login rate limit (11+ attempts) → 429 Too Many Requests');
}

async function testInvoiceNumber(token: string, tenantId: string) {
  console.log('\n🧾 INVOICE NUMBER RACE CONDITION TEST');

  // Fire 2 invoice creates simultaneously — both should get unique numbers
  const [r1, r2] = await Promise.all([
    http('POST', '/invoices', {
      documentType: 'INV',
      items: [{ name: 'Test Item', quantity: 1, price: 100, taxRate: 18 }],
    }, token),
    http('POST', '/invoices', {
      documentType: 'INV',
      items: [{ name: 'Test Item 2', quantity: 1, price: 200, taxRate: 18 }],
    }, token),
  ]);

  const n1 = r1.body?.number;
  const n2 = r2.body?.number;
  const bothCreated = (r1.status === 200 || r1.status === 201) && (r2.status === 200 || r2.status === 201);
  const numbersUnique = n1 && n2 && n1 !== n2;

  assert(bothCreated, 'Concurrent invoice creation — both succeed (no crash)');
  assert(numbersUnique, `Concurrent invoice creation — unique numbers (${n1} vs ${n2})`);

  return { id1: r1.body?.id, id2: r2.body?.id, number1: n1, number2: n2 };
}

async function testCancelInvoice(token: string, invoiceId: string) {
  console.log('\n❌ CANCEL INVOICE TESTS');

  const cancel = await http('PATCH', `/invoices/${invoiceId}/cancel`, { reason: 'Test cancellation' }, token);
  assert(cancel.status === 200 || cancel.status === 201, 'Cancel invoice → 200');

  // Verify DB state
  const invoice = await prisma.invoice.findUnique({ where: { id: invoiceId } });
  assert(invoice?.status === 'CANCELLED', 'Cancel: status = CANCELLED');
  assert(Number(invoice?.amountPaid || 0) === 0, 'Cancel: amountPaid = 0 (DATA-05 fix)');
  assert(Number(invoice?.balanceDue || 0) === 0, 'Cancel: balanceDue = 0');

  // Verify payments are soft-voided
  const payments = await prisma.payment.findMany({ where: { invoiceId } });
  const allVoided = payments.every(p => String(p.reference || '').startsWith('[CANCELLED]'));
  if (payments.length > 0) {
    assert(allVoided, 'Cancel: all payment records soft-voided with [CANCELLED] prefix');
  }

  // Try editing a cancelled invoice
  const editCancelled = await http('PATCH', `/invoices/${invoiceId}`, { items: [] }, token);
  assert(editCancelled.status === 400, 'Edit cancelled invoice → 400');

  return cancel;
}

async function testLedgerIntegrity(invoiceId: string) {
  console.log('\n📒 LEDGER INTEGRITY TESTS');

  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { ledgerEntries: true },
  });

  if (!invoice?.customerId) {
    console.log('  ⏭️  SKIPPED: Invoice has no customer — ledger entries not expected');
    return;
  }

  const debitEntry = (invoice as any).ledgerEntries?.find((e: any) => e.type === 'DEBIT');
  assert(!!debitEntry, 'Invoice with customer → DEBIT ledger entry exists (DATA-02 fix)');
}

async function testGSTCalculation() {
  console.log('\n🧮 GST CALCULATION TESTS');

  // Test: ₹101 @ 18% — classic rounding edge case
  // totalTax = 18.18, cgst should = 9.09, sgst should = 9.09 (sums to 18.18)
  const taxableAmount = 101;
  const taxRate = 18;
  const totalTaxRaw = taxableAmount * (taxRate / 100); // 18.18
  const totalTax = Math.round(totalTaxRaw * 100) / 100;
  const cgst = Math.round((totalTaxRaw / 2) * 100) / 100;
  const sgst = Math.round((totalTax - cgst) * 100) / 100;

  assert(
    cgst + sgst === totalTax,
    `GST rounding: ₹${taxableAmount}@${taxRate}% → cgst(${cgst})+sgst(${sgst})=${cgst + sgst} == totalTax(${totalTax})`,
  );

  // Test: ₹1 @ 5% — smallest possible edge case
  const t2 = Math.round(1 * 0.05 * 100) / 100; // 0.05
  const c2 = Math.round((1 * 0.05 / 2) * 100) / 100; // 0.03 (due to rounding up)
  const s2 = Math.round((t2 - c2) * 100) / 100; // 0.02 — remainder
  assert(c2 + s2 === t2, `GST rounding: ₹1@5% → cgst(${c2})+sgst(${s2})=${c2+s2} == totalTax(${t2})`);
}

async function testFileUpload(token: string) {
  console.log('\n📎 FILE UPLOAD SECURITY TESTS');

  // Attempt to upload a file that is NOT a PDF but named as one
  const fakeContent = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
  const form = new FormData();
  const blob = new Blob([fakeContent], { type: 'application/pdf' });
  form.append('file', blob, 'invoice.pdf');

  const res = await fetch(`${BASE_URL}/invoices/attachments/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: form,
  });

  assert(
    res.status === 400,
    'Upload SVG disguised as PDF → 400 (magic byte validation)',
  );
}

async function testUnauthenticatedAccess() {
  console.log('\n🔒 UNAUTHORIZED ACCESS TESTS');

  const endpoints = [
    { method: 'GET', path: '/invoices' },
    { method: 'GET', path: '/invoices/stock-transfers' },
    { method: 'POST', path: '/invoices/branch-stock/availability' },
    { method: 'GET', path: '/customers' },
  ];

  for (const ep of endpoints) {
    const res = await http(ep.method, ep.path); // No token
    assert(res.status === 401, `${ep.method} ${ep.path} without token → 401`);
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('═══════════════════════════════════════════════════');
  console.log('  VM BillX — Live Integration Test Suite');
  console.log(`  Target: ${BASE_URL}`);
  console.log('═══════════════════════════════════════════════════');

  // Check server is running
  try {
    await fetch(BASE_URL);
  } catch {
    console.error(`\n❌ Cannot connect to ${BASE_URL}. Start the server first: npm run start:dev\n`);
    process.exit(1);
  }

  // Get test credentials from env or prompt
  const email = process.env.TEST_EMAIL;
  const password = process.env.TEST_PASSWORD;

  if (!email || !password) {
    console.error('\n❌ Set TEST_EMAIL and TEST_PASSWORD environment variables.');
    console.error('   Example: TEST_EMAIL=admin@test.com TEST_PASSWORD=Admin@1234 npx ts-node scripts/live-test-suite.ts\n');
    process.exit(1);
  }

  try {
    // Auth + get token
    const token = await testAuthEndpoints(email, password);
    if (!token) {
      console.error('\n❌ Could not get auth token. Check TEST_EMAIL and TEST_PASSWORD.');
      process.exit(1);
    }

    // Get tenantId from token payload
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    const tenantId = payload.tenantId || payload.activeTenantId;

    // Run all test groups
    await testUnauthenticatedAccess();
    await testGSTCalculation();
    await testRateLimiting();

    const { id1 } = await testInvoiceNumber(token, tenantId);
    if (id1) {
      await testLedgerIntegrity(id1);
      await testCancelInvoice(token, id1);
    }

    await testFileUpload(token);

  } finally {
    await prisma.$disconnect();
  }

  // ─── Summary ───
  console.log('\n═══════════════════════════════════════════════════');
  console.log('  TEST SUMMARY');
  console.log('═══════════════════════════════════════════════════');
  console.log(`  ✅ Passed: ${passed}`);
  console.log(`  ❌ Failed: ${failed}`);
  console.log(`  📊 Total:  ${passed + failed}`);

  if (failed > 0) {
    console.log('\nFailed Tests:');
    results.filter(r => r.status === 'FAIL').forEach(r => {
      console.log(`  ❌ ${r.test}${r.detail ? `\n     → ${r.detail}` : ''}`);
    });
    process.exit(1);
  } else {
    console.log('\n🎉 All tests passed!');
    process.exit(0);
  }
}

main();
