'use client';

import { useState } from 'react';
import { toIso } from '@/lib/datetime';
import type { AvailabilityQuery, Booking, BookingInput, Room } from '@/lib/types';
import { ErrorAlert } from './ErrorAlert';

interface Props {
  initialDate: string;
  search: (query: AvailabilityQuery) => Promise<Room[]>;
  book: (input: BookingInput) => Promise<Booking>;
}

export function RoomSearch({ initialDate, search, book }: Props) {
  const [date, setDate] = useState(initialDate);
  const [from, setFrom] = useState('10:00');
  const [to, setTo] = useState('11:30');
  const [minCapacity, setMinCapacity] = useState('');
  const [hasProjector, setHasProjector] = useState(false);
  const [purpose, setPurpose] = useState('');
  const [rooms, setRooms] = useState<Room[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const interval = () => ({ startsAt: toIso(date, from), endsAt: toIso(date, to) });

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (from >= to) {
      setError(new Error('Час завершення має бути пізніше за час початку'));
      return;
    }
    setPending(true);
    try {
      setRooms(
        await search({
          ...interval(),
          minCapacity: minCapacity ? Number(minCapacity) : undefined,
          hasProjector: hasProjector || undefined,
        }),
      );
    } catch (err) {
      setError(err);
      setRooms(null);
    } finally {
      setPending(false);
    }
  }

  async function handleBook(room: Room) {
    setError(null);
    setSuccess(null);
    try {
      await book({ roomId: room.id, ...interval(), purpose: purpose.trim() || undefined });
      setSuccess(`Аудиторію ${room.number} (корпус ${room.building}) заброньовано`);
      setRooms((prev) => prev?.filter((r) => r.id !== room.id) ?? null);
    } catch (err) {
      setError(err);
    }
  }

  return (
    <>
      <form onSubmit={handleSearch} className="card" aria-label="Пошук вільних аудиторій">
        <div className="grid">
          <label>
            Дата
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
          <label>
            Початок
            <input type="time" value={from} onChange={(e) => setFrom(e.target.value)} required />
          </label>
          <label>
            Кінець
            <input type="time" value={to} onChange={(e) => setTo(e.target.value)} required />
          </label>
          <label>
            Мін. місткість
            <input
              type="number"
              min={1}
              value={minCapacity}
              onChange={(e) => setMinCapacity(e.target.value)}
            />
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
            {pending ? 'Пошук…' : 'Знайти'}
          </button>
        </div>
        <label style={{ marginTop: '1rem' }}>
          {"Мета бронювання (необов'язково)"}
          <input value={purpose} maxLength={200} onChange={(e) => setPurpose(e.target.value)} />
        </label>
      </form>

      <ErrorAlert error={error} />
      {success && (
        <p role="status" className="success">
          {success}
        </p>
      )}

      {rooms && (
        <section className="card" aria-label="Результати пошуку">
          {rooms.length === 0 ? (
            <p className="muted">Немає вільних аудиторій на цей час.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Аудиторія</th>
                  <th>Корпус</th>
                  <th>Місткість</th>
                  <th>Проєктор</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rooms.map((room) => (
                  <tr key={room.id}>
                    <td>{room.number}</td>
                    <td>{room.building}</td>
                    <td>{room.capacity}</td>
                    <td>{room.hasProjector ? 'так' : 'ні'}</td>
                    <td>
                      <button
                        type="button"
                        onClick={() => handleBook(room)}
                        aria-label={`Забронювати ${room.number}`}
                      >
                        Забронювати
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </>
  );
}
