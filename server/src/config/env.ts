import 'dotenv/config';

function required(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function boolean(name: string, fallback: boolean): boolean {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  return value === '1' || value.toLowerCase() === 'true';
}

function integer(name: string, fallback: number): number {
  const parsed = Number(process.env[name]);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const isTest = process.env.NODE_ENV === 'test';

export const env = {
  databaseUrl: required('DATABASE_URL'),
  jwtSecret: required('JWT_SECRET', 'dev-secret'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '7d',
  port: Number(process.env.PORT ?? 4000),
  clientOrigin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173',
  uploadDir: process.env.UPLOAD_DIR ?? 'uploads',
  isTest,

  nutrition: {
    enabled: boolean('NUTRITION_ENABLED', !isTest),
    baseUrl: process.env.OPENFOODFACTS_URL ?? 'https://world.openfoodfacts.org',
    userAgent: process.env.OPENFOODFACTS_USER_AGENT ?? 'RecipeHub/1.0 (course project)',
    timeoutMs: integer('NUTRITION_TIMEOUT_MS', 10_000),
    cacheTtlMs: integer('NUTRITION_CACHE_TTL_MS', 24 * 60 * 60 * 1000),
    concurrency: integer('NUTRITION_CONCURRENCY', 2),
  },
} as const;
