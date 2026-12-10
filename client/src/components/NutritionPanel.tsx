import { useEffect, useState } from 'react';
import { api, ApiError } from '../api/client';
import type { RecipeNutrition } from '../api/types';
import { formatNumber } from '../lib/amount';
import { plural } from './Common';
import { Icon } from './Icon';

const MACROS = [
  { key: 'kcal', label: 'калорийность', unit: 'ккал' },
  { key: 'protein', label: 'белки', unit: 'г' },
  { key: 'fat', label: 'жиры', unit: 'г' },
  { key: 'carbs', label: 'углеводы', unit: 'г' },
] as const;

function energyShares(data: RecipeNutrition) {
  const protein = data.perServing.protein * 4;
  const fat = data.perServing.fat * 9;
  const carbs = data.perServing.carbs * 4;
  const sum = protein + fat + carbs;
  if (sum <= 0) return null;
  const p = Math.round((protein / sum) * 100);
  const f = Math.round((fat / sum) * 100);
  return {
    bars: [protein / sum, fat / sum, carbs / sum].map((share) => share * 100),
    p,
    f,
    c: Math.max(0, 100 - p - f),
  };
}

function Source() {
  return (
    <a className="nutrition__src" href="https://world.openfoodfacts.org" target="_blank" rel="noreferrer">
      Open Food Facts
    </a>
  );
}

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

  const ready = data && !loading && !error;
  const matched = ready ? data.coverage.matched : 0;
  const shares = ready && matched > 0 ? energyShares(data) : null;

  return (
    <section className="nutrition" aria-labelledby="nutrition-title">
      <div className="nutrition__side">
        <h2 className="h2" id="nutrition-title">
          Пищевая ценность
        </h2>
        {ready && matched > 0 && (
          <p className="nutrition__note muted">
            {data.servings === 1 ? 'Рецепт на одну порцию.' : `На одну порцию из ${data.servings}.`} Всего на
            рецепт {Math.round(data.total.kcal).toLocaleString('ru-RU')} ккал. Сопоставлено {matched} из{' '}
            {data.coverage.total}{' '}
            {plural(data.coverage.total, 'ингредиента', 'ингредиентов', 'ингредиентов')}, расчёт приблизительный
            — по данным <Source />
          </p>
        )}
        {ready && matched === 0 && (
          <p className="nutrition__note nutrition__note--line muted">
            {data.warning && <Icon name="alert" size={16} />}
            <span>{data.warning ?? 'Не удалось сопоставить ингредиенты с данными'} </span>
            <Source />
          </p>
        )}
      </div>

      <div className="nutrition__main">
        {loading && <p className="nutrition__state muted is-loading">Запрашиваем данные о продуктах…</p>}
        {error && <p className="nutrition__state muted">{error}</p>}

        {ready && matched > 0 && (
          <>
            {data.warning && (
              <p className="nutrition__warn muted">
                <Icon name="alert" size={16} />
                <span>{data.warning}</span>
              </p>
            )}

            <div className="macros">
              {MACROS.map(({ key, label, unit }) => (
                <div key={key} className={key === 'kcal' ? 'macros__cell is-kcal' : 'macros__cell'}>
                  <b className="macros__n num">{formatNumber(data.perServing[key])}</b>
                  <small className="macros__u">{unit}</small>
                  <span className="macros__label">{label}</span>
                </div>
              ))}
            </div>

            {shares && (
              <>
                <div className="split" aria-hidden="true">
                  <i className="split__p" style={{ width: `${shares.bars[0]}%` }} />
                  <i className="split__f" style={{ width: `${shares.bars[1]}%` }} />
                  <i className="split__c" style={{ width: `${shares.bars[2]}%` }} />
                </div>
                <div className="split-key">
                  <span>белки {shares.p}%</span>
                  <span>жиры {shares.f}%</span>
                  <span>углеводы {shares.c}% энергии</span>
                </div>
              </>
            )}

            <button
              type="button"
              className="btn btn--text nutrition__toggle"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
              aria-controls="nutrition-table"
            >
              {expanded ? 'Скрыть разбор по ингредиентам' : 'Показать разбор по ингредиентам'}
              <Icon name="chevron-down" size={16} className="nutrition__chev" />
            </button>

            {expanded && (
              <div className="nutrition__scroll" id="nutrition-table">
                <table className="nutrition__table">
                  <thead>
                    <tr>
                      <th scope="col">Ингредиент</th>
                      <th scope="col" className="num">
                        Масса
                      </th>
                      <th scope="col" className="num">
                        Ккал
                      </th>
                      <th scope="col">Сопоставлен с</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.ingredients.map((item, index) => (
                      <tr key={`${item.name}-${index}`} className={item.matched ? undefined : 'is-muted'}>
                        <th scope="row">{item.name}</th>
                        <td className="num">{item.grams === null ? '—' : `${formatNumber(item.grams)} г`}</td>
                        <td className="num">{item.matched ? formatNumber(item.kcal) : '—'}</td>
                        <td>{item.product ?? item.reason ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
