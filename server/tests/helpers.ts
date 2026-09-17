import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';

export const app: Express = createApp();

/** Полная очистка данных между тестами с учётом порядка внешних ключей. */
export async function resetDatabase() {
  await prisma.notification.deleteMany();
  await prisma.review.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.step.deleteMany();
  await prisma.recipeIngredient.deleteMany();
  await prisma.recipe.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();
}

export interface TestUser {
  id: string;
  email: string;
  token: string;
  auth: string;
}

let counter = 0;

export async function createUser(name = 'Тестовый Пользователь'): Promise<TestUser> {
  counter += 1;
  const email = `user${counter}.${Date.now()}@example.com`;
  const response = await request(app)
    .post('/api/auth/register')
    .send({ email, name, password: 'password123' })
    .expect(201);

  return {
    id: response.body.user.id,
    email,
    token: response.body.token,
    auth: `Bearer ${response.body.token}`,
  };
}

export function recipePayload(overrides: Record<string, unknown> = {}) {
  return {
    title: 'Тестовый рецепт',
    description: 'Описание тестового рецепта достаточной длины для валидации.',
    cookingMinutes: 30,
    servings: 2,
    difficulty: 'EASY',
    ingredients: [
      { name: 'Мука пшеничная', amount: '200', unit: 'г' },
      { name: 'Яйцо куриное', amount: '2', unit: 'шт' },
    ],
    steps: ['Смешайте ингредиенты.', 'Выпекайте 20 минут.'],
    tags: ['тест'],
    ...overrides,
  };
}

export async function createRecipe(user: TestUser, overrides: Record<string, unknown> = {}) {
  const response = await request(app)
    .post('/api/recipes')
    .set('Authorization', user.auth)
    .send(recipePayload(overrides))
    .expect(201);
  return response.body;
}
