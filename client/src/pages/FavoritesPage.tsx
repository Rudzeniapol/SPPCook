import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
      <div className="listhead">
        <h1>Избранное</h1>
        {data && <p className="listhead__meta num">Рецептов: {data.total}</p>}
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
        emptyHint="Нажмите на сердечко у рецепта — он появится здесь."
        emptyIcon="heart"
        emptyAction={
          <Link to="/" className="btn btn--ember">
            Открыть каталог
          </Link>
        }
      />

      <Pagination page={data?.page ?? 1} totalPages={data?.totalPages ?? 1} onChange={setPage} />
    </section>
  );
}
