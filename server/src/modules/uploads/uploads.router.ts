import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { env } from '../../config/env.js';
import { requireAuth } from '../../middleware/auth.js';
import { HttpError } from '../../lib/http-error.js';

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};
const MAX_BYTES = 5 * 1024 * 1024;

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.uploadDir),
  filename: (_req, file, cb) => cb(null, `${randomUUID()}${EXTENSIONS[file.mimetype]}`),
});

const upload = multer({
  storage,
  limits: { fileSize: MAX_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!(file.mimetype in EXTENSIONS)) {
      cb(HttpError.badRequest('Допустимы только изображения JPEG, PNG, WebP или GIF'));
      return;
    }
    cb(null, true);
  },
});

export const uploadsRouter = Router();

uploadsRouter.post('/image', requireAuth, upload.single('image'), (req, res, next) => {
  if (!req.file) {
    next(HttpError.badRequest('Файл не передан (ожидается поле "image")'));
    return;
  }
  res.status(201).json({ url: `/uploads/${req.file.filename}` });
});
