/**
 * Перевод бытовых единиц измерения в граммы.
 *
 * Для жидкостей плотность принимается равной 1 г/мл — для оценки
 * калорийности рецепта этой точности достаточно.
 */
const UNIT_TO_GRAMS: Record<string, number> = {
  г: 1,
  гр: 1,
  грамм: 1,
  g: 1,
  gram: 1,
  кг: 1000,
  килограмм: 1000,
  kg: 1000,
  мг: 0.001,
  mg: 0.001,
  мл: 1,
  ml: 1,
  л: 1000,
  литр: 1000,
  l: 1000,
  'ст.л.': 15,
  'ст.л': 15,
  стл: 15,
  'ст. л.': 15,
  ложка: 15,
  tbsp: 15,
  'ч.л.': 5,
  'ч.л': 5,
  чл: 5,
  'ч. л.': 5,
  tsp: 5,
  стакан: 200,
  cup: 200,
  щепотка: 1,
  pinch: 1,
};

/** Разбирает количество: «200», «1,5», «1/2», «2 - 3» (берётся нижняя граница). */
export function parseAmount(amount: string | null): number | null {
  if (!amount) return null;
  const normalized = amount.trim().replace(',', '.');

  const fraction = normalized.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    if (denominator === 0) return null;
    return Number(fraction[1]) / denominator;
  }

  const first = normalized.match(/\d+(?:\.\d+)?/);
  if (!first) return null;
  const value = Number(first[0]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * Возвращает массу ингредиента в граммах или null, если единица
 * не переводится в массу (например, «шт» или «по вкусу»).
 */
export function toGrams(amount: string | null, unit: string | null): number | null {
  const quantity = parseAmount(amount);
  if (quantity === null) return null;

  const key = (unit ?? '').trim().toLowerCase().replace(/\s+/g, '');
  if (!key) return null;

  const factor = UNIT_TO_GRAMS[key] ?? UNIT_TO_GRAMS[key.replace(/\.$/, '')];
  if (factor === undefined) return null;

  return Number((quantity * factor).toFixed(2));
}
