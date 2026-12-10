import { Link } from 'react-router-dom';
import type { RecipeListItem } from '../api/types';
import { DIFFICULTY_LABELS, StarRating } from './Common';
import { Icon } from './Icon';

interface Props {
  recipe: RecipeListItem;
  onToggleFavorite?: (recipe: RecipeListItem) => void;
  canFavorite: boolean;
}

export function RecipeCard({ recipe, onToggleFavorite, canFavorite }: Props) {
  return (
    <article className="card">
      <Link to={`/recipes/${recipe.id}`} className="card__image-link">
        {recipe.imageUrl ? (
          <img className="card__image" src={recipe.imageUrl} alt={recipe.title} loading="lazy" />
        ) : (
          <div className="card__image card__image--placeholder" aria-hidden="true">
            <Icon name="book" size={40} />
          </div>
        )}
      </Link>

      <div className="card__body">
        <div className="card__top">
          {recipe.category && <span className="chip chip--category">{recipe.category.name}</span>}
          {canFavorite && (
            <button
              type="button"
              className={recipe.isFavorite ? 'fav fav--on' : 'fav'}
              onClick={() => onToggleFavorite?.(recipe)}
              aria-pressed={recipe.isFavorite}
              title={recipe.isFavorite ? 'Убрать из избранного' : 'В избранное'}
            >
              <Icon name="heart" size={20} filled={recipe.isFavorite} />
            </button>
          )}
        </div>

        <h3 className="card__title">
          <Link to={`/recipes/${recipe.id}`}>{recipe.title}</Link>
        </h3>
        <p className="card__text">{recipe.description}</p>

        <div className="card__meta">
          <span title="Время приготовления">
            <Icon name="clock" size={14} /> {recipe.cookingMinutes} мин
          </span>
          <span title="Порций">
            <Icon name="servings" size={14} /> {recipe.servings}
          </span>
          <span title="Сложность">
            <Icon name="flame" size={14} /> {DIFFICULTY_LABELS[recipe.difficulty]}
          </span>
        </div>

        <div className="card__footer">
          <span className="card__rating">
            <StarRating value={recipe.ratingAvg} size="sm" />
            <span className="muted">
              {recipe.ratingCount > 0 ? `${recipe.ratingAvg.toFixed(1)} (${recipe.ratingCount})` : 'нет оценок'}
            </span>
          </span>
          <span className="muted card__likes" title="В избранном">
            <Icon name="heart" size={14} /> {recipe.favoritesCount}
          </span>
        </div>

        <div className="card__author muted">Автор: {recipe.author.name}</div>
      </div>
    </article>
  );
}
