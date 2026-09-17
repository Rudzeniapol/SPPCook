import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { WebSocket } from 'ws';
import { app, createRecipe, createUser, resetDatabase, type TestUser } from './helpers.js';
import { notificationHub } from '../src/realtime/notification-hub.js';

let server: Server;
let port: number;

/** Поднимает реальный HTTP-сервер с подключённым хабом — сокету нужен апгрейд. */
beforeAll(async () => {
  server = createServer(app);
  notificationHub.attach(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  port = (server.address() as { port: number }).port;
});

afterAll(async () => {
  await notificationHub.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

/** Открывает сокет и ждёт установления соединения. */
function connect(user: TestUser): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`ws://127.0.0.1:${port}/ws?token=${user.token}`);
    socket.once('open', () => resolve(socket));
    socket.once('error', reject);
  });
}

/** Ждёт первое сообщение нужного типа или падает по таймауту. */
function waitForEvent(socket: WebSocket, type: string, timeoutMs = 5000): Promise<any> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('message', onMessage);
      reject(new Error(`Событие "${type}" не пришло за ${timeoutMs} мс`));
    }, timeoutMs);

    function onMessage(raw: Buffer) {
      const event = JSON.parse(raw.toString());
      if (event.type !== type) return;
      clearTimeout(timer);
      socket.off('message', onMessage);
      resolve(event);
    }

    socket.on('message', onMessage);
  });
}

describe('Уведомления по WebSocket', () => {
  beforeEach(resetDatabase);

  it('отклоняет подключение без токена и с недействительным токеном', async () => {
    for (const query of ['', '?token=не-настоящий-токен']) {
      const failure = await new Promise<Error>((resolve) => {
        const socket = new WebSocket(`ws://127.0.0.1:${port}/ws${query}`);
        socket.once('error', resolve);
        socket.once('open', () => {
          socket.close();
          resolve(new Error('соединение не должно было открыться'));
        });
      });
      expect(failure.message).toContain('401');
    }
  });

  it('доставляет автору уведомление о новом отзыве в реальном времени', async () => {
    const author = await createUser('Автор');
    const reader = await createUser('Читатель');
    const recipe = await createRecipe(author, { title: 'Сырники' });

    const socket = await connect(author);
    const incoming = waitForEvent(socket, 'notification');

    await request(app)
      .put(`/api/recipes/${recipe.id}/reviews`)
      .set('Authorization', reader.auth)
      .send({ rating: 5, comment: 'Отлично' })
      .expect(200);

    const event = await incoming;
    expect(event.payload).toMatchObject({
      type: 'REVIEW_ADDED',
      title: 'Новый отзыв на «Сырники»',
      recipeId: recipe.id,
      isRead: false,
    });
    expect(event.payload.body).toContain('Читатель');
    expect(event.payload.actor.name).toBe('Читатель');

    socket.close();
  });

  it('доставляет уведомление о добавлении рецепта в избранное', async () => {
    const author = await createUser('Автор');
    const reader = await createUser('Читатель');
    const recipe = await createRecipe(author, { title: 'Борщ' });

    const socket = await connect(author);
    const incoming = waitForEvent(socket, 'notification');

    await request(app)
      .post(`/api/favorites/${recipe.id}`)
      .set('Authorization', reader.auth)
      .expect(201);

    const event = await incoming;
    expect(event.payload).toMatchObject({
      type: 'RECIPE_FAVORITED',
      title: '«Борщ» добавили в избранное',
    });

    socket.close();
  });

  it('рассылает событие во все вкладки пользователя', async () => {
    const author = await createUser('Автор');
    const reader = await createUser('Читатель');
    const recipe = await createRecipe(author);

    const first = await connect(author);
    const second = await connect(author);
    expect(notificationHub.connectionsOf(author.id)).toBe(2);

    const events = Promise.all([
      waitForEvent(first, 'notification'),
      waitForEvent(second, 'notification'),
    ]);

    await request(app)
      .post(`/api/favorites/${recipe.id}`)
      .set('Authorization', reader.auth)
      .expect(201);

    const [a, b] = await events;
    expect(a.payload.id).toBe(b.payload.id);

    first.close();
    second.close();
  });

  it('не уведомляет пользователя о его собственных действиях', async () => {
    const author = await createUser('Автор');
    const recipe = await createRecipe(author);

    await request(app)
      .post(`/api/favorites/${recipe.id}`)
      .set('Authorization', author.auth)
      .expect(201);

    const list = await request(app)
      .get('/api/notifications')
      .set('Authorization', author.auth)
      .expect(200);

    expect(list.body.items).toHaveLength(0);
    expect(list.body.unreadCount).toBe(0);
  });
});

describe('REST-история уведомлений', () => {
  beforeEach(resetDatabase);

  it('требует авторизацию', async () => {
    await request(app).get('/api/notifications').expect(401);
  });

  it('копит уведомления офлайн и помечает их прочитанными', async () => {
    const author = await createUser('Автор');
    const reader = await createUser('Читатель');
    const recipe = await createRecipe(author);

    // Сокет не открыт — уведомления всё равно сохраняются в БД.
    await request(app)
      .post(`/api/favorites/${recipe.id}`)
      .set('Authorization', reader.auth)
      .expect(201);
    await request(app)
      .put(`/api/recipes/${recipe.id}/reviews`)
      .set('Authorization', reader.auth)
      .send({ rating: 4 })
      .expect(200);

    const list = await request(app)
      .get('/api/notifications')
      .set('Authorization', author.auth)
      .expect(200);
    expect(list.body.items).toHaveLength(2);
    expect(list.body.unreadCount).toBe(2);
    // Новые — первыми.
    expect(list.body.items[0].type).toBe('REVIEW_ADDED');

    const single = await request(app)
      .post(`/api/notifications/${list.body.items[0].id}/read`)
      .set('Authorization', author.auth)
      .expect(200);
    expect(single.body.unreadCount).toBe(1);

    const all = await request(app)
      .post('/api/notifications/read-all')
      .set('Authorization', author.auth)
      .expect(200);
    expect(all.body.unreadCount).toBe(0);
  });

  it('не даёт прочитать или удалить чужое уведомление', async () => {
    const author = await createUser('Автор');
    const reader = await createUser('Читатель');
    const recipe = await createRecipe(author);

    await request(app)
      .post(`/api/favorites/${recipe.id}`)
      .set('Authorization', reader.auth)
      .expect(201);

    const list = await request(app)
      .get('/api/notifications')
      .set('Authorization', author.auth)
      .expect(200);
    const id = list.body.items[0].id;

    await request(app)
      .post(`/api/notifications/${id}/read`)
      .set('Authorization', reader.auth)
      .expect(404);

    await request(app)
      .delete(`/api/notifications/${id}`)
      .set('Authorization', reader.auth)
      .expect(404);

    const deleted = await request(app)
      .delete(`/api/notifications/${id}`)
      .set('Authorization', author.auth)
      .expect(200);
    expect(deleted.body.unreadCount).toBe(0);
  });
});
