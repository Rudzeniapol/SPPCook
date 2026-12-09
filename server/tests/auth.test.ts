import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { app, createUser, resetDatabase } from './helpers.js';

describe('Аутентификация', () => {
  beforeEach(resetDatabase);

  it('регистрирует пользователя и выдаёт токен', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'New.User@Example.com', name: 'Новый Пользователь', password: 'password123' })
      .expect(201);

    expect(response.body.token).toBeTypeOf('string');
    expect(response.body.user.email).toBe('new.user@example.com');
    expect(response.body.user).not.toHaveProperty('passwordHash');
  });

  it('не допускает повторную регистрацию того же email', async () => {
    const payload = { email: 'dup@example.com', name: 'Пользователь', password: 'password123' };
    await request(app).post('/api/auth/register').send(payload).expect(201);
    await request(app).post('/api/auth/register').send(payload).expect(409);
  });

  it('отклоняет короткий пароль с описанием ошибки', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .send({ email: 'short@example.com', name: 'Пользователь', password: '123' })
      .expect(400);

    expect(response.body.details).toContainEqual(
      expect.objectContaining({ path: 'password' }),
    );
  });

  it('пускает по верным учётным данным и отклоняет неверный пароль', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ email: 'login@example.com', name: 'Пользователь', password: 'password123' })
      .expect(201);

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'password123' })
      .expect(200);

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'wrong-password' })
      .expect(401);
  });

  it('возвращает профиль по токену и 401 без него', async () => {
    const user = await createUser('Профиль Профилев');

    const profile = await request(app).get('/api/auth/me').set('Authorization', user.auth).expect(200);
    expect(profile.body.name).toBe('Профиль Профилев');
    expect(profile.body.stats).toEqual({ recipes: 0, favorites: 0, reviews: 0 });

    await request(app).get('/api/auth/me').expect(401);
    await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage').expect(401);
  });

  it('не раскрывает существование адреса по времени ответа', async () => {
    const user = await createUser();

    async function medianLoginMs(email: string) {
      const times: number[] = [];
      for (let i = 0; i < 5; i += 1) {
        const started = performance.now();
        await request(app)
          .post('/api/auth/login')
          .send({ email, password: 'wrong-password' })
          .expect(401);
        times.push(performance.now() - started);
      }
      return times.sort((a, b) => a - b)[2]!;
    }

    const known = await medianLoginMs(user.email);
    const unknown = await medianLoginMs('nobody@example.com');

    expect(unknown).toBeGreaterThan(known / 3);
  });
});
