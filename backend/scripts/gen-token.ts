import * as jwt from 'jsonwebtoken';

const JWT_SECRET = "super-secret-key-change-in-production";
const payload = {
    sub: "055a10f8-0395-4032-91a0-b4d4c19f39e5", // Sathya user ID
    username: "sathya@gmail.com",
    role: "TENANT_ADMIN",
    tenantId: "9bf15ce2-9f3b-404e-b127-0de85e7cd2bb" // Sathya Steel
};

const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '1h' });
console.log(token);
