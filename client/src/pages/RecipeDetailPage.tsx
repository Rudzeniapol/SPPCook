import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { Difficulty, Recipe, Review } from '../api/types';
import { CookingSteps } from '../components/CookingSteps';
import { DIFFICULTY_LABELS, ErrorBox, plural, StarRating } from '../components/Common';
import { Dial } from '../components/Dial';
import { Flames } from '../components/Flames';
import { Icon } from '../components/Icon';
import { NotFoundView } from '../components/NotFoundView';
import { NutritionPanel } from '../components/NutritionPanel';
import { ServingsStepper } from '../components/ServingsStepper';
import { StarPicker } from '../components/StarPicker';
import { useToast } from '../context/useToast';
import { useAuth } from '../context/useAuth';
import { useCookSession } from '../hooks/useCookSession';
import { useHideBottomNav } from '../hooks/useHideBottomNav';
import { useWakeLock } from '../hooks/useWakeLock';
import { scaleAmount } from '../lib/amount';
import { scrollToId } from '../lib/scroll';

const LEVELS: Record<Difficulty, 1 | 2 | 3> = { EASY: 1, MEDIUM: 2, HARD: 3 };
const STICKY_INGREDIENTS_MAX = 12;

type LoadError = { kind: 'notfound' } | { kind: 'error'; message: string };

function formatDate(value: string): string {
  return new Date(value)
    .toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
    .replace(/\s*г\.$/, '');
}

function RecipeSkeleton() {
  return (
    <div className="recipe recipe--sk" aria-busy="true">
      <span className="sr" role="status">
        Загружаем рецепт…
      </span>
      <div className="hero" aria-hidden="true">
        <div className="hero__main">
          <span className="sk hero__sk-title" />
          <span className="sk hero__sk-line" />
          <span className="sk hero__sk-line" />
          <span className="sk hero__sk-line" />
        </div>
        <Dial minutes={0} empty className="hero__dial" />
      </div>
      <span className="sk strip__sk" aria-hidden="true" />
      <div className="cook" aria-hidden="true">
        <div className="cook__ings">
          {Array.from({ length: 6 }, (_, i) => (
            <span key={i} className="sk ings__sk" />
          ))}
        </div>
      </div>
    </div>
  );
}

interface ViewProps {
  recipe: Recipe;
  reviews: Review[];
  setRecipe: Dispatch<SetStateAction<Recipe | null>>;
  refresh: () => Promise<Recipe>;
}

function RecipeView({ recipe, reviews, setRecipe, refresh }: ViewProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const toast = useToast();

  const session = useCookSession({
    recipeId: recipe.id,
    baseServings: recipe.servings,
    stepCount: recipe.steps.length,
    ingredientCount: recipe.ingredients.length,
  });
  const awake = useWakeLock(session.cooking);

  const [rating, setRating] = useState(recipe.myReview?.rating ?? 5);
  const [comment, setComment] = useState(recipe.myReview?.comment ?? '');
  const [savingReview, setSavingReview] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [ownerError, setOwnerError] = useState<string | null>(null);

  const [ledeOpen, setLedeOpen] = useState(false);
  const [poppedIng, setPoppedIng] = useState<number | null>(null);
  const [ledeOverflow, setLedeOverflow] = useState(false);
  const ledeRef = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const element = ledeRef.current;
    if (!element) return;
    const measure = () => {
      if (!ledeOpen) setLedeOverflow(element.scrollHeight > element.clientHeight + 1);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [recipe.description, ledeOpen]);

  const loginState = { from: location.pathname };
  const canGoBack = (location.state as { fromList?: boolean } | null)?.fromList === true;

  function goBack() {
    navigate(-1);
  }

  function goToReviews(event: { preventDefault: () => void }) {
    event.preventDefault();
    scrollToId('reviews');
  }

  async function toggleFavorite() {
    const next = !recipe.isFavorite;
    const delta = next ? 1 : -1;
    setRecipe((prev) =>
      prev ? { ...prev, isFavorite: next, favoritesCount: prev.favoritesCount + delta } : prev,
    );
    try {
      if (next) await api.addFavorite(recipe.id);
      else await api.removeFavorite(recipe.id);
    } catch {
      setRecipe((prev) =>
        prev ? { ...prev, isFavorite: !next, favoritesCount: prev.favoritesCount - delta } : prev,
      );
      toast.show('Не удалось обновить избранное');
    }
  }

  async function submitReview(event: FormEvent) {
    event.preventDefault();
    setSavingReview(true);
    setReviewError(null);
    try {
      await api.upsertReview(recipe.id, { rating, comment });
      const detail = await refresh();
      setRating(detail.myReview?.rating ?? 5);
      setComment(detail.myReview?.comment ?? '');
    } catch (e) {
      setReviewError(e instanceof ApiError ? e.fullMessage : 'Не удалось сохранить отзыв');
    } finally {
      setSavingReview(false);
    }
  }

  async function removeReview() {
    setReviewError(null);
    try {
      await api.deleteReview(recipe.id);
      const detail = await refresh();
      setRating(detail.myReview?.rating ?? 5);
      setComment(detail.myReview?.comment ?? '');
    } catch (e) {
      setReviewError(e instanceof ApiError ? e.fullMessage : 'Не удалось удалить отзыв');
    }
  }

  async function removeRecipe() {
    if (!window.confirm('Удалить рецепт безвозвратно?')) return;
    setOwnerError(null);
    try {
      await api.deleteRecipe(recipe.id);
      navigate('/my-recipes', { replace: true });
    } catch (e) {
      setOwnerError(e instanceof ApiError ? e.fullMessage : 'Не удалось удалить рецепт');
    }
  }

  const stepCount = recipe.steps.length;
  const servingsWord = plural(session.servings, 'порцию', 'порции', 'порций');

  let resume: { text: string; canJump: boolean } | null = null;
  if (session.resume === 'step') {
    resume = { text: `Вы остановились на шаге ${session.step + 1} из ${stepCount}`, canJump: true };
  } else if (session.resume === 'saved') {
    const parts: string[] = [];
    if (session.servings !== recipe.servings) {
      parts.push(`${session.servings} ${plural(session.servings, 'порция', 'порции', 'порций')}`);
    }
    if (session.checked.length > 0) {
      parts.push(
        `отмечено ${session.checked.length} ${plural(session.checked.length, 'ингредиент', 'ингредиента', 'ингредиентов')}`,
      );
    }
    resume = { text: `Сохранено: ${parts.join(', ')}`, canJump: false };
  }

  const rateAction = user ? (
    <a href="#reviews" className="btn btn--ember" onClick={goToReviews}>
      <Icon name="star" size={18} />
      Оценить
    </a>
  ) : (
    <Link to="/login" state={loginState} className="btn btn--ember">
      Войти, чтобы оценить
    </Link>
  );

  const favButton = (large: boolean) =>
    user ? (
      <button
        type="button"
        className={`btn btn--ember${large ? ' btn--lg' : ''}${recipe.isFavorite ? ' is-on' : ''}`}
        onClick={toggleFavorite}
      >
        <Icon name="heart" size={18} filled={recipe.isFavorite} />
        {recipe.isFavorite ? 'В избранном' : 'В избранное'}
        {!large && <span className="cnt num">{recipe.favoritesCount}</span>}
      </button>
    ) : (
      <Link to="/login" state={loginState} className={`btn btn--ember${large ? ' btn--lg' : ''}`}>
        Войти, чтобы сохранить
      </Link>
    );

  const rated = recipe.ratingCount > 0;

  return (
    <article className="recipe">
      <nav className="crumbs" aria-label="Путь">
        {canGoBack ? (
          <button type="button" className="crumbs__back" onClick={goBack}>
            <Icon name="arrow-left" size={16} />
            Каталог
          </button>
        ) : (
          <Link to="/" className="crumbs__back">
            <Icon name="arrow-left" size={16} />
            Каталог
          </Link>
        )}
        {recipe.category && (
          <>
            <span aria-hidden="true">/</span>
            <Link to={`/?categoryId=${recipe.category.id}`}>{recipe.category.name}</Link>
          </>
        )}
      </nav>

      <header className="hero">
        <div className="hero__main">
          <h1 className="hero__title">{recipe.title}</h1>
          <p ref={ledeRef} className={ledeOpen ? 'hero__lede is-open' : 'hero__lede'}>
            {recipe.description}
          </p>
          {(ledeOverflow || ledeOpen) && (
            <button
              type="button"
              className="btn btn--text hero__more"
              aria-expanded={ledeOpen}
              onClick={() => setLedeOpen((value) => !value)}
            >
              {ledeOpen ? 'Свернуть' : 'Ещё'}
            </button>
          )}
          <p className="hero__meta muted">
            <span>
              Автор {recipe.author.name}, {formatDate(recipe.createdAt)}.
            </span>
            {recipe.tags.map((tag) => (
              <Link key={tag.id} to={`/?tags=${tag.slug}`} className="hero__tag">
                #{tag.name}
              </Link>
            ))}
          </p>
          <div className="acts">
            {favButton(false)}
            <a href="#reviews" className="btn" onClick={goToReviews}>
              <Icon name="star" size={18} />
              Оценить
            </a>
            {recipe.isOwner && (
              <Link to={`/recipes/${recipe.id}/edit`} className="btn">
                <Icon name="pencil" size={18} />
                Редактировать
              </Link>
            )}
          </div>
        </div>
        <Dial minutes={recipe.cookingMinutes} label="минут всего" className="hero__dial" />
      </header>

      <dl className="strip">
        <div className="strip__cell strip__cell--servings">
          <dt>Порций</dt>
          <dd>
            <ServingsStepper value={session.servings} base={recipe.servings} onChange={session.setServings} />
          </dd>
        </div>
        <div className="strip__cell">
          <dt>Сложность</dt>
          <dd>
            <Flames level={LEVELS[recipe.difficulty]} />
            <span className="strip__word">{DIFFICULTY_LABELS[recipe.difficulty]}</span>
          </dd>
        </div>
        <div className="strip__cell">
          <dt>Оценка</dt>
          <dd>
            {rated ? (
              <>
                <span className="big-n num">{recipe.ratingAvg.toFixed(1).replace('.', ',')}</span>
                <StarRating value={recipe.ratingAvg} size="md" />
                <span className="strip__votes muted">
                  {recipe.ratingCount} {plural(recipe.ratingCount, 'оценка', 'оценки', 'оценок')}
                </span>
              </>
            ) : (
              <span className="strip__none muted">нет оценок</span>
            )}
          </dd>
        </div>
      </dl>

      {recipe.imageUrl && <img className="recipe__photo" src={recipe.imageUrl} alt={recipe.title} />}

      <div className="cook">
        <section
          className={
            recipe.ingredients.length <= STICKY_INGREDIENTS_MAX ? 'cook__ings cook__ings--sticky' : 'cook__ings'
          }
          aria-labelledby="ings-title"
        >
          <h2 className="h2" id="ings-title">
            Ингредиенты <small>на {session.servings} {servingsWord}</small>
          </h2>
          <ul className="ings">
            {recipe.ingredients.map((ingredient, index) => {
              const { text, scaled } = scaleAmount(ingredient.amount, session.servings, recipe.servings);
              const amount = [text, ingredient.unit].filter(Boolean).join(' ');
              const checked = session.checked.includes(index);
              const hot = scaled && session.flash > 0;
              return (
                <li key={ingredient.id}>
                  <label className={checked ? 'ings__row is-checked' : 'ings__row'}>
                    <input
                      type="checkbox"
                      className={poppedIng === index ? 'ings__check is-popping' : 'ings__check'}
                      checked={checked}
                      onChange={() => {
                        setPoppedIng(index);
                        session.toggleChecked(index);
                      }}
                    />
                    <span className="ings__name">{ingredient.name}</span>
                    <span key={hot ? session.flash : 'static'} className={hot ? 'ings__amt num is-hot' : 'ings__amt num'}>
                      {amount}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="cook__steps" aria-labelledby="steps-title">
          <h2 className="h2" id="steps-title">
            Приготовление
          </h2>
          <CookingSteps
            steps={recipe.steps}
            step={session.step}
            awake={awake}
            resume={resume}
            rateAction={rateAction}
            onGoTo={session.goToStep}
            onJump={session.dismissResume}
            onReset={session.reset}
          />
        </section>
      </div>

      <NutritionPanel recipeId={recipe.id} />

      <section className="revs" id="reviews" aria-labelledby="reviews-title">
        <div className="revs__side">
          <h2 className="h2" id="reviews-title">
            Отзывы{' '}
            <small>
              {reviews.length} {plural(reviews.length, 'отзыв', 'отзыва', 'отзывов')}
            </small>
          </h2>

          {!user && (
            <div className="revs__guest">
              <p className="muted">Войдите, чтобы оставить отзыв</p>
              <Link to="/login" state={loginState} className="btn btn--ember">
                Войти, чтобы оценить
              </Link>
            </div>
          )}

          {user && recipe.isOwner && <p className="muted">Собственный рецепт оценивать нельзя.</p>}

          {user && !recipe.isOwner && (
            <form className="rform" onSubmit={submitReview}>
              <span className="lbl" id="rating-label">
                Ваша оценка
              </span>
              <StarPicker value={rating} onChange={setRating} labelledBy="rating-label" />
              <label htmlFor="comment">Комментарий</label>
              <textarea
                id="comment"
                rows={3}
                maxLength={1000}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Что получилось, что бы вы изменили?"
              />
              {reviewError && <ErrorBox message={reviewError} />}
              <div className="rform__acts">
                <button type="submit" className="btn btn--ember" disabled={savingReview}>
                  {savingReview ? 'Отправляем…' : recipe.myReview ? 'Обновить отзыв' : 'Оставить отзыв'}
                </button>
                {recipe.myReview && (
                  <button type="button" className="btn btn--text" onClick={removeReview}>
                    Удалить мой отзыв
                  </button>
                )}
              </div>
            </form>
          )}
        </div>

        {reviews.length === 0 ? (
          <p className="revs__empty muted">Отзывов пока нет — станьте первым</p>
        ) : (
          <ul className="rlist">
            {reviews.map((review) => (
              <li key={review.id}>
                <span className="rlist__av" aria-hidden="true">
                  {review.user.name.trim().charAt(0).toUpperCase()}
                </span>
                <div className="rlist__body">
                  <div className="rlist__head">
                    <strong>{review.user.name}</strong>
                    <StarRating value={review.rating} size="sm" />
                    <span className="rlist__date muted">
                      {new Date(review.createdAt).toLocaleDateString('ru-RU')}
                    </span>
                  </div>
                  {review.comment && <p className="rlist__text">{review.comment}</p>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {recipe.isOwner && (
        <div className="owner">
          {ownerError && <ErrorBox message={ownerError} />}
          <div className="owner__row">
            <p className="owner__label muted">Это ваш рецепт</p>
            <div className="owner__acts">
              <Link to={`/recipes/${recipe.id}/edit`} className="btn">
                <Icon name="pencil" size={18} />
                Редактировать
              </Link>
              <button type="button" className="btn btn--danger" onClick={removeRecipe}>
                <Icon name="trash" size={18} />
                Удалить рецепт
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="actionbar">
        {favButton(true)}
        <a href="#reviews" className="btn btn--lg" onClick={goToReviews}>
          <Icon name="star" size={18} />
          Оценить
        </a>
      </div>
    </article>
  );
}

export function RecipeDetailPage() {
  const { id = '' } = useParams();
  useHideBottomNav();

  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<LoadError | null>(null);
  const [attempt, setAttempt] = useState(0);

  const fetchRecipe = useCallback(async () => {
    const [detail, list] = await Promise.all([api.getRecipe(id), api.reviews(id)]);
    setRecipe(detail);
    setReviews(list);
    return detail;
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setRecipe(null);
    fetchRecipe()
      .catch((e: unknown) => {
        if (cancelled) return;
        if (e instanceof ApiError && e.status === 404) setError({ kind: 'notfound' });
        else {
          setError({
            kind: 'error',
            message: e instanceof ApiError ? e.fullMessage : 'Не удалось загрузить рецепт',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchRecipe, attempt]);

  if (loading) return <RecipeSkeleton />;
  if (error?.kind === 'notfound') return <NotFoundView />;
  if (error) {
    return (
      <div className="errline">
        <ErrorBox message={error.message} />
        <button type="button" className="btn" onClick={() => setAttempt((value) => value + 1)}>
          Повторить
        </button>
      </div>
    );
  }
  if (!recipe) return null;

  return (
    <RecipeView key={recipe.id} recipe={recipe} reviews={reviews} setRecipe={setRecipe} refresh={fetchRecipe} />
  );
}
