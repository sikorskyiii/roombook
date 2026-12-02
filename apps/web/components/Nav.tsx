'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from './AuthProvider';

const ROLE_LABEL = { STUDENT: 'студент', TEACHER: 'викладач', ADMIN: 'адміністратор' } as const;

export function Nav() {
  const { user, logout } = useAuth();
  const router = useRouter();

  return (
    <header className="nav">
      <Link href="/" className="brand">
        RoomBook
      </Link>
      {user ? (
        <nav aria-label="Головне меню">
          <Link href="/rooms">Пошук аудиторій</Link>
          <Link href="/bookings">Мої бронювання</Link>
          {user.role === 'ADMIN' && <Link href="/admin/rooms">Аудиторії</Link>}
          <span className="muted">
            {user.fullName} ({ROLE_LABEL[user.role]})
          </span>
          <button
            type="button"
            className="link"
            onClick={() => {
              logout();
              router.push('/login');
            }}
          >
            Вийти
          </button>
        </nav>
      ) : (
        <nav aria-label="Головне меню">
          <Link href="/login">Вхід</Link>
          <Link href="/register">Реєстрація</Link>
        </nav>
      )}
    </header>
  );
}
