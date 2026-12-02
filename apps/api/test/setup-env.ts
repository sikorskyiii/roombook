process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://roombook:roombook@localhost:55432/roombook_test?schema=public';
process.env.JWT_SECRET = process.env.JWT_SECRET ?? 'e2e-test-secret';
process.env.APP_TIMEZONE = 'Europe/Kyiv';
process.env.THROTTLE_DISABLED = 'true';
