const http = require('http');

const payload = JSON.stringify({
    name: "Test API Tenant",
    contactPerson: "Test Person",
    businessType: "Retail",
    phone: "9999999998",
    email: "testapi@example.com",
    password: "password123",
    street: "Test Street",
    locality: "Test Loc",
    city: "Test City",
    state: "Tamil Nadu",
    stateCode: "33",
    pincode: "600001",
    region: "URBAN"
});

const options = {
    hostname: 'localhost',
    port: 4000,
    path: '/sales/register-tenant',
    method: 'POST',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
    }
};

const req = http.request(options, (res) => {
    let body = '';
    res.on('data', (d) => { body += d; });
    res.on('end', () => {
        console.log('Status:', res.statusCode);
        console.log('Response:', body);
    });
});

req.on('error', (e) => {
    console.error('Problem with request:', e.message);
});

req.write(payload);
req.end();
