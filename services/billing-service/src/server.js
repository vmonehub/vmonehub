const http = require('http');

const serviceName = process.env.SERVICE_NAME || 'billing-service';
const port = Number(process.env.PORT || 4002);

const server = http.createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');

  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', service: serviceName, port }));
    return;
  }

  if (url.pathname === '/ready') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        service: serviceName,
        ready: true,
        database: process.env.DATABASE_NAME || null,
      }),
    );
    return;
  }

  if (url.pathname === '/billing/payments/policy') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        owner: 'billing-service',
        database: process.env.DATABASE_NAME || 'billing_db',
        ledgerTable: process.env.PAYMENT_LEDGER_TABLE || 'payments',
        note: 'Payment is common and must be centralized in Billing Service.',
      }),
    );
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ service: serviceName, message: 'Not found' }));
});

server.listen(port, () => {
  console.log(serviceName + ' listening on port ' + port);
});
