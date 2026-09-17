import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { ErrorBox } from '../components/Common';
import { useAuth } from '../context/useAuth';

function useAuthSubmit() {
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
      const from = (location.state as { from?: string } | null)?.from ?? '/';
      navigate(from, { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.fullMessage : 'Не удалось выполнить запрос');
    } finally {
      setBusy(false);
    }
  }

  return { error, busy, run };
}

export function LoginPage() {
  const { login } = useAuth();
  const { error, busy, run } = useAuthSubmit();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void run(() => login(email, password));
  }

  return (
    <div className="auth">
      <h1>Вход</h1>
      <form onSubmit={handleSubmit} className="form">
        {error && <ErrorBox message={error} />}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="password">Пароль</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
          {busy ? 'Входим…' : 'Войти'}
        </button>
      </form>
      <p className="muted">
        Нет аккаунта? <Link to="/register">Зарегистрируйтесь</Link>
      </p>
      <p className="muted hint">Демо-доступ: anna@example.com / password123</p>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { error, busy, run } = useAuthSubmit();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void run(() => register(email, name, password));
  }

  return (
    <div className="auth">
      <h1>Регистрация</h1>
      <form onSubmit={handleSubmit} className="form">
        {error && <ErrorBox message={error} />}
        <div className="field">
          <label htmlFor="r-name">Имя</label>
          <input
            id="r-name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="r-email">Email</label>
          <input
            id="r-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div className="field">
          <label htmlFor="r-password">Пароль</label>
          <input
            id="r-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <small className="muted">Минимум 6 символов</small>
        </div>
        <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
          {busy ? 'Создаём аккаунт…' : 'Зарегистрироваться'}
        </button>
      </form>
      <p className="muted">
        Уже есть аккаунт? <Link to="/login">Войдите</Link>
      </p>
    </div>
  );
}
