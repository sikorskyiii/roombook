// Створює або оновлює службовий обліковий запис адміністратора для post-deploy smoke.
// На проді seed.ts не запускається: він створює користувачів із відомим паролем.
// Запуск з образу api: node prisma/ensure-admin.js (потрібні DATABASE_URL, ADMIN_EMAIL, ADMIN_PASSWORD).
/* eslint-disable */
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required');
  const prisma = new PrismaClient();
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    await prisma.user.upsert({
      where: { email },
      update: { role: 'ADMIN', passwordHash },
      create: { email, fullName: 'Smoke-адміністратор', role: 'ADMIN', passwordHash },
    });
    console.log('Smoke admin is ready');
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
