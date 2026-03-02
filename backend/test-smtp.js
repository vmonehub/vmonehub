const nodemailer = require('nodemailer');
const transporter = nodemailer.createTransport({
    host: 'smtp.zoho.in',
    port: 465,
    secure: true,
    auth: {
        user: 'support@vmtechlabs.com',
        pass: 'your-wBiVjFiqieGU',
    },
});

transporter.verify().then(console.log).catch(console.error);
