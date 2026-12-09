import { useCallback, useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../api/client';
import { useToast } from '../context/useToast';
import type { Paginated, RecipeListItem, SearchParams } from '../api/types';

type Fetcher = (params: SearchParams) => Promise<Paginated<RecipeListItem>>;

export function useRecipeList(fetcher: Fetcher, params: SearchParams, enabled = true) {
  const [data, setData] = useState<Paginated<RecipeListItem> | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState<string | null>(null);

  const toast = useToast();
  const key = JSON.stringify(params);
  const generation = useRef(0);
  const overrides = useRef(new Map<string, boolean>());

  const load = useCallback(async () => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    const current = ++generation.current;
    overrides.current.clear();
    setLoading(true);
    setError(null);
    try {
      const result = await fetcher(JSON.parse(key) as SearchParams);
      if (current !== generation.current) return;
      const pending = overrides.current;
      setData(
        pending.size === 0
          ? result
          : {
              ...result,
              items: result.items.map((r) => {
                const wanted = pending.get(r.id);
                if (wanted === undefined || wanted === r.isFavorite) return r;
                return { ...r, isFavorite: wanted, favoritesCount: r.favoritesCount + (wanted ? 1 : -1) };
              }),
            },
      );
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
    overrides.current.set(recipe.id, next);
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
      overrides.current.delete(recipe.id);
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
      toast.show('Не удалось обновить избранное');
    }
  }, [toast]);

  return { data, loading, error, reload: load, toggleFavorite };
}
