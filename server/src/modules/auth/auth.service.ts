import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import type { User } from '@prisma/client';
import { env } from '../../config/env.js';
import { prisma } from '../../lib/prisma.js';
import { HttpError } from '../../lib/http-error.js';
import type { LoginInput, RegisterInput } from './auth.schema.js';

const SALT_ROUNDS = 10;

export interface PublicUser {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}

function toPublicUser(user: User): PublicUser {
  return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt };
}

function issueToken(user: User): string {
  return jwt.sign({ email: user.email }, env.jwtSecret, {
    subject: user.id,
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export async function register(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw HttpError.conflict('Пользователь с таким email уже зарегистрирован');

  const user = await prisma.user.create({
    data: {
      email: input.email,
      name: input.name,
      passwordHash: await bcrypt.hash(input.password, SALT_ROUNDS),
    },
  });

  return { user: toPublicUser(user), token: issueToken(user) };
}

export async function login(input: LoginInput) {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  // Сравнение выполняется всегда, чтобы не выдавать существование email по времени ответа.
  const fallbackHash = '$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin';
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? fallbackHash);
  if (!user || !ok) throw HttpError.unauthorized('Неверный email или пароль');

  return { user: toPublicUser(user), token: issueToken(user) };
}

export async function getProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { _count: { select: { recipes: true, favorites: true, reviews: true } } },
  });
  if (!user) throw HttpError.notFound('Пользователь не найден');

  return { ...toPublicUser(user), stats: user._count };
}
