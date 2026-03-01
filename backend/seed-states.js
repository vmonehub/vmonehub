const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const INDIAN_STATES = [
    { name: 'Jammu and Kashmir', code: 'JK', gstCode: '01' },
    { name: 'Himachal Pradesh', code: 'HP', gstCode: '02' },
    { name: 'Punjab', code: 'PB', gstCode: '03' },
    { name: 'Chandigarh', code: 'CH', gstCode: '04' },
    { name: 'Uttarakhand', code: 'UT', gstCode: '05' },
    { name: 'Haryana', code: 'HR', gstCode: '06' },
    { name: 'Delhi', code: 'DL', gstCode: '07' },
    { name: 'Rajasthan', code: 'RJ', gstCode: '08' },
    { name: 'Uttar Pradesh', code: 'UP', gstCode: '09' },
    { name: 'Bihar', code: 'BR', gstCode: '10' },
    { name: 'Sikkim', code: 'SK', gstCode: '11' },
    { name: 'Arunachal Pradesh', code: 'AR', gstCode: '12' },
    { name: 'Nagaland', code: 'NL', gstCode: '13' },
    { name: 'Manipur', code: 'MN', gstCode: '14' },
    { name: 'Mizoram', code: 'MZ', gstCode: '15' },
    { name: 'Tripura', code: 'TR', gstCode: '16' },
    { name: 'Meghalaya', code: 'ML', gstCode: '17' },
    { name: 'Assam', code: 'AS', gstCode: '18' },
    { name: 'West Bengal', code: 'WB', gstCode: '19' },
    { name: 'Jharkhand', code: 'JH', gstCode: '20' },
    { name: 'Odisha', code: 'OR', gstCode: '21' },
    { name: 'Chhattisgarh', code: 'CT', gstCode: '22' },
    { name: 'Madhya Pradesh', code: 'MP', gstCode: '23' },
    { name: 'Gujarat', code: 'GJ', gstCode: '24' },
    { name: 'Daman and Diu', code: 'DD', gstCode: '25' },
    { name: 'Dadra and Nagar Haveli', code: 'DN', gstCode: '26' },
    { name: 'Maharashtra', code: 'MH', gstCode: '27' },
    { name: 'Andhra Pradesh', code: 'AP', gstCode: '28' },
    { name: 'Karnataka', code: 'KA', gstCode: '29' },
    { name: 'Goa', code: 'GA', gstCode: '30' },
    { name: 'Lakshadweep', code: 'LD', gstCode: '31' },
    { name: 'Kerala', code: 'KL', gstCode: '32' },
    { name: 'Tamil Nadu', code: 'TN', gstCode: '33' },
    { name: 'Puducherry', code: 'PY', gstCode: '34' },
    { name: 'Andaman and Nicobar Islands', code: 'AN', gstCode: '35' },
    { name: 'Telangana', code: 'TG', gstCode: '36' },
    { name: 'Andhra Pradesh (New)', code: 'AD', gstCode: '37' },
    { name: 'Ladakh', code: 'LA', gstCode: '38' }
];

async function seedStates() {
    console.log('Seeding states...');
    let count = 0;
    for (const state of INDIAN_STATES) {
        await prisma.state.upsert({
            where: { gstCode: state.gstCode },
            update: { name: state.name, code: state.code },
            create: state
        });
        count++;
    }
    console.log(`Seeded ${count} states successfully.`);
}

seedStates()
    .catch(console.error)
    .finally(() => prisma.$disconnect());
