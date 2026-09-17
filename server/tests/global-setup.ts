import { execSync } from 'node:child_process';

/**
 * Тесты работают в отдельной схеме test_schema той же базы,
 * чтобы не затрагивать данные разработки.
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://recipehub:recipehub@localhost:5440/recipehub?schema=test_schema';

export default function setup() {
  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
  });
}
