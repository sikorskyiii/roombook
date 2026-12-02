import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RoomForm, validateRoom } from '@/components/RoomForm';
import { ApiError } from '@/lib/api';

describe('validateRoom (boundary values)', () => {
  const base = { number: '101', building: '5', capacity: 30, hasProjector: false };
  it.each([
    [0, 'Місткість: ціле число від 1 до 500'],
    [1, null],
    [500, null],
    [501, 'Місткість: ціле число від 1 до 500'],
    [10.5, 'Місткість: ціле число від 1 до 500'],
  ])('TC-WEB-RF-01: capacity %s → %s', (capacity, expected) => {
    expect(validateRoom({ ...base, capacity })).toBe(expected);
  });

  it.each([
    ['empty number', { number: '' }, 'Номер: від 1 до 20 символів'],
    ['number 21 chars', { number: 'x'.repeat(21) }, 'Номер: від 1 до 20 символів'],
    ['empty building', { building: ' ' }, 'Корпус: від 1 до 50 символів'],
  ])('TC-WEB-RF-02: %s', (_name, patch, expected) => {
    expect(validateRoom({ ...base, ...patch })).toBe(expected);
  });
});

describe('RoomForm', () => {
  it('TC-WEB-RF-03: submits and clears fields; shows API conflict', async () => {
    const onSubmit = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new ApiError(409, 'Аудиторія з таким номером у корпусі вже існує'));
    render(<RoomForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText('Номер'), '101');
    await userEvent.type(screen.getByLabelText('Корпус'), '5');
    await userEvent.type(screen.getByLabelText('Місткість'), '120');
    await userEvent.click(screen.getByLabelText('Проєктор'));
    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));
    expect(onSubmit).toHaveBeenCalledWith({
      number: '101',
      building: '5',
      capacity: 120,
      hasProjector: true,
    });
    expect(screen.getByLabelText('Номер')).toHaveValue('');

    await userEvent.type(screen.getByLabelText('Номер'), '101');
    await userEvent.type(screen.getByLabelText('Місткість'), '10');
    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('вже існує');
  });

  it('TC-WEB-RF-04: invalid capacity is not submitted', async () => {
    const onSubmit = jest.fn();
    render(<RoomForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Номер'), '1');
    await userEvent.type(screen.getByLabelText('Корпус'), '5');
    await userEvent.type(screen.getByLabelText('Місткість'), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Місткість');
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
