import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '@prisma/client';
export declare class AuthService {
    private prisma;
    private jwtService;
    constructor(prisma: PrismaService, jwtService: JwtService);
    validateUser(email: string, pass: string): Promise<any>;
    login(user: any): Promise<{
        access_token: string;
        user: {
            username: any;
            sub: any;
            role: any;
            tenantId: any;
        };
    }>;
    register(data: {
        email: string;
        password: string;
        role: UserRole;
        phone?: string;
    }): Promise<{
        id: string;
        email: string;
        phone: string | null;
        role: import(".prisma/client").$Enums.UserRole;
        createdAt: Date;
        updatedAt: Date;
        tenantId: string | null;
    }>;
}
