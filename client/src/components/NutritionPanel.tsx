import { useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { Macros, RecipeNutrition } from '../api/types';

const MACROS: { key: keyof Macros; label: string; unit: string }[] = [
  { key: 'kcal', label: 'Калорийность', unit: 'ккал' },
  { key: 'protein', label: 'Белки', unit: 'г' },
  { key: 'fat', label: 'Жиры', unit: 'г' },
  { key: 'carbs', label: 'Углеводы', unit: 'г' },
];

/**
 * Пищевая ценность рецепта по данным Open Food Facts.
 *
 * Загружается отдельно от рецепта: внешний сервис может отвечать
 * медленно, и страница не должна его ждать.
 */
export function NutritionPanel({ recipeId }: { recipeId: string }) {
  const [data, setData] = useState<RecipeNutrition | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    api
      .nutrition(recipeId)
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setError(e instanceof ApiError ? e.fullMessage : 'Не удалось рассчитать пищевую ценность');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [recipeId]);

  return (
    <section className="nutrition">
      <div className="nutrition__head">
        <h2>Пищевая ценность</h2>
        <span className="muted">
          по данным <a href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">Open Food Facts</a>
        </span>
      </div>

      {loading && <p className="muted">Запрашиваем данные о продуктах…</p>}
      {error && <p className="muted">{error}</p>}

      {data && !loading && (
        <>
          {data.warning && <p className="alert alert--warning">{data.warning}</p>}

          {data.coverage.matched > 0 && (
            <>
              <div className="nutrition__grid">
                {MACROS.map(({ key, label, unit }) => (
                  <div key={key} className="nutrition__cell">
                    <strong>
                      {data.perServing[key]} {unit}
                    </strong>
                    <span>{label} на порцию</span>
                  </div>
                ))}
              </div>

              <p className="muted nutrition__note">
                Всего на рецепт: {data.total.kcal} ккал ({data.servings}{' '}
                {data.servings === 1 ? 'порция' : 'порций'}). Сопоставлено{' '}
                {data.coverage.matched} из {data.coverage.total} ингредиентов — расчёт
                приблизительный.
              </p>

              <button
                type="button"
                className="link-button"
                onClick={() => setExpanded((value) => !value)}
                aria-expanded={expanded}
              >
                {expanded ? 'Скрыть разбор по ингредиентам' : 'Показать разбор по ингредиентам'}
              </button>

              {expanded && (
                <table className="nutrition__table">
                  <thead>
                    <tr>
                      <th scope="col">Ингредиент</th>
                      <th scope="col">Масса</th>
                      <th scope="col">Ккал</th>
                      <th scope="col">Сопоставлен с</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.ingredients.map((item) => (
                      <tr key={item.name} className={item.matched ? undefined : 'is-muted'}>
                        <td>{item.name}</td>
                        <td>{item.grams === null ? '—' : `${item.grams} г`}</td>
                        <td>{item.matched ? item.kcal : '—'}</td>
                        <td className="muted">{item.product ?? item.reason ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
