'use client';

import { useState } from 'react';
import type { RoomInput } from '@/lib/types';
import { ErrorAlert } from './ErrorAlert';

interface Props {
  onSubmit: (input: RoomInput) => Promise<unknown>;
}

export function validateRoom(input: RoomInput): string | null {
  if (!input.number.trim() || input.number.length > 20) return 'Номер: від 1 до 20 символів';
  if (!input.building.trim() || input.building.length > 50) return 'Корпус: від 1 до 50 символів';
  if (!Number.isInteger(input.capacity) || input.capacity < 1 || input.capacity > 500) {
    return 'Місткість: ціле число від 1 до 500';
  }
  return null;
}

export function RoomForm({ onSubmit }: Props) {
  const [number, setNumber] = useState('');
  const [building, setBuilding] = useState('');
  const [capacity, setCapacity] = useState('');
  const [hasProjector, setHasProjector] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const input = {
      number: number.trim(),
      building: building.trim(),
      capacity: Number(capacity),
      hasProjector,
    };
    const problem = validateRoom(input);
    if (problem) {
      setError(new Error(problem));
      return;
    }
    setError(null);
    setPending(true);
    try {
      await onSubmit(input);
      setNumber('');
      setCapacity('');
      setHasProjector(false);
    } catch (err) {
      setError(err);
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card" aria-label="Нова аудиторія" noValidate>
      <div className="grid">
        <label>
          Номер
          <input value={number} onChange={(e) => setNumber(e.target.value)} />
        </label>
        <label>
          Корпус
          <input value={building} onChange={(e) => setBuilding(e.target.value)} />
        </label>
        <label>
          Місткість
          <input type="number" value={capacity} onChange={(e) => setCapacity(e.target.value)} />
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={hasProjector}
            onChange={(e) => setHasProjector(e.target.checked)}
          />
          Проєктор
        </label>
        <button type="submit" disabled={pending}>
          Додати
        </button>
      </div>
      <div style={{ marginTop: '1rem' }}>
        <ErrorAlert error={error} />
      </div>
    </form>
  );
}
