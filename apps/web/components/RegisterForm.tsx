'use client';

import { useState } from 'react';
import { ErrorAlert } from './ErrorAlert';

interface Props {
  onSubmit: (fullName: string, email: string, password: string) => Promise<unknown>;
}

export function validateRegistration(
  fullName: string,
  email: string,
  password: string,
  confirm: string,
): string | null {
  if (fullName.trim().length < 2) return "Ім'я має містити щонайменше 2 символи";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Некоректний email';
  if (password.length < 8) return 'Пароль має містити щонайменше 8 символів';
  if (password.length > 72) return 'Пароль має містити не більше 72 символів';
  if (password !== confirm) return 'Паролі не збігаються';
  return null;
}

export function RegisterForm({ onSubmit }: Props) {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const problem = validateRegistration(fullName, email, password, confirm);
    if (problem) {
      setError(new Error(problem));
      return;
    }
    setError(null);
    setPending(true);
    try {
      await onSubmit(fullName.trim(), email.trim(), password);
    } catch (err) {
      setError(err);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="stack" noValidate>
      <label>
        {"Ім'я та прізвище"}
        <input value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
      </label>
      <label>
        Email
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
        />
      </label>
      <label>
        Пароль
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="new-password"
        />
      </label>
      <label>
        Повторіть пароль
        <input
          type="password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
        />
      </label>
      <ErrorAlert error={error} />
      <button type="submit" disabled={pending}>
        {pending ? 'Реєстрація…' : 'Зареєструватися'}
      </button>
    </form>
  );
}
