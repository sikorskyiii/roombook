import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LoginForm } from '@/components/LoginForm';
import { ApiError } from '@/lib/api';

describe('LoginForm', () => {
  it('TC-WEB-LG-01: empty form shows validation error and does not submit', async () => {
    const onSubmit = jest.fn();
    render(<LoginForm onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Введіть email і пароль');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('TC-WEB-LG-02: submits trimmed email and password', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    render(<LoginForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Email'), '  user@lpnu.ua ');
    await userEvent.type(screen.getByLabelText('Пароль'), 'Password123!');
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));
    expect(onSubmit).toHaveBeenCalledWith('user@lpnu.ua', 'Password123!');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('TC-WEB-LG-03: shows server error message', async () => {
    const onSubmit = jest.fn().mockRejectedValue(new ApiError(401, 'Невірний email або пароль'));
    render(<LoginForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.ua');
    await userEvent.type(screen.getByLabelText('Пароль'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Невірний email або пароль');
  });

  it('TC-WEB-LG-04: disables button while request is pending', async () => {
    let resolve!: () => void;
    const onSubmit = jest.fn(() => new Promise<void>((r) => (resolve = r)));
    render(<LoginForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Email'), 'a@b.ua');
    await userEvent.type(screen.getByLabelText('Пароль'), 'x');
    await userEvent.click(screen.getByRole('button', { name: 'Увійти' }));
    expect(screen.getByRole('button', { name: 'Вхід…' })).toBeDisabled();
    resolve();
    expect(await screen.findByRole('button', { name: 'Увійти' })).toBeEnabled();
  });
});
