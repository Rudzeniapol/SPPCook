import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, createRecipe, createUser, resetDatabase } from './helpers.js';

describe('Избранное', () => {
  beforeEach(resetDatabase);

  it('добавляет, повторно добавляет идемпотентно и удаляет', async () => {
    const author = await createUser('Автор');
    const reader = await createUser('Читатель');
    const recipe = await createRecipe(author);

    const added = await request(app)
      .post(`/api/favorites/${recipe.id}`)
      .set('Authorization', reader.auth)
      .expect(201);
    expect(added.body).toMatchObject({ isFavorite: true, favoritesCount: 1 });

    const again = await request(app)
      .post(`/api/favorites/${recipe.id}`)
      .set('Authorization', reader.auth)
      .expect(201);
    expect(again.body.favoritesCount).toBe(1);

    const removed = await request(app)
      .delete(`/api/favorites/${recipe.id}`)
      .set('Authorization', reader.auth)
      .expect(200);
    expect(removed.body).toMatchObject({ isFavorite: false, favoritesCount: 0 });
  });

  it('возвращает список избранного с пагинацией и требует авторизацию', async () => {
    const author = await createUser('Автор');
    const reader = await createUser('Читатель');
    const first = await createRecipe(author, { title: 'Первый рецепт' });
    await createRecipe(author, { title: 'Второй рецепт' });

    await request(app).post(`/api/favorites/${first.id}`).set('Authorization', reader.auth).expect(201);

    const list = await request(app).get('/api/favorites').set('Authorization', reader.auth).expect(200);
    expect(list.body.total).toBe(1);
    expect(list.body.items[0].title).toBe('Первый рецепт');
    expect(list.body.items[0].isFavorite).toBe(true);

    await request(app).get('/api/favorites').expect(401);
  });

  it('отвечает 404 при добавлении несуществующего рецепта', async () => {
    const user = await createUser();
    await request(app)
      .post('/api/favorites/00000000-0000-4000-8000-000000000000')
      .set('Authorization', user.auth)
      .expect(404);
  });
});

describe('Отзывы и рейтинг', () => {
  beforeEach(resetDatabase);

  it('пересчитывает средний рейтинг рецепта', async () => {
    const author = await createUser('Автор');
    const first = await createUser('Первый');
    const second = await createUser('Второй');
    const recipe = await createRecipe(author);

    const a = await request(app)
      .put(`/api/recipes/${recipe.id}/reviews`)
      .set('Authorization', first.auth)
      .send({ rating: 5, comment: 'Отлично' })
      .expect(200);
    expect(a.body.rating).toEqual({ ratingAvg: 5, ratingCount: 1 });

    const b = await request(app)
      .put(`/api/recipes/${recipe.id}/reviews`)
      .set('Authorization', second.auth)
      .send({ rating: 2 })
      .expect(200);
    expect(b.body.rating).toEqual({ ratingAvg: 3.5, ratingCount: 2 });

    const detail = await request(app).get(`/api/recipes/${recipe.id}`).expect(200);
    expect(detail.body.ratingAvg).toBe(3.5);
  });

  it('обновляет отзыв вместо создания дубликата', async () => {
    const author = await createUser('Автор');
    const critic = await createUser('Критик');
    const recipe = await createRecipe(author);

    await request(app)
      .put(`/api/recipes/${recipe.id}/reviews`)
      .set('Authorization', critic.auth)
      .send({ rating: 5 })
      .expect(200);

    const updated = await request(app)
      .put(`/api/recipes/${recipe.id}/reviews`)
      .set('Authorization', critic.auth)
      .send({ rating: 3, comment: 'Передумал' })
      .expect(200);

    expect(updated.body.rating).toEqual({ ratingAvg: 3, ratingCount: 1 });

    const list = await request(app).get(`/api/recipes/${recipe.id}/reviews`).expect(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].comment).toBe('Передумал');
  });

  it('запрещает автору оценивать собственный рецепт', async () => {
    const author = await createUser('Автор');
    const recipe = await createRecipe(author);

    await request(app)
      .put(`/api/recipes/${recipe.id}/reviews`)
      .set('Authorization', author.auth)
      .send({ rating: 5 })
      .expect(403);
  });

  it('проверяет диапазон оценки', async () => {
    const author = await createUser('Автор');
    const critic = await createUser('Критик');
    const recipe = await createRecipe(author);

    for (const rating of [0, 6, -1]) {
      await request(app)
        .put(`/api/recipes/${recipe.id}/reviews`)
        .set('Authorization', critic.auth)
        .send({ rating })
        .expect(400);
    }
  });

  it('удаляет отзыв и обнуляет рейтинг', async () => {
    const author = await createUser('Автор');
    const critic = await createUser('Критик');
    const recipe = await createRecipe(author);

    await request(app)
      .put(`/api/recipes/${recipe.id}/reviews`)
      .set('Authorization', critic.auth)
      .send({ rating: 4 })
      .expect(200);

    const deleted = await request(app)
      .delete(`/api/recipes/${recipe.id}/reviews`)
      .set('Authorization', critic.auth)
      .expect(200);
    expect(deleted.body.rating).toEqual({ ratingAvg: 0, ratingCount: 0 });

    await request(app)
      .delete(`/api/recipes/${recipe.id}/reviews`)
      .set('Authorization', critic.auth)
      .expect(404);
  });
});

describe('Служебные маршруты', () => {
  it('отдаёт health-check', async () => {
    const response = await request(app).get('/api/health').expect(200);
    expect(response.body.status).toBe('ok');
  });

  it('возвращает 404 на неизвестный маршрут', async () => {
    await request(app).get('/api/nothing').expect(404);
  });
});
