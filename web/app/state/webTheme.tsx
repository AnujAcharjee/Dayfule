'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

export type WebTheme = 'dark' | 'light';

interface WebThemeContextValue {
  theme: WebTheme;
  setTheme: (next: WebTheme) => void;
  toggleTheme: () => void;
}

const WebThemeContext = createContext<WebThemeContextValue | null>(null);

export function WebThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<WebTheme>('dark');

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, toggleTheme }),
    [theme, toggleTheme]
  );

  return <WebThemeContext.Provider value={value}>{children}</WebThemeContext.Provider>;
}

export function useWebTheme() {
  const ctx = useContext(WebThemeContext);
  if (!ctx) {
    throw new Error('useWebTheme must be used inside WebThemeProvider');
  }
  return ctx;
}
