import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Role } from '@prisma/client';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { CLOCK } from '../src/common/clock';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureApp } from '../src/setup-app';

export const NOW = new Date('2030-03-04T06:00:00.000Z');

export const kyiv = (day: number, hh: number, mm = 0) =>
  new Date(Date.UTC(2030, 2, day, hh - 2, mm)).toISOString();

export interface TestContext {
  app: INestApplication<App>;
  prisma: PrismaService;
  http: () => ReturnType<typeof request>;
}

export async function createTestApp(): Promise<TestContext> {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(CLOCK)
    .useValue({ now: () => NOW })
    .compile();
  const app = configureApp(moduleRef.createNestApplication()) as INestApplication<App>;
  await app.init();
  const prisma = app.get(PrismaService);
  return { app, prisma, http: () => request(app.getHttpServer()) };
}

export async function resetDb(prisma: PrismaService) {
  await prisma.$executeRawUnsafe('TRUNCATE "Booking", "Room", "User" RESTART IDENTITY CASCADE');
}

export async function createUser(ctx: TestContext, email: string, role: Role = Role.STUDENT) {
  const password = 'Password123!';
  await ctx.http().post('/auth/register').send({ email, password, fullName: email }).expect(201);
  if (role !== Role.STUDENT) await ctx.prisma.user.update({ where: { email }, data: { role } });
  const res = await ctx.http().post('/auth/login').send({ email, password }).expect(200);
  return { token: res.body.accessToken as string, id: res.body.user.id as number };
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
