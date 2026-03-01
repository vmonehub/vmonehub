const http = require('http');

const data = JSON.stringify({
    state: "Tamil Nadu",
    stateCode: "33",
    city: "Chennai"
});

const options = {
    hostname: 'localhost',
    port: 4000,
    path: '/tenants/some-tenant-id-here', // Needs a real ID
    method: 'PATCH',
    headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length
    }
};

const req = http.request(options, res => {
    console.log(`statusCode: ${res.statusCode}`);
    res.on('data', d => {
        process.stdout.write(d);
    });
});

req.on('error', error => {
    console.error(error);
});

req.write(data);
req.end();
