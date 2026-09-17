import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, createRecipe, createUser, resetDatabase, type TestUser } from './helpers.js';

async function seedSearchData(user: TestUser) {
  await createRecipe(user, {
    title: 'Сырники творожные',
    description: 'Творожные сырники на завтрак с золотистой корочкой.',
    cookingMinutes: 25,
    difficulty: 'EASY',
    ingredients: [{ name: 'Творог', amount: '500', unit: 'г' }, { name: 'Сахар', amount: '2', unit: 'ст. л.' }],
    steps: ['Смешайте творог с сахаром.'],
    tags: ['завтрак'],
  });
  await createRecipe(user, {
    title: 'Паста карбонара',
    description: 'Итальянская паста с гуанчале и пекорино, без сливок.',
    cookingMinutes: 20,
    difficulty: 'MEDIUM',
    ingredients: [{ name: 'Спагетти', amount: '200', unit: 'г' }, { name: 'Гуанчале', amount: '100', unit: 'г' }],
    steps: ['Отварите пасту.'],
    tags: ['ужин'],
  });
  await createRecipe(user, {
    title: 'Тирамису классический',
    description: 'Десерт из маскарпоне и савоярди с эспрессо.',
    cookingMinutes: 180,
    difficulty: 'HARD',
    ingredients: [{ name: 'Маскарпоне', amount: '500', unit: 'г' }, { name: 'Сахар', amount: '100', unit: 'г' }],
    steps: ['Взбейте желтки с сахаром.'],
    tags: ['десерт'],
  });
}

describe('Поиск и фильтрация рецептов', () => {
  let user: TestUser;

  beforeEach(async () => {
    await resetDatabase();
    user = await createUser();
    await seedSearchData(user);
  });

  const titles = (body: { items: { title: string }[] }) => body.items.map((i) => i.title).sort();

  it('ищет по названию и описанию без учёта регистра', async () => {
    const byTitle = await request(app).get('/api/recipes').query({ q: 'ПАСТА' }).expect(200);
    expect(titles(byTitle.body)).toEqual(['Паста карбонара']);

    const byDescription = await request(app).get('/api/recipes').query({ q: 'маскарпоне' }).expect(200);
    expect(titles(byDescription.body)).toEqual(['Тирамису классический']);
  });

  it('ищет по названию ингредиента', async () => {
    const response = await request(app).get('/api/recipes').query({ q: 'творог' }).expect(200);
    expect(titles(response.body)).toEqual(['Сырники творожные']);
  });

  it('фильтрует по сложности и времени приготовления', async () => {
    const easy = await request(app).get('/api/recipes').query({ difficulty: 'EASY' }).expect(200);
    expect(titles(easy.body)).toEqual(['Сырники творожные']);

    const quick = await request(app).get('/api/recipes').query({ maxMinutes: 25 }).expect(200);
    expect(titles(quick.body)).toEqual(['Паста карбонара', 'Сырники творожные']);
  });

  it('требует наличия ВСЕХ указанных ингредиентов', async () => {
    const both = await request(app)
      .get('/api/recipes')
      .query({ includeIngredients: 'творог,сахар' })
      .expect(200);
    expect(titles(both.body)).toEqual(['Сырники творожные']);

    const onlySugar = await request(app)
      .get('/api/recipes')
      .query({ includeIngredients: 'сахар' })
      .expect(200);
    expect(titles(onlySugar.body)).toEqual(['Сырники творожные', 'Тирамису классический']);
  });

  it('исключает рецепты с нежелательными ингредиентами', async () => {
    const response = await request(app)
      .get('/api/recipes')
      .query({ excludeIngredients: 'сахар' })
      .expect(200);
    expect(titles(response.body)).toEqual(['Паста карбонара']);
  });

  it('фильтрует по тегу', async () => {
    const response = await request(app).get('/api/recipes').query({ tags: 'uzhin' }).expect(200);
    expect(titles(response.body)).toEqual(['Паста карбонара']);
  });

  it('сортирует по времени приготовления', async () => {
    const response = await request(app).get('/api/recipes').query({ sort: 'fastest' }).expect(200);
    expect(response.body.items.map((i: { cookingMinutes: number }) => i.cookingMinutes)).toEqual([
      20, 25, 180,
    ]);
  });

  it('разбивает выдачу на страницы', async () => {
    const page1 = await request(app).get('/api/recipes').query({ limit: 2, page: 1 }).expect(200);
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body).toMatchObject({ total: 3, totalPages: 2, page: 1 });

    const page2 = await request(app).get('/api/recipes').query({ limit: 2, page: 2 }).expect(200);
    expect(page2.body.items).toHaveLength(1);
  });

  it('отклоняет некорректные параметры поиска', async () => {
    await request(app).get('/api/recipes').query({ limit: 500 }).expect(400);
    await request(app).get('/api/recipes').query({ sort: 'unknown' }).expect(400);
  });

  it('помечает избранное только для текущего пользователя', async () => {
    const other = await createUser('Другой');
    const list = await request(app).get('/api/recipes').expect(200);
    const target = list.body.items[0];

    await request(app).post(`/api/favorites/${target.id}`).set('Authorization', other.auth).expect(201);

    const asOther = await request(app).get('/api/recipes').set('Authorization', other.auth).expect(200);
    expect(asOther.body.items.find((i: { id: string }) => i.id === target.id).isFavorite).toBe(true);

    const asAuthor = await request(app).get('/api/recipes').set('Authorization', user.auth).expect(200);
    expect(asAuthor.body.items.find((i: { id: string }) => i.id === target.id).isFavorite).toBe(false);
  });
});
