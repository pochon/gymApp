import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BarChart3, Dumbbell, Home, ListChecks, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useConfig } from '../../contexts/ConfigContext';

const NAV = [
  { to: '/', label: 'Inicio', icon: Home, end: true },
  { to: '/rutinas', label: 'Rutinas', icon: ListChecks, end: false },
  { to: '/entrenar', label: 'Entrenar', icon: Dumbbell, end: false },
  { to: '/progreso', label: 'Progreso', icon: BarChart3, end: false },
  { to: '/perfil', label: 'Perfil', icon: UserRound, end: false },
];

export function AppShell() {
  const { user } = useAuth();
  const { config } = useConfig();
  const navigate = useNavigate();
  const gymName = config['app.gymName'] || config['app.name'];

  return (
    <div className="min-h-dvh bg-bg">
      <header className="sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-3xl items-center justify-between gap-3 px-4">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-left"
            aria-label="Ir al inicio"
          >
            <span className="flex size-8 items-center justify-center rounded-theme bg-primary text-primary-contrast">
              <Dumbbell className="size-5" aria-hidden />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-bold leading-tight">{gymName}</span>
              <span className="block text-[11px] leading-tight text-muted">{config['app.name']}</span>
            </span>
          </button>
          <div className="flex items-center gap-1">
            {user?.rol === 'admin' && (
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  `flex min-h-9 items-center gap-1.5 rounded-theme px-2.5 text-xs font-semibold ${
                    isActive ? 'bg-primary/15 text-primary' : 'text-muted hover:bg-surface-raised hover:text-fg'
                  }`
                }
              >
                <ShieldCheck className="size-4" aria-hidden />
                <span className="hidden sm:inline">Admin</span>
              </NavLink>
            )}
            <NavLink to="/perfil" aria-label="Mi perfil" className="flex size-9 items-center justify-center rounded-full bg-surface-raised text-sm font-bold uppercase">
              {user?.nombre?.[0] ?? '?'}
            </NavLink>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 pb-28 pt-4">
        <Outlet />
      </main>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur" aria-label="Navegación principal">
        <ul className="mx-auto flex max-w-3xl items-stretch justify-around px-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to} className="flex-1">
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    `flex min-h-14 flex-col items-center justify-center gap-0.5 px-1 py-2 text-[11px] font-medium transition ${
                      isActive ? 'text-primary' : 'text-muted hover:text-fg'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <Icon className="size-5" strokeWidth={isActive ? 2.4 : 1.8} aria-hidden />
                      <span>{item.label}</span>
                    </>
                  )}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
