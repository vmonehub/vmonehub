
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { AuthModule } from './src/auth/auth.module';
import { AuthService } from './src/auth/auth.service';

// Mock ConfigService or similar if needed, but assuming default env/fallback works
process.env.JWT_SECRET = 'super-secret-key-change-in-production';

async function generateToken() {
    const moduleRef = await Test.createTestingModule({
        imports: [AuthModule],
    }).compile();

    const authService = moduleRef.get<AuthService>(AuthService);
    const jwtService = moduleRef.get<JwtService>(JwtService);

    const fakeUser = {
        id: '2b99581b-489b-4c79-9a29-9aaf981fb5f9', // The non-existent ID
        email: 'fake@example.com',
        role: 'SALES_EXECUTIVE',
        // tenantId: 'd6b4923e-1f2e-4b5a-9c7a-5b6d7e8f9a0b' // Random valid-looking UUID
        tenantId: 'ba47e362-f6ae-48df-a4d3-b0384d23e514' // Real tenant ID from DB
    };

    const token = jwtService.sign({
        username: fakeUser.email,
        sub: fakeUser.id,
        id: fakeUser.id,
        role: fakeUser.role,
        tenantId: fakeUser.tenantId
    });

    console.log('Generated Token:');
    console.log(token);
}

generateToken();
