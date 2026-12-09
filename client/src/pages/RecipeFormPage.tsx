import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { CategoryWithCount, Difficulty, RecipeListItem, RecipePayload } from '../api/types';
import { DIFFICULTY_LABELS, ErrorBox } from '../components/Common';
import { Flames } from '../components/Flames';
import { Icon } from '../components/Icon';
import { RecipeCard } from '../components/RecipeCard';
import { TokenInput } from '../components/TokenInput';
import { useAuth } from '../context/useAuth';
import { useToast } from '../context/useToast';
import { useHideBottomNav } from '../hooks/useHideBottomNav';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { messageOf } from '../lib/messageOf';
import {
  BLANK_DRAFT,
  buildDraftData,
  clearDraft,
  formatDraftDate,
  isBlankDraft,
  readDraft,
  writeDraft,
  type Draft,
  type DraftData,
} from '../lib/draft';

interface IngredientRow {
  name: string;
  amount: string;
  unit: string;
}

const EMPTY_INGREDIENT: IngredientRow = { name: '', amount: '', unit: '' };

const NEW_CATEGORY = '__new__';
const MAX_TAGS = 10;
const DRAFT_DEBOUNCE_MS = 800;
const DRAFT_STATUS_MS = 2000;
const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];
const LEVELS: Record<Difficulty, 1 | 2 | 3> = { EASY: 1, MEDIUM: 2, HARD: 3 };

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <p className="ferr" id={id}>
      <Icon name="alert" size={16} />
      <span>{message}</span>
    </p>
  );
}

export function RecipeFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const toast = useToast();
  const phone = useMediaQuery('(max-width: 900px)');
  const userId = user?.id;
  useHideBottomNav();

  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [cookingMinutes, setCookingMinutes] = useState(30);
  const [servings, setServings] = useState(2);
  const [difficulty, setDifficulty] = useState<Difficulty>('EASY');
  const [categoryId, setCategoryId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [ingredients, setIngredients] = useState<IngredientRow[]>([{ ...EMPTY_INGREDIENT }]);
  const [steps, setSteps] = useState<string[]>(['']);
  const [tags, setTags] = useState<string[]>([]);
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);
  const [freshIngredient, setFreshIngredient] = useState<number | null>(null);
  const [freshStep, setFreshStep] = useState<number | null>(null);

  const [pendingDraft, setPendingDraft] = useState<Draft | null>(() =>
    !isEdit && userId ? readDraft(userId) : null,
  );
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const lastSaved = useRef(JSON.stringify(buildDraftData(BLANK_DRAFT)));
  const published = useRef(false);
  const errorRef = useRef<HTMLDivElement>(null);
  const categoryRef = useRef<HTMLSelectElement>(null);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    void api
      .categories()
      .then((list) => {
        setCategories(list);
        setCategoriesLoaded(true);
      })
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (isEdit || !categoriesLoaded || !categoryId) return;
    if (!categories.some((c) => c.id === categoryId)) setCategoryId('');
  }, [isEdit, categoriesLoaded, categories, categoryId]);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setLoadError(null);
    api
      .getRecipe(id)
      .then((recipe) => {
        if (!recipe.isOwner) {
          setBlocked('Можно редактировать только свои рецепты');
          return;
        }
        setTitle(recipe.title);
        setDescription(recipe.description);
        setCookingMinutes(recipe.cookingMinutes);
        setServings(recipe.servings);
        setDifficulty(recipe.difficulty);
        setCategoryId(recipe.category?.id ?? '');
        setImageUrl(recipe.imageUrl ?? '');
        setIngredients(
          recipe.ingredients.map((i) => ({
            name: i.name,
            amount: i.amount ?? '',
            unit: i.unit ?? '',
          })),
        );
        setSteps(recipe.steps.map((s) => s.text));
        setTags(recipe.tags.map((t) => t.name));
      })
      .catch((e) => setLoadError(messageOf(e, 'Не удалось загрузить рецепт')))
      .finally(() => setLoading(false));
  }, [id, loadAttempt]);

  const snapshot = JSON.stringify(
    buildDraftData({
      title,
      description,
      cookingMinutes,
      servings,
      difficulty,
      categoryId,
      imageUrl,
      ingredients,
      steps,
      tags,
    }),
  );

  useEffect(() => {
    if (isEdit || !userId || pendingDraft || published.current) return;
    if (snapshot === lastSaved.current) return;
    const timer = window.setTimeout(() => {
      lastSaved.current = snapshot;
      const data = JSON.parse(snapshot) as DraftData;
      if (isBlankDraft(data)) {
        clearDraft(userId);
        return;
      }
      if (writeDraft(userId, data)) setSavedAt(Date.now());
    }, DRAFT_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [snapshot, isEdit, userId, pendingDraft]);

  useEffect(() => {
    if (savedAt === null) return;
    const timer = window.setTimeout(() => setSavedAt(null), DRAFT_STATUS_MS);
    return () => window.clearTimeout(timer);
  }, [savedAt]);

  useEffect(() => {
    if (error && errorRef.current) {
      errorRef.current.scrollIntoView({ block: 'center' });
      errorRef.current.focus();
    }
  }, [error]);

  function restoreDraft() {
    if (!pendingDraft) return;
    const draft = buildDraftData(pendingDraft);
    setTitle(draft.title);
    setDescription(draft.description);
    setCookingMinutes(draft.cookingMinutes);
    setServings(draft.servings);
    setDifficulty(draft.difficulty);
    setCategoryId(draft.categoryId);
    setImageUrl(draft.imageUrl);
    setIngredients(draft.ingredients.length ? draft.ingredients : [{ ...EMPTY_INGREDIENT }]);
    setSteps(draft.steps.length ? draft.steps : ['']);
    setTags(draft.tags.slice(0, MAX_TAGS));
    lastSaved.current = JSON.stringify(draft);
    setPendingDraft(null);
    toast.show('Черновик восстановлен', 'info');
  }

  function discardDraft() {
    if (userId) clearDraft(userId);
    setPendingDraft(null);
  }

  function updateIngredient(index: number, patch: Partial<IngredientRow>) {
    setIngredients((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function closeNewCategory() {
    setAddingCategory(false);
    setNewCategoryName('');
    setCategoryError(null);
  }

  function cancelNewCategory() {
    closeNewCategory();
    categoryRef.current?.focus();
  }

  async function createCategory() {
    const name = newCategoryName.trim();
    if (name.length < 2) {
      setCategoryError('Название минимум 2 символа');
      return;
    }
    setCreatingCategory(true);
    setCategoryError(null);
    try {
      const created = await api.createCategory(name);
      setCategories((prev) =>
        [...prev, { ...created, recipesCount: 0 }].sort((a, b) => a.name.localeCompare(b.name, 'ru')),
      );
      setCategoryId(created.id);
      closeNewCategory();
    } catch (e) {
      setCategoryError(
        e instanceof ApiError && e.status === 409
          ? 'Такая категория уже есть — выберите её в списке'
          : messageOf(e, 'Не удалось создать категорию'),
      );
    } finally {
      setCreatingCategory(false);
    }
  }

  async function handleUpload(file: File) {
    setUploading(true);
    setUploadError(null);
    try {
      const { url } = await api.uploadImage(file);
      setImageUrl(url);
    } catch (e) {
      setUploadError(messageOf(e, 'Не удалось загрузить изображение'));
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    if (saving) return;
    setSaving(true);
    setError(null);

    const payload: RecipePayload = {
      title: title.trim(),
      description: description.trim(),
      cookingMinutes,
      servings,
      difficulty,
      imageUrl: imageUrl.trim() || undefined,
      categoryId: categoryId || undefined,
      ingredients: ingredients
        .filter((row) => row.name.trim())
        .map((row) => ({
          name: row.name.trim(),
          amount: row.amount.trim() || undefined,
          unit: row.unit.trim() || undefined,
        })),
      steps: steps.map((s) => s.trim()).filter(Boolean),
      tags,
    };

    try {
      const saved = isEdit
        ? await api.updateRecipe(id!, payload)
        : await api.createRecipe(payload);
      if (!isEdit && userId) {
        published.current = true;
        clearDraft(userId);
      }
      navigate(`/recipes/${saved.id}`, { replace: true });
    } catch (e) {
      setError(messageOf(e, 'Не удалось сохранить рецепт'));
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submit();
  }

  function handleDifficultyKey(event: KeyboardEvent<HTMLDivElement>) {
    const delta =
      event.key === 'ArrowRight' || event.key === 'ArrowDown'
        ? 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
          ? -1
          : 0;
    if (!delta) return;
    event.preventDefault();
    const next = (DIFFICULTIES.indexOf(difficulty) + delta + DIFFICULTIES.length) % DIFFICULTIES.length;
    setDifficulty(DIFFICULTIES[next] ?? difficulty);
    event.currentTarget.querySelectorAll('button')[next]?.focus();
  }

  const previewRecipe = useMemo<RecipeListItem>(
    () => ({
      id: 'preview',
      title: title.trim(),
      description: description.trim(),
      cookingMinutes,
      servings,
      difficulty,
      imageUrl: imageUrl || null,
      ratingAvg: 0,
      ratingCount: 0,
      createdAt: '',
      author: { id: user?.id ?? '', name: user?.name ?? '' },
      category: {
        id: categoryId,
        name: categories.find((c) => c.id === categoryId)?.name ?? 'Без категории',
        slug: '',
      },
      tags: [],
      favoritesCount: 0,
      reviewsCount: 0,
      isFavorite: false,
    }),
    [title, description, cookingMinutes, servings, difficulty, imageUrl, categoryId, categories, user],
  );

  const heading = isEdit ? 'Редактирование рецепта' : 'Новый рецепт';
  const side = (
    <aside className="recform__side">
      <h1>{heading}</h1>
      {!phone && !blocked && !loadError && !loading && (
        <>
          <p className="recform__cap">Так рецепт увидят в каталоге</p>
          <div className="recform__preview">
            <RecipeCard recipe={previewRecipe} canFavorite={false} preview />
          </div>
        </>
      )}
    </aside>
  );

  if (blocked) {
    return (
      <section className="recform recform--solo">
        {side}
        <div className="recform__main">
          <ErrorBox message={blocked} />
        </div>
      </section>
    );
  }

  if (loadError) {
    return (
      <section className="recform recform--solo">
        {side}
        <div className="recform__main">
          <ErrorBox message={loadError} onRetry={() => setLoadAttempt((n) => n + 1)} />
        </div>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="recform" aria-busy="true">
        {side}
        <div className="recform__main recform__sk" role="status">
          <span className="sr">Загрузка…</span>
          <span className="sk recform__sk-title" />
          <span className="sk recform__sk-field" />
          <span className="sk recform__sk-field" />
          <span className="sk recform__sk-area" />
          <span className="sk recform__sk-field" />
          <span className="sk recform__sk-field" />
          <span className="sk recform__sk-field" />
        </div>
      </section>
    );
  }

  const submitLabel = saving ? 'Сохраняем…' : isEdit ? 'Сохранить изменения' : 'Опубликовать рецепт';
  const draftStatus = isEdit ? null : (
    <>
      <span className={savedAt !== null ? 'draftstat is-on' : 'draftstat'} aria-hidden="true">
        <Icon name="check" size={14} />
        Черновик сохранён
      </span>
      <span className="sr" aria-live="polite">
        {savedAt !== null ? 'Черновик сохранён' : ''}
      </span>
    </>
  );

  return (
    <section className="recform">
      {side}

      <form className="recform__main" onSubmit={handleSubmit} ref={formRef}>
        {pendingDraft && (
          <div className="draftbar" role="group" aria-label="Черновик">
            <div className="draftbar__text">
              <p className="draftbar__head">Есть черновик от {formatDraftDate(pendingDraft.savedAt)}</p>
              <p className="draftbar__title">{pendingDraft.title.trim() || 'без названия'}</p>
            </div>
            <div className="draftbar__acts">
              <button type="button" className="btn btn--ember" onClick={restoreDraft}>
                Восстановить
              </button>
              <button type="button" className="btn" onClick={discardDraft}>
                Начать заново
              </button>
            </div>
          </div>
        )}

        {error && <ErrorBox message={error} onRetry={() => formRef.current?.requestSubmit()} ref={errorRef} />}

        <section className="fsec" aria-labelledby="sec-about">
          <h2 id="sec-about">О блюде</h2>
          <div className="field">
            <label htmlFor="title">
              Название<span className="req" aria-hidden="true">*</span>
            </label>
            <input
              id="title"
              className="titlein"
              required
              minLength={3}
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Например: Крем-суп из тыквы"
            />
          </div>
          <div className="field">
            <label htmlFor="description">
              Описание<span className="req" aria-hidden="true">*</span>
            </label>
            <textarea
              id="description"
              required
              minLength={10}
              maxLength={2000}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Пара предложений о блюде"
            />
          </div>
        </section>

        <section className="fsec" aria-labelledby="sec-params">
          <h2 id="sec-params">Параметры</h2>
          <div className="fsec__two">
            <div className="field">
              <label htmlFor="minutes">
                Время<span className="req" aria-hidden="true">*</span>
              </label>
              <span className="unitin">
                <input
                  id="minutes"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={1440}
                  required
                  value={cookingMinutes}
                  onChange={(e) => setCookingMinutes(Number(e.target.value))}
                />
                <span className="unitin__u" aria-hidden="true">мин</span>
              </span>
            </div>
            <div className="field">
              <label htmlFor="servings">
                Порций<span className="req" aria-hidden="true">*</span>
              </label>
              <span className="unitin">
                <input
                  id="servings"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={50}
                  required
                  value={servings}
                  onChange={(e) => setServings(Number(e.target.value))}
                />
                <span className="unitin__u" aria-hidden="true">порц.</span>
              </span>
            </div>
          </div>

          <div className="field">
            <span className="field__label" id="difficulty-label">Сложность</span>
            <div
              className="seg seg--full"
              role="radiogroup"
              aria-labelledby="difficulty-label"
              onKeyDown={handleDifficultyKey}
            >
              {DIFFICULTIES.map((level) => (
                <button
                  key={level}
                  type="button"
                  role="radio"
                  aria-checked={difficulty === level}
                  tabIndex={difficulty === level ? 0 : -1}
                  onClick={() => setDifficulty(level)}
                >
                  <Flames level={LEVELS[level]} />
                  {DIFFICULTY_LABELS[level]}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label htmlFor="category">Категория</label>
            <span className="selbox">
              <select
                id="category"
                ref={categoryRef}
                className="sel"
                value={addingCategory ? NEW_CATEGORY : categoryId}
                onChange={(e) => {
                  if (e.target.value === NEW_CATEGORY) {
                    setAddingCategory(true);
                  } else {
                    closeNewCategory();
                    setCategoryId(e.target.value);
                  }
                }}
              >
                <option value="">Без категории</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
                <option value={NEW_CATEGORY}>+ Новая категория…</option>
              </select>
              <Icon name="chevron-down" size={16} className="selbox__chev" />
            </span>
            {addingCategory && (
              <div className="newcat">
                <div className="newcat__row">
                  <input
                    id="new-category"
                    autoFocus
                    maxLength={60}
                    aria-label="Название новой категории"
                    aria-describedby={categoryError ? 'new-category-error' : undefined}
                    enterKeyHint="done"
                    value={newCategoryName}
                    onChange={(e) => setNewCategoryName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void createCategory();
                      } else if (e.key === 'Escape') {
                        e.preventDefault();
                        cancelNewCategory();
                      }
                    }}
                    placeholder="Например: Выпечка"
                  />
                  <button
                    type="button"
                    className="btn btn--ember"
                    disabled={creatingCategory}
                    onClick={() => void createCategory()}
                  >
                    {creatingCategory ? 'Создаём…' : 'Создать'}
                  </button>
                  <button type="button" className="btn" onClick={cancelNewCategory}>
                    Отмена
                  </button>
                </div>
                {categoryError && <FieldError id="new-category-error" message={categoryError} />}
              </div>
            )}
          </div>
        </section>

        <section className="fsec" aria-labelledby="sec-photo">
          <h2 id="sec-photo">Фото</h2>
          {imageUrl ? (
            <div className="photo">
              <img className="photo__img" src={imageUrl} alt="Предпросмотр фото блюда" />
              <button type="button" className="btn" onClick={() => setImageUrl('')}>
                <Icon name="x" size={18} />
                Убрать
              </button>
            </div>
          ) : (
            <label className={uploading ? 'drop drop--busy' : 'drop'}>
              <Icon name="image" size={28} className="drop__icon" />
              <span className="drop__title">Выбрать фото</span>
              <span className="drop__hint">
                {uploading ? 'Загружаем…' : 'Необязательно: без фото карточка покажет таймер'}
              </span>
              <input
                className="drop__input"
                type="file"
                accept="image/*"
                disabled={uploading}
                aria-describedby={uploadError ? 'upload-error' : undefined}
                onChange={(e) => {
                  const input = e.target;
                  const file = input.files?.[0];
                  input.value = '';
                  if (file) void handleUpload(file);
                }}
              />
            </label>
          )}
          {uploadError && <FieldError id="upload-error" message={uploadError} />}
        </section>

        <section className="fsec" aria-labelledby="sec-ings">
          <h2 id="sec-ings">
            Ингредиенты<span className="req" aria-hidden="true">*</span>
          </h2>
          <div className="rows">
            {ingredients.map((row, index) => (
              <div className={index === freshIngredient ? 'ing is-new' : 'ing'} key={index}>
                <input
                  className="ing__name"
                  aria-label={`Ингредиент ${index + 1}`}
                  placeholder="Название"
                  autoFocus={index === freshIngredient}
                  value={row.name}
                  onChange={(e) => updateIngredient(index, { name: e.target.value })}
                />
                <input
                  className="ing__amt"
                  aria-label={`Количество ${index + 1}`}
                  placeholder="Кол-во"
                  value={row.amount}
                  onChange={(e) => updateIngredient(index, { amount: e.target.value })}
                />
                <input
                  className="ing__unit"
                  aria-label={`Единица ${index + 1}`}
                  placeholder="Ед."
                  value={row.unit}
                  onChange={(e) => updateIngredient(index, { unit: e.target.value })}
                />
                <button
                  type="button"
                  className="ibtn ing__del"
                  aria-label={`Удалить ингредиент ${index + 1}`}
                  disabled={ingredients.length === 1}
                  onClick={() => {
                    setFreshIngredient(null);
                    setIngredients((prev) => prev.filter((_, i) => i !== index));
                  }}
                >
                  <Icon name="x" size={20} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="btn fsec__add"
            onClick={() => {
              setFreshIngredient(ingredients.length);
              setIngredients((prev) => [...prev, { ...EMPTY_INGREDIENT }]);
            }}
          >
            <Icon name="plus" size={18} />
            Добавить ингредиент
          </button>
        </section>

        <section className="fsec" aria-labelledby="sec-steps">
          <h2 id="sec-steps">
            Шаги приготовления<span className="req" aria-hidden="true">*</span>
          </h2>
          <div className="rows">
            {steps.map((step, index) => (
              <div className={index === freshStep ? 'stp is-new' : 'stp'} key={index}>
                <span className="stp__n num" aria-hidden="true">{index + 1}</span>
                <textarea
                  className="stp__text"
                  aria-label={`Шаг ${index + 1}`}
                  rows={2}
                  placeholder="Опишите действие"
                  autoFocus={index === freshStep}
                  value={step}
                  onChange={(e) =>
                    setSteps((prev) => prev.map((s, i) => (i === index ? e.target.value : s)))
                  }
                />
                <button
                  type="button"
                  className="ibtn"
                  aria-label={`Удалить шаг ${index + 1}`}
                  disabled={steps.length === 1}
                  onClick={() => {
                    setFreshStep(null);
                    setSteps((prev) => prev.filter((_, i) => i !== index));
                  }}
                >
                  <Icon name="x" size={20} />
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="btn fsec__add"
            onClick={() => {
              setFreshStep(steps.length);
              setSteps((prev) => [...prev, '']);
            }}
          >
            <Icon name="plus" size={18} />
            Добавить шаг
          </button>
        </section>

        <section className="fsec" aria-labelledby="sec-tags">
          <h2 id="sec-tags">Теги</h2>
          <TokenInput
            label="Теги"
            variant="inc"
            keepCase
            max={MAX_TAGS}
            inputLabel="Добавить тег"
            placeholder="быстро, вегетарианское"
            value={tags.length ? tags : undefined}
            onChange={(next) => setTags(next ?? [])}
          />
        </section>

        {phone ? (
          <div className="actionbar actionbar--form">
            {draftStatus && <div className="actionbar__stat">{draftStatus}</div>}
            <button type="button" className="btn btn--lg" onClick={() => navigate(-1)}>
              Отмена
            </button>
            <button type="submit" className="btn btn--ember btn--lg" disabled={saving || uploading}>
              {submitLabel}
            </button>
          </div>
        ) : (
          <div className="submitbar">
            <button type="submit" className="btn btn--ember btn--lg" disabled={saving || uploading}>
              {submitLabel}
            </button>
            <button type="button" className="btn btn--text" onClick={() => navigate(-1)}>
              Отмена
            </button>
            {draftStatus}
          </div>
        )}
      </form>
    </section>
  );
}
