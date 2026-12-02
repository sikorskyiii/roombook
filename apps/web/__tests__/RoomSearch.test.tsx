import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RoomSearch } from '@/components/RoomSearch';
import { ApiError } from '@/lib/api';
import type { Room } from '@/lib/types';

const rooms: Room[] = [
  { id: 1, number: '101', building: '5', capacity: 120, hasProjector: true },
  { id: 2, number: '305', building: '5', capacity: 16, hasProjector: false },
];

function setup(overrides: Partial<React.ComponentProps<typeof RoomSearch>> = {}) {
  const search = jest.fn().mockResolvedValue(rooms);
  const book = jest.fn().mockResolvedValue({ id: 10 });
  render(<RoomSearch initialDate="2030-03-05" search={search} book={book} {...overrides} />);
  return { search, book };
}

describe('RoomSearch', () => {
  it('TC-WEB-RS-01: searches with ISO interval and optional filters', async () => {
    const { search } = setup();
    await userEvent.type(screen.getByLabelText('Мін. місткість'), '20');
    await userEvent.click(screen.getByLabelText('Проєктор'));
    await userEvent.click(screen.getByRole('button', { name: 'Знайти' }));

    expect(search).toHaveBeenCalledWith({
      startsAt: new Date('2030-03-05T10:00').toISOString(),
      endsAt: new Date('2030-03-05T11:30').toISOString(),
      minCapacity: 20,
      hasProjector: true,
    });
    const results = await screen.findByRole('region', { name: 'Результати пошуку' });
    expect(within(results).getAllByRole('row')).toHaveLength(3);
  });

  it('TC-WEB-RS-02: rejects end time not after start time without calling API', async () => {
    const { search } = setup();
    const to = screen.getByLabelText('Кінець');
    await userEvent.clear(to);
    await userEvent.type(to, '10:00');
    await userEvent.click(screen.getByRole('button', { name: 'Знайти' }));
    expect(screen.getByRole('alert')).toHaveTextContent('пізніше за час початку');
    expect(search).not.toHaveBeenCalled();
  });

  it('TC-WEB-RS-03: empty result shows hint', async () => {
    setup({ search: jest.fn().mockResolvedValue([]) });
    await userEvent.click(screen.getByRole('button', { name: 'Знайти' }));
    expect(await screen.findByText('Немає вільних аудиторій на цей час.')).toBeInTheDocument();
  });

  it('TC-WEB-RS-04: successful booking shows status and removes room from list', async () => {
    const { book } = setup();
    await userEvent.type(screen.getByLabelText(/Мета бронювання/), 'Консультація');
    await userEvent.click(screen.getByRole('button', { name: 'Знайти' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Забронювати 101' }));

    expect(book).toHaveBeenCalledWith(
      expect.objectContaining({ roomId: 1, purpose: 'Консультація' }),
    );
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Аудиторію 101 (корпус 5) заброньовано',
    );
    expect(screen.queryByRole('button', { name: 'Забронювати 101' })).not.toBeInTheDocument();
  });

  it('TC-WEB-RS-05: shows each business rule violation from API', async () => {
    setup({
      book: jest.fn().mockRejectedValue(
        new ApiError(422, 'Порушено правила бронювання', [
          {
            code: 'STUDENT_ROOM_TOO_LARGE',
            message: 'Студент може бронювати аудиторії до 30 місць',
          },
          { code: 'STUDENT_ACTIVE_LIMIT', message: 'Не більше 2 активних бронювань' },
        ]),
      ),
    });
    await userEvent.click(screen.getByRole('button', { name: 'Знайти' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Забронювати 101' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Порушено правила бронювання');
    expect(within(alert).getAllByRole('listitem')).toHaveLength(2);
  });

  it('TC-WEB-RS-06: search failure shows error', async () => {
    setup({ search: jest.fn().mockRejectedValue(new ApiError(0, 'Сервер недоступний')) });
    await userEvent.click(screen.getByRole('button', { name: 'Знайти' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Сервер недоступний');
  });
});
