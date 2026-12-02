'use client';

import { formatRange } from '@/lib/datetime';
import type { Booking } from '@/lib/types';

interface Props {
  bookings: Booking[];
  now: Date;
  onCancel: (booking: Booking) => void;
}

export function canCancel(booking: Booking, now: Date): boolean {
  return booking.status === 'ACTIVE' && new Date(booking.endsAt) > now;
}

export function BookingList({ bookings, now, onCancel }: Props) {
  if (bookings.length === 0) return <p className="muted">У вас ще немає бронювань.</p>;

  return (
    <table>
      <thead>
        <tr>
          <th>Аудиторія</th>
          <th>Час</th>
          <th>Мета</th>
          <th>Статус</th>
          <th />
        </tr>
      </thead>
      <tbody>
        {bookings.map((b) => (
          <tr key={b.id}>
            <td>
              {b.room.number}, корп. {b.room.building}
            </td>
            <td>{formatRange(b.startsAt, b.endsAt)}</td>
            <td>{b.purpose ?? '—'}</td>
            <td>
              <span className={`badge ${b.status === 'ACTIVE' ? 'active' : ''}`}>
                {b.status === 'ACTIVE'
                  ? new Date(b.endsAt) > now
                    ? 'активне'
                    : 'завершене'
                  : 'скасоване'}
              </span>
            </td>
            <td>
              {canCancel(b, now) && (
                <button
                  type="button"
                  className="danger"
                  onClick={() => onCancel(b)}
                  aria-label={`Скасувати бронювання ${b.room.number}`}
                >
                  Скасувати
                </button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
