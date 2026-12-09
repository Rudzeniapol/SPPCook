import type {
  AuthUser,
  CategoryRef,
  CategoryWithCount,
  NotificationList,
  Paginated,
  Profile,
  Recipe,
  RecipeListItem,
  RecipeNutrition,
  RecipePayload,
  Review,
  SearchParams,
  TagWithCount,
} from './types';

const TOKEN_KEY = 'recipehub.token';

export const UNAUTHORIZED_EVENT = 'recipehub:unauthorized';

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: { path: string; message: string }[],
  ) {
    super(message);
    this.name = 'ApiError';
  }

  get fullMessage(): string {
    if (!this.details?.length) return this.message;
    return `${this.message}: ${this.details.map((d) => d.message).join('; ')}`;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const token = getToken();
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`/api${path}`, { ...init, headers });

  if (response.status === 401 && token) {
    setToken(null);
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }

  if (response.status === 204) return undefined as T;

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.message ?? `Ошибка запроса (${response.status})`,
      payload?.details,
    );
  }
  return payload as T;
}

function toQueryString(params: SearchParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length > 0) search.set(key, value.join(','));
    } else {
      search.set(key, String(value));
    }
  }
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  register: (body: { email: string; name: string; password: string }) =>
    request<{ user: AuthUser; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    request<{ user: AuthUser; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  me: () => request<Profile>('/auth/me'),

  categories: () => request<CategoryWithCount[]>('/categories'),
  createCategory: (name: string) =>
    request<CategoryRef>('/categories', { method: 'POST', body: JSON.stringify({ name }) }),
  tags: () => request<TagWithCount[]>('/tags'),

  searchRecipes: (params: SearchParams) =>
    request<Paginated<RecipeListItem>>(`/recipes${toQueryString(params)}`),

  getRecipe: (id: string) => request<Recipe>(`/recipes/${id}`),

  createRecipe: (body: RecipePayload) =>
    request<Recipe>('/recipes', { method: 'POST', body: JSON.stringify(body) }),

  updateRecipe: (id: string, body: RecipePayload) =>
    request<Recipe>(`/recipes/${id}`, { method: 'PUT', body: JSON.stringify(body) }),

  deleteRecipe: (id: string) => request<void>(`/recipes/${id}`, { method: 'DELETE' }),

  favorites: (params: SearchParams) =>
    request<Paginated<RecipeListItem>>(`/favorites${toQueryString(params)}`),

  addFavorite: (id: string) =>
    request<{ isFavorite: boolean; favoritesCount: number }>(`/favorites/${id}`, {
      method: 'POST',
    }),

  removeFavorite: (id: string) =>
    request<{ isFavorite: boolean; favoritesCount: number }>(`/favorites/${id}`, {
      method: 'DELETE',
    }),

  reviews: (recipeId: string) => request<Review[]>(`/recipes/${recipeId}/reviews`),

  upsertReview: (recipeId: string, body: { rating: number; comment?: string }) =>
    request<{ review: Review; rating: { ratingAvg: number; ratingCount: number } }>(
      `/recipes/${recipeId}/reviews`,
      { method: 'PUT', body: JSON.stringify(body) },
    ),

  deleteReview: (recipeId: string) =>
    request<{ rating: { ratingAvg: number; ratingCount: number } }>(
      `/recipes/${recipeId}/reviews`,
      { method: 'DELETE' },
    ),

  notifications: (limit = 30) => request<NotificationList>(`/notifications?limit=${limit}`),

  readNotification: (id: string) =>
    request<{ unreadCount: number }>(`/notifications/${id}/read`, { method: 'POST' }),

  readAllNotifications: () =>
    request<{ unreadCount: number }>('/notifications/read-all', { method: 'POST' }),

  deleteNotification: (id: string) =>
    request<{ unreadCount: number }>(`/notifications/${id}`, { method: 'DELETE' }),

  nutrition: (recipeId: string) => request<RecipeNutrition>(`/recipes/${recipeId}/nutrition`),

  uploadImage: (file: File) => {
    const form = new FormData();
    form.append('image', file);
    return request<{ url: string }>('/uploads/image', { method: 'POST', body: form });
  },
};
