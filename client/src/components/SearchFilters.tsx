import { useEffect, useId, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { CategoryWithCount, Difficulty, SearchParams, TagWithCount } from '../api/types';
import { plural } from './Common';
import { Flames } from './Flames';
import { Icon } from './Icon';
import { TokenInput } from './TokenInput';

type Patch = (patch: Partial<SearchParams>) => void;

export const SORTS: { value: NonNullable<SearchParams['sort']>; label: string }[] = [
  { value: 'newest', label: 'Сначала новые' },
  { value: 'oldest', label: 'Сначала старые' },
  { value: 'rating', label: 'По рейтингу' },
  { value: 'popular', label: 'По популярности' },
  { value: 'fastest', label: 'Быстрее приготовить' },
];

const DIFFICULTIES: { value: Difficulty; label: string; level: 1 | 2 | 3 }[] = [
  { value: 'EASY', label: 'Легко', level: 1 },
  { value: 'MEDIUM', label: 'Средне', level: 2 },
  { value: 'HARD', label: 'Сложно', level: 3 },
];

const RATINGS: { value: number; label: string; aria: string }[] = [
  { value: 0, label: 'любая оценка', aria: 'Любая оценка' },
  { value: 3, label: 'от 3', aria: 'Оценка от 3' },
  { value: 4, label: 'от 4', aria: 'Оценка от 4' },
  { value: 5, label: '5', aria: 'Оценка 5' },
];

const CHIP_LIMIT = 8;

interface ChipItem {
  key: string;
  label: string;
  count?: number;
  pressed: boolean;
  onClick: () => void;
}

function ChipList({
  items,
  label,
  lead,
  check = false,
  extra,
}: {
  items: ChipItem[];
  label: string;
  lead?: ChipItem;
  check?: boolean;
  extra?: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? items : items.filter((item, i) => i < CHIP_LIMIT || item.pressed);
  const hidden = items.length - visible.length;

  const chip = (item: ChipItem) => (
    <button
      key={item.key}
      type="button"
      className="chip"
      aria-pressed={item.pressed}
      onClick={item.onClick}
    >
      {check && item.pressed && <Icon name="check" size={14} />}
      <span className="chip__t">{item.label}</span>
      {item.count !== undefined && <span className="num">{item.count}</span>}
    </button>
  );

  return (
    <div className="chips" role="group" aria-label={label}>
      {lead && chip(lead)}
      {visible.map(chip)}
      {hidden > 0 && (
        <button type="button" className="chip" aria-expanded={false} onClick={() => setExpanded(true)}>
          Ещё {hidden}
          <Icon name="chevron-down" size={14} />
        </button>
      )}
      {extra}
    </div>
  );
}

function DifficultySeg({ value, onChange, full = false }: { value: Difficulty | undefined; onChange: Patch; full?: boolean }) {
  return (
    <div className={full ? 'seg seg--full' : 'seg'} role="group" aria-label="Сложность">
      {DIFFICULTIES.map((d) => (
        <button
          key={d.value}
          type="button"
          aria-pressed={value === d.value}
          onClick={() => onChange({ difficulty: value === d.value ? undefined : d.value })}
        >
          <Flames level={d.level} />
          {d.label}
        </button>
      ))}
    </div>
  );
}

function RatingSeg({ value, onChange, full = false }: { value: number | undefined; onChange: Patch; full?: boolean }) {
  const current = value ?? 0;
  return (
    <div className={full ? 'seg seg--full' : 'seg'} role="group" aria-label="Оценка">
      {RATINGS.map((r) => (
        <button
          key={r.value}
          type="button"
          aria-label={r.aria}
          aria-pressed={current === r.value}
          onClick={() => onChange({ minRating: r.value > 0 ? r.value : undefined })}
        >
          {r.label}
          {r.value > 0 && <Icon name="star" filled size={14} />}
        </button>
      ))}
    </div>
  );
}

function sortedByCount<T extends { recipesCount: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => b.recipesCount - a.recipesCount);
}

interface GroupsProps {
  value: SearchParams;
  categories: CategoryWithCount[];
  tags: TagWithCount[];
  onChange: Patch;
}

function categoryItems({ value, categories, onChange }: GroupsProps): ChipItem[] {
  return sortedByCount(categories).map((c) => ({
    key: c.id,
    label: c.name,
    count: c.recipesCount,
    pressed: value.categoryId === c.id,
    onClick: () => onChange({ categoryId: value.categoryId === c.id ? undefined : c.id }),
  }));
}

function tagItems({ value, tags, onChange }: GroupsProps): ChipItem[] {
  const selected = value.tags ?? [];
  return sortedByCount(tags).map((t) => ({
    key: t.id,
    label: `#${t.name}`,
    count: t.recipesCount,
    pressed: selected.includes(t.slug),
    onClick: () => {
      const next = selected.includes(t.slug) ? selected.filter((s) => s !== t.slug) : [...selected, t.slug];
      onChange({ tags: next.length > 0 ? next : undefined });
    },
  }));
}

function allCategories({ value, onChange }: GroupsProps): ChipItem {
  return {
    key: 'all',
    label: 'Все категории',
    pressed: !value.categoryId,
    onClick: () => onChange({ categoryId: undefined }),
  };
}

export function SearchField({ value, onChange }: { value: string | undefined; onChange: Patch }) {
  const [query, setQuery] = useState(value ?? '');

  useEffect(() => setQuery(value ?? ''), [value]);

  useEffect(() => {
    const id = setTimeout(() => {
      const next = query.trim();
      if (next !== (value ?? '')) onChange({ q: next || undefined });
    }, 350);
    return () => clearTimeout(id);
  }, [query, value, onChange]);

  return (
    <label className="search">
      <Icon name="search" size={26} />
      <input
        type="search"
        placeholder="Блюдо или продукт"
        aria-label="Блюдо или продукт"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
    </label>
  );
}

export function HeroFilters(props: GroupsProps) {
  const { value, categories, tags, onChange } = props;
  const [tagsOpen, setTagsOpen] = useState(false);
  const selectedTags = value.tags?.length ?? 0;

  const toggle =
    tags.length > 0 ? (
      <button
        key="tags-toggle"
        type="button"
        className="chip"
        aria-expanded={tagsOpen}
        onClick={() => setTagsOpen((open) => !open)}
      >
        Теги{selectedTags > 0 ? ` (${selectedTags})` : ''}
      </button>
    ) : null;

  return (
    <>
      <div className="hero__segs">
        <DifficultySeg value={value.difficulty} onChange={onChange} />
        <RatingSeg value={value.minRating} onChange={onChange} />
      </div>
      {(categories.length > 0 || toggle) && (
        <ChipList
          label="Категории"
          lead={categories.length > 0 ? allCategories(props) : undefined}
          items={categoryItems(props)}
          extra={toggle}
        />
      )}
      {tagsOpen && tags.length > 0 && <ChipList label="Теги" items={tagItems(props)} />}
    </>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="sec">
      <span className="sec__l">{label}</span>
      {children}
    </div>
  );
}

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface SheetProps extends GroupsProps {
  total: number | undefined;
  canReset: boolean;
  onReset: () => void;
  onClose: () => void;
  returnFocus: RefObject<HTMLElement | null>;
}

export function FilterSheet(props: SheetProps) {
  const { value, onChange, total, canReset, onReset, onClose, returnFocus } = props;
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    const previous = html.style.overflow;
    html.style.overflow = 'hidden';
    const opener = returnFocus.current;
    closeRef.current?.focus();
    return () => {
      html.style.overflow = previous;
      opener?.focus({ preventScroll: true });
    };
  }, [returnFocus]);

  const onKeyDown = (e: globalThis.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== 'Tab') return;
    const nodes = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (!first || !last) return;
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !dialogRef.current?.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !dialogRef.current?.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  };

  const keyHandler = useRef(onKeyDown);
  useEffect(() => {
    keyHandler.current = onKeyDown;
  });
  useEffect(() => {
    const handle = (e: globalThis.KeyboardEvent) => keyHandler.current(e);
    document.addEventListener('keydown', handle);
    return () => document.removeEventListener('keydown', handle);
  }, []);

  const showLabel =
    total === undefined
      ? 'Показать рецепты'
      : total === 0
        ? 'Ничего не найдено'
        : `Показать ${total} ${plural(total, 'рецепт', 'рецепта', 'рецептов')}`;

  return (
    <div
      className="sheet-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <span className="sheet__grip" aria-hidden="true" />
        <div className="sheet__head">
          <h2 id={titleId}>Фильтры</h2>
          {canReset && (
            <button type="button" className="btn btn--text" onClick={onReset}>
              Сбросить
            </button>
          )}
          <button ref={closeRef} type="button" className="ibtn" aria-label="Закрыть" onClick={onClose}>
            <Icon name="x" size={22} />
          </button>
        </div>
        <div className="sheet__body">
          <TokenInput
            label="Без этого"
            variant="exc"
            placeholder="сахар…"
            value={value.excludeIngredients}
            onChange={(list) => onChange({ excludeIngredients: list })}
          />
          <Section label="Сложность">
            <DifficultySeg full value={value.difficulty} onChange={onChange} />
          </Section>
          <Section label="Оценка">
            <RatingSeg full value={value.minRating} onChange={onChange} />
          </Section>
          {props.categories.length > 0 && (
            <Section label="Категория">
              <ChipList label="Категория" check lead={allCategories(props)} items={categoryItems(props)} />
            </Section>
          )}
          {props.tags.length > 0 && (
            <Section label="Теги">
              <ChipList label="Теги" check items={tagItems(props)} />
            </Section>
          )}
        </div>
        <div className="sheet__foot">
          <button type="button" className="btn btn--ember btn--lg btn--block" onClick={onClose}>
            {showLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
