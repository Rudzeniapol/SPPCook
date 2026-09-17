import { z } from 'zod';

const csv = z
  .string()
  .trim()
  .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean))
  .pipe(z.array(z.string().min(1)));

export const ingredientSchema = z.object({
  name: z.string().trim().min(1, 'Название ингредиента обязательно').max(80),
  amount: z.string().trim().max(30).optional().or(z.literal('')),
  unit: z.string().trim().max(30).optional().or(z.literal('')),
});

export const upsertRecipeSchema = z.object({
  title: z.string().trim().min(3, 'Название минимум 3 символа').max(140),
  description: z.string().trim().min(10, 'Описание минимум 10 символов').max(2000),
  cookingMinutes: z.coerce.number().int().min(1, 'Минимум 1 минута').max(24 * 60),
  servings: z.coerce.number().int().min(1).max(50),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('EASY'),
  imageUrl: z.string().trim().max(500).optional().or(z.literal('')),
  categoryId: z.string().uuid().optional().or(z.literal('')),
  ingredients: z.array(ingredientSchema).min(1, 'Добавьте хотя бы один ингредиент').max(60),
  steps: z.array(z.string().trim().min(3, 'Шаг слишком короткий').max(1000))
    .min(1, 'Добавьте хотя бы один шаг')
    .max(40),
  tags: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
});

export const searchRecipesSchema = z.object({
  q: z.string().trim().max(120).optional(),
  categoryId: z.string().uuid().optional(),
  categorySlug: z.string().trim().max(80).optional(),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
  maxMinutes: z.coerce.number().int().min(1).max(24 * 60).optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  tags: csv.optional(),
  /** Рецепт должен содержать ВСЕ указанные ингредиенты. */
  includeIngredients: csv.optional(),
  /** Рецепт не должен содержать НИ ОДНОГО из указанных ингредиентов. */
  excludeIngredients: csv.optional(),
  authorId: z.string().uuid().optional(),
  sort: z.enum(['newest', 'oldest', 'rating', 'popular', 'fastest']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export type UpsertRecipeInput = z.infer<typeof upsertRecipeSchema>;
export type SearchRecipesInput = z.infer<typeof searchRecipesSchema>;
