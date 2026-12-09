import { useCallback, useEffect, useRef, useState } from 'react';
import { clearCook, loadCook, MAX_SERVINGS, MIN_SERVINGS, saveCook } from '../lib/cookStorage';

export type ResumeKind = 'step' | 'saved';

interface CookState {
  servings: number;
  step: number;
  checked: number[];
  cooking: boolean;
  resume: ResumeKind | null;
  flash: number;
}

interface Params {
  recipeId: string;
  baseServings: number;
  stepCount: number;
  ingredientCount: number;
}

function initialState({ recipeId, baseServings, stepCount, ingredientCount }: Params): CookState {
  const stored = loadCook(recipeId, stepCount, ingredientCount);
  if (!stored) {
    return { servings: baseServings, step: 0, checked: [], cooking: false, resume: null, flash: 0 };
  }
  const servings = stored.servings > 0 ? stored.servings : baseServings;
  const finished = stored.done || stored.step >= stepCount;
  let resume: ResumeKind | null = null;
  if (!finished) {
    if (stored.step > 0) resume = 'step';
    else if (servings !== baseServings || stored.checked.length > 0) resume = 'saved';
  }
  return {
    servings,
    step: stored.step,
    checked: stored.checked,
    cooking: !finished && stored.step > 0,
    resume,
    flash: 0,
  };
}

function settle(state: CookState, baseServings: number): CookState {
  if (state.resume !== 'saved') return state;
  const pristine = state.servings === baseServings && state.step === 0 && state.checked.length === 0;
  return pristine ? { ...state, resume: null } : state;
}

export function useCookSession(params: Params) {
  const { recipeId, baseServings, stepCount } = params;
  const [state, setState] = useState<CookState>(() => initialState(params));
  const dirty = useRef(false);

  useEffect(() => {
    if (!dirty.current) return;
    const pristine = state.servings === baseServings && state.step === 0 && state.checked.length === 0;
    if (pristine) {
      clearCook(recipeId);
      return;
    }
    const done = state.step >= stepCount;
    saveCook(recipeId, {
      servings: state.servings,
      step: done ? Math.max(0, stepCount - 1) : state.step,
      done,
      checked: state.checked,
    });
  }, [state, recipeId, baseServings, stepCount]);

  const setServings = useCallback((value: number) => {
    const next = Math.min(MAX_SERVINGS, Math.max(MIN_SERVINGS, Math.round(value)));
    dirty.current = true;
    setState((prev) =>
      prev.servings === next ? prev : settle({ ...prev, servings: next, flash: prev.flash + 1 }, baseServings),
    );
  }, [baseServings]);

  const toggleChecked = useCallback((index: number) => {
    dirty.current = true;
    setState((prev) =>
      settle(
        {
          ...prev,
          checked: prev.checked.includes(index)
            ? prev.checked.filter((n) => n !== index)
            : [...prev.checked, index].sort((a, b) => a - b),
        },
        baseServings,
      ),
    );
  }, [baseServings]);

  const goToStep = useCallback(
    (index: number) => {
      dirty.current = true;
      setState((prev) => ({
        ...prev,
        step: Math.min(stepCount, Math.max(0, index)),
        cooking: index < stepCount,
        resume: null,
      }));
    },
    [stepCount],
  );

  const dismissResume = useCallback(() => {
    setState((prev) => (prev.resume ? { ...prev, resume: null } : prev));
  }, []);

  const reset = useCallback(() => {
    dirty.current = false;
    clearCook(recipeId);
    setState({ servings: baseServings, step: 0, checked: [], cooking: false, resume: null, flash: 0 });
  }, [recipeId, baseServings]);

  return {
    servings: state.servings,
    step: state.step,
    checked: state.checked,
    cooking: state.cooking,
    resume: state.resume,
    flash: state.flash,
    setServings,
    toggleChecked,
    goToStep,
    dismissResume,
    reset,
  };
}
