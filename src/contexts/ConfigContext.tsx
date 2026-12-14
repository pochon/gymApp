import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AppConfig } from '../types/domain';
import { DEFAULT_CONFIG } from '../config/defaults';
import { applyThemeToDocument } from '../utils/theme';
import { readStorage, writeStorage } from '../services/storage';
import { apiCall } from '../api/client';
import type { ConfigResponse } from '../api/types';
import { useAuth } from './AuthContext';

interface ConfigContextValue {
  config: AppConfig;
  loading: boolean;
  reload: () => Promise<void>;
  saveConfig: (next: AppConfig) => Promise<void>;
}

const ConfigContext = createContext<ConfigContextValue | null>(null);
const CACHE_KEY = 'config-cache';

export function ConfigProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [config, setConfig] = useState<AppConfig>(() => {
    const cached = readStorage<AppConfig | null>(CACHE_KEY, null);
    return cached ? { ...DEFAULT_CONFIG, ...cached } : DEFAULT_CONFIG;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    applyThemeToDocument(config);
  }, [config]);

  useEffect(() => {
    if (user) void reload();
    // La configuración global se recarga al iniciar sesión y al cambiar de usuario.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const reload = async () => {
    setLoading(true);
    try {
      const response = await apiCall<ConfigResponse>('config.get');
      const merged = { ...DEFAULT_CONFIG, ...response.config };
      setConfig(merged);
      writeStorage(CACHE_KEY, merged);
    } catch {
      // Sin conexión se conserva la última configuración cacheada.
    } finally {
      setLoading(false);
    }
  };

  const saveConfig = async (next: AppConfig) => {    const response = await apiCall<ConfigResponse>('config.save', { config: next });
    const merged = { ...DEFAULT_CONFIG, ...response.config };
    setConfig(merged);
    writeStorage(CACHE_KEY, merged);
  };

  const value = useMemo<ConfigContextValue>(
    () => ({ config, loading, reload, saveConfig }),
    [config, loading],
  );

  return <ConfigContext.Provider value={value}>{children}</ConfigContext.Provider>;
}

export function useConfig(): ConfigContextValue {
  const ctx = useContext(ConfigContext);
  if (!ctx) throw new Error('useConfig debe usarse dentro de ConfigProvider');
  return ctx;
}
