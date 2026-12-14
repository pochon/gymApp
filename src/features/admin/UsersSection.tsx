import { useMemo, useState } from 'react';
import { Pencil, Search, Users } from 'lucide-react';
import type { User } from '../../types/domain';
import { apiCall, ApiError } from '../../api/client';
import type { UsersResponse } from '../../api/types';
import { useLoader } from '../../hooks/useLoader';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../components/ui/Toast';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge, ErrorState, Spinner, Switch } from '../../components/ui/Feedback';
import { Input, Select } from '../../components/ui/Form';
import { Modal } from '../../components/ui/Modal';
import { normalizeText } from '../../utils/numbers';

const ROLE_LABEL: Record<User['rol'], string> = { admin: 'Administrador', entrenador: 'Entrenador', alumno: 'Alumno' };

export function UsersSection() {
  const { user: me } = useAuth();
  const { notify } = useToast();
  const [query, setQuery] = useState('');
  const [role, setRole] = useState('all');
  const [editing, setEditing] = useState<User | null>(null);
  const [draft, setDraft] = useState<Partial<User>>({});
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const { data, loading, error, reload } = useLoader<UsersResponse>(() => apiCall<UsersResponse>('users.list'));

  const filtered = useMemo(() => {
    const q = normalizeText(query);
    return (data?.users ?? [])
      .filter((user) => (role === 'all' ? true : user.rol === role))
      .filter((user) => (q ? normalizeText(`${user.nombre} ${user.apellido} ${user.email}`).includes(q) : true))
      .sort((a, b) => a.apellido.localeCompare(b.apellido));
  }, [data, query, role]);

  const openEdit = (user: User) => {
    setEditing(user);
    setDraft({ ...user });
  };

  const saveUser = async () => {
    if (!editing) return;
    setSaving(true);
    try {
      await apiCall('users.save', { user: { ...draft, id: editing.id } });
      notify('Usuario actualizado.', 'success');
      setEditing(null);
      await reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo guardar el usuario.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (user: User) => {
    setBusyId(user.id);
    try {
      await apiCall('users.setActive', { id: user.id, activo: !user.activo });
      notify(user.activo ? 'Cuenta desactivada.' : 'Cuenta activada.', 'success');
      await reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo cambiar el estado.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <CardHeader
          title="Usuarios"
          subtitle={`${data?.users.length ?? 0} cuentas registradas. Roles y estado se verifican en el backend.`}
          icon={<Users className="size-5" aria-hidden />}
        />
        <div className="grid gap-2 sm:grid-cols-[1fr_11rem]">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por nombre o correo…"
              aria-label="Buscar usuarios"
              className="w-full rounded-theme border border-line bg-input py-2.5 pl-9 pr-3 text-sm"
            />
          </div>
          <Select label="Rol" value={role} onChange={(event) => setRole(event.target.value)} wrapperClassName="[&>label]:sr-only">
            <option value="all">Todos los roles</option>
            <option value="admin">Administradores</option>
            <option value="entrenador">Entrenadores</option>
            <option value="alumno">Alumnos</option>
          </Select>
        </div>
      </Card>

      {loading && <Spinner label="Cargando usuarios…" />}
      {error && <ErrorState message={error} onRetry={reload} />}

      <ul className="space-y-2">
        {filtered.map((user) => (
          <li key={user.id} className="rounded-theme border border-line bg-surface p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {user.nombre} {user.apellido} {user.id === me?.id && <span className="text-xs font-normal text-muted">(vos)</span>}
                </p>
                <p className="truncate text-xs text-muted">{user.email}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  <Badge tone={user.rol === 'admin' ? 'primary' : user.rol === 'entrenador' ? 'success' : 'neutral'}>{ROLE_LABEL[user.rol]}</Badge>
                  {!user.activo && <Badge tone="danger">Inactiva</Badge>}
                </div>
              </div>
              <div className="flex flex-col items-end gap-2">
                <Switch checked={user.activo} onChange={() => toggleActive(user)} label={`Activar cuenta de ${user.nombre}`} disabled={busyId === user.id || user.id === me?.id} />
                <Button variant="outline" size="sm" onClick={() => openEdit(user)} icon={<Pencil className="size-3.5" aria-hidden />}>
                  Editar
                </Button>
              </div>
            </div>
            {user.objetivo && <p className="mt-1 truncate text-xs text-muted">Objetivo: {user.objetivo}</p>}
          </li>
        ))}
      </ul>

      <p className="text-[11px] text-muted">
        Alta de usuarios y restablecimiento de contraseñas: se gestionan con el backend de Apps Script (invitación/credencial temporal).
        En modo demo no se simula el envío de correos.
      </p>

      <Modal
        open={Boolean(editing)}
        title={editing ? `Editar ${editing.nombre} ${editing.apellido}` : 'Editar usuario'}
        onClose={() => setEditing(null)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setEditing(null)}>Cancelar</Button>
            <Button onClick={saveUser} loading={saving}>Guardar</Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <Input label="Nombre" value={draft.nombre ?? ''} onChange={(e) => setDraft({ ...draft, nombre: e.target.value })} />
          <Input label="Apellido" value={draft.apellido ?? ''} onChange={(e) => setDraft({ ...draft, apellido: e.target.value })} />
          <Input label="Nombre visible" value={draft.nombreVisible ?? ''} onChange={(e) => setDraft({ ...draft, nombreVisible: e.target.value })} wrapperClassName="col-span-2" />
          <Input label="Correo" type="email" value={draft.email ?? ''} onChange={(e) => setDraft({ ...draft, email: e.target.value })} wrapperClassName="col-span-2" />
          <Input label="WhatsApp" value={draft.whatsapp ?? ''} onChange={(e) => setDraft({ ...draft, whatsapp: e.target.value })} optional />
          <Select label="Rol" value={draft.rol ?? 'alumno'} onChange={(e) => setDraft({ ...draft, rol: e.target.value as User['rol'] })}>
            <option value="alumno">Alumno</option>
            <option value="entrenador">Entrenador</option>
            <option value="admin">Administrador</option>
          </Select>
          <Input label="Objetivo" value={draft.objetivo ?? ''} onChange={(e) => setDraft({ ...draft, objetivo: e.target.value })} wrapperClassName="col-span-2" optional />
        </div>
      </Modal>
    </div>
  );
}
