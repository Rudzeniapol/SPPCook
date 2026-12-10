import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import type { RecipeListItem } from '../api/types';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { EmptyState, ErrorBox } from './Common';
import { Dial } from './Dial';
import { RecipeCard } from './RecipeCard';

interface Props {
  items: RecipeListItem[] | undefined;
  loading: boolean;
  error: string | null;
  canFavorite: boolean;
  onToggleFavorite: (recipe: RecipeListItem) => void;
  emptyTitle: string;
  emptyHint?: string;
  busy?: boolean;
  onRetry?: () => void;
}

const INTRO_MS = 2200;

function SkeletonCard({ index }: { index: number }) {
  return (
    <div className="card card--sk card--rise" style={{ '--i': index } as CSSProperties} aria-hidden="true">
      <Dial minutes={0} empty />
      <div className="card__main">
        <span className="sk" style={{ width: '40%', height: 'var(--t-xs)' }} />
        <span className="sk" style={{ width: '80%', height: 'var(--t-l)', marginTop: 'var(--s2)' }} />
        <span className="sk" style={{ width: '60%', height: 'var(--t-s)', marginTop: 'var(--s2)' }} />
      </div>
      <div className="card__foot">
        <span className="sk" style={{ width: '30%', height: 'var(--t-xs)' }} />
      </div>
    </div>
  );
}

export function RecipeGrid({
  items,
  loading,
  error,
  canFavorite,
  onToggleFavorite,
  emptyTitle,
  emptyHint,
  busy,
  onRetry,
}: Props) {
  const phone = useMediaQuery('(max-width: 900px)');
  const [intro, setIntro] = useState(true);
  const hasItems = Boolean(items && items.length > 0);

  useEffect(() => {
    if (!hasItems) return;
    const timer = window.setTimeout(() => setIntro(false), INTRO_MS);
    return () => window.clearTimeout(timer);
  }, [hasItems]);

  if (loading && !items) {
    return (
      <div className="grid" aria-busy="true">
        {Array.from({ length: phone ? 3 : 6 }, (_, i) => (
          <SkeletonCard key={i} index={i} />
        ))}
      </div>
    );
  }
  if (error && !items) {
    return (
      <div className="errline">
        <ErrorBox message={error} />
        {onRetry && (
          <button type="button" className="btn" onClick={onRetry}>
            Повторить
          </button>
        )}
      </div>
    );
  }
  if (!items || items.length === 0) {
    return (
      <EmptyState title={emptyTitle}>{emptyHint && <p className="muted">{emptyHint}</p>}</EmptyState>
    );
  }

  return (
    <>
      {error && (
        <div className="errline">
          <ErrorBox message={error} />
          {onRetry && (
            <button type="button" className="btn" onClick={onRetry}>
              Повторить
            </button>
          )}
        </div>
      )}
      <div className="grid" aria-busy={busy || undefined}>
        {items.map((recipe, i) => (
          <RecipeCard
            key={recipe.id}
            recipe={recipe}
            canFavorite={canFavorite}
            onToggleFavorite={onToggleFavorite}
            index={intro ? i : undefined}
          />
        ))}
      </div>
    </>
  );
}
