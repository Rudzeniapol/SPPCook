import { Icon } from './Icon';
import { MAX_SERVINGS, MIN_SERVINGS } from '../lib/cookStorage';

interface Props {
  value: number;
  base: number;
  onChange: (value: number) => void;
}

export function ServingsStepper({ value, base, onChange }: Props) {
  return (
    <>
      <span className="big-n num" aria-live="polite">
        {value}
      </span>
      <span className="stepper" role="group" aria-label="Количество порций">
        <button
          type="button"
          className="stepper__btn"
          aria-label="Меньше порций"
          disabled={value <= MIN_SERVINGS}
          onClick={() => onChange(value - 1)}
        >
          <Icon name="minus" size={20} />
        </button>
        <button
          type="button"
          className="stepper__btn"
          aria-label="Больше порций"
          disabled={value >= MAX_SERVINGS}
          onClick={() => onChange(value + 1)}
        >
          <Icon name="plus" size={20} />
        </button>
      </span>
      {value !== base && (
        <button type="button" className="btn btn--text servings__reset" onClick={() => onChange(base)}>
          как в рецепте ({base})
        </button>
      )}
    </>
  );
}
