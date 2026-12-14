import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';

type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

interface ToastContextValue {
  notify: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);
let nextId = 1;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = nextId++;
    setToasts((current) => [...current.slice(-2), { id, tone, message }]);
    window.setTimeout(() => dismiss(id), 5000);
  }, [dismiss]);

  const value = useMemo(() => ({ notify }), [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[60] flex flex-col items-center gap-2 px-4 sm:bottom-6" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className="animate-in pointer-events-auto flex w-full max-w-sm items-start gap-2 rounded-theme border border-line bg-surface-raised px-3 py-2.5 text-sm shadow-xl"
          >
            {toast.tone === 'success' && <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />}
            {toast.tone === 'error' && <XCircle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />}
            {toast.tone === 'info' && <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />}
            <p className="flex-1">{toast.message}</p>
            <button type="button" aria-label="Cerrar aviso" onClick={() => dismiss(toast.id)} className="text-muted hover:text-fg">
              <X className="size-4" aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast debe usarse dentro de ToastProvider');
  return ctx;
}

export function useAutoDismissError(error: string | null, clear: () => void): void {
  useEffect(() => {
    if (!error) return;
    // Los errores permanecen visibles hasta que el usuario actúa; no se autoocultan.
    return () => clear();
  }, [error, clear]);
}
