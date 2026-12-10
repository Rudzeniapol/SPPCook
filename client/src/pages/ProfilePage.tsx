import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { Spinner, plural } from '../components/Common';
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
      <h1 className="t-hero profile__name">{user.name}</h1>

      <dl className="pstats">
        <div className="pstats__cell">
          <dt>
            <Link to="/my-recipes" className="pstats__link">
              {plural(user.stats.recipes, 'рецепт', 'рецепта', 'рецептов')}
              <Icon name="arrow-right" size={20} className="pstats__go" />
            </Link>
          </dt>
          <dd className="num">{user.stats.recipes}</dd>
        </div>
        <div className="pstats__cell">
          <dt>
            <Link to="/favorites" className="pstats__link">
              в избранном
              <Icon name="arrow-right" size={20} className="pstats__go" />
            </Link>
          </dt>
          <dd className="num">{user.stats.favorites}</dd>
        </div>
        <div className="pstats__cell">
          <dt>{plural(user.stats.reviews, 'отзыв', 'отзыва', 'отзывов')}</dt>
          <dd className="num">{user.stats.reviews}</dd>
        </div>
      </dl>

      <dl className="pdetails">
        <div className="pdetails__row">
          <dt>Email</dt>
          <dd>{user.email}</dd>
        </div>
        <div className="pdetails__row">
          <dt>В сервисе с</dt>
          <dd>
            {new Date(user.createdAt).toLocaleDateString('ru-RU', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </dd>
        </div>
      </dl>

      <button type="button" className="btn profile__logout" onClick={handleLogout}>
        <Icon name="log-out" size={20} />
        Выйти
      </button>
    </section>
  );
}
