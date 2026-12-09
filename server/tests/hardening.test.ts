import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { prisma } from '../src/lib/prisma.js';
import { app, createRecipe, createUser, resetDatabase } from './helpers.js';

const PNG_1x1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

describe('Загрузка изображений', () => {
  beforeEach(resetDatabase);

  it('берёт расширение из типа файла, а не из имени, присланного клиентом', async () => {
    const user = await createUser();
    const uploaded = await request(app)
      .post('/api/uploads/image')
      .set('Authorization', user.auth)
      .attach('image', Buffer.from('<script>alert(1)</script>'), {
        filename: 'evil.html',
        contentType: 'image/png',
      })
      .expect(201);

    expect(uploaded.body.url).toMatch(/^\/uploads\/[0-9a-f-]+\.png$/);

    const served = await request(app).get(uploaded.body.url).expect(200);
    expect(served.headers['content-type']).toBe('image/png');
    expect(served.headers['x-content-type-options']).toBe('nosniff');
  });

  it('сохраняет настоящее изображение с правильным расширением', async () => {
    const user = await createUser();
    const uploaded = await request(app)
      .post('/api/uploads/image')
      .set('Authorization', user.auth)
      .attach('image', PNG_1x1, { filename: 'photo.PNG', contentType: 'image/png' })
      .expect(201);
    expect(uploaded.body.url).toMatch(/\.png$/);
  });
});

describe('Ошибки разбора тела запроса', () => {
  it('отвечает 400 на некорректный JSON, а не 500', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ')
      .expect(400);
    expect(response.body.message).toBeTruthy();
  });

  it('отвечает 413 на слишком большое тело', async () => {
    await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ email: 'a@b.c', password: 'x'.repeat(2 * 1024 * 1024) }))
      .expect(413);
  });
});

describe('Ограничение попыток входа', () => {
  beforeEach(resetDatabase);

  it('после серии неудачных попыток отвечает 429 даже на верный пароль', async () => {
    const user = await createUser();
    for (let i = 0; i < 10; i += 1) {
      await request(app)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'wrong-password' })
        .expect(401);
    }

    const blocked = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'password123' })
      .expect(429);
    expect(blocked.headers['retry-after']).toBeTruthy();
  });

  it('успешный вход сбрасывает счётчик неудач', async () => {
    const user = await createUser();
    for (let round = 0; round < 3; round += 1) {
      for (let i = 0; i < 9; i += 1) {
        await request(app)
          .post('/api/auth/login')
          .send({ email: user.email, password: 'wrong-password' })
          .expect(401);
      }
      await request(app)
        .post('/api/auth/login')
        .send({ email: user.email, password: 'password123' })
        .expect(200);
    }
  });
});

describe('Стабильная пагинация', () => {
  beforeEach(resetDatabase);

  it.each(['rating', 'fastest', 'popular'])(
    'при сортировке %s страницы не повторяют и не теряют рецепты с равными ключами',
    async (sort) => {
      const author = await createUser();
      const created: string[] = [];
      for (let i = 0; i < 7; i += 1) {
        created.push((await createRecipe(author, { title: `Рецепт ${i}` })).id);
      }
      await prisma.recipe.updateMany({ data: { createdAt: new Date('2026-01-01T00:00:00Z') } });

      const seen: string[] = [];
      for (let page = 1; page <= 4; page += 1) {
        const response = await request(app)
          .get('/api/recipes')
          .query({ sort, page, limit: 2 })
          .expect(200);
        seen.push(...response.body.items.map((r: { id: string }) => r.id));
      }

      expect(seen).toHaveLength(7);
      expect(new Set(seen)).toEqual(new Set(created));
    },
  );
});
