import { Router } from 'express';
import { asyncHandler } from '../../lib/async-handler.js';
import { HttpError } from '../../lib/http-error.js';
import { recordFailure, resetFailures, retryAfterSeconds } from '../../lib/login-limiter.js';
import { requireAuth } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { loginSchema, registerSchema } from './auth.schema.js';
import * as service from './auth.service.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    res.status(201).json(await service.register(req.body));
  }),
);

authRouter.post(
  '/login',
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const key = req.body.email as string;
    const retryAfter = retryAfterSeconds(key);
    if (retryAfter !== null) {
      res.setHeader('Retry-After', String(retryAfter));
      throw new HttpError(429, 'Слишком много неудачных попыток входа. Попробуйте позже');
    }

    try {
      const result = await service.login(req.body);
      resetFailures(key);
      res.json(result);
    } catch (error) {
      if (error instanceof HttpError && error.status === 401) recordFailure(key);
      throw error;
    }
  }),
);

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await service.getProfile(req.user!.sub));
  }),
);
