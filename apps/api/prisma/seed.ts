import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

export const SEED_PASSWORD = 'Password123!';

const users = [
  { email: 'admin@roombook.local', fullName: 'Адміністратор', role: Role.ADMIN },
  { email: 'teacher@roombook.local', fullName: 'Олена Викладач', role: Role.TEACHER },
  { email: 'student@roombook.local', fullName: 'Іван Студент', role: Role.STUDENT },
];

const rooms = [
  { building: '5', number: '101', capacity: 120, hasProjector: true },
  { building: '5', number: '204', capacity: 30, hasProjector: true },
  { building: '5', number: '305', capacity: 16, hasProjector: false },
  { building: '1', number: '210', capacity: 60, hasProjector: true },
  { building: '1', number: '112', capacity: 24, hasProjector: false },
];

async function main() {
  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 10);
  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: { role: u.role, fullName: u.fullName },
      create: { ...u, passwordHash },
    });
  }
  for (const r of rooms) {
    await prisma.room.upsert({
      where: { building_number: { building: r.building, number: r.number } },
      update: r,
      create: r,
    });
  }
  console.log(`Seeded ${users.length} users and ${rooms.length} rooms`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
