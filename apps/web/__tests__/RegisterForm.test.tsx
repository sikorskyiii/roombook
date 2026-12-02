import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RegisterForm, validateRegistration } from '@/components/RegisterForm';

describe('validateRegistration', () => {
  it.each([
    ['valid', 'Іван П', 'a@b.ua', '12345678', '12345678', null],
    ['name 1 char', 'І', 'a@b.ua', '12345678', '12345678', "Ім'я має містити щонайменше 2 символи"],
    ['bad email', 'Іван', 'a@b', '12345678', '12345678', 'Некоректний email'],
    [
      'password 7',
      'Іван',
      'a@b.ua',
      '1234567',
      '1234567',
      'Пароль має містити щонайменше 8 символів',
    ],
    ['password 72', 'Іван', 'a@b.ua', 'a'.repeat(72), 'a'.repeat(72), null],
    [
      'password 73',
      'Іван',
      'a@b.ua',
      'a'.repeat(73),
      'a'.repeat(73),
      'Пароль має містити не більше 72 символів',
    ],
    ['mismatch', 'Іван', 'a@b.ua', '12345678', '12345679', 'Паролі не збігаються'],
  ])('TC-WEB-RG-01: %s', (_name, fullName, email, password, confirm, expected) => {
    expect(validateRegistration(fullName, email, password, confirm)).toBe(expected);
  });
});

describe('RegisterForm', () => {
  it('TC-WEB-RG-02: submits valid data', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    render(<RegisterForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText("Ім'я та прізвище"), 'Іван Петренко');
    await userEvent.type(screen.getByLabelText('Email'), 'ivan@lpnu.ua');
    await userEvent.type(screen.getByLabelText('Пароль'), 'Password123!');
    await userEvent.type(screen.getByLabelText('Повторіть пароль'), 'Password123!');
    await userEvent.click(screen.getByRole('button', { name: 'Зареєструватися' }));
    expect(onSubmit).toHaveBeenCalledWith('Іван Петренко', 'ivan@lpnu.ua', 'Password123!');
  });

  it('TC-WEB-RG-03: blocks submit when passwords differ', async () => {
    const onSubmit = jest.fn();
    render(<RegisterForm onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText("Ім'я та прізвище"), 'Іван');
    await userEvent.type(screen.getByLabelText('Email'), 'ivan@lpnu.ua');
    await userEvent.type(screen.getByLabelText('Пароль'), 'Password123!');
    await userEvent.type(screen.getByLabelText('Повторіть пароль'), 'Password123?');
    await userEvent.click(screen.getByRole('button', { name: 'Зареєструватися' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Паролі не збігаються');
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
