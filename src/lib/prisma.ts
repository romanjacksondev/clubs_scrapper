import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../prisma/generated/client';

// Load .env when DATABASE_URL is not already injected by Docker / host env.
if (!process.env.DATABASE_URL) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('dotenv').config();
}

const globalForPrisma = global as unknown as { prisma: PrismaClient };

const _url = process.env.DATABASE_URL ?? '';
const _ssl =
  _url.includes('localhost') || _url.includes('127.0.0.1') ? false : { rejectUnauthorized: false };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    adapter: new PrismaPg({
      connectionString: _url,
      ssl: _ssl,
      max: 5,
      // Keep idle timeout short so Neon can auto-suspend cleanly between requests.
      idleTimeoutMillis: 15_000,
      connectionTimeoutMillis: 10_000,
    }),
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
