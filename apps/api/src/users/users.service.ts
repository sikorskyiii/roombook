import { Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isNotFound } from '../common/prisma-errors';

export const publicUserSelect = {
  id: true,
  email: true,
  fullName: true,
  role: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  create(data: { email: string; fullName: string; passwordHash: string }) {
    return this.prisma.user.create({ data, select: publicUserSelect });
  }

  findByEmailWithHash(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async findById(id: number) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: publicUserSelect });
    if (!user) throw new NotFoundException('Користувача не знайдено');
    return user;
  }

  findAll() {
    return this.prisma.user.findMany({ select: publicUserSelect, orderBy: { id: 'asc' } });
  }

  async updateRole(id: number, role: Role) {
    try {
      return await this.prisma.user.update({
        where: { id },
        data: { role },
        select: publicUserSelect,
      });
    } catch (e) {
      if (isNotFound(e)) throw new NotFoundException('Користувача не знайдено');
      throw e;
    }
  }
}
