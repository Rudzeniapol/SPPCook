import type { ReactNode } from 'react';
import type { Difficulty } from '../api/types';
import { Icon } from './Icon';

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  EASY: 'Легко',
  MEDIUM: 'Средне',
  HARD: 'Сложно',
};

export function plural(count: number, one: string, few: string, many: string): string {
  const mod100 = Math.abs(count) % 100;
  const mod10 = mod100 % 10;
  if (mod100 >= 11 && mod100 <= 14) return many;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

export function Spinner({ label = 'Загрузка…' }: { label?: string }) {
  return (
    <div className="state" role="status">
      <span className="spinner" aria-hidden="true" />
      {label}
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="alert alert--error" role="alert">
      <Icon name="alert" size={20} />
      <span>{message}</span>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="state state--empty">
      <strong>{title}</strong>
      {children}
    </div>
  );
}

const STAR_SIZES = { sm: 15, md: 18, lg: 26 };

export function StarRating({
  value,
  onChange,
  size = 'md',
}: {
  value: number;
  onChange?: (value: number) => void;
  size?: 'sm' | 'md' | 'lg';
}) {
  const stars = [1, 2, 3, 4, 5];
  if (!onChange) {
    return (
      <span
        className={`stars stars--${size}`}
        role="img"
        aria-label={value ? `Оценка ${String(value).replace('.', ',')} из 5` : 'Нет оценок'}
        title={value ? `${value} из 5` : 'Нет оценок'}
      >
        {stars.map((star) => (
          <span key={star} className={star <= Math.round(value) ? 'star star--on' : 'star'}>
            <Icon name="star" size={STAR_SIZES[size]} />
          </span>
        ))}
      </span>
    );
  }
  return (
    <span className={`stars stars--${size}`}>
      {stars.map((star) => (
        <button
          key={star}
          type="button"
          className={star <= value ? 'star star--on star--button' : 'star star--button'}
          onClick={() => onChange(star)}
          aria-label={`Оценка ${star} из 5`}
        >
          <Icon name="star" size={STAR_SIZES[size]} />
        </button>
      ))}
    </span>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Постраничная навигация">
      <button type="button" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <Icon name="arrow-left" size={18} />
        Назад
      </button>
      <span>
        Страница {page} из {totalPages}
      </span>
      <button type="button" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Вперёд
        <Icon name="arrow-right" size={18} />
      </button>
    </nav>
  );
}
