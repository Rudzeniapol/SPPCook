import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { Spinner } from '../components/Common';
import { Icon } from '../components/Icon';

export function ProfilePage() {
  const { user, loading, refresh, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    void refresh();
  }, [refresh]);

  function handleLogout() {
    logout();
    navigate('/');
  }

  if (loading) return <Spinner />;
  if (!user) return null;

  return (
    <section className="profile">
      <h1>Профиль</h1>
      <dl className="profile__grid">
        <dt>Имя</dt>
        <dd>{user.name}</dd>
        <dt>Email</dt>
        <dd>{user.email}</dd>
        <dt>В сервисе с</dt>
        <dd>{new Date(user.createdAt).toLocaleDateString('ru-RU')}</dd>
      </dl>

      <div className="stats">
        <Link to="/my-recipes" className="stat">
          <strong>{user.stats.recipes}</strong>
          <span>рецептов</span>
        </Link>
        <Link to="/favorites" className="stat">
          <strong>{user.stats.favorites}</strong>
          <span>в избранном</span>
        </Link>
        <div className="stat">
          <strong>{user.stats.reviews}</strong>
          <span>отзывов</span>
        </div>
      </div>

      <button type="button" className="btn btn--ghost profile__logout" onClick={handleLogout}>
        <Icon name="log-out" size={18} />
        Выйти
      </button>
    </section>
  );
}
