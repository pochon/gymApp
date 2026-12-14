import { ApiError, type ApiAdapter } from './types';
import { demoAdapter } from './demo/demoBackend';
import { liveAdapter } from './appsScript';
import { readStorage, removeStorage, writeStorage } from '../services/storage';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? '';
const FORCED_MODE = (import.meta.env.VITE_APP_MODE as string | undefined)?.trim() ?? '';

export type AppMode = 'demo' | 'live';

export const appMode: AppMode = FORCED_MODE === 'live' || (FORCED_MODE !== 'demo' && Boolean(API_URL)) ? 'live' : 'demo';

const adapter: ApiAdapter = appMode === 'live' ? liveAdapter : demoAdapter;
const TOKEN_KEY = 'auth-token';

let currentToken: string | null = readStorage<string | null>(TOKEN_KEY, null);

export function getToken(): string | null {
  return currentToken;
}

export function setToken(token: string | null): void {
  currentToken = token;
  if (token) writeStorage(TOKEN_KEY, token);
  else removeStorage(TOKEN_KEY);
}

export function onUnauthorized(listener: () => void): () => void {
  const handler = () => listener();
  window.addEventListener('gymapp:unauthorized', handler);
  return () => window.removeEventListener('gymapp:unauthorized', handler);
}

export async function apiCall<T>(action: string, payload: Record<string, unknown> = {}): Promise<T> {
  try {
    return await adapter.call<T>(action, { ...payload, token: currentToken });
  } catch (error) {
    if (error instanceof ApiError && error.code === 'UNAUTHORIZED') {
      setToken(null);
      window.dispatchEvent(new Event('gymapp:unauthorized'));
    }
    throw error;
  }
}

export { ApiError };
