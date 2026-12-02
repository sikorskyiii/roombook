'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { RegisterForm } from '@/components/RegisterForm';
import { api } from '@/lib/api';

export default function RegisterPage() {
  const { login } = useAuth();
  const router = useRouter();

  return (
    <section className="card narrow">
      <h1>Реєстрація</h1>
      <RegisterForm
        onSubmit={async (fullName, email, password) => {
          await api.auth.register(fullName, email, password);
          await login(email, password);
          router.push('/rooms');
        }}
      />
      <p className="muted">
        Уже є акаунт? <Link href="/login">Увійти</Link>
      </p>
    </section>
  );
}
