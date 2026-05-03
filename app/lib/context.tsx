// Theme and Auth context providers

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useColorScheme, Platform } from 'react-native';
import { Colors } from '../constants/colors';

// ── Theme Context ────────────────────────────────

type ThemeMode = 'light' | 'dark' | 'system';

interface ThemeContextType {
  mode: ThemeMode;
  setMode: (m: ThemeMode) => void;
  colors: typeof Colors.light;
  isDark: boolean;
}

const ThemeContext = createContext<ThemeContextType>({
  mode: 'system',
  setMode: () => {},
  colors: Colors.light,
  isDark: false,
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setMode] = useState<ThemeMode>('system');

  useEffect(() => {
    // Load saved preference
    if (Platform.OS === 'web') {
      const saved = localStorage.getItem('theme_mode');
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        setMode(saved);
      }
    } else {
      (async () => {
        try {
          const SecureStore = require('expo-secure-store');
          const saved = await SecureStore.getItemAsync('theme_mode');
          if (saved === 'light' || saved === 'dark' || saved === 'system') {
            setMode(saved);
          }
        } catch {}
      })();
    }
  }, []);

  const handleSetMode = (m: ThemeMode) => {
    setMode(m);
    if (Platform.OS === 'web') {
      localStorage.setItem('theme_mode', m);
    } else {
      (async () => {
        try {
          const SecureStore = require('expo-secure-store');
          await SecureStore.setItemAsync('theme_mode', m);
        } catch {}
      })();
    }
  };

  const isDark =
    mode === 'dark' || (mode === 'system' && systemScheme === 'dark');
  const colors = isDark ? Colors.dark : Colors.light;

  return (
    <ThemeContext.Provider value={{ mode, setMode: handleSetMode, colors, isDark }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

// ── Auth Context ─────────────────────────────────

interface AuthContextType {
  studentId: string | null;
  setStudentId: (id: string | null) => void;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  studentId: null,
  setStudentId: () => {},
  isLoading: true,
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [studentId, setStudentIdState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        if (Platform.OS === 'web') {
          const id = localStorage.getItem('student_id');
          setStudentIdState(id);
        } else {
          const SecureStore = require('expo-secure-store');
          const id = await SecureStore.getItemAsync('student_id');
          setStudentIdState(id);
        }
      } catch {
        setStudentIdState(null);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const setStudentId = async (id: string | null) => {
    setStudentIdState(id);
    if (Platform.OS === 'web') {
      if (id) localStorage.setItem('student_id', id);
      else localStorage.removeItem('student_id');
    } else {
      try {
        const SecureStore = require('expo-secure-store');
        if (id) await SecureStore.setItemAsync('student_id', id);
        else await SecureStore.deleteItemAsync('student_id');
      } catch {}
    }
  };

  return (
    <AuthContext.Provider value={{ studentId, setStudentId, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
