import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Difficulty, RecipeListItem } from '../api/types';
import { DIFFICULTY_LABELS, plural } from './Common';
import { Dial } from './Dial';
import { Flames } from './Flames';
import { Icon } from './Icon';

interface Props {
  recipe: RecipeListItem;
  onToggleFavorite?: (recipe: RecipeListItem) => void;
  canFavorite: boolean;
  index?: number;
  preview?: boolean;
}

const LEVELS: Record<Difficulty, 1 | 2 | 3> = { EASY: 1, MEDIUM: 2, HARD: 3 };

export function RecipeCard({ recipe, onToggleFavorite, canFavorite, index, preview = false }: Props) {
  const [popping, setPopping] = useState(false);
  const [brokenImage, setBrokenImage] = useState<string | null>(null);
  const showImage = Boolean(recipe.imageUrl) && brokenImage !== recipe.imageUrl;
  const rated = recipe.ratingCount > 0;
  const author = recipe.author.name.trim().split(/\s+/)[0] ?? '';
  const style = index === undefined ? undefined : ({ '--i': index } as React.CSSProperties);

  const className = ['card', index === undefined ? '' : 'card--rise', preview ? 'card--preview' : '']
    .filter(Boolean)
    .join(' ');

  return (
    <article className={className} style={style} aria-hidden={preview ? true : undefined}>
      {showImage ? (
        <div className="card__pic">
          <img
            src={recipe.imageUrl ?? ''}
            alt=""
            width={96}
            height={96}
            loading="lazy"
            onError={() => setBrokenImage(recipe.imageUrl)}
          />
          <span className="card__badge num">
            <Icon name="clock" size={12} />
            {recipe.cookingMinutes} мин
          </span>
        </div>
      ) : (
        <Dial minutes={recipe.cookingMinutes} label="мин" />
      )}

      <div className="card__main">
        <div className="card__cat">
          <span className="card__catname">{recipe.category?.name}</span>
          <span className="card__diff">
            <Flames level={LEVELS[recipe.difficulty]} />
            <span className="sr">Сложность: {DIFFICULTY_LABELS[recipe.difficulty]}</span>
          </span>
        </div>
        <h3 className="card__title">
          {preview ? (
            recipe.title || <span className="card__ph">Название рецепта</span>
          ) : (
            <Link to={`/recipes/${recipe.id}`} state={{ fromList: true }}>{recipe.title}</Link>
          )}
        </h3>
        <p className="card__desc">{recipe.description}</p>
      </div>

      <div className="card__foot">
        <span className={rated ? 'card__rate' : 'card__rate card__rate--none'}>
          <Icon name="star" size={15} filled={rated} />
          {rated ? <span className="num">{recipe.ratingAvg.toFixed(1).replace('.', ',')}</span> : 'нет оценок'}
        </span>
        <span className="card__who">
          {recipe.servings} {plural(recipe.servings, 'порция', 'порции', 'порций')}, {author}
        </span>
        {canFavorite && !preview && (
          <button
            type="button"
            className={popping ? 'fav pop' : 'fav'}
            onClick={() => {
              setPopping(true);
              onToggleFavorite?.(recipe);
            }}
            onAnimationEnd={() => setPopping(false)}
            aria-pressed={recipe.isFavorite}
            aria-label={recipe.isFavorite ? 'Убрать из избранного' : 'В избранное'}
          >
            <Icon name="heart" size={20} filled={recipe.isFavorite} />
          </button>
        )}
      </div>
    </article>
  );
}
