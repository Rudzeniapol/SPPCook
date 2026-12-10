import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { Icon, type IconName } from './Icon';
import { NotificationBell } from './NotificationBell';
import { ThemeToggle } from './ThemeToggle';

interface TabbarItem {
  label: string;
  icon: IconName;
  to: string;
  tile?: boolean;
  isActive: (path: string) => boolean;
}

function buildTabbar(loggedIn: boolean): TabbarItem[] {
  return [
    { label: 'Каталог', icon: 'book', to: '/', isActive: (path) => path === '/' },
    { label: 'Избранное', icon: 'heart', to: '/favorites', isActive: (path) => path === '/favorites' },
    { label: 'Рецепт', icon: 'plus', to: '/recipes/new', tile: true, isActive: (path) => path === '/recipes/new' },
    {
      label: 'Мои',
      icon: 'chef-hat',
      to: '/my-recipes',
      isActive: (path) => path === '/my-recipes' || /^\/recipes\/[^/]+\/edit$/.test(path),
    },
    loggedIn
      ? { label: 'Профиль', icon: 'user', to: '/profile', isActive: (path) => path === '/profile' }
      : {
          label: 'Войти',
          icon: 'log-in',
          to: '/login',
          isActive: (path) => path === '/login' || path === '/register',
        },
  ];
}

export function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <div className="app">
      <header className="header">
        <div className="container header__inner">
          <Link to="/" className="logo">
            <Icon name="logo" size={22} />
            RecipeHub
          </Link>

          <nav className="nav">
            <NavLink to="/" end>
              Каталог
            </NavLink>
            {user && <NavLink to="/favorites">Избранное</NavLink>}
            {user && <NavLink to="/my-recipes">Мои рецепты</NavLink>}
          </nav>

          <div className="header__actions">
            <ThemeToggle />
            {user ? (
              <>
                <NotificationBell />
                <Link to="/recipes/new" className="btn btn--primary" aria-label="Добавить рецепт">
                  <Icon name="plus" size={18} />
                  <span className="btn__label">Добавить рецепт</span>
                </Link>
                <Link to="/profile" className="header__user">
                  {user.name}
                </Link>
                <button
                  type="button"
                  className="ibtn hide-phone"
                  onClick={handleLogout}
                  aria-label="Выйти"
                  title="Выйти"
                >
                  <Icon name="log-out" />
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
        <div className="container footer__inner">
          <span>RecipeHub — курсовой проект: поиск и создание рецептов</span>
          <span>Пищевая ценность — по данным Open Food Facts</span>
        </div>
      </footer>

      <nav className="tabbar" aria-label="Разделы">
        {buildTabbar(Boolean(user)).map((item) => {
          const active = item.isActive(pathname);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={active ? 'tabbar__item is-active' : 'tabbar__item'}
              aria-current={active ? 'page' : undefined}
            >
              {item.tile ? (
                <span className="tabbar__tile">
                  <Icon name={item.icon} size={22} />
                </span>
              ) : (
                <Icon name={item.icon} size={22} />
              )}
              {item.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
