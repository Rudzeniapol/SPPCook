import { NotFoundView } from '../components/NotFoundView';

export function NotFoundPage() {
  return (
    <NotFoundView
      title="Страница не найдена"
      text="Возможно, ссылка устарела или рецепт удалён."
      centre={<span className="notfound__num num">404</span>}
    />
  );
}
