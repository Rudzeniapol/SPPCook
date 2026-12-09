import { env } from '../../config/env.js';

export interface ProductNutrients {
  product: string;
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

interface CacheEntry {
  value: ProductNutrients | null;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();

export function clearCache() {
  cache.clear();
}

function readCache(key: string): CacheEntry | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt < Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return entry;
}

function toNumber(value: unknown): number {
  const parsed = typeof value === 'string' ? Number(value) : value;
  return typeof parsed === 'number' && Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

interface OffProduct {
  product_name?: string;
  nutriments?: Record<string, unknown>;
}

export class NutritionServiceError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NutritionServiceError';
  }
}

const RETRIABLE = new Set([429, 502, 503, 504]);
const RETRY_DELAYS_MS = [700, 1800];

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function pickBestMatch(products: OffProduct[], query: string): OffProduct | null {
  const scored = products
    .filter((product) => toNumber(product.nutriments?.['energy-kcal_100g']) > 0)
    .map((product) => {
      const name = (product.product_name ?? '').trim().toLowerCase();
      let score = 0;
      if (name === query) score = 3;
      else if (name.startsWith(query)) score = 2;
      else if (name.includes(query)) score = 1;
      return { product, score, length: name.length || Number.MAX_SAFE_INTEGER };
    });

  if (scored.length === 0) return null;

  scored.sort((a, b) => b.score - a.score || a.length - b.length);
  return scored[0]!.product;
}

async function fetchProducts(query: string): Promise<OffProduct[]> {
  const url = new URL('/cgi/search.pl', env.nutrition.baseUrl);
  url.searchParams.set('search_terms', query);
  url.searchParams.set('search_simple', '1');
  url.searchParams.set('action', 'process');
  url.searchParams.set('json', '1');
  url.searchParams.set('page_size', '10');
  url.searchParams.set('fields', 'product_name,nutriments');

  let lastError = '';

  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt += 1) {
    if (attempt > 0) await delay(RETRY_DELAYS_MS[attempt - 1]!);

    let response: Response;
    try {
      response = await fetch(url, {
        headers: { 'User-Agent': env.nutrition.userAgent, Accept: 'application/json' },
        signal: AbortSignal.timeout(env.nutrition.timeoutMs),
      });
    } catch (error) {
      lastError = error instanceof Error ? error.message : 'неизвестная ошибка';
      continue;
    }

    if (RETRIABLE.has(response.status)) {
      lastError = `сервис ответил ${response.status}`;
      continue;
    }
    if (!response.ok) {
      throw new NutritionServiceError(`Open Food Facts ответил ${response.status}`);
    }

    const body = (await response.json().catch(() => null)) as { products?: OffProduct[] } | null;
    return body?.products ?? [];
  }

  throw new NutritionServiceError(`Open Food Facts недоступен: ${lastError}`);
}

export async function lookupIngredient(name: string): Promise<ProductNutrients | null> {
  const key = name.trim().toLowerCase();
  if (!key) return null;

  const cached = readCache(key);
  if (cached) return cached.value;

  const found = pickBestMatch(await fetchProducts(key), key);

  const value: ProductNutrients | null = found
    ? {
        product: found.product_name?.trim() || key,
        kcal: toNumber(found.nutriments?.['energy-kcal_100g']),
        protein: toNumber(found.nutriments?.['proteins_100g']),
        fat: toNumber(found.nutriments?.['fat_100g']),
        carbs: toNumber(found.nutriments?.['carbohydrates_100g']),
      }
    : null;

  cache.set(key, { value, expiresAt: Date.now() + env.nutrition.cacheTtlMs });
  return value;
}
