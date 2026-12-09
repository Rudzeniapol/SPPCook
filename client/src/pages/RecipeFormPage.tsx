import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../api/client';
import type { CategoryWithCount, Difficulty, RecipePayload } from '../api/types';
import { ErrorBox, Spinner } from '../components/Common';
import { Icon } from '../components/Icon';

interface IngredientRow {
  name: string;
  amount: string;
  unit: string;
}

const EMPTY_INGREDIENT: IngredientRow = { name: '', amount: '', unit: '' };

const NEW_CATEGORY = '__new__';

export function RecipeFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState<CategoryWithCount[]>([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [cookingMinutes, setCookingMinutes] = useState(30);
  const [servings, setServings] = useState(2);
  const [difficulty, setDifficulty] = useState<Difficulty>('EASY');
  const [categoryId, setCategoryId] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [ingredients, setIngredients] = useState<IngredientRow[]>([{ ...EMPTY_INGREDIENT }]);
  const [steps, setSteps] = useState<string[]>(['']);
  const [tagsInput, setTagsInput] = useState('');
  const [addingCategory, setAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [categoryError, setCategoryError] = useState<string | null>(null);

  useEffect(() => {
    void api.categories().then(setCategories).catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .getRecipe(id)
      .then((recipe) => {
        if (!recipe.isOwner) {
          setError('Можно редактировать только свои рецепты');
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
        setTagsInput(recipe.tags.map((t) => t.name).join(', '));
      })
      .catch((e) => setError(e instanceof ApiError ? e.fullMessage : 'Не удалось загрузить рецепт'))
      .finally(() => setLoading(false));
  }, [id]);

  function updateIngredient(index: number, patch: Partial<IngredientRow>) {
    setIngredients((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function closeNewCategory() {
    setAddingCategory(false);
    setNewCategoryName('');
    setCategoryError(null);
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
          : e instanceof ApiError
            ? e.fullMessage
            : 'Не удалось создать категорию',
      );
    } finally {
      setCreatingCategory(false);
    }
  }

  async function handleUpload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const { url } = await api.uploadImage(file);
      setImageUrl(url);
    } catch (e) {
      setError(e instanceof ApiError ? e.fullMessage : 'Не удалось загрузить изображение');
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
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
      tags: tagsInput.split(',').map((t) => t.trim()).filter(Boolean),
    };

    try {
      const saved = isEdit
        ? await api.updateRecipe(id!, payload)
        : await api.createRecipe(payload);
      navigate(`/recipes/${saved.id}`, { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.fullMessage : 'Не удалось сохранить рецепт');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <Spinner />;

  return (
    <section className="form-page">
      <h1>{isEdit ? 'Редактирование рецепта' : 'Новый рецепт'}</h1>

      <form className="form" onSubmit={handleSubmit}>
        {error && <ErrorBox message={error} />}

        <div className="field">
          <label htmlFor="title">Название *</label>
          <input
            id="title"
            required
            minLength={3}
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Например: Крем-суп из тыквы"
          />
        </div>

        <div className="field">
          <label htmlFor="description">Описание *</label>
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

        <div className="row row--wrap">
          <div className="field">
            <label htmlFor="minutes">Время, мин *</label>
            <input
              id="minutes"
              type="number"
              min={1}
              max={1440}
              required
              value={cookingMinutes}
              onChange={(e) => setCookingMinutes(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label htmlFor="servings">Порций *</label>
            <input
              id="servings"
              type="number"
              min={1}
              max={50}
              required
              value={servings}
              onChange={(e) => setServings(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label htmlFor="difficulty">Сложность</label>
            <select
              id="difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
            >
              <option value="EASY">Легко</option>
              <option value="MEDIUM">Средне</option>
              <option value="HARD">Сложно</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="category">Категория</label>
            <select
              id="category"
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
          </div>
        </div>

        {addingCategory && (
          <div className="field new-category">
            <label htmlFor="new-category">Новая категория</label>
            <div className="row">
              <input
                id="new-category"
                autoFocus
                maxLength={60}
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void createCategory();
                  } else if (e.key === 'Escape') {
                    closeNewCategory();
                  }
                }}
                placeholder="Например: Выпечка"
              />
              <button
                type="button"
                className="btn btn--primary"
                disabled={creatingCategory}
                onClick={() => void createCategory()}
              >
                {creatingCategory ? 'Создаём…' : 'Создать'}
              </button>
              <button type="button" className="btn btn--ghost" onClick={closeNewCategory}>
                Отмена
              </button>
            </div>
            {categoryError && <small className="field__error">{categoryError}</small>}
          </div>
        )}

        <div className="field">
          <label htmlFor="image">Фото блюда</label>
          <input
            id="image"
            type="file"
            accept="image/*"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleUpload(file);
            }}
          />
          {uploading && <small className="muted">Загружаем…</small>}
          {imageUrl && (
            <div className="preview">
              <img src={imageUrl} alt="Предпросмотр" />
              <button type="button" className="btn btn--ghost" onClick={() => setImageUrl('')}>
                Убрать
              </button>
            </div>
          )}
        </div>

        <fieldset className="fieldset">
          <legend>Ингредиенты *</legend>
          {ingredients.map((row, index) => (
            <div className="row row--ingredient" key={index}>
              <input
                aria-label={`Ингредиент ${index + 1}`}
                placeholder="Название"
                value={row.name}
                onChange={(e) => updateIngredient(index, { name: e.target.value })}
              />
              <input
                aria-label={`Количество ${index + 1}`}
                placeholder="Кол-во"
                value={row.amount}
                onChange={(e) => updateIngredient(index, { amount: e.target.value })}
              />
              <input
                aria-label={`Единица ${index + 1}`}
                placeholder="Ед."
                value={row.unit}
                onChange={(e) => updateIngredient(index, { unit: e.target.value })}
              />
              <button
                type="button"
                className="btn btn--icon"
                title="Удалить ингредиент"
                disabled={ingredients.length === 1}
                onClick={() => setIngredients((prev) => prev.filter((_, i) => i !== index))}
              >
                <Icon name="x" size={18} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setIngredients((prev) => [...prev, { ...EMPTY_INGREDIENT }])}
          >
            + Добавить ингредиент
          </button>
        </fieldset>

        <fieldset className="fieldset">
          <legend>Шаги приготовления *</legend>
          {steps.map((step, index) => (
            <div className="row row--step" key={index}>
              <span className="step-number">{index + 1}</span>
              <textarea
                aria-label={`Шаг ${index + 1}`}
                rows={2}
                placeholder="Опишите действие"
                value={step}
                onChange={(e) =>
                  setSteps((prev) => prev.map((s, i) => (i === index ? e.target.value : s)))
                }
              />
              <button
                type="button"
                className="btn btn--icon"
                title="Удалить шаг"
                disabled={steps.length === 1}
                onClick={() => setSteps((prev) => prev.filter((_, i) => i !== index))}
              >
                <Icon name="x" size={18} />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => setSteps((prev) => [...prev, ''])}
          >
            + Добавить шаг
          </button>
        </fieldset>

        <div className="field">
          <label htmlFor="tags">Теги</label>
          <input
            id="tags"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="быстро, вегетарианское"
          />
          <small className="muted">Через запятую, максимум 10</small>
        </div>

        <div className="row">
          <button type="submit" className="btn btn--primary" disabled={saving || uploading}>
            {saving ? 'Сохраняем…' : isEdit ? 'Сохранить изменения' : 'Опубликовать рецепт'}
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => navigate(-1)}>
            Отмена
          </button>
        </div>
      </form>
    </section>
  );
}
