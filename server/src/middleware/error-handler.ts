import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { MulterError } from 'multer';
import { HttpError } from '../lib/http-error.js';

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction) {
  next(HttpError.notFound('Маршрут не найден'));
}

export function errorHandler(
  error: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
) {
  if (error instanceof HttpError) {
    res.status(error.status).json({ message: error.message, details: error.details });
    return;
  }

  if (error instanceof MulterError) {
    res.status(400).json({ message: `Ошибка загрузки файла: ${error.message}` });
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      res.status(409).json({ message: 'Такая запись уже существует' });
      return;
    }
    if (error.code === 'P2025') {
      res.status(404).json({ message: 'Ресурс не найден' });
      return;
    }
  }

  console.error('[unhandled]', error);
  res.status(500).json({ message: 'Внутренняя ошибка сервера' });
}
