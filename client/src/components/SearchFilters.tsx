import { useEffect, useState } from 'react';
import type { CategoryWithCount, Difficulty, SearchParams, TagWithCount } from '../api/types';

interface Props {
  value: SearchParams;
  categories: CategoryWithCount[];
  tags: TagWithCount[];
  onChange: (patch: Partial<SearchParams>) => void;
  onReset: () => void;
}

export const SORTS: { value: NonNullable<SearchParams['sort']>; label: string }[] = [
  { value: 'newest', label: 'Сначала новые' },
  { value: 'oldest', label: 'Сначала старые' },
  { value: 'rating', label: 'По рейтингу' },
  { value: 'popular', label: 'По популярности' },
  { value: 'fastest', label: 'Быстрее приготовить' },
];

const DIFFICULTIES: { value: Difficulty; label: string }[] = [
  { value: 'EASY', label: 'Легко' },
  { value: 'MEDIUM', label: 'Средне' },
  { value: 'HARD', label: 'Сложно' },
];

export function SearchFilters({ value, categories, tags, onChange, onReset }: Props) {
  const [query, setQuery] = useState(value.q ?? '');
  const [include, setInclude] = useState((value.includeIngredients ?? []).join(', '));
  const [exclude, setExclude] = useState((value.excludeIngredients ?? []).join(', '));

  useEffect(() => setQuery(value.q ?? ''), [value.q]);
  useEffect(() => setInclude((value.includeIngredients ?? []).join(', ')), [value.includeIngredients]);
  useEffect(() => setExclude((value.excludeIngredients ?? []).join(', ')), [value.excludeIngredients]);

  useEffect(() => {
    const id = setTimeout(() => {
      const next = query.trim();
      if (next !== (value.q ?? '')) onChange({ q: next || undefined });
    }, 350);
    return () => clearTimeout(id);
  }, [query, value.q, onChange]);

  function parseList(input: string): string[] | undefined {
    const list = input.split(',').map((s) => s.trim()).filter(Boolean);
    return list.length > 0 ? list : undefined;
  }

  function toggleTag(slug: string) {
    const current = value.tags ?? [];
    const next = current.includes(slug)
      ? current.filter((t) => t !== slug)
      : [...current, slug];
    onChange({ tags: next.length > 0 ? next : undefined });
  }

  return (
    <aside className="filters">
      <div className="field">
        <label htmlFor="f-q">Поиск</label>
        <input
          id="f-q"
          type="search"
          placeholder="Название, описание или ингредиент"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="field">
        <label htmlFor="f-cat">Категория</label>
        <select
          id="f-cat"
          value={value.categoryId ?? ''}
          onChange={(e) => onChange({ categoryId: e.target.value || undefined })}
        >
          <option value="">Все категории</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.recipesCount})
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="f-diff">Сложность</label>
        <select
          id="f-diff"
          value={value.difficulty ?? ''}
          onChange={(e) => onChange({ difficulty: (e.target.value || undefined) as Difficulty | undefined })}
        >
          <option value="">Любая</option>
          {DIFFICULTIES.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="f-time">
          Максимум времени: {value.maxMinutes ? `${value.maxMinutes} мин` : 'без ограничений'}
        </label>
        <input
          id="f-time"
          type="range"
          min={10}
          max={180}
          step={10}
          value={value.maxMinutes ?? 180}
          onChange={(e) => {
            const minutes = Number(e.target.value);
            onChange({ maxMinutes: minutes >= 180 ? undefined : minutes });
          }}
        />
      </div>

      <div className="field">
        <label htmlFor="f-rating">
          Минимальный рейтинг: {value.minRating ? `от ${value.minRating}` : 'любой'}
        </label>
        <input
          id="f-rating"
          type="range"
          min={0}
          max={5}
          step={1}
          value={value.minRating ?? 0}
          onChange={(e) => {
            const rating = Number(e.target.value);
            onChange({ minRating: rating > 0 ? rating : undefined });
          }}
        />
      </div>

      <div className="field">
        <label htmlFor="f-inc">Обязательные ингредиенты</label>
        <input
          id="f-inc"
          type="text"
          placeholder="творог, яйцо"
          value={include}
          onChange={(e) => setInclude(e.target.value)}
          onBlur={(e) => onChange({ includeIngredients: parseList(e.currentTarget.value) })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onChange({ includeIngredients: parseList(e.currentTarget.value) });
          }}
        />
        <small className="muted">Через запятую. Рецепт должен содержать все.</small>
      </div>

      <div className="field">
        <label htmlFor="f-exc">Исключить ингредиенты</label>
        <input
          id="f-exc"
          type="text"
          placeholder="сахар, грибы"
          value={exclude}
          onChange={(e) => setExclude(e.target.value)}
          onBlur={(e) => onChange({ excludeIngredients: parseList(e.currentTarget.value) })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onChange({ excludeIngredients: parseList(e.currentTarget.value) });
          }}
        />
        <small className="muted">Через запятую. Ни одного из них в рецепте не будет.</small>
      </div>

      {tags.length > 0 && (
        <div className="field">
          <span className="field__label">Теги</span>
          <div className="tag-cloud">
            {tags.map((tag) => (
              <button
                key={tag.id}
                type="button"
                className={(value.tags ?? []).includes(tag.slug) ? 'chip chip--active' : 'chip'}
                onClick={() => toggleTag(tag.slug)}
              >
                {tag.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <button type="button" className="btn btn--ghost btn--block" onClick={onReset}>
        Сбросить фильтры
      </button>
    </aside>
  );
}
