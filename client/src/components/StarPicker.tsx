import { useRef, type KeyboardEvent } from 'react';
import { Icon } from './Icon';

interface Props {
  value: number;
  onChange: (value: number) => void;
  labelledBy: string;
}

const STARS = [1, 2, 3, 4, 5];

export function StarPicker({ value, onChange, labelledBy }: Props) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);

  function move(next: number) {
    const clamped = Math.min(5, Math.max(1, next));
    onChange(clamped);
    refs.current[clamped - 1]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') move(value + 1);
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') move(value - 1);
    else if (event.key === 'Home') move(1);
    else if (event.key === 'End') move(5);
    else return;
    event.preventDefault();
  }

  return (
    <div className="starpick" role="radiogroup" aria-labelledby={labelledBy}>
      {STARS.map((star) => (
        <button
          key={star}
          ref={(node) => {
            refs.current[star - 1] = node;
          }}
          type="button"
          role="radio"
          className={star <= value ? 'starpick__star is-on' : 'starpick__star'}
          aria-checked={star === value}
          aria-label={`${star} из 5`}
          tabIndex={star === value ? 0 : -1}
          onClick={() => onChange(star)}
          onKeyDown={onKeyDown}
        >
          <Icon name="star" size={28} filled={star <= value} />
        </button>
      ))}
    </div>
  );
}
