import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { CategoryWithCount, Difficulty, SearchParams, TagWithCount } from '../api/types';
import { Dial } from '../components/Dial';
import { EmptyState, ErrorBox, Pagination, plural } from '../components/Common';
import { Icon } from '../components/Icon';
import { RecipeGrid } from '../components/RecipeGrid';
import { FilterSheet, HeroFilters, SearchField, SORTS } from '../components/SearchFilters';
import { TokenInput } from '../components/TokenInput';
import { useAuth } from '../context/useAuth';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { useRecipeList } from '../hooks/useRecipeList';

function paramsFromUrl(search: URLSearchParams): SearchParams {
  const list = (key: string) => {
    const raw = search.get(key);
    const items = raw?.split(',').map((s) => s.trim()).filter(Boolean) ?? [];
    return items.length > 0 ? items : undefined;
  };
  const num = (key: string) => {
    const raw = search.get(key);
    return raw ? Number(raw) : undefined;
  };
  return {
    q: search.get('q') || undefined,
    categoryId: search.get('categoryId') || undefined,
    difficulty: (search.get('difficulty') as Difficulty | null) ?? undefined,
    maxMinutes: num('maxMinutes'),
    minRating: num('minRating'),
    tags: list('tags'),
    includeIngredients: list('includeIngredients'),
    excludeIngredients: list('excludeIngredients'),
    sort: (search.get('sort') as SearchParams['sort']) ?? 'newest',
    page: num('page') ?? 1,
    limit: 12,
  };
}

const DIAL_MAX = 180;
const DIAL_MIN = 10;

function dialFromParam(maxMinutes: number | undefined): number {
  if (!maxMinutes || !Number.isFinite(maxMinutes) || maxMinutes >= DIAL_MAX) return DIAL_MAX;
  return Math.max(DIAL_MIN, maxMinutes);
}

export function HomePage() {
  const [search, setSearch] = useSearchParams();
  const { user } = useAuth();
  const phone = useMediaQuery('(max-width: 900px)');
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [tags, setTags] = useState<TagWithCount[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  useEffect(() => {
    if (!phone) setSheetOpen(false);
  }, [phone]);
  const resultsRef = useRef<HTMLDivElement>(null);
  const openerRef = useRef<HTMLButtonElement>(null);

  const params = useMemo(() => paramsFromUrl(search), [search]);
  const { data, loading, error, reload, toggleFavorite } = useRecipeList(api.searchRecipes, params);

  useEffect(() => {
    void api.categories().then(setCategories).catch(() => setCategories([]));
    void api.tags().then(setTags).catch(() => setTags([]));
  }, []);

  const patch = useCallback(
    (changes: Partial<SearchParams>) => {
      const next = new URLSearchParams(search);
      for (const [key, value] of Object.entries(changes)) {
        if (value === undefined || value === null || value === '') next.delete(key);
        else if (Array.isArray(value)) next.set(key, value.join(','));
        else next.set(key, String(value));
      }
      if (!('page' in changes)) next.delete('page');
      setSearch(next, { replace: true });
    },
    [search, setSearch],
  );

  const patchRef = useRef(patch);
  useEffect(() => {
    patchRef.current = patch;
  }, [patch]);
  const stablePatch = useCallback((changes: Partial<SearchParams>) => patchRef.current(changes), []);

  const urlMinutes = dialFromParam(params.maxMinutes);
  const [minutes, setMinutes] = useState(urlMinutes);
  const dialTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (dialTimer.current === undefined) setMinutes(urlMinutes);
  }, [urlMinutes]);

  useEffect(() => () => window.clearTimeout(dialTimer.current), []);

  const onDial = (value: number) => {
    setMinutes(value);
    window.clearTimeout(dialTimer.current);
    dialTimer.current = window.setTimeout(() => {
      dialTimer.current = undefined;
      patchRef.current({ maxMinutes: value >= DIAL_MAX ? undefined : value });
    }, 300);
  };

  const resetAll = () => {
    window.clearTimeout(dialTimer.current);
    dialTimer.current = undefined;
    setMinutes(DIAL_MAX);
    const next = new URLSearchParams();
    const sort = search.get('sort');
    if (sort) next.set('sort', sort);
    setSearch(next, { replace: true });
  };

  const resetSheet = () =>
    patch({
      categoryId: undefined,
      difficulty: undefined,
      minRating: undefined,
      tags: undefined,
      excludeIngredients: undefined,
    });

  const closeSheet = () => {
    setSheetOpen(false);
    resultsRef.current?.scrollIntoView({ block: 'start' });
  };

  const sheetCount = [
    params.categoryId,
    params.difficulty,
    params.minRating,
    params.tags?.length,
    params.excludeIngredients?.length,
  ].filter(Boolean).length;
  const anyFilter =
    sheetCount > 0 || Boolean(params.includeIngredients?.length);
  const noFilters = !anyFilter && !params.q && !params.maxMinutes;
  const canReset = phone ? sheetCount > 0 : anyFilter;
  const total = data?.total;
  const isEmpty = data !== null && data.total === 0;
  const hasLimit = Boolean(params.maxMinutes) && Number.isFinite(params.maxMinutes);
  const limit = params.maxMinutes ?? 0;
  const includeText = params.includeIngredients?.join(', ');

  const empty = noFilters
    ? {
        title: 'Рецептов пока нет',
        hint: user ? 'Добавьте первый рецепт.' : 'Войдите, чтобы добавить первый рецепт.',
      }
    : hasLimit
      ? {
          title: 'За это время ничего не успеть',
          hint: 'Поверните таймер дальше или уберите продукт из «Есть дома».',
        }
      : {
          title: 'Ничего не найдено',
          hint: includeText ? `Нет рецептов, где есть всё сразу: ${includeText}.` : 'Попробуйте ослабить фильтры или изменить поисковый запрос.',
        };

  return (
    <>
      <section className="hero">
        <Dial className="dial--hero" interactive minutes={minutes} onChange={onDial} />
        <div className="hero__body">
          <h1>Сколько минут есть — столько и готовим</h1>
          <div className="hero__ctl">
            <SearchField value={params.q} onChange={stablePatch} />
            <div className="hero__tokens">
              <TokenInput
                label="Есть дома, нужно всё"
                variant="inc"
                placeholder="творог, яйцо…"
                value={params.includeIngredients}
                onChange={(list) => patch({ includeIngredients: list })}
              />
              {!phone && (
                <TokenInput
                  label="Без этого"
                  variant="exc"
                  placeholder="сахар…"
                  value={params.excludeIngredients}
                  onChange={(list) => patch({ excludeIngredients: list })}
                />
              )}
            </div>
            {!phone && <HeroFilters value={params} categories={categories} tags={tags} onChange={patch} />}
          </div>
        </div>
      </section>

      <div className="results" ref={resultsRef}>
        <h2 className="results__h" aria-live="polite">
          {total === undefined ? (
            error ? (
              'Не удалось загрузить рецепты'
            ) : (
              'Ищем рецепты…'
            )
          ) : (
            <>
              <span className="num ember">{total}</span> {plural(total, 'рецепт', 'рецепта', 'рецептов')}
              {hasLimit && ` до ${limit} ${plural(limit, 'минуты', 'минут', 'минут')}`}
            </>
          )}
        </h2>
        <div className="results__tools">
          {phone && (
            <button ref={openerRef} type="button" className="btn" onClick={() => setSheetOpen(true)}>
              <Icon name="sliders" size={18} />
              Фильтры{sheetCount > 0 ? ` (${sheetCount})` : ''}
            </button>
          )}
          {canReset && (
            <button type="button" className="btn btn--text" onClick={phone ? resetSheet : resetAll}>
              Сбросить
            </button>
          )}
          <label className="sort">
            <span className={phone ? 'sr' : 'muted'}>Сортировка</span>
            <select
              className="sel"
              value={params.sort ?? 'newest'}
              onChange={(e) => patch({ sort: e.target.value as SearchParams['sort'] })}
            >
              {SORTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {error && (
        <div className="errline">
          <ErrorBox message={error} />
          <button type="button" className="btn" onClick={() => void reload()}>
            Повторить
          </button>
        </div>
      )}

      {isEmpty ? (
        <EmptyState title={empty.title}>
          <p className="muted">{empty.hint}</p>
          {noFilters ? (
            user ? (
              <Link to="/recipes/new" className="btn btn--ember">
                Добавить рецепт
              </Link>
            ) : (
              <Link to="/login" className="btn btn--ember">
                Войти
              </Link>
            )
          ) : (
            <button type="button" className="btn btn--ember" onClick={resetAll}>
              Сбросить
            </button>
          )}
        </EmptyState>
      ) : (
        !(error && !data) && (
          <div className="results-grid" aria-busy={(loading || Boolean(error)) && data !== null}>
            <RecipeGrid
              items={data?.items}
              loading={loading && !data}
              error={null}
              canFavorite={Boolean(user)}
              onToggleFavorite={toggleFavorite}
              emptyTitle="Ничего не найдено"
              emptyHint="Попробуйте ослабить фильтры или изменить поисковый запрос."
            />
          </div>
        )
      )}

      <Pagination
        page={data?.page ?? 1}
        totalPages={data?.totalPages ?? 1}
        onChange={(page) => patch({ page })}
      />

      {phone && sheetOpen && (
        <FilterSheet
          value={params}
          categories={categories}
          tags={tags}
          onChange={patch}
          total={total}
          canReset={sheetCount > 0}
          onReset={resetSheet}
          onClose={closeSheet}
          returnFocus={openerRef}
        />
      )}
    </>
  );
}
