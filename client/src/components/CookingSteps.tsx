import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import type { Step } from '../api/types';
import { scrollToFraction } from '../lib/scroll';
import { Icon } from './Icon';

interface Props {
  steps: Step[];
  step: number;
  awake: boolean;
  resume: { text: string; canJump: boolean } | null;
  rateAction: ReactNode;
  onGoTo: (index: number) => void;
  onJump: () => void;
  onReset: () => void;
}

export function CookingSteps({ steps, step, awake, resume, rateAction, onGoTo, onJump, onReset }: Props) {
  const total = steps.length;
  const finished = total > 0 && step >= total;
  const items = useRef<(HTMLLIElement | null)[]>([]);
  const pendingScroll = useRef<number | null>(null);
  const pendingFocus = useRef<number | null>(null);
  const hasResume = resume !== null;

  useEffect(() => {
    const scrollTarget = pendingScroll.current;
    if (scrollTarget !== null) {
      pendingScroll.current = null;
      const element = items.current[scrollTarget];
      if (element) scrollToFraction(element, 0.35);
    }
    const focusTarget = pendingFocus.current;
    if (focusTarget !== null) {
      pendingFocus.current = null;
      items.current[focusTarget]?.querySelector<HTMLButtonElement>('.steps__done')?.focus({ preventScroll: true });
    }
  }, [step, hasResume]);

  function pick(index: number) {
    pendingFocus.current = index;
    onGoTo(index);
  }

  function complete() {
    const next = step + 1 < total ? step + 1 : null;
    pendingScroll.current = next;
    pendingFocus.current = next;
    onGoTo(step + 1);
  }

  function jump() {
    pendingScroll.current = step;
    onJump();
  }

  function onKeyDown(event: KeyboardEvent<HTMLLIElement>, index: number) {
    if (event.target !== event.currentTarget) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    pick(index);
  }

  const label = finished ? 'Готово' : `Шаг ${step + 1} из ${total}`;

  return (
    <div className="cooking">
      <div className="prog">
        <span className="prog__label">{label}</span>
        <span
          className="prog__bar"
          role="progressbar"
          aria-label="Прогресс приготовления"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={Math.min(step, total)}
          aria-valuetext={label}
        >
          <i style={{ width: total > 0 ? `${(Math.min(step, total) / total) * 100}%` : '0%' }} />
        </span>
        <span className="prog__awake" aria-live="polite">
          {awake && (
            <span className="prog__awake-in">
              <Icon name="smartphone" size={14} />
              Экран не погаснет
            </span>
          )}
        </span>
      </div>

      {resume && (
        <div className="resume">
          <Icon name="refresh" size={16} className="resume__icon" />
          <span className="resume__text">{resume.text}</span>
          {resume.canJump && (
            <button type="button" className="btn btn--text" onClick={jump}>
              Перейти
            </button>
          )}
          <button type="button" className="btn btn--text" onClick={onReset}>
            Сначала
          </button>
        </div>
      )}

      <ol className="steps">
        {steps.map((item, index) => {
          const current = index === step;
          const done = index < step;
          const className = current ? 'steps__item is-current' : done ? 'steps__item is-done' : 'steps__item';
          return (
            <li
              key={item.id}
              ref={(node) => {
                items.current[index] = node;
              }}
              className={className}
              aria-current={current ? 'step' : undefined}
              role={current ? undefined : 'button'}
              tabIndex={current ? undefined : 0}
              aria-label={current ? undefined : done ? `Вернуться к шагу ${index + 1}` : `Перейти к шагу ${index + 1}`}
              onClick={current ? undefined : () => pick(index)}
              onKeyDown={current ? undefined : (event) => onKeyDown(event, index)}
            >
              <b className="steps__n num">{index + 1}</b>
              <div className="steps__body">
                <p className="steps__text">{item.text}</p>
                {current && (
                  <button type="button" className="btn btn--ember btn--lg steps__done" onClick={complete}>
                    Шаг {index + 1} готов
                    <Icon name="check" size={20} />
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      {finished && (
        <div className="cookdone">
          <p className="cookdone__title">Готово — приятного аппетита</p>
          <div className="cookdone__acts">
            {rateAction}
            <button type="button" className="btn" onClick={onReset}>
              <Icon name="refresh" size={18} />
              Начать заново
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
