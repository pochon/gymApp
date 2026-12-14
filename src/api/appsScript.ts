import { ApiError, type ApiAdapter } from './types';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.trim() ?? '';

interface AppsScriptEnvelope {
  ok: boolean;
  data?: unknown;
  error?: { code?: string; message?: string };
}

export const liveAdapter: ApiAdapter = {
  async call<T>(action: string, payload: Record<string, unknown>): Promise<T> {
    if (!API_URL) {
      throw new ApiError(
        'NOT_CONFIGURED',
        'Falta configurar VITE_API_URL con la URL del despliegue de Google Apps Script.',
      );
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        // text/plain evita el preflight CORS que Apps Script no responde.
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action, payload }),
        signal: controller.signal,
        redirect: 'follow',
      });
      if (!response.ok) {
        throw new ApiError('NETWORK', `El servidor respondió ${response.status}.`);
      }
      const text = await response.text();
      let envelope: AppsScriptEnvelope;
      try {
        envelope = JSON.parse(text) as AppsScriptEnvelope;
      } catch {
        throw new ApiError('BAD_RESPONSE', 'La respuesta del servidor no es JSON válido.');
      }
      if (!envelope.ok) {
        throw new ApiError(envelope.error?.code ?? 'SERVER', envelope.error?.message ?? 'Error del servidor.');
      }
      return envelope.data as T;
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new ApiError('TIMEOUT', 'El servidor tardó demasiado en responder.');
      }
      throw new ApiError('NETWORK', 'No se pudo conectar con el servidor. Revisá tu conexión.');
    } finally {
      clearTimeout(timeout);
    }
  },
};
