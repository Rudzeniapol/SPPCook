import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { app, createRecipe, createUser, resetDatabase } from './helpers.js';
import { clearCache } from '../src/modules/nutrition/openfoodfacts.client.js';
import { toGrams } from '../src/modules/nutrition/nutrition.units.js';

/** Ответ Open Food Facts в том виде, в каком его отдаёт /cgi/search.pl. */
function offResponse(name: string, kcal: number, protein = 0, fat = 0, carbs = 0) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      products: [
        {
          product_name: name,
          nutriments: {
            'energy-kcal_100g': kcal,
            proteins_100g: protein,
            fat_100g: fat,
            carbohydrates_100g: carbs,
          },
        },
      ],
    }),
  } as unknown as Response;
}

/** Ответ с несколькими продуктами — для проверки выбора лучшего совпадения. */
function offMany(products: { name: string; kcal: number }[]) {
  return {
    ok: true,
    status: 200,
    json: async () => ({
      products: products.map((p) => ({
        product_name: p.name,
        nutriments: { 'energy-kcal_100g': p.kcal, proteins_100g: 0, fat_100g: 0, carbohydrates_100g: 0 },
      })),
    }),
  } as unknown as Response;
}

describe('Перевод единиц в граммы', () => {
  it('переводит метрические и бытовые единицы', () => {
    expect(toGrams('200', 'г')).toBe(200);
    expect(toGrams('1.5', 'кг')).toBe(1500);
    expect(toGrams('250', 'мл')).toBe(250);
    expect(toGrams('2', 'ст.л.')).toBe(30);
    expect(toGrams('1', 'стакан')).toBe(200);
  });

  it('понимает дроби и запятую как разделитель', () => {
    expect(toGrams('1/2', 'кг')).toBe(500);
    expect(toGrams('0,5', 'л')).toBe(500);
  });

  it('возвращает null там, где массу определить нельзя', () => {
    expect(toGrams('2', 'шт')).toBeNull();
    expect(toGrams(null, 'г')).toBeNull();
    expect(toGrams('по вкусу', 'г')).toBeNull();
  });
});

describe('Пищевая ценность рецепта (Open Food Facts)', () => {
  beforeEach(async () => {
    await resetDatabase();
    clearCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('считает калорийность на порцию и показывает покрытие', async () => {
    // Рецепт по умолчанию: 200 г муки + 2 шт яйца, 2 порции.
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => offResponse('Мука пшеничная в/с', 364, 10, 1, 76)),
    );

    const user = await createUser('Повар');
    const recipe = await createRecipe(user);

    const response = await request(app).get(`/api/recipes/${recipe.id}/nutrition`).expect(200);

    expect(response.body.available).toBe(true);
    expect(response.body.source).toBe('Open Food Facts');
    // Яйцо указано в штуках — в массу не переводится, поэтому 1 из 2.
    expect(response.body.coverage).toEqual({ matched: 1, total: 2 });
    expect(response.body.total.kcal).toBe(728);
    expect(response.body.perServing.kcal).toBe(364);
    expect(response.body.perServing.protein).toBe(10);

    const flour = response.body.ingredients.find((i: any) => i.name === 'Мука пшеничная');
    expect(flour).toMatchObject({ grams: 200, matched: true, product: 'Мука пшеничная в/с' });

    const egg = response.body.ingredients.find((i: any) => i.name === 'Яйцо куриное');
    expect(egg).toMatchObject({ grams: null, matched: false });
    expect(egg.reason).toBe('Количество не переводится в граммы');
  });

  it('кэширует ответы внешнего сервиса', async () => {
    const fetchMock = vi.fn(async () => offResponse('Мука', 364));
    vi.stubGlobal('fetch', fetchMock);

    const user = await createUser('Повар');
    const recipe = await createRecipe(user);

    await request(app).get(`/api/recipes/${recipe.id}/nutrition`).expect(200);
    const afterFirst = fetchMock.mock.calls.length;

    await request(app).get(`/api/recipes/${recipe.id}/nutrition`).expect(200);
    expect(fetchMock.mock.calls.length).toBe(afterFirst);
  });

  it('помечает ингредиент, которого нет в базе продуктов', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ products: [] }) }) as unknown as Response),
    );

    const user = await createUser('Повар');
    const recipe = await createRecipe(user);

    const response = await request(app).get(`/api/recipes/${recipe.id}/nutrition`).expect(200);

    expect(response.body.coverage.matched).toBe(0);
    expect(response.body.warning).toBe(
      'Ни один ингредиент не удалось сопоставить с базой продуктов',
    );
    const flour = response.body.ingredients.find((i: any) => i.name === 'Мука пшеничная');
    expect(flour.reason).toBe('Продукт не найден в базе');
  });

  it('остаётся работоспособным, когда внешний сервис недоступен', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('ECONNREFUSED');
      }),
    );

    const user = await createUser('Повар');
    const recipe = await createRecipe(user);

    const response = await request(app).get(`/api/recipes/${recipe.id}/nutrition`).expect(200);

    expect(response.body.available).toBe(false);
    expect(response.body.warning).toContain('Open Food Facts недоступен');
    expect(response.body.total.kcal).toBe(0);
  });

  it('отдаёт 404 для несуществующего рецепта и 400 для битого id', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => offResponse('Мука', 364)));

    await request(app)
      .get('/api/recipes/11111111-1111-1111-1111-111111111111/nutrition')
      .expect(404);

    await request(app).get('/api/recipes/не-uuid/nutrition').expect(400);
  });
});

describe('Устойчивость интеграции', () => {
  beforeEach(async () => {
    await resetDatabase();
    clearCache();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('повторяет запрос, когда сервис ответил 503', async () => {
    let calls = 0;
    const fetchMock = vi.fn(async () => {
      calls += 1;
      // Первая попытка — отказ, вторая — успех.
      if (calls === 1) return { ok: false, status: 503 } as unknown as Response;
      return offResponse('Мука пшеничная', 364);
    });
    vi.stubGlobal('fetch', fetchMock);

    const user = await createUser('Повар');
    const recipe = await createRecipe(user);

    const response = await request(app).get(`/api/recipes/${recipe.id}/nutrition`).expect(200);

    expect(calls).toBeGreaterThan(1);
    expect(response.body.available).toBe(true);
    expect(response.body.coverage.matched).toBe(1);
  });

  it('предпочитает продукт с точным названием, а не первый из выдачи', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        offMany([
          { name: 'Молоко сгущённое с сахаром', kcal: 330 },
          { name: 'Мука пшеничная', kcal: 364 },
        ]),
      ),
    );

    const user = await createUser('Повар');
    const recipe = await createRecipe(user);

    const response = await request(app).get(`/api/recipes/${recipe.id}/nutrition`).expect(200);

    const flour = response.body.ingredients.find((i: any) => i.name === 'Мука пшеничная');
    // Первым в выдаче шло сгущённое молоко — выбрано точное совпадение.
    expect(flour.product).toBe('Мука пшеничная');
    expect(flour.kcal).toBe(728);
  });
});
