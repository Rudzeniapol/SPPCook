import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodTypeAny, type z } from 'zod';
import { HttpError } from '../lib/http-error.js';

type Source = 'body' | 'query' | 'params';

/**
 * Валидирует часть запроса схемой zod и подменяет её разобранным значением.
 * Для query результат кладётся в res.locals, т.к. req.query в Express 4 — геттер.
 */
export function validate<T extends ZodTypeAny>(schema: T, source: Source = 'body') {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsed = schema.parse(req[source]) as z.infer<T>;
      if (source === 'query') {
        res.locals.query = parsed;
      } else {
        req[source] = parsed as never;
      }
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        next(
          HttpError.badRequest(
            'Ошибка валидации',
            error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
          ),
        );
        return;
      }
      next(error);
    }
  };
}
