'use client';

import { useCallback, useEffect, useState } from 'react';
import { ErrorAlert } from '@/components/ErrorAlert';
import { RequireAuth } from '@/components/RequireAuth';
import { RoomForm } from '@/components/RoomForm';
import { api } from '@/lib/api';
import type { Room } from '@/lib/types';

function AdminRooms() {
  const [rooms, setRooms] = useState<Room[]>([]);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(() => {
    api.rooms.list().then(setRooms).catch(setError);
  }, []);

  useEffect(load, [load]);

  async function remove(room: Room) {
    setError(null);
    try {
      await api.rooms.remove(room.id);
      load();
    } catch (err) {
      setError(err);
    }
  }

  return (
    <>
      <h1>Аудиторії</h1>
      <RoomForm
        onSubmit={async (input) => {
          await api.rooms.create(input);
          load();
        }}
      />
      <ErrorAlert error={error} />
      <section className="card">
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
                    className="danger"
                    onClick={() => remove(room)}
                    aria-label={`Видалити ${room.number}`}
                  >
                    Видалити
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}

export default function AdminRoomsPage() {
  return (
    <RequireAuth roles={['ADMIN']}>
      <AdminRooms />
    </RequireAuth>
  );
}
