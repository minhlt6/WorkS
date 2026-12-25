import { useEffect, type ReactNode } from 'react';
import { router } from 'expo-router';
import type { UserRole } from '@crewlink/shared-types';
import { useAuthStore } from '../../store/auth.store';
import { Loading } from '../../ui';

export function getRoleLandingRoute(
  role?: UserRole | null,
): '/vault' | '/dashboard' | '/quick-review' | '/' {
  switch (role) {
    case 'SEAFARER':
      return '/vault';
    case 'EMPLOYER':
      return '/dashboard';
    case 'ADMIN':
      return '/quick-review';
    default:
      return '/';
  }
}

export function RoleGuard({ allow, children }: { allow: readonly UserRole[]; children: ReactNode }) {
  const role = useAuthStore((s) => s.user?.role);
  const isHydrated = useAuthStore((s) => s.isHydrated);
  const allowed = Boolean(role && allow.includes(role));

  useEffect(() => {
    if (!isHydrated || allowed) return;
    router.replace((role ? getRoleLandingRoute(role) : '/login') as never);
  }, [allowed, isHydrated, role]);

  return allowed && isHydrated ? <>{children}</> : <Loading />;
}

export function GuestOnly({ children }: { children: ReactNode }) {
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  useEffect(() => {
    if (isHydrated && user) router.replace(getRoleLandingRoute(user.role) as never);
  }, [isHydrated, user]);

  return isHydrated && !user ? <>{children}</> : <Loading />;
}
