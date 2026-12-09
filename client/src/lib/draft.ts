import type { Difficulty } from '../api/types';

export interface DraftIngredient {
  name: string;
  amount: string;
  unit: string;
}

export interface DraftData {
  title: string;
  description: string;
  cookingMinutes: number;
  servings: number;
  difficulty: Difficulty;
  categoryId: string;
  imageUrl: string;
  ingredients: DraftIngredient[];
  steps: string[];
  tags: string[];
}

export interface Draft extends DraftData {
  v: 1;
  savedAt: number;
}

export const DRAFT_MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

export const BLANK_DRAFT: DraftData = {
  title: '',
  description: '',
  cookingMinutes: 30,
  servings: 2,
  difficulty: 'EASY',
  categoryId: '',
  imageUrl: '',
  ingredients: [{ name: '', amount: '', unit: '' }],
  steps: [''],
  tags: [],
};

const keyFor = (userId: string) => `rh-draft:new:${userId}`;

export function buildDraftData(data: DraftData): DraftData {
  return {
    title: data.title,
    description: data.description,
    cookingMinutes: data.cookingMinutes,
    servings: data.servings,
    difficulty: data.difficulty,
    categoryId: data.categoryId,
    imageUrl: data.imageUrl,
    ingredients: data.ingredients.map((i) => ({ name: i.name, amount: i.amount, unit: i.unit })),
    steps: [...data.steps],
    tags: [...data.tags],
  };
}

export function isBlankDraft(data: DraftData): boolean {
  return (
    data.title === '' &&
    data.description === '' &&
    data.cookingMinutes === BLANK_DRAFT.cookingMinutes &&
    data.servings === BLANK_DRAFT.servings &&
    data.difficulty === BLANK_DRAFT.difficulty &&
    data.categoryId === '' &&
    data.imageUrl === '' &&
    data.ingredients.every((i) => !i.name && !i.amount && !i.unit) &&
    data.steps.every((s) => s === '') &&
    data.tags.length === 0
  );
}

const isStrings = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((s) => typeof s === 'string');

function parseDraft(raw: string): Draft | null {
  const data: unknown = JSON.parse(raw);
  if (typeof data !== 'object' || data === null) return null;
  const e = data as Record<string, unknown>;
  if (e.v !== 1) return null;
  if (typeof e.savedAt !== 'number' || !Number.isFinite(e.savedAt)) return null;
  if (typeof e.title !== 'string' || typeof e.description !== 'string') return null;
  if (typeof e.cookingMinutes !== 'number' || typeof e.servings !== 'number') return null;
  if (e.difficulty !== 'EASY' && e.difficulty !== 'MEDIUM' && e.difficulty !== 'HARD') return null;
  if (typeof e.categoryId !== 'string' || typeof e.imageUrl !== 'string') return null;
  if (!isStrings(e.steps) || !isStrings(e.tags)) return null;
  if (!Array.isArray(e.ingredients)) return null;
  const ingredients: DraftIngredient[] = [];
  for (const item of e.ingredients) {
    if (typeof item !== 'object' || item === null) return null;
    const row = item as Record<string, unknown>;
    if (typeof row.name !== 'string' || typeof row.amount !== 'string' || typeof row.unit !== 'string') {
      return null;
    }
    ingredients.push({ name: row.name, amount: row.amount, unit: row.unit });
  }
  return {
    v: 1,
    savedAt: e.savedAt,
    title: e.title,
    description: e.description,
    cookingMinutes: e.cookingMinutes,
    servings: e.servings,
    difficulty: e.difficulty,
    categoryId: e.categoryId,
    imageUrl: e.imageUrl,
    ingredients,
    steps: e.steps,
    tags: e.tags,
  };
}

export function clearDraft(userId: string): void {
  try {
    window.localStorage.removeItem(keyFor(userId));
  } catch {
    return;
  }
}

export function readDraft(userId: string): Draft | null {
  try {
    const raw = window.localStorage.getItem(keyFor(userId));
    if (!raw) return null;
    const draft = parseDraft(raw);
    if (!draft || Date.now() - draft.savedAt >= DRAFT_MAX_AGE_MS) {
      clearDraft(userId);
      return null;
    }
    if (isBlankDraft(draft)) {
      clearDraft(userId);
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

export function writeDraft(userId: string, data: DraftData): boolean {
  try {
    const draft: Draft = { v: 1, savedAt: Date.now(), ...buildDraftData(data) };
    window.localStorage.setItem(keyFor(userId), JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function formatDraftDate(savedAt: number): string {
  try {
    const date = new Date(savedAt);
    const day = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
    const time = date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    return `${day}, ${time}`;
  } catch {
    return '';
  }
}
