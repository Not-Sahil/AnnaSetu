import type { UserRole } from '@/types/domain';

export function getDashboardPathForRole(role?: UserRole | null): string {
  switch (role) {
    case 'collector':
      return '/collector/dashboard';
    case 'volunteer':
      return '/volunteer/dashboard';
    case 'recovery_partner':
      return '/recovery/dashboard';
    case 'admin':
      return '/admin/dashboard';
    case 'donor':
    default:
      return '/donor/dashboard';
  }
}

