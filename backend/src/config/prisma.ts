import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
  prismaUrl?: string;
};

export function getPrisma(): PrismaClient {
  const activeUrl = process.env.DATABASE_URL ?? env.DATABASE_URL;
  if (!globalForPrisma.prisma || globalForPrisma.prismaUrl !== activeUrl) {
    globalForPrisma.prisma = new PrismaClient({
      datasourceUrl: activeUrl,
      log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
    });
    globalForPrisma.prismaUrl = activeUrl;
  }
  return globalForPrisma.prisma;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrisma();
    const value = Reflect.get(client, prop, client);
    return typeof value === 'function' ? value.bind(client) : value;
  },
});
