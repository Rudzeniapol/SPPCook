const LEADING = /^(\d+\/\d+|\d+(?:[.,]\d+)?)/;
const RANGE_START = /^\s*[-–…]/;
const NUMBER_START = /^\s*\d/;

export interface ScaledAmount {
  text: string;
  scaled: boolean;
}

export function formatNumber(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const safe = rounded === 0 && value > 0 ? 0.1 : rounded;
  return Number.isInteger(safe) ? String(safe) : safe.toFixed(1).replace('.', ',');
}

function parseLeading(token: string): number | null {
  if (token.includes('/')) {
    const [numerator = 0, denominator = 0] = token.split('/').map(Number);
    if (!denominator) return null;
    return numerator / denominator;
  }
  const value = Number(token.replace(',', '.'));
  return Number.isFinite(value) ? value : null;
}

export function scaleAmount(amount: string | null, servings: number, base: number): ScaledAmount {
  if (amount === null) return { text: '', scaled: false };
  const text = amount.trim();
  if (servings === base) return { text, scaled: false };
  const match = LEADING.exec(text);
  if (!match || base <= 0) return { text, scaled: false };
  const rest = text.slice(match[0].length);
  if (RANGE_START.test(rest) || NUMBER_START.test(rest)) return { text, scaled: false };
  const value = parseLeading(match[0]);
  if (value === null) return { text, scaled: false };
  return { text: formatNumber((value * servings) / base) + rest, scaled: true };
}
