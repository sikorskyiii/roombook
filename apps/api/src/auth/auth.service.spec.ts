import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';

function setup() {
  const users = {
    create: jest.fn().mockImplementation((d) => Promise.resolve({ id: 1, email: d.email })),
    findByEmailWithHash: jest.fn(),
  };
  const jwt = { signAsync: jest.fn().mockResolvedValue('token') };
  const service = new AuthService(users as unknown as UsersService, jwt as unknown as JwtService);
  return { service, users, jwt };
}

const registerDto = { email: 'a@b.ua', password: 'Secret123!', fullName: 'Test User' };

describe('AuthService', () => {
  it('TC-AU-01: stores bcrypt hash, never the plain password', async () => {
    const { service, users } = setup();
    await service.register(registerDto);
    const { passwordHash } = users.create.mock.calls[0][0];
    expect(passwordHash).not.toBe(registerDto.password);
    await expect(bcrypt.compare(registerDto.password, passwordHash)).resolves.toBe(true);
    expect(users.create.mock.calls[0][0]).not.toHaveProperty('role');
  });

  it('TC-AU-02: duplicate email → 409', async () => {
    const { service, users } = setup();
    users.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' }),
    );
    await expect(service.register(registerDto)).rejects.toBeInstanceOf(ConflictException);
  });

  it('TC-AU-03: valid credentials return token and user without hash', async () => {
    const { service, users, jwt } = setup();
    users.findByEmailWithHash.mockResolvedValue({
      id: 7,
      email: 'a@b.ua',
      fullName: 'A',
      role: Role.TEACHER,
      passwordHash: await bcrypt.hash('Secret123!', 4),
    });
    const res = await service.login({ email: 'a@b.ua', password: 'Secret123!' });
    expect(res.accessToken).toBe('token');
    expect(res.user).not.toHaveProperty('passwordHash');
    expect(jwt.signAsync).toHaveBeenCalledWith({ sub: 7, email: 'a@b.ua', role: Role.TEACHER });
  });

  it.each([
    ['unknown email', null],
    ['wrong password', { id: 1, passwordHash: bcrypt.hashSync('other', 4) }],
  ])('TC-AU-04: %s → same 401 error', async (_name, user) => {
    const { service, users } = setup();
    users.findByEmailWithHash.mockResolvedValue(user);
    await expect(service.login({ email: 'a@b.ua', password: 'Secret123!' })).rejects.toThrow(
      new UnauthorizedException('Невірний email або пароль'),
    );
  });
});
