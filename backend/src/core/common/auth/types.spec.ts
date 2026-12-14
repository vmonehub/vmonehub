import { GlobalRole } from '@prisma/client';
import {
  isPlatformUser,
  isSuperAdmin,
  isSalesExecutive,
  AuthenticatedUser,
} from './types';

describe('Auth Types Helpers (Role Namespace)', () => {
  describe('isSuperAdmin', () => {
    it('returns true when globalRole is SUPER_ADMIN, regardless of tenant role (role)', () => {
      const user = {
        role: 'MEMBER' as any,
        globalRole: GlobalRole.SUPER_ADMIN,
      };
      expect(isSuperAdmin(user as any)).toBe(true);
    });

    it('returns false when globalRole is not SUPER_ADMIN', () => {
      const user = { role: 'SUPER_ADMIN' as any, globalRole: GlobalRole.USER };
      expect(isSuperAdmin(user as any)).toBe(false);
    });
  });

  describe('isPlatformUser', () => {
    it('returns true when globalRole is SUPER_ADMIN or SALES_EXECUTIVE', () => {
      expect(
        isPlatformUser({ globalRole: GlobalRole.SUPER_ADMIN } as any),
      ).toBe(true);
      expect(
        isPlatformUser({ globalRole: GlobalRole.SALES_EXECUTIVE } as any),
      ).toBe(true);
    });

    it('returns false for non-platform global roles even if tenant role (role) is ADMIN', () => {
      expect(
        isPlatformUser({
          role: 'ADMIN' as any,
          globalRole: GlobalRole.USER,
        } as any),
      ).toBe(false);
    });
  });

  describe('isSalesExecutive', () => {
    it('returns true when globalRole is SALES_EXECUTIVE', () => {
      expect(
        isSalesExecutive({ globalRole: GlobalRole.SALES_EXECUTIVE } as any),
      ).toBe(true);
    });

    it('returns false otherwise', () => {
      expect(isSalesExecutive({ globalRole: GlobalRole.USER } as any)).toBe(
        false,
      );
    });
  });
});
