// Quick test to check if products have taxRate
const API_URL = 'http://localhost:4000';

// You'll need to replace this with a valid token from your browser
const TOKEN = 'YOUR_TOKEN_HERE';

fetch(`${API_URL}/items`, {
    headers: { 'Authorization': `Bearer ${TOKEN}` }
})
    .then(res => res.json())
    .then(data => {
        console.log('\n📊 Product GST Status:\n');
        data.slice(0, 5).forEach(item => {
            console.log(`${item.name}`);
            console.log(`  SKU: ${item.sku || 'N/A'}`);
            console.log(`  HSN: ${item.hsnCode || 'N/A'}`);
            console.log(`  Tax Rate: ${item.taxRate}%`);
            console.log('');
        });

        const withoutGst = data.filter(i => !i.taxRate || i.taxRate === 0);
        console.log(`\n⚠️  ${withoutGst.length} out of ${data.length} products have 0% GST\n`);
    })
    .catch(err => console.error('Error:', err));
