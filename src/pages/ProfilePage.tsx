import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Building2, LogOut, Save, ShieldCheck, UserRound } from 'lucide-react';
import type { User } from '../types/domain';
import { apiCall, appMode, ApiError } from '../api/client';
import { useAuth } from '../contexts/AuthContext';
import { useConfig } from '../contexts/ConfigContext';
import { useToast } from '../components/ui/Toast';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { Input, Textarea } from '../components/ui/Form';
import { Badge } from '../components/ui/Feedback';
import { isValidEmail, isValidInternationalPhone, normalizePhone } from '../utils/validation';
import { parseNumberOrNull } from '../utils/numbers';

const ROLE_LABEL: Record<User['rol'], string> = {
  admin: 'Administrador',
  entrenador: 'Entrenador',
  alumno: 'Alumno',
};

interface FormState {
  nombre: string;
  apellido: string;
  nombreVisible: string;
  email: string;
  telefono: string;
  whatsapp: string;
  fechaNacimiento: string;
  alturaCm: string;
  objetivo: string;
  preferencias: string;
  fotoUrl: string;
}

function toForm(user: User): FormState {
  return {
    nombre: user.nombre,
    apellido: user.apellido,
    nombreVisible: user.nombreVisible,
    email: user.email,
    telefono: user.telefono,
    whatsapp: user.whatsapp,
    fechaNacimiento: user.fechaNacimiento,
    alturaCm: user.alturaCm === null ? '' : String(user.alturaCm),
    objetivo: user.objetivo,
    preferencias: user.preferencias,
    fotoUrl: user.fotoUrl,
  };
}

export function ProfilePage() {
  const { user, logout, refreshUser } = useAuth();
  const { config } = useConfig();
  const { notify } = useToast();
  const [form, setForm] = useState<FormState | null>(user ? toForm(user) : null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) setForm(toForm(user));
  }, [user]);

  if (!user || !form) return null;

  const set = (field: keyof FormState, value: string) => setForm((current) => (current ? { ...current, [field]: value } : current));

  const save = async () => {
    const nextErrors: Record<string, string> = {};
    if (!form.nombre.trim()) nextErrors.nombre = 'Ingresá tu nombre.';
    if (!form.apellido.trim()) nextErrors.apellido = 'Ingresá tu apellido.';
    if (!isValidEmail(form.email)) nextErrors.email = 'Correo electrónico inválido.';
    if (form.whatsapp.trim() && !isValidInternationalPhone(form.whatsapp)) {
      nextErrors.whatsapp = 'Usá formato internacional, ej.: +5491123456789.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      await apiCall('profile.update', {
        data: {
          nombre: form.nombre.trim(),
          apellido: form.apellido.trim(),
          nombreVisible: form.nombreVisible.trim(),
          email: form.email.trim(),
          telefono: form.telefono.trim(),
          whatsapp: form.whatsapp.trim() ? normalizePhone(form.whatsapp) : '',
          fechaNacimiento: form.fechaNacimiento,
          alturaCm: form.alturaCm ? parseNumberOrNull(form.alturaCm) : null,
          objetivo: form.objetivo,
          preferencias: form.preferencias,
          fotoUrl: form.fotoUrl,
        },
      });
      await refreshUser();
      notify('Perfil actualizado.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo actualizar el perfil.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Perfil</h1>
        <p className="text-sm text-muted">Datos personales y preferencias de entrenamiento.</p>
      </div>

      <Card>
        <div className="flex items-center gap-3">
          <div className="flex size-16 items-center justify-center overflow-hidden rounded-full bg-surface-raised">
            {user.fotoUrl ? (
              <img src={user.fotoUrl} alt={`Foto de ${user.nombreVisible}`} className="size-full object-cover" />
            ) : (
              <span className="text-xl font-bold uppercase text-muted">{user.nombre[0]}{user.apellido[0]}</span>
            )}
          </div>
          <div className="min-w-0">
            <p className="truncate text-lg font-semibold">{user.nombreVisible || `${user.nombre} ${user.apellido}`}</p>
            <p className="truncate text-sm text-muted">{user.email}</p>
            <div className="mt-1 flex flex-wrap gap-1">
              <Badge tone="primary">{ROLE_LABEL[user.rol]}</Badge>
              <Badge tone={user.activo ? 'success' : 'danger'}>{user.activo ? 'Activa' : 'Inactiva'}</Badge>
              {appMode === 'demo' && <Badge tone="warning">Demo local</Badge>}
            </div>
          </div>
        </div>
      </Card>

      <Card className="space-y-3">
        <CardHeader title="Datos personales" icon={<UserRound className="size-5" aria-hidden />} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Nombre" value={form.nombre} onChange={(e) => set('nombre', e.target.value)} error={errors.nombre} />
          <Input label="Apellido" value={form.apellido} onChange={(e) => set('apellido', e.target.value)} error={errors.apellido} />
          <Input label="Nombre visible" value={form.nombreVisible} onChange={(e) => set('nombreVisible', e.target.value)} wrapperClassName="col-span-2" hint="Cómo querés que aparezca tu nombre en PDF y listados." />
          <Input label="Correo electrónico" type="email" value={form.email} onChange={(e) => set('email', e.target.value)} error={errors.email} wrapperClassName="col-span-2" />
          <Input label="Teléfono" type="tel" value={form.telefono} onChange={(e) => set('telefono', e.target.value)} optional />
          <Input label="WhatsApp" type="tel" value={form.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} error={errors.whatsapp} hint="Con código de país." optional />
          <Input label="Fecha de nacimiento" type="date" value={form.fechaNacimiento.slice(0, 10)} onChange={(e) => set('fechaNacimiento', e.target.value)} optional />
          <Input label="Altura (cm)" type="number" min={0} max={250} value={form.alturaCm} onChange={(e) => set('alturaCm', e.target.value)} optional />
          <Input label="Foto de perfil (URL)" type="url" value={form.fotoUrl} onChange={(e) => set('fotoUrl', e.target.value)} wrapperClassName="col-span-2" placeholder="https://…" optional hint="Solo URLs de imágenes autorizadas." />
        </div>
      </Card>

      <Card className="space-y-3">
        <CardHeader title="Entrenamiento" subtitle="Estos datos ayudan a personalizar tus rutinas." />
        <Input label="Objetivo" value={form.objetivo} onChange={(e) => set('objetivo', e.target.value)} placeholder="Fuerza, hipertrofia, descenso de grasa…" optional />
        <Textarea label="Preferencias" value={form.preferencias} onChange={(e) => set('preferencias', e.target.value)} rows={3} placeholder="Horarios, equipamiento disponible, lesiones…" optional />
      </Card>

      <div className="flex items-center gap-2">
        <Button onClick={save} loading={saving} icon={<Save className="size-4" aria-hidden />} className="flex-1">
          Guardar cambios
        </Button>
        <Button variant="outline" onClick={logout} icon={<LogOut className="size-4" aria-hidden />}>
          Salir
        </Button>
      </div>

      <Card>
        <CardHeader
          title="Datos del gimnasio"
          subtitle="Información institucional administrada por el gimnasio."
          icon={<Building2 className="size-5" aria-hidden />}
        />
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Gimnasio</dt>
            <dd className="text-right font-medium">{config['app.gymName']}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Aplicación</dt>
            <dd className="text-right font-medium">{config['app.name']}</dd>
          </div>
          {config['app.contact'] && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Contacto</dt>
              <dd className="text-right font-medium">{config['app.contact']}</dd>
            </div>
          )}
          {config['app.whatsapp'] && (
            <div className="flex justify-between gap-3">
              <dt className="text-muted">WhatsApp institucional</dt>
              <dd className="text-right font-medium">{config['app.whatsapp']}</dd>
            </div>
          )}
        </dl>
      </Card>

      {user.rol === 'admin' && (
        <Link to="/admin" className="flex items-center gap-2 rounded-theme border border-line bg-surface p-3 text-sm hover:bg-surface-raised">
          <ShieldCheck className="size-4 text-primary" aria-hidden /> Ir al panel de administración
        </Link>
      )}

      <p className="pb-2 text-center text-[11px] text-muted">
        Tu perfil solo puede ser modificado por vos. Los roles y el estado de cuenta los gestiona un administrador.
      </p>
    </div>
  );
}
