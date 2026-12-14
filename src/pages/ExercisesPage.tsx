import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react';
import type { Exercise } from '../types/domain';
import { apiCall, ApiError } from '../api/client';
import type { ExercisesResponse } from '../api/types';
import { useLoader } from '../hooks/useLoader';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/ui/Toast';
import { ExerciseThumb } from '../components/ExerciseThumb';
import { Select } from '../components/ui/Form';
import { Badge, EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { Button } from '../components/ui/Button';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { ExerciseFormModal } from '../features/exercises/ExerciseFormModal';
import { normalizeText } from '../utils/numbers';

export function ExercisesPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [equipment, setEquipment] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [selected, setSelected] = useState<Exercise | null>(null);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [toggling, setToggling] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [deleting, setDeleting] = useState<Exercise | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  const canManage = user?.rol === 'admin' || user?.rol === 'entrenador';

  const { data, loading, error, reload, setData } = useLoader<ExercisesResponse>(() =>
    apiCall<ExercisesResponse>('exercises.list', { includeInactive: canManage }),
  );

  useEffect(() => {
    if (data) setFavoriteIds(data.favoriteIds);
  }, [data]);

  const groups = useMemo(() => Array.from(new Set((data?.exercises ?? []).map((e) => e.grupoMuscular))).sort(), [data]);
  const equipmentList = useMemo(() => Array.from(new Set((data?.exercises ?? []).map((e) => e.equipamiento))).sort(), [data]);

  const filtered = useMemo(() => {
    const q = normalizeText(query);
    return (data?.exercises ?? [])
      .filter((exercise) => (group === 'all' ? true : exercise.grupoMuscular === group))
      .filter((exercise) => (equipment === 'all' ? true : exercise.equipamiento === equipment))
      .filter((exercise) => (difficulty === 'all' ? true : exercise.dificultad === difficulty))
      .filter((exercise) => (onlyFavorites ? favoriteIds.includes(exercise.id) : true))
      .filter((exercise) => (q ? normalizeText(exercise.nombre).includes(q) : true))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [data, query, group, equipment, difficulty, onlyFavorites, favoriteIds]);

  const toggleFavorite = async (exercise: Exercise) => {
    setToggling(true);
    try {
      const response = await apiCall<{ favoriteIds: string[] }>('favorites.toggle', { ejercicioId: exercise.id });
      setFavoriteIds(response.favoriteIds);
    } catch {
      await reload();
    } finally {
      setToggling(false);
    }
  };

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (exercise: Exercise) => {
    setEditing(exercise);
    setSelected(null);
    setFormOpen(true);
  };

  const handleSaved = (saved: Exercise) => {
    setData((current) => {
      const exists = current.exercises.some((item) => item.id === saved.id);
      return {
        ...current,
        exercises: exists
          ? current.exercises.map((item) => (item.id === saved.id ? saved : item))
          : [...current.exercises, saved],
      };
    });
    setEditing(null);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setDeletingBusy(true);
    try {
      await apiCall('exercises.delete', { id: deleting.id });
      notify('Ejercicio eliminado de la biblioteca.', 'success');
      setData((current) => ({
        ...current,
        exercises: current.exercises.filter((item) => item.id !== deleting.id),
        favoriteIds: current.favoriteIds.filter((id) => id !== deleting.id),
      }));
      setSelected(null);
      setDeleting(null);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo eliminar el ejercicio.', 'error');
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link to="/rutinas" className="flex size-9 items-center justify-center rounded-theme hover:bg-surface-raised" aria-label="Volver a rutinas">
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl font-bold">Ejercicios</h1>
          <p className="text-xs text-muted">{filtered.length} de {data?.exercises.length ?? 0} disponibles</p>
        </div>
        {canManage && (
          <Button size="sm" onClick={openNew} icon={<Plus className="size-4" aria-hidden />}>
            Nuevo
          </Button>
        )}
      </div>

      <div className="space-y-2 rounded-theme border border-line bg-surface p-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar ejercicio…"
            aria-label="Buscar ejercicio"
            className="w-full rounded-theme border border-line bg-input py-2.5 pl-9 pr-3 text-sm placeholder:text-muted/70 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Select label="Grupo muscular" value={group} onChange={(e) => setGroup(e.target.value)}>
            <option value="all">Todos</option>
            {groups.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </Select>
          <Select label="Equipamiento" value={equipment} onChange={(e) => setEquipment(e.target.value)}>
            <option value="all">Todos</option>
            {equipmentList.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </Select>
          <Select label="Dificultad" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="all">Todas</option>
            <option value="principiante">Principiante</option>
            <option value="intermedio">Intermedio</option>
            <option value="avanzado">Avanzado</option>
          </Select>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={onlyFavorites}
            onChange={(e) => setOnlyFavorites(e.target.checked)}
            className="size-4 accent-[var(--theme-primary)]"
          />
          Solo favoritos
        </label>
      </div>

      {loading && <Spinner label="Cargando ejercicios…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && filtered.length === 0 && (
        <EmptyState icon={<Search className="size-7" aria-hidden />} title="Sin resultados" description="Probá con otro nombre o quitá filtros." />
      )}

      <ul className="space-y-2">
        {filtered.map((exercise) => (
          <li key={exercise.id} className="flex items-center gap-2 rounded-theme border border-line bg-surface p-3">
            <button type="button" onClick={() => setSelected(exercise)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <ExerciseThumb exercise={exercise} className="size-14" />
              <span className="min-w-0">
                <span className="block truncate font-medium">{exercise.nombre}</span>
                <span className="mt-0.5 block truncate text-xs text-muted">
                  {exercise.grupoMuscular} · {exercise.equipamiento}
                </span>
                <span className="mt-1 flex flex-wrap gap-1">
                  <Badge tone={exercise.dificultad === 'avanzado' ? 'danger' : exercise.dificultad === 'intermedio' ? 'warning' : 'success'}>
                    {exercise.dificultad}
                  </Badge>
                  {!exercise.activo && <Badge tone="danger">Inactivo</Badge>}
                </span>
              </span>
            </button>
            {canManage && (
              <>
                <button
                  type="button"
                  onClick={() => openEdit(exercise)}
                  aria-label={`Editar ${exercise.nombre}`}
                  className="flex size-9 items-center justify-center rounded-full text-muted hover:bg-surface-raised hover:text-fg"
                >
                  <Pencil className="size-4" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(exercise)}
                  aria-label={`Eliminar ${exercise.nombre}`}
                  className="flex size-9 items-center justify-center rounded-full text-danger hover:bg-surface-raised"
                >
                  <Trash2 className="size-4" aria-hidden />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => toggleFavorite(exercise)}
              disabled={toggling}
              aria-label={favoriteIds.includes(exercise.id) ? 'Quitar de favoritos' : 'Agregar a favoritos'}
              className="flex size-10 items-center justify-center rounded-full hover:bg-surface-raised"
            >
              <Star
                className={`size-5 ${favoriteIds.includes(exercise.id) ? 'fill-primary text-primary' : 'text-muted'}`}
                aria-hidden
              />
            </button>
          </li>
        ))}
      </ul>

      <Modal
        open={Boolean(selected)}
        title={selected?.nombre ?? ''}
        onClose={() => setSelected(null)}
        footer={
          canManage && selected ? (
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setDeleting(selected)}
                icon={<Trash2 className="size-4" aria-hidden />}
                className="border-danger/40 text-danger"
              >
                Eliminar
              </Button>
              <Button onClick={() => openEdit(selected)} icon={<Pencil className="size-4" aria-hidden />}>
                Editar
              </Button>
            </div>
          ) : undefined
        }
      >
        {selected && (
          <div className="space-y-4">
            <ExerciseThumb exercise={selected} className="aspect-video w-full" />
            {!selected.imagenUrl && (
              <p className="rounded-theme border border-dashed border-line px-3 py-2 text-xs text-muted">
                Este ejercicio todavía no tiene imagen cargada. {canManage ? 'Usá “Editar” para subir una foto.' : 'Consultá a tu entrenador.'}
              </p>
            )}
            <div className="flex flex-wrap gap-1.5">
              <Badge tone="primary">{selected.grupoMuscular}</Badge>
              <Badge>{selected.equipamiento}</Badge>
              <Badge tone="neutral">{selected.dificultad}</Badge>
              {!selected.activo && <Badge tone="danger">Inactivo</Badge>}
            </div>
            {selected.descripcion && <p className="text-sm text-muted">{selected.descripcion}</p>}
            {selected.instrucciones && (
              <div>
                <h3 className="text-sm font-semibold">Ejecución</h3>
                <p className="mt-1 whitespace-pre-line text-sm text-muted">{selected.instrucciones}</p>
              </div>
            )}
            {selected.musculosSecundarios.length > 0 && (
              <p className="text-xs text-muted">
                <span className="font-medium text-fg">Secundarios:</span> {selected.musculosSecundarios.join(', ')}
              </p>
            )}
            <p className="text-[11px] text-muted">
              Fuente: {selected.fuente}
              {selected.licencia ? ` · Licencia: ${selected.licencia}` : ''}
              {selected.atribucion ? ` · ${selected.atribucion}` : ''}
            </p>
            {selected.urlOrigen && (
              <a href={selected.urlOrigen} target="_blank" rel="noreferrer noopener" className="inline-block text-sm font-medium text-primary underline-offset-2 hover:underline">
                Ver recurso original
              </a>
            )}
            <Button variant="outline" className="w-full" onClick={() => toggleFavorite(selected)}>
              <Star className={`size-4 ${favoriteIds.includes(selected.id) ? 'fill-primary text-primary' : ''}`} aria-hidden />
              {favoriteIds.includes(selected.id) ? 'Quitar de favoritos' : 'Agregar a favoritos'}
            </Button>
          </div>
        )}
      </Modal>

      <ExerciseFormModal
        open={formOpen}
        exercise={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Eliminar ejercicio"
        message={`¿Eliminás "${deleting?.nombre ?? ''}" de la biblioteca? Si está incluido en rutinas o historial, no se borrará; en ese caso podés desactivarlo.`}
        confirmLabel="Eliminar"
        destructive
        loading={deletingBusy}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
