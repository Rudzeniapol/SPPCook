import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { NotificationBell } from './NotificationBell';

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <div className="app">
      <header className="header">
        <div className="container header__inner">
          <Link to="/" className="logo">
            <span aria-hidden="true">🍳</span> RecipeHub
          </Link>

          <nav className="nav">
            <NavLink to="/" end>
              Каталог
            </NavLink>
            {user && <NavLink to="/favorites">Избранное</NavLink>}
            {user && <NavLink to="/my-recipes">Мои рецепты</NavLink>}
          </nav>

          <div className="header__actions">
            {user ? (
              <>
                <NotificationBell />
                <Link to="/recipes/new" className="btn btn--primary">
                  + Добавить рецепт
                </Link>
                <Link to="/profile" className="header__user">
                  {user.name}
                </Link>
                <button type="button" className="btn btn--ghost" onClick={handleLogout}>
                  Выйти
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn--ghost">
                  Войти
                </Link>
                <Link to="/register" className="btn btn--primary">
                  Регистрация
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="container main">
        <Outlet />
      </main>

      <footer className="footer">
        <div className="container">
          RecipeHub — курсовой проект: веб-приложение для поиска и создания кулинарных рецептов
        </div>
      </footer>
    </div>
  );
}
