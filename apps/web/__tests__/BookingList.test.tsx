import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BookingList, canCancel } from '@/components/BookingList';
import type { Booking } from '@/lib/types';

const NOW = new Date('2030-03-05T10:00:00Z');
const booking = (overrides: Partial<Booking>): Booking => ({
  id: 1,
  roomId: 1,
  userId: 1,
  startsAt: '2030-03-05T11:00:00Z',
  endsAt: '2030-03-05T12:00:00Z',
  purpose: null,
  status: 'ACTIVE',
  room: { id: 1, number: '101', building: '5', capacity: 30 },
  ...overrides,
});

describe('canCancel (decision table)', () => {
  it.each([
    ['active, future', booking({}), true],
    [
      'active, in progress',
      booking({ startsAt: '2030-03-05T09:00:00Z', endsAt: '2030-03-05T10:30:00Z' }),
      true,
    ],
    ['active, ends exactly now', booking({ endsAt: '2030-03-05T10:00:00Z' }), false],
    ['cancelled, future', booking({ status: 'CANCELLED' }), false],
  ])('TC-WEB-BL-01: %s → %s', (_name, b, expected) => {
    expect(canCancel(b, NOW)).toBe(expected);
  });
});

describe('BookingList', () => {
  it('TC-WEB-BL-02: empty list shows hint', () => {
    render(<BookingList bookings={[]} now={NOW} onCancel={jest.fn()} />);
    expect(screen.getByText('У вас ще немає бронювань.')).toBeInTheDocument();
  });

  it('TC-WEB-BL-03: shows statuses and cancel button only for cancellable bookings', async () => {
    const onCancel = jest.fn();
    const items = [
      booking({ id: 1, purpose: 'Лекція' }),
      booking({
        id: 2,
        status: 'CANCELLED',
        room: { id: 2, number: '204', building: '5', capacity: 30 },
      }),
      booking({
        id: 3,
        startsAt: '2030-03-04T08:00:00Z',
        endsAt: '2030-03-04T09:00:00Z',
        room: { id: 3, number: '305', building: '5', capacity: 16 },
      }),
    ];
    render(<BookingList bookings={items} now={NOW} onCancel={onCancel} />);

    expect(screen.getByText('активне')).toBeInTheDocument();
    expect(screen.getByText('скасоване')).toBeInTheDocument();
    expect(screen.getByText('завершене')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Скасувати/ })).toHaveLength(1);
    expect(screen.getAllByText('05.03.2030, 13:00–14:00')).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: 'Скасувати бронювання 101' }));
    expect(onCancel).toHaveBeenCalledWith(items[0]);
  });
});
