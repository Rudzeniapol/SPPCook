export interface StoredCook {
  servings: number;
  step: number;
  done: boolean;
  checked: number[];
}

export const MIN_SERVINGS = 1;
export const MAX_SERVINGS = 99;

const keyFor = (recipeId: string) => `rh-cook:${recipeId}`;

export function loadCook(recipeId: string, stepCount: number, ingredientCount: number): StoredCook | null {
  try {
    const raw = window.sessionStorage.getItem(keyFor(recipeId));
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (typeof data !== 'object' || data === null) return null;
    const entry = data as Record<string, unknown>;
    if (entry.v !== 1) return null;
    const { servings, step, done, checked } = entry;
    if (typeof done !== 'boolean') return null;
    if (typeof step !== 'number' || !Number.isInteger(step) || step < 0) return null;
    if (!done && step >= stepCount) return null;
    if (!Array.isArray(checked)) return null;
    const indexes = checked.filter((n): n is number => typeof n === 'number');
    if (indexes.length !== checked.length) return null;
    if (indexes.some((n) => !Number.isInteger(n) || n < 0 || n >= ingredientCount)) return null;
    const validServings =
      typeof servings === 'number' &&
      Number.isInteger(servings) &&
      servings >= MIN_SERVINGS &&
      servings <= MAX_SERVINGS;
    return {
      servings: validServings ? servings : 0,
      step: done ? stepCount : step,
      done,
      checked: Array.from(new Set(indexes)),
    };
  } catch {
    return null;
  }
}

export function saveCook(recipeId: string, entry: StoredCook): void {
  try {
    window.sessionStorage.setItem(keyFor(recipeId), JSON.stringify({ v: 1, ...entry }));
  } catch {
    return;
  }
}

export function clearCook(recipeId: string): void {
  try {
    window.sessionStorage.removeItem(keyFor(recipeId));
  } catch {
    return;
  }
}
