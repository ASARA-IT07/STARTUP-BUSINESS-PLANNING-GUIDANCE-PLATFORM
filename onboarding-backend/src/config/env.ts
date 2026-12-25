import { existsSync } from 'node:fs';
import { z } from 'zod';

// The server's settings, read from .env (copy .env.example). Checked once at startup,
// so a missing or wrong setting stops the server with a clear message instead of
// failing later in the middle of a request.
const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(4100),
  DATABASE_URL: z.string().startsWith('postgresql://'),
  FRONTEND_ORIGINS: z
    .string()
    .default('http://localhost:3000')
    .transform((value) => value.split(',').map((origin) => origin.trim())),
  // Signs the sign-in tokens. HS256 needs at least 32 bytes.
  JWT_SECRET: z
    .string()
    .min(32, 'JWT_SECRET must be at least 32 characters (openssl rand -base64 32)')
    .refine((value) => !value.startsWith('replace-with'), 'Set JWT_SECRET to your own secret'),
  // How long a sign-in lasts, e.g. "12h" or "30m".
  JWT_TTL: z
    .string()
    .regex(/^\d+[smhd]$/, 'JWT_TTL looks like "12h" or "30m"')
    .default('12h')
    .transform((value) => value as `${number}${'s' | 'm' | 'h' | 'd'}`),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(): Env {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    throw new Error(`Invalid settings in .env:\n${z.prettifyError(result.error)}`);
  }
  return result.data;
}
