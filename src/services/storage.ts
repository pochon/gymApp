const NAMESPACE = 'gymapp:v1:';

export function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(NAMESPACE + key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeStorage(key: string, value: unknown): boolean {
  try {
    window.localStorage.setItem(NAMESPACE + key, JSON.stringify(value));
    return true;
  } catch {
    // Almacenamiento lleno o deshabilitado.
    return false;
  }
}

export function removeStorage(key: string): void {
  try {
    window.localStorage.removeItem(NAMESPACE + key);
  } catch {
    // Ignorado intencionalmente.
  }
}
