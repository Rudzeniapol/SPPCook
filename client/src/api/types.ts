export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';

export interface UserRef {
  id: string;
  name: string;
}

export interface CategoryRef {
  id: string;
  name: string;
  slug: string;
}

export interface TagRef {
  id: string;
  name: string;
  slug: string;
}

export interface Ingredient {
  id: string;
  name: string;
  amount: string | null;
  unit: string | null;
  position: number;
}

export interface Step {
  id: string;
  text: string;
  position: number;
}

export interface RecipeListItem {
  id: string;
  title: string;
  description: string;
  cookingMinutes: number;
  servings: number;
  difficulty: Difficulty;
  imageUrl: string | null;
  ratingAvg: number;
  ratingCount: number;
  createdAt: string;
  author: UserRef;
  category: CategoryRef | null;
  tags: TagRef[];
  favoritesCount: number;
  reviewsCount: number;
  isFavorite: boolean;
}

export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  createdAt: string;
  user: UserRef;
}

export interface Recipe extends RecipeListItem {
  authorId: string;
  ingredients: Ingredient[];
  steps: Step[];
  isOwner: boolean;
  myReview: { id: string; rating: number; comment: string | null } | null;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  createdAt: string;
}

export interface Profile extends AuthUser {
  stats: { recipes: number; favorites: number; reviews: number };
}

export interface CategoryWithCount extends CategoryRef {
  recipesCount: number;
}

export interface TagWithCount extends TagRef {
  recipesCount: number;
}

export interface RecipePayload {
  title: string;
  description: string;
  cookingMinutes: number;
  servings: number;
  difficulty: Difficulty;
  imageUrl?: string;
  categoryId?: string;
  ingredients: { name: string; amount?: string; unit?: string }[];
  steps: string[];
  tags: string[];
}

export interface SearchParams {
  q?: string;
  categoryId?: string;
  difficulty?: Difficulty;
  maxMinutes?: number;
  minRating?: number;
  tags?: string[];
  includeIngredients?: string[];
  excludeIngredients?: string[];
  authorId?: string;
  sort?: 'newest' | 'oldest' | 'rating' | 'popular' | 'fastest';
  page?: number;
  limit?: number;
}

export type NotificationType = 'REVIEW_ADDED' | 'RECIPE_FAVORITED';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  isRead: boolean;
  createdAt: string;
  recipeId: string | null;
  actor: UserRef | null;
}

export interface NotificationList {
  items: AppNotification[];
  unreadCount: number;
}

/** Сообщения, приходящие по WebSocket. */
export type ServerEvent =
  | { type: 'connected'; unreadCount: number }
  | { type: 'notification'; payload: AppNotification }
  | { type: 'unread'; unreadCount: number };

export interface Macros {
  kcal: number;
  protein: number;
  fat: number;
  carbs: number;
}

export interface IngredientNutrition extends Macros {
  name: string;
  grams: number | null;
  matched: boolean;
  product: string | null;
  reason: string | null;
}

/** Ответ /api/recipes/:id/nutrition — данные Open Food Facts. */
export interface RecipeNutrition {
  source: string;
  available: boolean;
  warning: string | null;
  servings: number;
  total: Macros;
  perServing: Macros;
  coverage: { matched: number; total: number };
  ingredients: IngredientNutrition[];
}
