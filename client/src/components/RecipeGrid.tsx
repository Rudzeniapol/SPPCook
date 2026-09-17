import type { RecipeListItem } from '../api/types';
import { EmptyState, Spinner, ErrorBox } from './Common';
import { RecipeCard } from './RecipeCard';

interface Props {
  items: RecipeListItem[] | undefined;
  loading: boolean;
  error: string | null;
  canFavorite: boolean;
  onToggleFavorite: (recipe: RecipeListItem) => void;
  emptyTitle: string;
  emptyHint?: string;
}

export function RecipeGrid({
  items,
  loading,
  error,
  canFavorite,
  onToggleFavorite,
  emptyTitle,
  emptyHint,
}: Props) {
  if (loading) return <Spinner label="Загружаем рецепты…" />;
  if (error) return <ErrorBox message={error} />;
  if (!items || items.length === 0) {
    return (
      <EmptyState title={emptyTitle}>{emptyHint && <p className="muted">{emptyHint}</p>}</EmptyState>
    );
  }

  return (
    <div className="grid">
      {items.map((recipe) => (
        <RecipeCard
          key={recipe.id}
          recipe={recipe}
          canFavorite={canFavorite}
          onToggleFavorite={onToggleFavorite}
        />
      ))}
    </div>
  );
}
