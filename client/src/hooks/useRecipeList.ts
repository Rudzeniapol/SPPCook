import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { Paginated, RecipeListItem, SearchParams } from '../api/types';

type Fetcher = (params: SearchParams) => Promise<Paginated<RecipeListItem>>;

export function useRecipeList(fetcher: Fetcher, params: SearchParams, enabled = true) {
  const [data, setData] = useState<Paginated<RecipeListItem> | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const key = JSON.stringify(params);
  const generation = useRef(0);

  const load = useCallback(async () => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const current = ++generation.current;
    setLoading(true);
    setError(null);
    try {
      const result = await fetcher(JSON.parse(key) as SearchParams);
      if (current !== generation.current) return;
      setData(result);
    } catch (e) {
      if (current !== generation.current) return;
      setError(e instanceof ApiError ? e.fullMessage : 'Не удалось загрузить рецепты');
    } finally {
      if (current === generation.current) setLoading(false);
    }
  }, [key, enabled]);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleFavorite = useCallback(async (recipe: RecipeListItem) => {
    const next = !recipe.isFavorite;
    generation.current += 1;
    setData((prev) =>
      prev
        ? {
            ...prev,
            items: prev.items.map((r) =>
              r.id === recipe.id
                ? { ...r, isFavorite: next, favoritesCount: r.favoritesCount + (next ? 1 : -1) }
                : r,
            ),
          }
        : prev,
    );
    try {
      if (next) await api.addFavorite(recipe.id);
      else await api.removeFavorite(recipe.id);
    } catch {
      setData((prev) =>
        prev
          ? {
              ...prev,
              items: prev.items.map((r) =>
                r.id === recipe.id
                  ? { ...r, isFavorite: !next, favoritesCount: recipe.favoritesCount }
                  : r,
              ),
            }
          : prev,
      );
    }
  }, []);

  return { data, loading, error, reload: load, toggleFavorite };
}
