import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../api/client';

export interface LoaderState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  setData: (updater: (current: T) => T) => void;
}

export function useLoader<T>(loader: () => Promise<T>, deps: string[] = []): LoaderState<T> {
  const loaderRef = useRef(loader);
  loaderRef.current = loader;
  const depsKey = deps.join('|');
  const [data, setDataState] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await loaderRef.current();
      if (mounted.current) setDataState(result);
    } catch (err) {
      if (mounted.current) {
        setError(err instanceof ApiError ? err.message : 'Ocurrió un error inesperado.');
      }
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setDataState(null);
    void reload();
  }, [reload, depsKey]);

  const setData = useCallback((updater: (current: T) => T) => {
    setDataState((current) => (current === null ? current : updater(current)));
  }, []);

  return { data, loading, error, reload, setData };
}

export function useMountedRef(): React.RefObject<boolean> {
  const ref = useRef(true);
  useEffect(() => {
    ref.current = true;
    return () => {
      ref.current = false;
    };
  }, []);
  return ref;
}
