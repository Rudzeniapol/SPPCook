import { ApiError } from '../api/client';

export function messageOf(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.fullMessage;
  if (error instanceof TypeError) return 'Нет связи с сервером';
  return fallback;
}
