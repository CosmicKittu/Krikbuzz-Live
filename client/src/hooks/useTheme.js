import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'krikbuzz_theme';

/** Light by default. index.html applies a saved choice before first paint. */
export function useTheme() {
  const [isDark, setIsDark] = useState(() => document.documentElement.dataset.theme === 'dark');

  useEffect(() => {
    if (isDark) document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', isDark ? '#262d2b' : '#ffffff');
  }, [isDark]);

  const toggleTheme = useCallback(() => {
    const next = !isDark;
    setIsDark(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? 'dark' : 'light');
    } catch {
      // Storage can be blocked; the choice then lasts until reload.
    }
  }, [isDark]);

  return { isDark, toggleTheme };
}
