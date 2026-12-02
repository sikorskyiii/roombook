'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { LoginForm } from '@/components/LoginForm';

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();

  return (
    <section className="card narrow">
      <h1>Вхід</h1>
      <LoginForm
        onSubmit={async (email, password) => {
          await login(email, password);
          router.push('/rooms');
        }}
      />
      <p className="muted">
        Немає акаунта? <Link href="/register">Зареєструватися</Link>
      </p>
    </section>
  );
}
