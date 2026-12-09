import { useMemo, useState } from 'react';
import { api } from '../api/client';
import type { SearchParams } from '../api/types';
import { Pagination } from '../components/Common';
import { RecipeGrid } from '../components/RecipeGrid';
import { useRecipeList } from '../hooks/useRecipeList';

export function FavoritesPage() {
  const [page, setPage] = useState(1);
  const params = useMemo<SearchParams>(() => ({ page, limit: 12, sort: 'newest' }), [page]);
  const { data, loading, error, reload, toggleFavorite } = useRecipeList(api.favorites, params);

  return (
    <section>
      <div className="section-head">
        <h1>Избранное</h1>
        <span className="muted">{data ? `Рецептов: ${data.total}` : '…'}</span>
      </div>

      <RecipeGrid
        items={data?.items}
        loading={loading}
        error={error}
        busy={loading && !!data}
        onRetry={() => void reload()}
        canFavorite
        onToggleFavorite={toggleFavorite}
        emptyTitle="В избранном пока пусто"
        emptyHint="Откройте любой рецепт и нажмите на сердечко, чтобы сохранить его сюда."
      />

      <Pagination page={data?.page ?? 1} totalPages={data?.totalPages ?? 1} onChange={setPage} />
    </section>
  );
}
