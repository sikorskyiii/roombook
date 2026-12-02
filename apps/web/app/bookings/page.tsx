'use client';

import { useCallback, useEffect, useState } from 'react';
import { BookingList } from '@/components/BookingList';
import { ErrorAlert } from '@/components/ErrorAlert';
import { RequireAuth } from '@/components/RequireAuth';
import { api } from '@/lib/api';
import type { Booking } from '@/lib/types';

function MyBookings() {
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    api.bookings.mine().then(setBookings).catch(setError);
  }, []);

  useEffect(load, [load]);

  async function cancel(booking: Booking) {
    setError(null);
    try {
      await api.bookings.cancel(booking.id);
      load();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <>
      <h1>Мої бронювання</h1>
      <ErrorAlert error={error} />
      <section className="card">
        {bookings ? (
          <BookingList bookings={bookings} now={new Date()} onCancel={cancel} />
        ) : (
          <p className="muted">Завантаження…</p>
        )}
      </section>
    </>
  );
}

export default function BookingsPage() {
  return (
    <RequireAuth>
      <MyBookings />
    </RequireAuth>
  );
}
