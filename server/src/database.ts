import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from './generated/prisma/client.js';

let client: PrismaClient | undefined;

export function database() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is required');
  return client ??= new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}

export async function closeDatabase() {
  await client?.$disconnect();
  client = undefined;
}

export function isDatabaseError(error: unknown, code: string) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

export async function writeTransaction<T>(write: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await database().$transaction(write, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (attempt === 4 || !isDatabaseError(error, 'P2034')) throw error;
    }
  }
}
