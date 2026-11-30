import crypto from 'node:crypto';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { getDb, isDatabaseConfigured } from '@/db';
import * as schema from '@/db/schema';

function createAuthInstance() {
  const db = getDb();
  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const vercelUrl = process.env.VERCEL_URL?.trim();

  return betterAuth({
    secret: process.env.BETTER_AUTH_SECRET ?? 'when-ya-dev-secret-change-in-production',
    baseURL:
      process.env.BETTER_AUTH_URL ??
      (vercelUrl ? `https://${vercelUrl}` : 'http://localhost:3000'),
    trustedOrigins: vercelUrl ? [`https://${vercelUrl}`] : undefined,
    database: drizzleAdapter(db, {
      provider: 'pg',
      schema: {
        user: schema.users,
        session: schema.authSessions,
        account: schema.authAccounts,
        verification: schema.authVerifications,
      },
      usePlural: false,
    }),
    user: {
      fields: {
        name: 'fullName',
        image: 'avatarUrl',
      },
    },
    emailAndPassword: {
      enabled: true,
    },
    advanced: {
      database: {
        generateId: () => crypto.randomUUID(),
      },
    },
    socialProviders:
      googleClientId && googleClientSecret
        ? {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
            },
          }
        : undefined,
  });
}

let cachedAuth: ReturnType<typeof createAuthInstance> | null = null;

export function getAuth() {
  if (!isDatabaseConfigured()) return null;
  if (!cachedAuth) {
    cachedAuth = createAuthInstance();
  }
  return cachedAuth;
}
