function decodeBase64Url(value) {
    try {
        const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
        const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
        const binary = atob(padded);
        const bytes = Array.from(binary, (char) =>
            `%${char.charCodeAt(0).toString(16).padStart(2, '0')}`,
        ).join('');
        return decodeURIComponent(bytes);
    } catch (e) {
        console.error(e);
        return null;
    }
}

function parseAuthToken(token) {
    const raw = String(token || '').trim();
    if (!raw) return null;
    const parts = raw.split('.');
    if (parts.length < 2) return null;
    const payloadRaw = decodeBase64Url(parts[1]);
    if (!payloadRaw) return null;
    try {
        return JSON.parse(payloadRaw);
    } catch (e) {
        console.error(e);
        return null;
    }
}

const token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VybmFtZSI6ImFkbWluQHZtb25laHViLmNvbSIsInN1YiI6IjM4MzJjYzgzLTBjM2MtNDY4MC1hYWE5LTlkMjJiZDY0ZDUxMSIsImlkIjoiMzgzMmNjODMtMGMzYy00NjgwLWFhYTktOWQyMmJkNjRkNTExIiwicm9sZSI6IlNVUEVSX0FETUlOIiwidGVuYW50SWQiOm51bGwsImJyYW5jaElkIjpudWxsLCJ0ZW5hbnRJZHMiOltdLCJ0ZW5hbnRSb2xlc0J5SWQiOnt9LCJhcHBBY2Nlc3MiOlsiYWRtaW4tcGFuZWwiLCJzYWxlcy1wYW5lbCIsInZtYmlsbHgiLCJ2bXRhc2t4IiwibW9iaWxlIl0sInByb2R1Y3RzIjpbInZtYmlsbHgiLCJ2bXRhc2t4Iiwic2FsZXMiLCJhZG1pbiJdLCJnbG9iYWxBdXRoIjp0cnVlLCJpYXQiOjE3ODg0NjQzMzQsImV4cCI6MTc4OTA2OTEzNH0.anzMi66DRakAdsdcp_d2x83pt9rhYll8vY4mKh6wX_M";
console.log(parseAuthToken(token));
