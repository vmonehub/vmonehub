const baseUrl = 'http://localhost:3000';

async function run() {
    console.log('--- STARTING E2E TEST ---');

    try {
        // 1. Register Sales User
        const email = `sales_${Date.now()}@test.com`;
        console.log(`\n1. Registering Sales Executive (${email})...`);
        const regRes = await fetch(`${baseUrl}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: email,
                password: 'password123',
                role: 'SALES_EXECUTIVE',
                phone: '9003112971'
            })
        });

        if (!regRes.ok) throw new Error(`Register failed: ${regRes.statusText} - ${await regRes.text()}`);
        const user = await regRes.json();
        console.log('User created:', user.id);

        // 2. Create Sales Profile
        console.log('\n2. Creating Sales Profile...');
        const profRes = await fetch(`${baseUrl}/sales/profile`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: user.id })
        });
        if (!profRes.ok) throw new Error(`Profile creation failed: ${profRes.statusText}`);
        const profile = await profRes.json();
        console.log('Sales Profile created:', profile.id);

        // 3. Register Tenant
        console.log('\n3. Registering Tenant (Standard Shop)...');
        const tenantRes = await fetch(`${baseUrl}/sales/register-tenant`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                salesId: profile.id,
                name: "Test Shop " + Date.now(),
                businessType: "RETAIL",
                phone: "9442317887",
                planId: "basic-plan"
            })
        });
        if (!tenantRes.ok) throw new Error(`Tenant registration failed: ${tenantRes.statusText}`);
        const tenant = await tenantRes.json();
        console.log('Tenant created:', tenant.id, tenant.name);

        // 4. Create Invoice
        console.log('\n4. Creating Invoice for Tenant...');
        const invRes = await fetch(`${baseUrl}/invoices`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                tenantId: tenant.id,
                customerName: "Walking Customer",
                items: [
                    { name: "Milk", price: 50, quantity: 2, taxRate: 5 },
                    { name: "Bread", price: 40, quantity: 1, taxRate: 0 }
                ]
            })
        });
        if (!invRes.ok) throw new Error(`Invoice creation failed: ${invRes.statusText}`);
        const invoice = await invRes.json();
        console.log('Invoice created:', invoice.number, 'Grand Total:', invoice.grandTotal);

        // 5. Get Dashboard
        console.log('\n5. Fetching Sales Dashboard...');
        const dashRes = await fetch(`${baseUrl}/sales/${profile.id}/dashboard`);
        if (!dashRes.ok) throw new Error(`Dashboard fetch failed: ${dashRes.statusText}`);
        const dashboard = await dashRes.json();
        console.log('Dashboard Data:');
        console.log(`- Commissions: ${dashboard.commissions.length}`);
        console.log(`- Activations: ${dashboard.activations.length}`);

        console.log('\n--- TEST COMPLETED SUCCESSFULLY ---');
    } catch (err) {
        console.error('Test Failed:', err);
    }
}

run();
