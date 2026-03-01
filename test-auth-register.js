const fetch = require('node-fetch');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function run() {
    console.log("1. Logging in...");
    const loginRes = await fetch('http://localhost:4000/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: '1', password: '1' })
    });

    if (!loginRes.ok) {
        console.error("Login failed:", await loginRes.text());
        return;
    }

    const tokenData = await loginRes.json();
    const token = tokenData.access_token;
    console.log("Logged in!", token ? "Got token" : "No token");

    console.log("2. Registering Tenant...");
    const registerRes = await fetch('http://localhost:4000/sales/register-tenant', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
            name: "API Test Pincode Tenant",
            contactPerson: "Api Tester",
            businessType: "Retail",
            phone: "9199999999",
            email: "apitestpincode@example.com",
            password: "password123",
            street: "API Street",
            locality: "API Locality",
            city: "API City",
            state: "Tamil Nadu",
            stateCode: "33",
            pincode: "600123",
            region: "URBAN"
        })
    });

    const regResponseText = await registerRes.text();
    console.log("Status:", registerRes.status);
    console.log("Response:", regResponseText);

    console.log("3. Checking Database...");
    const tenant = await prisma.tenant.findFirst({
        where: { name: "API Test Pincode Tenant" },
        orderBy: { createdAt: 'desc' },
        select: { id: true, name: true, pincode: true }
    });

    console.log("Tenant in DB:", tenant);

    if (tenant) {
        await prisma.tenant.delete({ where: { id: tenant.id } });
    }
    await prisma.$disconnect();
}

run().catch(console.error);
