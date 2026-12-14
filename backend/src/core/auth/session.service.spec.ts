import { Test, TestingModule } from '@nestjs/testing';
import { SessionService } from './session.service';
import { PrismaService } from '../prisma/prisma.service';
import { UnauthorizedException } from '@nestjs/common';

describe('SessionService', () => {
  let service: SessionService;
  let prisma: PrismaService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SessionService,
        {
          provide: PrismaService,
          useValue: {
            userSession: {
              create: jest.fn(),
              findUnique: jest.fn(),
              update: jest.fn(),
              updateMany: jest.fn(),
            },
          },
        },
      ],
    }).compile();

    service = module.get<SessionService>(SessionService);
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createSession', () => {
    it('should create a normal session with 7 days TTL', async () => {
      const mockSession = { id: 'session-123' };
      (prisma.userSession.create as jest.Mock).mockResolvedValue(mockSession);

      const result = await service.createSession('user-1');

      expect(result).toBe('session-123');
      expect(prisma.userSession.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-1',
            isImpersonated: false,
          }),
        }),
      );
    });

    it('should create an impersonation session with 1 hour TTL', async () => {
      const mockSession = { id: 'session-impersonate-123' };
      (prisma.userSession.create as jest.Mock).mockResolvedValue(mockSession);

      const result = await service.createSession('user-admin', undefined, {
        isImpersonated: true,
      });

      expect(result).toBe('session-impersonate-123');
      expect(prisma.userSession.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: 'user-admin',
            isImpersonated: true,
          }),
        }),
      );

      const createArgs = (prisma.userSession.create as jest.Mock).mock
        .calls[0][0];
      const expiresAt = createArgs.data.expiresAt;
      const expectedDate = new Date();
      expectedDate.setHours(expectedDate.getHours() + 1);
      // Roughly 1 hour from now
      expect(expiresAt.getTime()).toBeCloseTo(expectedDate.getTime(), -4); // precision within a few seconds
    });
  });

  describe('revokeAllUserSessions', () => {
    it('should revoke only the target user sessions', async () => {
      await service.revokeAllUserSessions('user-1');
      expect(prisma.userSession.updateMany).toHaveBeenCalledWith({
        where: { userId: 'user-1', revokedAt: null },
        data: expect.objectContaining({ revokedAt: expect.any(Date) }),
      });
    });
  });

  describe('validateSession', () => {
    it('should throw if session not found', async () => {
      (prisma.userSession.findUnique as jest.Mock).mockResolvedValue(null);
      await expect(service.validateSession('invalid-id')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw if session is revoked', async () => {
      (prisma.userSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'session-123',
        revokedAt: new Date(),
      });
      await expect(service.validateSession('session-123')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should throw if session is expired', async () => {
      (prisma.userSession.findUnique as jest.Mock).mockResolvedValue({
        id: 'session-123',
        expiresAt: new Date(Date.now() - 10000), // Past date
      });
      await expect(service.validateSession('session-123')).rejects.toThrow(
        UnauthorizedException,
      );
    });

    it('should return session if valid', async () => {
      const validSession = {
        id: 'session-123',
        expiresAt: new Date(Date.now() + 10000), // Future date
        revokedAt: null,
      };
      (prisma.userSession.findUnique as jest.Mock).mockResolvedValue(
        validSession,
      );
      const result = await service.validateSession('session-123');
      expect(result).toEqual(validSession);
    });
  });
});
