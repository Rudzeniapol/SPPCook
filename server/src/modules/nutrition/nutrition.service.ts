import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { HttpError } from '../../lib/http-error.js';
import { lookupIngredient, NutritionServiceError } from './openfoodfacts.client.js';
import { toGrams } from './nutrition.units.js';

export interface Macros {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export interface IngredientNutrition extends Macros {
  name: string;
  grams: number | null;
  /** Найден ли продукт во внешней базе и удалось ли посчитать массу. */
  matched: boolean;
  /** Название карточки в Open Food Facts — видно, с чем сопоставлен ингредиент. */
  product: string | null;
  reason: string | null;
}

export interface RecipeNutrition {
  source: string;
  /** false, если внешний сервис не ответил: клиент показывает предупреждение. */
  available: boolean;
  warning: string | null;
  servings: number;
  total: Macros;
  perServing: Macros;
  coverage: { matched: number; total: number };
  ingredients: IngredientNutrition[];
}

const EMPTY: Macros = { kcal: 0, protein: 0, fat: 0, carbs: 0 };

function round(value: number): number {
  return Number(value.toFixed(1));
}

function roundMacros(macros: Macros): Macros {
  return {
    kcal: round(macros.kcal),
    protein: round(macros.protein),
    fat: round(macros.fat),
    carbs: round(macros.carbs),
  };
}

/** Выполняет задачи пачками, чтобы не превышать лимиты внешнего API. */
async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index]!);
    }
  });

  await Promise.all(workers);
  return results;
}

/**
 * Считает пищевую ценность рецепта по данным Open Food Facts.
 *
 * Сбой внешнего сервиса не ломает ответ: рецепт отдаётся с
 * available: false и нулевыми значениями, интерфейс остаётся рабочим.
 */
export async function getRecipeNutrition(recipeId: string): Promise<RecipeNutrition> {
  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: {
      servings: true,
      ingredients: {
        orderBy: { position: 'asc' },
        select: { name: true, amount: true, unit: true },
      },
    },
  });
  if (!recipe) throw HttpError.notFound('Рецепт не найден');

  const servings = Math.max(1, recipe.servings);
  const source = 'Open Food Facts';

  if (!env.nutrition.enabled) {
    return {
      source,
      available: false,
      warning: 'Расчёт пищевой ценности отключён настройками сервера',
      servings,
      total: EMPTY,
      perServing: EMPTY,
      coverage: { matched: 0, total: recipe.ingredients.length },
      ingredients: [],
    };
  }

  // Один таймаут — не повод бросать весь расчёт: внешний поиск отвечает
  // неравномерно. Прекращаем ходить наружу только после серии отказов.
  const FAILURE_LIMIT = 3;
  let serviceError: string | null = null;
  let failures = 0;

  const ingredients = await mapWithConcurrency(
    recipe.ingredients,
    env.nutrition.concurrency,
    async (ingredient): Promise<IngredientNutrition> => {
      const grams = toGrams(ingredient.amount, ingredient.unit);
      const base: IngredientNutrition = {
        ...EMPTY,
        name: ingredient.name,
        grams,
        matched: false,
        product: null,
        reason: null,
      };

      if (grams === null) {
        return { ...base, reason: 'Количество не переводится в граммы' };
      }
      if (failures >= FAILURE_LIMIT) {
        return { ...base, reason: 'Сервис недоступен' };
      }

      try {
        const product = await lookupIngredient(ingredient.name);
        if (!product) {
          return { ...base, reason: 'Продукт не найден в базе' };
        }

        const ratio = grams / 100;
        return {
          name: ingredient.name,
          grams,
          matched: true,
          product: product.product,
          reason: null,
          kcal: product.kcal * ratio,
          protein: product.protein * ratio,
          fat: product.fat * ratio,
          carbs: product.carbs * ratio,
        };
      } catch (error) {
        if (error instanceof NutritionServiceError) {
          failures += 1;
          serviceError ??= error.message;
          return { ...base, reason: 'Сервис не ответил вовремя' };
        }
        throw error;
      }
    },
  );

  const total = ingredients.reduce<Macros>(
    (acc, item) => ({
      kcal: acc.kcal + item.kcal,
      protein: acc.protein + item.protein,
      fat: acc.fat + item.fat,
      carbs: acc.carbs + item.carbs,
    }),
    { ...EMPTY },
  );

  const matched = ingredients.filter((item) => item.matched).length;

  return {
    source,
    available: serviceError === null,
    warning:
      serviceError === null
        ? matched === 0 && ingredients.length > 0
          ? 'Ни один ингредиент не удалось сопоставить с базой продуктов'
          : null
        : matched > 0
          ? `Часть ингредиентов не удалось посчитать: ${serviceError}`
          : serviceError,
    servings,
    total: roundMacros(total),
    perServing: roundMacros({
      kcal: total.kcal / servings,
      protein: total.protein / servings,
      fat: total.fat / servings,
      carbs: total.carbs / servings,
    }),
    coverage: { matched, total: ingredients.length },
    ingredients: ingredients.map((item) => ({ ...item, ...roundMacros(item) })),
  };
}
