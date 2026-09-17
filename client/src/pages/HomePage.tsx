import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import type { CategoryWithCount, Difficulty, SearchParams, TagWithCount } from '../api/types';
import { Pagination } from '../components/Common';
import { RecipeGrid } from '../components/RecipeGrid';
import { SearchFilters, SORTS } from '../components/SearchFilters';
import { useAuth } from '../context/useAuth';
import { useRecipeList } from '../hooks/useRecipeList';

/** Состояние фильтров живёт в URL, чтобы ссылку на выдачу можно было сохранить. */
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

export function HomePage() {
  const [search, setSearch] = useSearchParams();
  const { user } = useAuth();
  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [tags, setTags] = useState<TagWithCount[]>([]);

  const params = useMemo(() => paramsFromUrl(search), [search]);
  const { data, loading, error, toggleFavorite } = useRecipeList(api.searchRecipes, params);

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
      // Любое изменение фильтра возвращает на первую страницу.
      if (!('page' in changes)) next.delete('page');
      setSearch(next, { replace: true });
    },
    [search, setSearch],
  );

  const activeCount = [
    params.q,
    params.categoryId,
    params.difficulty,
    params.maxMinutes,
    params.minRating,
    params.tags?.length,
    params.includeIngredients?.length,
    params.excludeIngredients?.length,
  ].filter(Boolean).length;

  return (
    <div className="layout-with-sidebar">
      <SearchFilters
        value={params}
        categories={categories}
        tags={tags}
        onChange={patch}
        onReset={() => setSearch(new URLSearchParams(), { replace: true })}
      />

      <section>
        <div className="section-head">
          <div>
            <h1>Каталог рецептов</h1>
            <span className="muted">
              {data ? `Найдено: ${data.total}` : '…'}
              {activeCount > 0 && ` · активных фильтров: ${activeCount}`}
            </span>
          </div>

          <label className="sort-control">
            <span className="muted">Сортировка</span>
            <select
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

        <RecipeGrid
          items={data?.items}
          loading={loading}
          error={error}
          canFavorite={Boolean(user)}
          onToggleFavorite={toggleFavorite}
          emptyTitle="Ничего не найдено"
          emptyHint="Попробуйте ослабить фильтры или изменить поисковый запрос."
        />

        <Pagination
          page={data?.page ?? 1}
          totalPages={data?.totalPages ?? 1}
          onChange={(page) => patch({ page })}
        />
      </section>
    </div>
  );
}
