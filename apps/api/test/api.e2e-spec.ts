import { Role } from '@prisma/client';
import { bearer, createTestApp, createUser, kyiv, resetDb, TestContext } from './utils';

let ctx: TestContext;
let admin: { token: string; id: number };
let teacher: { token: string; id: number };
let student: { token: string; id: number };
let bigRoom: number;
let smallRoom: number;

beforeAll(async () => {
  ctx = await createTestApp();
  await resetDb(ctx.prisma);
  admin = await createUser(ctx, 'admin@test.ua', Role.ADMIN);
  teacher = await createUser(ctx, 'teacher@test.ua', Role.TEACHER);
  student = await createUser(ctx, 'student@test.ua');
});

afterAll(async () => {
  await ctx.app.close();
});

describe('Health', () => {
  it('TC-API-01: GET /health → 200, database up', async () => {
    const res = await ctx.http().get('/health').expect(200);
    expect(res.body).toMatchObject({ status: 'ok', info: { database: { status: 'up' } } });
  });

  it('TC-API-31: every response carries X-Release (image version for post-deploy checks)', async () => {
    const res = await ctx.http().get('/health').expect(200);
    expect(res.headers['x-release']).toBe(process.env.RELEASE ?? 'dev');
  });
});

describe('Auth', () => {
  it('TC-API-02: register returns STUDENT without password hash', async () => {
    const res = await ctx
      .http()
      .post('/auth/register')
      .send({ email: '  New@Test.UA ', password: 'Password123!', fullName: 'New User' })
      .expect(201);
    expect(res.body).toMatchObject({ email: 'new@test.ua', role: 'STUDENT' });
    expect(res.body).not.toHaveProperty('passwordHash');
  });

  it('TC-API-03: duplicate email → 409', async () => {
    await ctx
      .http()
      .post('/auth/register')
      .send({ email: 'new@test.ua', password: 'Password123!', fullName: 'Dup' })
      .expect(409);
  });

  it.each([
    ['invalid email', { email: 'not-email', password: 'Password123!', fullName: 'X Y' }],
    ['password 7 chars', { email: 'p7@test.ua', password: '1234567', fullName: 'X Y' }],
    ['password 73 chars', { email: 'p73@test.ua', password: 'a'.repeat(73), fullName: 'X Y' }],
    [
      'self-assigned role',
      { email: 'r@test.ua', password: 'Password123!', fullName: 'X Y', role: 'ADMIN' },
    ],
  ])('TC-API-04: %s → 400', async (_name, body) => {
    await ctx.http().post('/auth/register').send(body).expect(400);
  });

  it('TC-API-05: wrong password → 401', async () => {
    await ctx
      .http()
      .post('/auth/login')
      .send({ email: 'teacher@test.ua', password: 'WrongPass1!' })
      .expect(401);
  });

  it.each([
    ['no token', {}],
    ['malformed token', { Authorization: 'Bearer abc.def.ghi' }],
  ])('TC-API-06: protected endpoint with %s → 401', async (_name, headers) => {
    await ctx.http().get('/users/me').set(headers).expect(401);
  });

  it('TC-API-07: GET /users/me returns current user', async () => {
    const res = await ctx.http().get('/users/me').set(bearer(teacher.token)).expect(200);
    expect(res.body).toMatchObject({ email: 'teacher@test.ua', role: 'TEACHER' });
  });

  it('TC-API-08: only admin can list users and change roles', async () => {
    await ctx.http().get('/users').set(bearer(student.token)).expect(403);
    await ctx.http().get('/users').set(bearer(admin.token)).expect(200);
    await ctx
      .http()
      .patch(`/users/${student.id}/role`)
      .set(bearer(student.token))
      .send({ role: 'ADMIN' })
      .expect(403);
  });
});

describe('Rooms', () => {
  it('TC-API-09: student cannot create room → 403', async () => {
    await ctx
      .http()
      .post('/rooms')
      .set(bearer(student.token))
      .send({ number: '1', building: '5', capacity: 10 })
      .expect(403);
  });

  it('TC-API-10: admin creates rooms', async () => {
    const big = await ctx
      .http()
      .post('/rooms')
      .set(bearer(admin.token))
      .send({ number: '101', building: '5', capacity: 120, hasProjector: true })
      .expect(201);
    const small = await ctx
      .http()
      .post('/rooms')
      .set(bearer(admin.token))
      .send({ number: '305', building: '5', capacity: 16 })
      .expect(201);
    bigRoom = big.body.id;
    smallRoom = small.body.id;
    expect(small.body.hasProjector).toBe(false);
  });

  it('TC-API-11: duplicate room in building → 409', async () => {
    await ctx
      .http()
      .post('/rooms')
      .set(bearer(admin.token))
      .send({ number: '101', building: '5', capacity: 10 })
      .expect(409);
  });

  it.each([
    ['capacity 0', { number: 'X', building: '5', capacity: 0 }],
    ['capacity 501', { number: 'X', building: '5', capacity: 501 }],
    ['capacity not int', { number: 'X', building: '5', capacity: 10.5 }],
    ['empty number', { number: '', building: '5', capacity: 10 }],
  ])('TC-API-12: %s → 400', async (_name, body) => {
    await ctx.http().post('/rooms').set(bearer(admin.token)).send(body).expect(400);
  });

  it('TC-API-13: unknown room → 404', async () => {
    await ctx.http().get('/rooms/9999').set(bearer(student.token)).expect(404);
  });
});

describe('Bookings', () => {
  const book = (token: string, roomId: number, startsAt: string, endsAt: string) =>
    ctx.http().post('/bookings').set(bearer(token)).send({ roomId, startsAt, endsAt });

  let teacherBookingId: number;

  it('TC-API-14: teacher books a free room → 201', async () => {
    const res = await book(teacher.token, bigRoom, kyiv(5, 10), kyiv(5, 11, 30)).expect(201);
    expect(res.body).toMatchObject({ status: 'ACTIVE', room: { id: bigRoom } });
    teacherBookingId = res.body.id;
  });

  it.each([
    ['same interval', kyiv(5, 10), kyiv(5, 11, 30)],
    ['partial overlap', kyiv(5, 11), kyiv(5, 12)],
    ['contains existing', kyiv(5, 9), kyiv(5, 12)],
  ])('TC-API-15: overlapping booking (%s) → 409', async (_name, s, e) => {
    await book(admin.token, bigRoom, s, e).expect(409);
  });

  it('TC-API-16: adjacent booking (starts when previous ends) → 201', async () => {
    await book(admin.token, bigRoom, kyiv(5, 11, 30), kyiv(5, 12, 30)).expect(201);
  });

  it('TC-API-17: business rule violations → 422 with codes', async () => {
    const res = await book(teacher.token, smallRoom, kyiv(5, 7), kyiv(5, 7, 20)).expect(422);
    expect(res.body.violations.map((v: { code: string }) => v.code)).toEqual([
      'DURATION_TOO_SHORT',
      'OUTSIDE_WORKING_HOURS',
    ]);
  });

  it('TC-API-18: student cannot book room with capacity > 30', async () => {
    const res = await book(student.token, bigRoom, kyiv(6, 10), kyiv(6, 11)).expect(422);
    expect(res.body.violations[0].code).toBe('STUDENT_ROOM_TOO_LARGE');
  });

  it('TC-API-19: student limited to 2 active bookings', async () => {
    await book(student.token, smallRoom, kyiv(6, 10), kyiv(6, 11)).expect(201);
    await book(student.token, smallRoom, kyiv(6, 12), kyiv(6, 13)).expect(201);
    const res = await book(student.token, smallRoom, kyiv(6, 14), kyiv(6, 15)).expect(422);
    expect(res.body.violations[0].code).toBe('STUDENT_ACTIVE_LIMIT');
  });

  it('TC-API-20: available rooms exclude booked ones', async () => {
    const res = await ctx
      .http()
      .get('/rooms/available')
      .query({ startsAt: kyiv(5, 10, 30), endsAt: kyiv(5, 11) })
      .set(bearer(student.token))
      .expect(200);
    expect(res.body.map((r: { id: number }) => r.id)).toEqual([smallRoom]);

    const withProjector = await ctx
      .http()
      .get('/rooms/available')
      .query({ startsAt: kyiv(7, 10), endsAt: kyiv(7, 11), hasProjector: 'true', minCapacity: 50 })
      .set(bearer(student.token))
      .expect(200);
    expect(withProjector.body.map((r: { id: number }) => r.id)).toEqual([bigRoom]);
  });

  it('TC-API-21: room schedule lists active bookings', async () => {
    const res = await ctx
      .http()
      .get(`/rooms/${bigRoom}/schedule`)
      .set(bearer(student.token))
      .expect(200);
    expect(res.body).toHaveLength(2);
    expect(res.body[0]).not.toHaveProperty('user.email');
  });

  it('TC-API-22: other user cannot view or cancel booking → 403', async () => {
    await ctx.http().get(`/bookings/${teacherBookingId}`).set(bearer(student.token)).expect(403);
    await ctx.http().delete(`/bookings/${teacherBookingId}`).set(bearer(student.token)).expect(403);
  });

  it('TC-API-23: owner cancels; repeated cancel → 409; slot becomes free', async () => {
    await ctx.http().delete(`/bookings/${teacherBookingId}`).set(bearer(teacher.token)).expect(200);
    await ctx.http().delete(`/bookings/${teacherBookingId}`).set(bearer(teacher.token)).expect(409);
    await book(admin.token, bigRoom, kyiv(5, 10), kyiv(5, 11)).expect(201);
  });

  it('TC-API-24: my bookings returns only own bookings', async () => {
    const res = await ctx.http().get('/bookings/my').set(bearer(student.token)).expect(200);
    expect(res.body).toHaveLength(2);
    expect(res.body.every((b: { userId: number }) => b.userId === student.id)).toBe(true);
  });

  it('TC-API-25: concurrent requests for the same slot → exactly one succeeds', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }, () => book(teacher.token, bigRoom, kyiv(8, 14), kyiv(8, 15))),
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409, 409, 409, 409]);
  });

  it('TC-API-26: room with bookings cannot be deleted → 409', async () => {
    await ctx.http().delete(`/rooms/${bigRoom}`).set(bearer(admin.token)).expect(409);
  });
});

describe('Booking input and limits', () => {
  const book = (token: string, roomId: number, startsAt: string, endsAt: string) =>
    ctx.http().post('/bookings').set(bearer(token)).send({ roomId, startsAt, endsAt });

  it.each([
    ['no offset', '2030-03-12T10:00:00', '2030-03-12T11:00:00'],
    ['date only', '2030-03-12', '2030-03-13'],
  ])('TC-API-27: booking time without timezone (%s) → 400', async (_name, s, e) => {
    await book(teacher.token, smallRoom, s, e).expect(400);
  });

  it('TC-API-28: booking time with explicit offset is stored as that instant', async () => {
    const res = await book(
      teacher.token,
      smallRoom,
      '2030-03-12T10:00:00+02:00',
      '2030-03-12T11:00:00+02:00',
    ).expect(201);
    expect(res.body.startsAt).toBe(kyiv(12, 10));
  });

  it('TC-API-29: available rooms reject time without timezone → 400', async () => {
    await ctx
      .http()
      .get('/rooms/available')
      .query({ startsAt: '2030-03-12T10:00:00', endsAt: '2030-03-12T11:00:00' })
      .set(bearer(teacher.token))
      .expect(400);
  });

  it('TC-API-30: concurrent student bookings never exceed the active limit', async () => {
    const racer = await createUser(ctx, 'racer@test.ua');
    const results = await Promise.all(
      [9, 11, 13, 15, 17].map((h) => book(racer.token, smallRoom, kyiv(13, h), kyiv(13, h + 1))),
    );
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 201, 422, 422, 422]);
    const active = await ctx.prisma.booking.count({
      where: { userId: racer.id, status: 'ACTIVE' },
    });
    expect(active).toBe(2);
  });
});

describe('Security', () => {
  it('TC-SEC-01: security headers are set (helmet)', async () => {
    const res = await ctx.http().get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('TC-SEC-02: login is rate limited (6th attempt per minute → 429)', async () => {
    process.env.THROTTLE_DISABLED = 'false';
    try {
      const attempt = () =>
        ctx.http().post('/auth/login').send({ email: 'x@test.ua', password: 'Wrong123!' });
      for (let i = 0; i < 5; i++) await attempt().expect(401);
      await attempt().expect(429);
    } finally {
      process.env.THROTTLE_DISABLED = 'true';
    }
  });
});
