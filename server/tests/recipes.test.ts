import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, createRecipe, createUser, recipePayload, resetDatabase } from './helpers.js';

describe('Рецепты: CRUD и права', () => {
  beforeEach(resetDatabase);

  it('создаёт рецепт с ингредиентами, шагами и тегами', async () => {
    const user = await createUser();
    const recipe = await createRecipe(user, { title: 'Блины на молоке' });

    expect(recipe.title).toBe('Блины на молоке');
    expect(recipe.ingredients).toHaveLength(2);
    expect(recipe.steps).toHaveLength(2);
    expect(recipe.steps.map((s: { position: number }) => s.position)).toEqual([0, 1]);
    expect(recipe.tags[0].slug).toBe('test');
  });

  it('требует авторизацию для создания', async () => {
    await request(app).post('/api/recipes').send(recipePayload()).expect(401);
  });

  it('отклоняет рецепт без ингредиентов и шагов', async () => {
    const user = await createUser();
    const response = await request(app)
      .post('/api/recipes')
      .set('Authorization', user.auth)
      .send(recipePayload({ ingredients: [], steps: [] }))
      .expect(400);

    const paths = response.body.details.map((d: { path: string }) => d.path);
    expect(paths).toContain('ingredients');
    expect(paths).toContain('steps');
  });

  it('полностью заменяет ингредиенты и шаги при обновлении', async () => {
    const user = await createUser();
    const recipe = await createRecipe(user);

    const updated = await request(app)
      .put(`/api/recipes/${recipe.id}`)
      .set('Authorization', user.auth)
      .send(
        recipePayload({
          title: 'Обновлённый рецепт',
          ingredients: [{ name: 'Соль', amount: '1', unit: 'щепотка' }],
          steps: ['Единственный шаг приготовления.'],
        }),
      )
      .expect(200);

    expect(updated.body.title).toBe('Обновлённый рецепт');
    expect(updated.body.ingredients).toHaveLength(1);
    expect(updated.body.steps).toHaveLength(1);
  });

  it('не даёт чужому пользователю изменять и удалять рецепт', async () => {
    const owner = await createUser('Владелец');
    const stranger = await createUser('Посторонний');
    const recipe = await createRecipe(owner);

    await request(app)
      .put(`/api/recipes/${recipe.id}`)
      .set('Authorization', stranger.auth)
      .send(recipePayload())
      .expect(403);

    await request(app)
      .delete(`/api/recipes/${recipe.id}`)
      .set('Authorization', stranger.auth)
      .expect(403);
  });

  it('удаляет рецепт владельцем вместе с вложенными сущностями', async () => {
    const user = await createUser();
    const recipe = await createRecipe(user);

    await request(app)
      .delete(`/api/recipes/${recipe.id}`)
      .set('Authorization', user.auth)
      .expect(204);

    await request(app).get(`/api/recipes/${recipe.id}`).expect(404);
  });

  it('возвращает 400 на некорректный идентификатор и 404 на несуществующий', async () => {
    await request(app).get('/api/recipes/not-a-uuid').expect(400);
    await request(app).get('/api/recipes/00000000-0000-4000-8000-000000000000').expect(404);
  });
});
