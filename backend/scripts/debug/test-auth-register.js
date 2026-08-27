const http = require('http');
const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

function request(options, body) {
    return new Promise((resolve, reject) => {
        const req = http.request(options, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => resolve({ status: res.statusCode, data }));
        });
        req.on('error', reject);
        if (body) req.write(body);
        req.end();
    });
}

async function run() {
    try {
        console.log("1. Logging in...");
        const loginData = JSON.stringify({ email: '1', password: '1' });
        const loginRes = await request({
            hostname: 'localhost', port: 4000, path: '/auth/login', method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Content-Length': loginData.length }
        }, loginData);

        const token = JSON.parse(loginRes.data).access_token;
        console.log("Logged in!", token ? "Got token" : "No token");

        console.log("2. Registering Tenant...");
        const regData = JSON.stringify({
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
            region: "URBAN",
            isTrial: true
        });
        const registerRes = await request({
            hostname: 'localhost', port: 4000, path: '/sales/register-tenant', method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
                'Content-Length': regData.length
            }
        }, regData);
        console.log("Status:", registerRes.status);
        console.log("Response:", registerRes.data);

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
    } catch (error) {
        console.error("Error:", error);
    } finally {
        await prisma.$disconnect();
    }
}

run();
