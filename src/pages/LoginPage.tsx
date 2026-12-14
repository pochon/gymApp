import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Dumbbell, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { appMode } from '../api/client';
import { ApiError } from '../api/types';
import { DEMO_CREDENTIALS } from '../api/demo/seed';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Form';
import { useConfig } from '../contexts/ConfigContext';

export function LoginPage() {
  const { user, login, loading } = useAuth();
  const { config } = useConfig();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const from = (location.state as { from?: string } | null)?.from ?? '/';

  useEffect(() => {
    if (user && !loading) navigate(from, { replace: true });
  }, [user, loading, navigate, from]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (role: keyof typeof DEMO_CREDENTIALS) => {
    setEmail(DEMO_CREDENTIALS[role].email);
    setPassword(DEMO_CREDENTIALS[role].password);
    setError(null);
  };

  return (
    <div className="flex min-h-dvh flex-col justify-center bg-bg px-4 py-10">
      <div className="mx-auto w-full max-w-sm">
        <div className="mb-8 text-center">
          <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-contrast">
            <Dumbbell className="size-8" aria-hidden />
          </div>
          <h1 className="text-2xl font-bold">{config['app.gymName'] || config['app.name']}</h1>
          <p className="mt-1 text-sm text-muted">Entrená, registrá y progresá.</p>
        </div>

        <form onSubmit={onSubmit} className="space-y-4 rounded-theme border border-line bg-surface p-5 shadow-lg" noValidate>
          <Input
            label="Correo electrónico"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="tu@correo.com"
          />
          <div className="relative">
            <Input
              label="Contraseña"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              placeholder="••••••••"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-8 flex size-9 items-center justify-center rounded text-muted hover:text-fg"
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>

          {error && (
            <p className="rounded-theme border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-fg" role="alert">
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" size="lg" loading={submitting}>
            Ingresar
          </Button>
        </form>

        {appMode === 'demo' && (
          <div className="mt-4 rounded-theme border border-line bg-surface/60 p-4 text-sm">
            <p className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="size-4 text-primary" aria-hidden /> Modo demo local
            </p>
            <p className="mt-1 text-xs text-muted">
              Los datos se guardan en este navegador. Usá una cuenta para probar cada rol:
            </p>
            <div className="mt-3 grid gap-2">
              <Button variant="outline" size="sm" onClick={() => fillDemo('admin')}>
                Administrador
              </Button>
              <Button variant="outline" size="sm" onClick={() => fillDemo('entrenador')}>
                Entrenador
              </Button>
              <Button variant="outline" size="sm" onClick={() => fillDemo('alumno')}>
                Alumno
              </Button>
            </div>
            <p className="mt-2 text-[11px] text-muted">
              Al tocar una cuenta se completan las credenciales de prueba; luego presioná Ingresar.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
