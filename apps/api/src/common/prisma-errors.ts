import { Prisma } from '@prisma/client';

export function isPrismaError(e: unknown, code: string): boolean {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === code;
}

export const isUniqueViolation = (e: unknown) => isPrismaError(e, 'P2002');
export const isForeignKeyViolation = (e: unknown) => isPrismaError(e, 'P2003');
export const isNotFound = (e: unknown) => isPrismaError(e, 'P2025');

export function isOverlapConstraintViolation(e: unknown): boolean {
  const text = e instanceof Error ? e.message : String(e);
  return text.includes('booking_no_overlap') || text.includes('23P01');
}
