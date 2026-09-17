import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="state state--empty">
      <strong>Страница не найдена</strong>
      <p className="muted">Возможно, рецепт удалён или ссылка неверна.</p>
      <Link to="/" className="btn btn--primary">
        На главную
      </Link>
    </div>
  );
}
