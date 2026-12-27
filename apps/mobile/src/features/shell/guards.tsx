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

export function sanitizeInternalRedirect(raw?: string | string[] | null): string | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (typeof value !== 'string') return null;
  const candidate = value.trim();
  if (!candidate) return null;

  for (let i = 0; i < candidate.length; i += 1) {
    const code = candidate.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return null;
  }

  if (
    candidate.includes('\\') ||
    !candidate.startsWith('/') ||
    candidate.startsWith('//') ||
    candidate.includes('://') ||
    /^https?:/i.test(candidate)
  ) {
    return null;
  }

  const [pathPart] = candidate.split('?');
  if (/%2f|%5c/i.test(pathPart ?? '')) {
    return null;
  }

  try {
    const parsed = new URL(candidate, 'https://crewlink.invalid');
    if (parsed.origin !== 'https://crewlink.invalid') {
      return null;
    }
    return candidate;
  } catch {
    return null;
  }
}

export function GuestOnly({
  children,
  redirectTo,
}: {
  children: ReactNode;
  redirectTo?: string | null;
}) {
  const user = useAuthStore((s) => s.user);
  const isHydrated = useAuthStore((s) => s.isHydrated);

  useEffect(() => {
    if (!isHydrated || !user) return;
    const target =
      user.role === 'SEAFARER' && redirectTo ? redirectTo : getRoleLandingRoute(user.role);
    router.replace(target as never);
  }, [isHydrated, user, redirectTo]);

  return isHydrated && !user ? <>{children}</> : <Loading />;
}
