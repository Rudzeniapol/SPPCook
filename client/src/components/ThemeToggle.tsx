import { useState } from 'react';
import { Icon } from './Icon';

type Theme = 'dark' | 'light';

const THEME_COLORS: Record<Theme, string> = { dark: '#11100E', light: '#EDEBE6' };

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(currentTheme);

  function toggle() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[next]);
    setTheme(next);
    try {
      localStorage.setItem('rh-theme', next);
    } catch {
      return;
    }
  }

  return (
    <button
      type="button"
      className="ibtn"
      onClick={toggle}
      aria-label={theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему'}
    >
      <Icon name={theme === 'dark' ? 'moon' : 'sun'} />
    </button>
  );
}
