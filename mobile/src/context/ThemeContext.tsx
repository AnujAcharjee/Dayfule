import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';
import { ThemeColors, ThemeMode } from '@/types';
import { useSQLiteContext } from 'expo-sqlite';
import { TasksRepository } from '@/database/tasksRepository';
import { DARK_THEME, getThemeColors, resolveThemeMode } from '@/utils/colors';

interface ThemeContextType {
  mode: ThemeMode;
  colors: ThemeColors;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType>({
  mode: 'dark',
  colors: DARK_THEME,
  toggleTheme: () => {},
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemColorScheme = useColorScheme();
  const db = useSQLiteContext();
  const repo = useMemo(() => new TasksRepository(db), [db]);
  const [savedMode, setSavedMode] = useState<string | undefined>();
  const mode = resolveThemeMode(savedMode, systemColorScheme);

  useEffect(() => {
    let active = true;
    void repo.getSetting('themeMode').then(value => {
      if (active) setSavedMode(current => current ?? value);
    }).catch(() => console.warn('Could not load theme'));
    return () => { active = false; };
  }, [repo]);

  const toggleTheme = () => {
    const next = mode === 'dark' ? 'light' : 'dark';
    setSavedMode(next);
    void repo.setSetting('themeMode', next).catch(() => console.warn('Could not save theme'));
  };

  const colors = getThemeColors(mode);

  return (
    <ThemeContext.Provider value={{ mode, colors, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme() {
  const theme = useContext(ThemeContext);
  const { colors } = theme;
  const button = {
    backgroundColor: colors.surface,
    borderColor: colors.surfaceBorder,
    borderWidth: 1,
    borderRadius: 10,
  };
  return { ...theme, button };
}
