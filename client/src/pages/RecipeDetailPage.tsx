import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { Recipe, Review } from '../api/types';
import { DIFFICULTY_LABELS, ErrorBox, plural, Spinner, StarRating } from '../components/Common';
import { Icon } from '../components/Icon';
import { NutritionPanel } from '../components/NutritionPanel';
import { useAuth } from '../context/useAuth';

export function RecipeDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [savingReview, setSavingReview] = useState(false);

  const fetchRecipe = useCallback(async () => {
    const [detail, list] = await Promise.all([api.getRecipe(id), api.reviews(id)]);
    setRecipe(detail);
    setReviews(list);
    setRating(detail.myReview?.rating ?? 5);
    setComment(detail.myReview?.comment ?? '');
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setActionError(null);
    fetchRecipe()
      .catch((e) => {
        if (!cancelled) setError(e instanceof ApiError ? e.fullMessage : 'Не удалось загрузить рецепт');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchRecipe]);

  async function toggleFavorite() {
    if (!recipe) return;
    const next = !recipe.isFavorite;
    setRecipe({
      ...recipe,
      isFavorite: next,
      favoritesCount: recipe.favoritesCount + (next ? 1 : -1),
    });
    try {
      if (next) await api.addFavorite(recipe.id);
      else await api.removeFavorite(recipe.id);
    } catch {
      setRecipe(recipe);
    }
  }

  async function submitReview(event: FormEvent) {
    event.preventDefault();
    setSavingReview(true);
    setActionError(null);
    try {
      await api.upsertReview(id, { rating, comment });
      await fetchRecipe();
    } catch (e) {
      setActionError(e instanceof ApiError ? e.fullMessage : 'Не удалось сохранить отзыв');
    } finally {
      setSavingReview(false);
    }
  }

  async function removeReview() {
    setActionError(null);
    try {
      await api.deleteReview(id);
      await fetchRecipe();
    } catch (e) {
      setActionError(e instanceof ApiError ? e.fullMessage : 'Не удалось удалить отзыв');
    }
  }

  async function removeRecipe() {
    if (!window.confirm('Удалить рецепт безвозвратно?')) return;
    try {
      await api.deleteRecipe(id);
      navigate('/my-recipes', { replace: true });
    } catch (e) {
      setActionError(e instanceof ApiError ? e.fullMessage : 'Не удалось удалить рецепт');
    }
  }

  if (loading) return <Spinner label="Загружаем рецепт…" />;
  if (error) return <ErrorBox message={error} />;
  if (!recipe) return null;

  return (
    <article className="detail">
      <Link to="/" className="back-link">
        <Icon name="arrow-left" size={16} /> К каталогу
      </Link>

      <header className="detail__head">
        <div>
          <h1>{recipe.title}</h1>
          <div className="detail__meta muted">
            {recipe.category && <Link to={`/?categoryId=${recipe.category.id}`}>{recipe.category.name}</Link>}
            <span>Автор: {recipe.author.name}</span>
            <span>{new Date(recipe.createdAt).toLocaleDateString('ru-RU')}</span>
          </div>
        </div>

        <div className="detail__actions">
          {user && (
            <button
              type="button"
              className={recipe.isFavorite ? 'btn btn--fav btn--fav-on' : 'btn btn--fav'}
              onClick={toggleFavorite}
            >
              <Icon name="heart" size={18} filled={recipe.isFavorite} />
              {recipe.isFavorite ? 'В избранном' : 'В избранное'} ({recipe.favoritesCount})
            </button>
          )}
          {recipe.isOwner && (
            <>
              <Link to={`/recipes/${recipe.id}/edit`} className="btn btn--ghost">
                Редактировать
              </Link>
              <button type="button" className="btn btn--danger" onClick={removeRecipe}>
                Удалить
              </button>
            </>
          )}
        </div>
      </header>

      {actionError && <ErrorBox message={actionError} />}

      {recipe.imageUrl && <img className="detail__image" src={recipe.imageUrl} alt={recipe.title} />}

      <div className="detail__facts">
        <div>
          <strong>{recipe.cookingMinutes}</strong>
          <span>минут</span>
        </div>
        <div>
          <strong>{recipe.servings}</strong>
          <span>порций</span>
        </div>
        <div>
          <strong>{DIFFICULTY_LABELS[recipe.difficulty]}</strong>
          <span>сложность</span>
        </div>
        <div>
          <strong>
            <StarRating value={recipe.ratingAvg} size="sm" />
          </strong>
          <span>
            {recipe.ratingCount > 0
              ? `${recipe.ratingAvg.toFixed(1)} из 5 · ${recipe.ratingCount} ${plural(recipe.ratingCount, 'оценка', 'оценки', 'оценок')}`
              : 'нет оценок'}
          </span>
        </div>
      </div>

      <p className="detail__description">{recipe.description}</p>

      {recipe.tags.length > 0 && (
        <div className="tag-cloud">
          {recipe.tags.map((tag) => (
            <Link key={tag.id} to={`/?tags=${tag.slug}`} className="chip">
              {tag.name}
            </Link>
          ))}
        </div>
      )}

      <div className="detail__columns">
        <section>
          <h2>Ингредиенты</h2>
          <ul className="ingredients">
            {recipe.ingredients.map((ingredient) => (
              <li key={ingredient.id}>
                <span>{ingredient.name}</span>
                <span className="muted">
                  {[ingredient.amount, ingredient.unit].filter(Boolean).join(' ')}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2>Приготовление</h2>
          <ol className="steps">
            {recipe.steps.map((step) => (
              <li key={step.id}>{step.text}</li>
            ))}
          </ol>
        </section>
      </div>

      <NutritionPanel recipeId={recipe.id} />

      <section className="reviews">
        <h2>
          {reviews.length} {plural(reviews.length, 'отзыв', 'отзыва', 'отзывов')}
        </h2>

        {!user && (
          <p className="muted">
            <Link to="/login">Войдите</Link>, чтобы оставить отзыв.
          </p>
        )}

        {user && recipe.isOwner && <p className="muted">Собственный рецепт оценивать нельзя.</p>}

        {user && !recipe.isOwner && (
          <form className="form review-form" onSubmit={submitReview}>
            <div className="field">
              <span className="field__label">Ваша оценка</span>
              <StarRating value={rating} onChange={setRating} size="lg" />
            </div>
            <div className="field">
              <label htmlFor="comment">Комментарий</label>
              <textarea
                id="comment"
                rows={3}
                maxLength={1000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Что получилось, что бы вы изменили?"
              />
            </div>
            <div className="row">
              <button type="submit" className="btn btn--primary" disabled={savingReview}>
                {recipe.myReview ? 'Обновить отзыв' : 'Оставить отзыв'}
              </button>
              {recipe.myReview && (
                <button type="button" className="btn btn--ghost" onClick={removeReview}>
                  Удалить мой отзыв
                </button>
              )}
            </div>
          </form>
        )}

        {reviews.length === 0 ? (
          <p className="muted">Отзывов пока нет — станьте первым.</p>
        ) : (
          <ul className="review-list">
            {reviews.map((review) => (
              <li key={review.id}>
                <div className="review-list__head">
                  <strong>{review.user.name}</strong>
                  <StarRating value={review.rating} size="sm" />
                  <span className="muted">
                    {new Date(review.createdAt).toLocaleDateString('ru-RU')}
                  </span>
                </div>
                {review.comment && <p>{review.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  );
}
