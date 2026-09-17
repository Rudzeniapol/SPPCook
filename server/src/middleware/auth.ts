import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { HttpError } from '../lib/http-error.js';

export interface AuthPayload {
  sub: string;
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthPayload;
    }
  }
}

function readToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token.length > 0 ? token : null;
}

function verify(token: string): AuthPayload {
  const decoded = jwt.verify(token, env.jwtSecret);
  if (typeof decoded === 'string' || !decoded.sub) {
    throw HttpError.unauthorized('Некорректный токен');
  }
  return { sub: String(decoded.sub), email: String((decoded as jwt.JwtPayload).email ?? '') };
}

/** Требует валидный JWT, иначе 401. */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (!token) return next(HttpError.unauthorized());
  try {
    req.user = verify(token);
    next();
  } catch {
    next(HttpError.unauthorized('Токен недействителен или истёк'));
  }
}

/** Разбирает JWT, если он есть, но не требует его (для персонализации публичных ответов). */
export function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = readToken(req);
  if (token) {
    try {
      req.user = verify(token);
    } catch {
      /* публичный доступ — игнорируем невалидный токен */
    }
  }
  next();
}
