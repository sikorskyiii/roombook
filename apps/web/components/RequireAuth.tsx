'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import type { Role } from '@/lib/types';
import { useAuth } from './AuthProvider';

export function RequireAuth({ roles, children }: { roles?: Role[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace('/login');
  }, [loading, user, router]);

  if (loading || !user) return <p className="muted">Завантаження…</p>;
  if (roles && !roles.includes(user.role)) {
    return <p role="alert">Недостатньо прав для перегляду цієї сторінки.</p>;
  }
  return <>{children}</>;
}
