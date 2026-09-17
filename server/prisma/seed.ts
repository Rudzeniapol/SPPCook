import bcrypt from 'bcryptjs';
import { PrismaClient, type Difficulty } from '@prisma/client';
import { slugify } from '../src/lib/slug.js';

const prisma = new PrismaClient();

const CATEGORIES = ['Завтраки', 'Супы', 'Основные блюда', 'Салаты', 'Выпечка', 'Десерты', 'Напитки'];

interface SeedRecipe {
  title: string;
  description: string;
  cookingMinutes: number;
  servings: number;
  difficulty: Difficulty;
  category: string;
  tags: string[];
  ingredients: [string, string, string][];
  steps: string[];
}

const RECIPES: SeedRecipe[] = [
  {
    title: 'Классические сырники',
    description:
      'Нежные творожные сырники с золотистой корочкой. Идеальный завтрак выходного дня, который готовится из пяти базовых ингредиентов.',
    cookingMinutes: 25,
    servings: 4,
    difficulty: 'EASY',
    category: 'Завтраки',
    tags: ['быстро', 'вегетарианское', 'творог'],
    ingredients: [
      ['Творог 9%', '500', 'г'],
      ['Яйцо куриное', '1', 'шт'],
      ['Мука пшеничная', '3', 'ст. л.'],
      ['Сахар', '2', 'ст. л.'],
      ['Соль', '1', 'щепотка'],
      ['Масло растительное', '2', 'ст. л.'],
    ],
    steps: [
      'Творог протрите через сито, чтобы убрать крупинки.',
      'Добавьте яйцо, сахар и соль, тщательно перемешайте.',
      'Всыпьте муку и замесите мягкое, слегка липкое тесто.',
      'Сформируйте шайбочки толщиной около 1,5 см, обваляйте в муке.',
      'Обжарьте на среднем огне по 3-4 минуты с каждой стороны до румяной корочки.',
    ],
  },
  {
    title: 'Борщ украинский',
    description:
      'Наваристый борщ на говяжьем бульоне со свёклой, капустой и зажаркой. Настаивается час и становится только вкуснее на следующий день.',
    cookingMinutes: 120,
    servings: 6,
    difficulty: 'MEDIUM',
    category: 'Супы',
    tags: ['классика', 'обед'],
    ingredients: [
      ['Говядина на кости', '600', 'г'],
      ['Свёкла', '2', 'шт'],
      ['Капуста белокочанная', '300', 'г'],
      ['Картофель', '4', 'шт'],
      ['Морковь', '1', 'шт'],
      ['Лук репчатый', '1', 'шт'],
      ['Томатная паста', '2', 'ст. л.'],
      ['Чеснок', '3', 'зубчика'],
      ['Уксус 9%', '1', 'ч. л.'],
    ],
    steps: [
      'Сварите бульон из говядины: 1,5 часа на медленном огне, снимая пену.',
      'Свёклу натрите и потушите с томатной пастой и уксусом 15 минут.',
      'Лук и морковь обжарьте до мягкости.',
      'В бульон добавьте картофель, через 10 минут — капусту.',
      'Введите свёклу и зажарку, варите ещё 10 минут.',
      'Добавьте давленый чеснок, снимите с огня и дайте настояться 30 минут.',
    ],
  },
  {
    title: 'Паста карбонара',
    description:
      'Настоящая карбонара без сливок: только яйца, пекорино, гуанчале и чёрный перец. Секрет — в температуре при соединении соуса с пастой.',
    cookingMinutes: 20,
    servings: 2,
    difficulty: 'MEDIUM',
    category: 'Основные блюда',
    tags: ['италия', 'быстро', 'паста'],
    ingredients: [
      ['Спагетти', '200', 'г'],
      ['Гуанчале', '100', 'г'],
      ['Желток яичный', '3', 'шт'],
      ['Пекорино романо', '50', 'г'],
      ['Перец чёрный молотый', '1', 'ч. л.'],
    ],
    steps: [
      'Отварите спагетти в подсоленной воде до состояния аль денте.',
      'Гуанчале нарежьте брусочками и вытопите на сухой сковороде до хруста.',
      'Желтки взбейте с тёртым пекорино и свежемолотым перцем.',
      'Снимите сковороду с огня, добавьте пасту и пару ложек воды от варки.',
      'Влейте яичную смесь и быстро перемешайте — соус должен стать кремовым, но не свернуться.',
    ],
  },
  {
    title: 'Салат «Цезарь» с курицей',
    description:
      'Хрустящий романо, обжаренная куриная грудка, домашние гренки и соус на основе анчоусов и пармезана.',
    cookingMinutes: 35,
    servings: 3,
    difficulty: 'EASY',
    category: 'Салаты',
    tags: ['курица', 'ужин'],
    ingredients: [
      ['Куриное филе', '300', 'г'],
      ['Салат романо', '1', 'кочан'],
      ['Багет', '150', 'г'],
      ['Пармезан', '60', 'г'],
      ['Анчоусы', '4', 'филе'],
      ['Чеснок', '2', 'зубчика'],
      ['Желток яичный', '1', 'шт'],
      ['Масло оливковое', '80', 'мл'],
    ],
    steps: [
      'Багет нарежьте кубиком и подсушите в духовке при 180 °C 10 минут.',
      'Куриное филе обжарьте на гриль-сковороде по 5 минут с каждой стороны.',
      'Для соуса пробейте блендером желток, анчоусы, чеснок и оливковое масло.',
      'Салат порвите руками, смешайте с соусом.',
      'Выложите курицу, гренки и стружку пармезана.',
    ],
  },
  {
    title: 'Шарлотка с яблоками',
    description:
      'Самый простой яблочный пирог: три яйца, стакан сахара, стакан муки и много яблок. Получается всегда.',
    cookingMinutes: 55,
    servings: 8,
    difficulty: 'EASY',
    category: 'Выпечка',
    tags: ['вегетарианское', 'яблоки', 'пирог'],
    ingredients: [
      ['Яблоко', '4', 'шт'],
      ['Яйцо куриное', '3', 'шт'],
      ['Сахар', '200', 'г'],
      ['Мука пшеничная', '160', 'г'],
      ['Разрыхлитель', '1', 'ч. л.'],
      ['Корица молотая', '0.5', 'ч. л.'],
    ],
    steps: [
      'Яйца взбейте с сахаром до плотной светлой пены (около 7 минут).',
      'Аккуратно вмешайте муку с разрыхлителем движениями снизу вверх.',
      'Яблоки нарежьте дольками, выложите в форму, присыпьте корицей.',
      'Залейте тестом и выпекайте при 180 °C 40-45 минут.',
      'Проверьте готовность зубочисткой и дайте остыть в форме.',
    ],
  },
  {
    title: 'Тирамису',
    description:
      'Классический итальянский десерт из маскарпоне, савоярди и эспрессо. Требует выдержки в холодильнике не менее 6 часов.',
    cookingMinutes: 40,
    servings: 6,
    difficulty: 'HARD',
    category: 'Десерты',
    tags: ['италия', 'кофе', 'без выпечки'],
    ingredients: [
      ['Маскарпоне', '500', 'г'],
      ['Савоярди', '200', 'г'],
      ['Яйцо куриное', '4', 'шт'],
      ['Сахар', '100', 'г'],
      ['Эспрессо', '300', 'мл'],
      ['Какао-порошок', '2', 'ст. л.'],
      ['Марсала', '30', 'мл'],
    ],
    steps: [
      'Желтки разотрите с сахаром на водяной бане до 70 °C, охладите.',
      'Вмешайте маскарпоне до однородности.',
      'Белки взбейте до устойчивых пиков и аккуратно соедините с кремом.',
      'Савоярди на секунду окуните в кофе с марсалой.',
      'Выложите слоями печенье и крем, повторите дважды.',
      'Уберите в холодильник минимум на 6 часов, перед подачей присыпьте какао.',
    ],
  },
  {
    title: 'Овсяная каша с бананом и арахисовой пастой',
    description:
      'Сытный завтрак за десять минут: овсянка на молоке с бананом, арахисовой пастой и щепоткой соли.',
    cookingMinutes: 10,
    servings: 1,
    difficulty: 'EASY',
    category: 'Завтраки',
    tags: ['быстро', 'вегетарианское', 'пп'],
    ingredients: [
      ['Овсяные хлопья', '60', 'г'],
      ['Молоко', '200', 'мл'],
      ['Банан', '1', 'шт'],
      ['Арахисовая паста', '1', 'ст. л.'],
      ['Соль', '1', 'щепотка'],
    ],
    steps: [
      'Доведите молоко до кипения, всыпьте хлопья и щепотку соли.',
      'Варите 5 минут на слабом огне, помешивая.',
      'Снимите с огня, дайте настояться 2 минуты под крышкой.',
      'Выложите в тарелку, добавьте нарезанный банан и арахисовую пасту.',
    ],
  },
  {
    title: 'Лимонад с мятой и имбирём',
    description:
      'Освежающий домашний лимонад без лишнего сахара. Готовится на основе имбирного сиропа и настаивается пару часов.',
    cookingMinutes: 15,
    servings: 4,
    difficulty: 'EASY',
    category: 'Напитки',
    tags: ['лето', 'быстро', 'без алкоголя'],
    ingredients: [
      ['Лимон', '3', 'шт'],
      ['Имбирь свежий', '30', 'г'],
      ['Мята свежая', '1', 'пучок'],
      ['Сахар', '80', 'г'],
      ['Вода газированная', '1', 'л'],
    ],
    steps: [
      'Сварите сироп из сахара, 100 мл воды и тёртого имбиря, остудите.',
      'Выжмите сок лимонов, мяту слегка разомните.',
      'Смешайте сироп, сок и мяту, залейте газированной водой.',
      'Дайте настояться 2 часа в холодильнике и подавайте со льдом.',
    ],
  },
];

async function main() {
  console.log('Очистка базы...');
  await prisma.review.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.step.deleteMany();
  await prisma.recipeIngredient.deleteMany();
  await prisma.recipe.deleteMany();
  await prisma.tag.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  console.log('Создание пользователей...');
  const passwordHash = await bcrypt.hash('password123', 10);
  const [anna, boris, clara] = await Promise.all([
    prisma.user.create({ data: { email: 'anna@example.com', name: 'Анна Ковалёва', passwordHash } }),
    prisma.user.create({ data: { email: 'boris@example.com', name: 'Борис Лапин', passwordHash } }),
    prisma.user.create({ data: { email: 'clara@example.com', name: 'Клара Зимина', passwordHash } }),
  ]);
  const authors = [anna!, boris!];

  console.log('Создание категорий...');
  const categories = new Map<string, string>();
  for (const name of CATEGORIES) {
    const category = await prisma.category.create({ data: { name, slug: slugify(name) } });
    categories.set(name, category.id);
  }

  console.log('Создание рецептов...');
  const createdIds: string[] = [];
  for (const [index, recipe] of RECIPES.entries()) {
    const tagIds: { id: string }[] = [];
    for (const tagName of recipe.tags) {
      const tag = await prisma.tag.upsert({
        where: { slug: slugify(tagName) },
        update: {},
        create: { name: tagName, slug: slugify(tagName) },
      });
      tagIds.push({ id: tag.id });
    }

    const created = await prisma.recipe.create({
      data: {
        title: recipe.title,
        description: recipe.description,
        cookingMinutes: recipe.cookingMinutes,
        servings: recipe.servings,
        difficulty: recipe.difficulty,
        categoryId: categories.get(recipe.category)!,
        authorId: authors[index % authors.length]!.id,
        ingredients: {
          create: recipe.ingredients.map(([name, amount, unit], position) => ({
            name,
            amount,
            unit,
            position,
          })),
        },
        steps: { create: recipe.steps.map((text, position) => ({ text, position })) },
        tags: { connect: tagIds },
      },
    });
    createdIds.push(created.id);
  }

  console.log('Создание отзывов и избранного...');
  const reviewPlan: { recipeIndex: number; userId: string; rating: number; comment: string }[] = [
    { recipeIndex: 0, userId: clara!.id, rating: 5, comment: 'Сырники получились идеальные, не разваливаются.' },
    { recipeIndex: 0, userId: boris!.id, rating: 4, comment: 'Добавил бы чуть меньше сахара.' },
    { recipeIndex: 1, userId: clara!.id, rating: 5, comment: 'Наваристый, настоящий борщ.' },
    { recipeIndex: 2, userId: anna!.id, rating: 5, comment: 'Наконец-то карбонара без сливок!' },
    { recipeIndex: 2, userId: clara!.id, rating: 4, comment: 'Соус свернулся с первого раза, но со второго вышло.' },
    { recipeIndex: 4, userId: boris!.id, rating: 4, comment: 'Простая и надёжная шарлотка.' },
    { recipeIndex: 5, userId: clara!.id, rating: 3, comment: 'Вкусно, но возни много.' },
    { recipeIndex: 6, userId: clara!.id, rating: 5, comment: 'Мой ежедневный завтрак.' },
  ];

  for (const plan of reviewPlan) {
    await prisma.review.create({
      data: {
        recipeId: createdIds[plan.recipeIndex]!,
        userId: plan.userId,
        rating: plan.rating,
        comment: plan.comment,
      },
    });
  }

  // Пересчёт денормализованного рейтинга
  for (const recipeId of createdIds) {
    const aggregate = await prisma.review.aggregate({
      where: { recipeId },
      _avg: { rating: true },
      _count: { rating: true },
    });
    await prisma.recipe.update({
      where: { id: recipeId },
      data: {
        ratingAvg: aggregate._count.rating > 0 ? Number((aggregate._avg.rating ?? 0).toFixed(2)) : 0,
        ratingCount: aggregate._count.rating,
      },
    });
  }

  const favoritePlan: [string, number[]][] = [
    [clara!.id, [0, 2, 4]],
    [anna!.id, [1, 5]],
    [boris!.id, [0, 6, 7]],
  ];
  for (const [userId, indexes] of favoritePlan) {
    for (const index of indexes) {
      await prisma.favorite.create({ data: { userId, recipeId: createdIds[index]! } });
    }
  }

  console.log(`Готово: ${RECIPES.length} рецептов, 3 пользователя, ${reviewPlan.length} отзывов.`);
  console.log('Тестовый вход: anna@example.com / password123');
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
