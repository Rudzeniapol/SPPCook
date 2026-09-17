import type { NextFunction, Request, RequestHandler, Response } from 'express';

/** Оборачивает async-обработчик, чтобы отклонённые промисы попадали в error middleware. */
export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<unknown>,
): RequestHandler {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
}
