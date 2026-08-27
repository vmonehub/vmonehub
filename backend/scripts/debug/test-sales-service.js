const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('./dist/app.module');
const { SalesService } = require('./dist/sales/sales.service');
const { PrismaService } = require('./dist/prisma/prisma.service');

async function bootstrap() {
    const app = await NestFactory.createApplicationContext(AppModule);
    const salesService = app.get(SalesService);
    const prisma = app.get(PrismaService);

    try {
        const data = {
            name: "Service API Test Tenant",
            businessType: "Retail",
            phone: "9199999999",
            email: "serviceapi@example.com",
            street: "API Street",
            locality: "API Locality",
            city: "API City",
            state: "Tamil Nadu",
            stateCode: "33",
            pincode: "600123",
            isTrial: true,
            createdById: 'dev-script'
        };

        console.log("Calling registerTenant...");
        const res = await salesService.registerTenant(null, data);
        console.log("Response:", res.tenant.id);

        const tenant = await prisma.tenant.findUnique({
            where: { id: res.tenant.id },
            select: { id: true, name: true, pincode: true }
        });

        console.log("Tenant in DB:", tenant);
        await prisma.tenant.delete({ where: { id: tenant.id } });

    } catch (error) {
        console.error("Error:", error);
    } finally {
        await app.close();
    }
}

bootstrap();
