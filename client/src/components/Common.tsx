import type { ReactNode, Ref } from 'react';
import type { Difficulty } from '../api/types';
import { Dial } from './Dial';
import { Icon, type IconName } from './Icon';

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

const RING = Array.from({ length: 36 }, (_, i) => {
  const a = (i / 36) * Math.PI * 2 - Math.PI / 2;
  const inner = i % 6 === 0 ? 80 : 87;
  return {
    i,
    major: i % 6 === 0,
    x1: 100 + inner * Math.cos(a),
    y1: 100 + inner * Math.sin(a),
    x2: 100 + 97 * Math.cos(a),
    y2: 100 + 97 * Math.sin(a),
  };
});

function RingTicks({ ticks }: { ticks: typeof RING }) {
  return (
    <>
      {ticks.map((t) => (
        <line
          key={t.i}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          strokeWidth={t.major ? 3.4 : 2.4}
          strokeLinecap="round"
        />
      ))}
    </>
  );
}

export function Spinner({ label = 'Загрузка…', icon }: { label?: string; icon?: IconName }) {
  return (
    <div className="spin" role="status">
      <span className="spin__ring" aria-hidden="true">
        <svg viewBox="0 0 200 200">
          <g className="spin__off">
            <RingTicks ticks={RING} />
          </g>
          <g className="spin__on">
            <RingTicks ticks={RING.slice(0, 6)} />
          </g>
        </svg>
        {icon && <Icon name={icon} size={20} className="spin__icon" />}
      </span>
      {label}
    </div>
  );
}

export function ErrorBox({
  message,
  onRetry,
  ref,
}: {
  message: string;
  onRetry?: () => void;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div className="errbox" role="alert" tabIndex={-1} ref={ref}>
      <Icon name="alert" size={20} className="errbox__icon" />
      <span className="errbox__text">{message}</span>
      {onRetry && (
        <button type="button" className="btn errbox__retry" onClick={onRetry}>
          <Icon name="refresh" size={18} />
          Повторить
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  icon,
  children,
  action,
}: {
  title: string;
  icon?: IconName;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <Dial
        minutes={0}
        empty
        size={72}
        centre={icon ? <Icon name={icon} size={24} className="empty__icon" /> : undefined}
      />
      <div className="empty__text">
        <h2 className="empty__title">{title}</h2>
        {children}
        {action && <div className="empty__action">{action}</div>}
      </div>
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
