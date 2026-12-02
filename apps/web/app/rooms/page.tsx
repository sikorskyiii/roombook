'use client';

import { RequireAuth } from '@/components/RequireAuth';
import { RoomSearch } from '@/components/RoomSearch';
import { api } from '@/lib/api';
import { todayInputValue } from '@/lib/datetime';

export default function RoomsPage() {
  return (
    <RequireAuth>
      <h1>Пошук вільних аудиторій</h1>
      <RoomSearch
        initialDate={todayInputValue(new Date(Date.now() + 24 * 60 * 60 * 1000))}
        search={api.rooms.available}
        book={api.bookings.create}
      />
    </RequireAuth>
  );
}
