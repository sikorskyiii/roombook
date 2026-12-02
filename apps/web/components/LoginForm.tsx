'use client';

import { useState } from 'react';
import { ErrorAlert } from './ErrorAlert';

interface Props {
  onSubmit: (email: string, password: string) => Promise<unknown>;
}

export function LoginForm({ onSubmit }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError(new Error('Введіть email і пароль'));
      return;
    }
    setError(null);
    setPending(true);
    try {
      await onSubmit(email.trim(), password);
    } catch (err) {
      setError(err);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="stack" noValidate>
      <label>
        Email
        <input
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      <label>
        Пароль
        <input
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      <ErrorAlert error={error} />
      <button type="submit" disabled={pending}>
        {pending ? 'Вхід…' : 'Увійти'}
      </button>
    </form>
  );
}
