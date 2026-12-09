import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import type { SearchParams } from '../api/types';
import { Pagination } from '../components/Common';
import { Icon } from '../components/Icon';
import { RecipeGrid } from '../components/RecipeGrid';
import { useAuth } from '../context/useAuth';
import { useRecipeList } from '../hooks/useRecipeList';

export function MyRecipesPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const params = useMemo<SearchParams>(
    () => ({ authorId: user?.id, page, limit: 12, sort: 'newest' }),
    [user?.id, page],
  );
  const { data, loading, error, reload, toggleFavorite } = useRecipeList(
    api.searchRecipes,
    params,
    Boolean(user?.id),
  );

  return (
    <section>
      <div className="listhead">
        <h1>Мои рецепты</h1>
        <Link to="/recipes/new" className="btn btn--ember listhead__add">
          <Icon name="plus" size={20} />
          Добавить рецепт
        </Link>
      </div>

      <RecipeGrid
        items={data?.items}
        loading={loading}
        error={error}
        busy={loading && !!data}
        onRetry={() => void reload()}
        canFavorite
        onToggleFavorite={toggleFavorite}
        emptyTitle="Вы ещё не публиковали рецепты"
        emptyHint="Поделитесь первым — это пара минут."
        emptyIcon="chef-hat"
        emptyAction={
          <Link to="/recipes/new" className="btn btn--ember">
            Добавить рецепт
          </Link>
        }
      />

      <Pagination page={data?.page ?? 1} totalPages={data?.totalPages ?? 1} onChange={setPage} />
    </section>
  );
}
