import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/app/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function databaseUrlForThisProcess(): string {
  const pooled = process.env.DATABASE_URL;
  const direct = process.env.DIRECT_URL;
  // The worker is one long-lived process. Session or direct (port 5432) is the
  // right Supabase endpoint for it. Vercel keeps DATABASE_URL on the
  // transaction pooler (port 6543).
  if (process.env.DATABASE_CONNECTION === "session" && direct) return direct;
  if (pooled) return pooled;
  if (direct) return direct;
  throw new Error("DATABASE_URL environment variable is required");
}

/**
 * node-pg treats sslmode=require as verify-full unless uselibpqcompat=true.
 * Supabase's pooler then fails in Node with
 * "self-signed certificate in certificate chain". libpq's require still
 * encrypts and skips that chain check. Prisma Migrate uses its own client
 * and is unaffected.
 */
export function withLibpqSslCompat(connectionString: string): string {
  if (!/(?:^|[?&])sslmode=require(?:&|$)/.test(connectionString)) {
    return connectionString;
  }
  if (/(?:^|[?&])uselibpqcompat=true(?:&|$)/.test(connectionString)) {
    return connectionString;
  }
  const joiner = connectionString.includes("?") ? "&" : "?";
  return `${connectionString}${joiner}uselibpqcompat=true`;
}

function createPrismaClient() {
  const databaseUrl = withLibpqSslCompat(databaseUrlForThisProcess());

  // Without an explicit cap, pg.Pool opens up to 10 connections per process and
  // the adapter was only given the connection string. On serverless every warm
  // instance builds its own pool, so two of them already exceeded the 15
  // connections of Supabase's free session pooler — surfacing as Prisma's
  // "Can't reach database server", which reads like an outage rather than an
  // exhausted pool. The cap is per-environment: small on Vercel, a bit higher
  // on the worker, which is a single long-lived process.
  return new PrismaClient({
    adapter: new PrismaPg({
      connectionString: databaseUrl,
      max: Number(process.env.DB_POOL_MAX ?? 3),
      idleTimeoutMillis: 10_000,
    }),
  });
}

export function getPrisma(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }

  return globalForPrisma.prisma;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop, receiver) {
    return Reflect.get(getPrisma(), prop, receiver);
  },
});
