const MAX_FAILURES = 10;
const WINDOW_MS = 15 * 60 * 1000;

interface Entry {
  failures: number;
  resetAt: number;
}

const entries = new Map<string, Entry>();

function current(key: string): Entry | undefined {
  const entry = entries.get(key);
  if (entry && entry.resetAt <= Date.now()) {
    entries.delete(key);
    return undefined;
  }
  return entry;
}

export function retryAfterSeconds(key: string): number | null {
  const entry = current(key);
  if (!entry || entry.failures < MAX_FAILURES) return null;
  return Math.ceil((entry.resetAt - Date.now()) / 1000);
}

export function recordFailure(key: string) {
  const entry = current(key);
  if (entry) entry.failures += 1;
  else entries.set(key, { failures: 1, resetAt: Date.now() + WINDOW_MS });
}

export function resetFailures(key: string) {
  entries.delete(key);
}
