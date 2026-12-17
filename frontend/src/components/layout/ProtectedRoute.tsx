import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useFeatureFlag } from '@/hooks/useFeatureFlags';
import type { FeatureFlagKey } from '@/config/featureFlags';
import type { UserRole } from '@/types/domain';
import { LoadingSkeleton } from '@/components/common/StatesAndDialogs';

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

export function FeatureRoute({
  flag,
  children,
}: {
  flag: FeatureFlagKey;
  children: React.ReactNode;
}) {
  const enabled = useFeatureFlag(flag);
  if (!enabled) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  return <>{children}</>;
}

export function RoleGuard({
  allowedRole,
  children,
}: {
  allowedRole: UserRole;
  children: React.ReactNode;
}) {
  const { profile, loading } = useAuth();

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl p-8">
        <LoadingSkeleton rows={3} />
      </div>
    );
  }

  if (!profile) {
    return <Navigate to="/login" replace />;
  }

  if (profile.role !== allowedRole) {
    return <Navigate to="/unauthorized" replace />;
  }

  return <>{children}</>;
}

