import { useState } from 'react';
import { ArrowLeft, BookOpen, Building2, Database, Palette, ScrollText, ShieldCheck, SlidersHorizontal, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { appMode } from '../api/client';
import { resetDemoDatabase } from '../api/demo/demoBackend';
import { ThemeSection } from '../features/admin/ThemeSection';
import { AppDataSection } from '../features/admin/AppDataSection';
import { UsersSection } from '../features/admin/UsersSection';
import { TrainingSection } from '../features/admin/TrainingSection';
import { CatalogSection } from '../features/admin/CatalogSection';
import { AuditSection } from '../features/admin/AuditSection';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';

const TABS = [
  { id: 'apariencia', label: 'Apariencia', icon: Palette },
  { id: 'gimnasio', label: 'Gimnasio', icon: Building2 },
  { id: 'usuarios', label: 'Usuarios', icon: Users },
  { id: 'parametros', label: 'Parámetros', icon: SlidersHorizontal },
  { id: 'catalogo', label: 'Catálogo', icon: BookOpen },
  { id: 'auditoria', label: 'Auditoría', icon: ScrollText },
] as const;

type TabId = (typeof TABS)[number]['id'];

export function AdminPage() {
  const [tab, setTab] = useState<TabId>('apariencia');
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const { notify } = useToast();

  const resetDemo = async () => {
    setResetting(true);
    try {
      await resetDemoDatabase();
      notify('Datos demo restablecidos. Recargando…', 'success');
      window.setTimeout(() => window.location.assign('/login'), 700);
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Link to="/perfil" className="flex items-center gap-1 text-sm text-muted hover:text-fg">
        <ArrowLeft className="size-4" aria-hidden /> Volver
      </Link>

      <div className="flex items-start gap-3">
        <div className="flex size-10 items-center justify-center rounded-theme bg-primary/15 text-primary">
          <ShieldCheck className="size-5" aria-hidden />
        </div>
        <div>
          <h1 className="text-xl font-bold">Administración</h1>
          <p className="text-sm text-muted">Configuración global, usuarios y catálogo. Acciones protegidas por rol.</p>
        </div>
      </div>

      <div className="scrollbar-thin -mx-4 flex gap-1 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Secciones de administración">
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={`flex min-h-10 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium ${
                active ? 'border-primary bg-primary text-primary-contrast' : 'border-line bg-surface text-muted hover:text-fg'
              }`}
            >
              <Icon className="size-4" aria-hidden />
              {item.label}
            </button>
          );
        })}
      </div>

      <div role="tabpanel">
        {tab === 'apariencia' && <ThemeSection />}
        {tab === 'gimnasio' && <AppDataSection />}
        {tab === 'usuarios' && <UsersSection />}
        {tab === 'parametros' && <TrainingSection />}
        {tab === 'catalogo' && <CatalogSection />}
        {tab === 'auditoria' && <AuditSection />}
      </div>

      {appMode === 'demo' && (
        <div className="rounded-theme border border-line bg-surface p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-muted">
            <Database className="size-3.5" aria-hidden /> Entorno demo local
          </p>
          <p className="mt-1 text-[11px] text-muted">
            Los datos de demostración se guardan en este navegador. Para producción, configurá VITE_API_URL con el despliegue de Apps Script.
          </p>
          <Button variant="outline" size="sm" className="mt-2 border-danger/40 text-danger" onClick={() => setResetOpen(true)}>
            Restablecer datos demo
          </Button>
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        title="Restablecer datos demo"
        message="Se borrarán todos los datos locales de demostración y se volverá a la semilla inicial. No afecta Google Sheets ni datos reales."
        confirmLabel="Restablecer"
        destructive
        loading={resetting}
        onCancel={() => setResetOpen(false)}
        onConfirm={resetDemo}
      />
    </div>
  );
}
