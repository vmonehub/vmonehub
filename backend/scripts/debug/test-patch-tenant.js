const http = require('http');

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

        // Reliance Trade Corporation ID
        const tenantId = 'f691c759-9a2a-454e-8c8c-24bd4e53fbe0';

        console.log("2. Updating Tenant...");
        const patchData = JSON.stringify({
            pincode: "600001"
        });
        const patchRes = await request({
            hostname: 'localhost', port: 4000, path: `/tenants/${tenantId}`, method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
                'Content-Length': patchData.length
            }
        }, patchData);
        console.log("Status:", patchRes.status);
        console.log("Response:", patchRes.data);
    } catch (error) {
        console.error("Error:", error);
    }
}

run();
