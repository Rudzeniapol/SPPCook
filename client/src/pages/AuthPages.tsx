import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { ErrorBox } from '../components/Common';
import { useAuth } from '../context/useAuth';
import { messageOf } from '../lib/messageOf';

type FieldIds = Record<string, string>;

function useAuthSubmit(ids: FieldIds) {
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!error) return;
    const first = Object.entries(ids).find(([field]) => invalid.includes(field));
    if (first) document.getElementById(first[1])?.focus();
  }, [error, invalid, ids]);

  async function run(action: () => Promise<void>, fallbackInvalid: string[]) {
    setBusy(true);
    setError(null);
    setInvalid([]);
    try {
      await action();
      const from = (location.state as { from?: string } | null)?.from ?? '/';
      navigate(from, { replace: true });
    } catch (e) {
      if (e instanceof ApiError) {
        const fields = e.details?.map((d) => d.path.split('.').pop() ?? '') ?? [];
        setInvalid(fields.length > 0 ? fields : e.status < 500 ? fallbackInvalid : []);
      }
      setError(messageOf(e, 'Не удалось выполнить запрос'));
    } finally {
      setBusy(false);
    }
  }

  return { error, invalid, busy, run };
}

const LOGIN_IDS: FieldIds = { email: 'email', password: 'password' };
const REGISTER_IDS: FieldIds = { name: 'r-name', email: 'r-email', password: 'r-password' };

function Required() {
  return (
    <span aria-hidden="true" className="req">
      *
    </span>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const { error, invalid, busy, run } = useAuthSubmit(LOGIN_IDS);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void run(() => login(email, password), ['email', 'password']);
  }

  return (
    <div className="auth">
      <div className="auth__intro">
        <h1 className="t-hero auth__title">Вход</h1>
        <p className="auth__lede">
          Сохраняйте любимые рецепты, публикуйте свои и оценивайте чужие.
        </p>
      </div>

      <div className="auth__main">
        <form onSubmit={handleSubmit} className="form auth__form">
          {error && <ErrorBox message={error} />}
          <div className="field">
            <label htmlFor="email">
              Email <Required />
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              aria-invalid={invalid.includes('email') || undefined}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="password">
              Пароль <Required />
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              enterKeyHint="go"
              required
              aria-invalid={invalid.includes('password') || undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <button type="submit" className="btn btn--ember btn--lg btn--block" disabled={busy}>
            {busy ? 'Входим…' : 'Войти'}
          </button>
        </form>
        <p className="auth__switch">
          Нет аккаунта? <Link to="/register">Зарегистрируйтесь</Link>
        </p>
      </div>

      <p className="auth__demo">
        Демо-доступ: <span className="num">anna@example.com</span> /{' '}
        <span className="num">password123</span>
      </p>
    </div>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const { error, invalid, busy, run } = useAuthSubmit(REGISTER_IDS);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void run(() => register(email, name, password), ['email']);
  }

  return (
    <div className="auth">
      <div className="auth__intro">
        <h1 className="t-hero auth__title">Регистрация</h1>
        <p className="auth__lede">Пара полей — и можно сохранять рецепты и делиться своими.</p>
      </div>

      <div className="auth__main">
        <form onSubmit={handleSubmit} className="form auth__form">
          {error && <ErrorBox message={error} />}
          <div className="field">
            <label htmlFor="r-name">
              Имя <Required />
            </label>
            <input
              id="r-name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              aria-invalid={invalid.includes('name') || undefined}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="r-email">
              Email <Required />
            </label>
            <input
              id="r-email"
              type="email"
              autoComplete="email"
              inputMode="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              aria-invalid={invalid.includes('email') || undefined}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="r-password">
              Пароль <Required />
            </label>
            <input
              id="r-password"
              type="password"
              autoComplete="new-password"
              enterKeyHint="go"
              required
              minLength={6}
              aria-invalid={invalid.includes('password') || undefined}
              aria-describedby="r-password-hint"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <span id="r-password-hint" className="field__hint">
              Минимум 6 символов
            </span>
          </div>
          <button type="submit" className="btn btn--ember btn--lg btn--block" disabled={busy}>
            {busy ? 'Создаём аккаунт…' : 'Зарегистрироваться'}
          </button>
        </form>
        <p className="auth__switch">
          Уже есть аккаунт? <Link to="/login">Войдите</Link>
        </p>
      </div>
    </div>
  );
}
