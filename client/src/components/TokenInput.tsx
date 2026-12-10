import { useId, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { Icon } from './Icon';

interface TokenInputProps {
  label: string;
  value: string[] | undefined;
  onChange: (value: string[] | undefined) => void;
  placeholder: string;
  variant: 'inc' | 'exc';
  max?: number;
  inputLabel?: string;
  keepCase?: boolean;
}

export function TokenInput({ label, value, onChange, placeholder, variant, max, inputLabel = 'Добавить продукт', keepCase = false }: TokenInputProps) {
  const labelId = useId();
  const [text, setText] = useState('');
  const list = value ?? [];

  const commit = (parts: string[]) => {
    const next = [...list];
    for (const part of parts) {
      const word = keepCase ? part.trim() : part.trim().toLowerCase();
      if (max !== undefined && next.length >= max) break;
      if (word && !next.some((w) => w.toLowerCase() === word.toLowerCase())) next.push(word);
    }
    if (next.length !== list.length) onChange(next);
  };

  const remove = (index: number) => {
    const next = list.filter((_, i) => i !== index);
    onChange(next.length ? next : undefined);
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (raw.includes(',')) {
      commit(raw.split(','));
      setText('');
    } else {
      setText(raw);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit([text]);
      setText('');
    } else if (e.key === 'Backspace' && text === '' && list.length > 0) {
      remove(list.length - 1);
    }
  };

  const handleBlur = () => {
    if (text.trim()) commit([text]);
    setText('');
  };

  return (
    <div className="box" role="group" aria-labelledby={labelId}>
      <span id={labelId}>{label}</span>
      {max !== undefined && (
        <span className="box__count num" aria-live="polite">
          {list.length} из {max}
        </span>
      )}
      <div className="toks">
        {list.map((w, i) => (
          <span key={w} className={variant === 'exc' ? 'tok tok--no' : 'tok'}>
            <span className="tok__t">{w}</span>
            <button type="button" aria-label={`Убрать ${w}`} onClick={() => remove(i)}>
              <Icon name="x" size={15} />
            </button>
          </span>
        ))}
        <input
          type="text"
          value={text}
          placeholder={max !== undefined && list.length >= max ? `Максимум ${max}` : list.length ? 'ещё…' : placeholder}
          aria-label={inputLabel}
          enterKeyHint="done"
          autoCapitalize="none"
          autoComplete="off"
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          onBlur={handleBlur}
        />
      </div>
    </div>
  );
}
