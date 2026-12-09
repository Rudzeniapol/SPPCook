import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, createRecipe, createUser, resetDatabase } from './helpers.js';

describe('Категории', () => {
  beforeEach(resetDatabase);

  it('создаёт категорию и показывает её в списке со счётчиком', async () => {
    const user = await createUser();
    const created = await request(app)
      .post('/api/categories')
      .set('Authorization', user.auth)
      .send({ name: '  Выпечка  ' })
      .expect(201);
    expect(created.body).toMatchObject({ name: 'Выпечка', slug: 'vypechka' });

    await createRecipe(user, { categoryId: created.body.id });

    const list = await request(app).get('/api/categories').expect(200);
    expect(list.body).toEqual([
      { id: created.body.id, name: 'Выпечка', slug: 'vypechka', recipesCount: 1 },
    ]);
  });

  it('не создаёт дубль, в том числе с другим регистром', async () => {
    const user = await createUser();
    await request(app).post('/api/categories').set('Authorization', user.auth).send({ name: 'Супы' }).expect(201);
    await request(app).post('/api/categories').set('Authorization', user.auth).send({ name: 'Супы' }).expect(409);
    await request(app).post('/api/categories').set('Authorization', user.auth).send({ name: 'супы' }).expect(409);
  });

  it('требует авторизацию и проверяет название', async () => {
    await request(app).post('/api/categories').send({ name: 'Салаты' }).expect(401);

    const user = await createUser();
    await request(app).post('/api/categories').set('Authorization', user.auth).send({ name: 'С' }).expect(400);
    await request(app).post('/api/categories').set('Authorization', user.auth).send({ name: '!!!' }).expect(400);
  });
});
