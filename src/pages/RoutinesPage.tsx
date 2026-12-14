import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, Clock, Copy, ListChecks, Plus, Star, Trash2 } from 'lucide-react';
import type { Routine } from '../types/domain';
import { apiCall, ApiError } from '../api/client';
import type { RoutinesResponse } from '../api/types';
import { useLoader } from '../hooks/useLoader';
import { useToast } from '../components/ui/Toast';
import { Button, buttonStyles } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge, EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { ConfirmDialog } from '../components/ui/Modal';
import { daysLabel, estimateRoutineMinutes } from '../features/routines/routineUtils';
import { useAuth } from '../contexts/AuthContext';

export function RoutinesPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [deleting, setDeleting] = useState<Routine | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, loading, error, reload } = useLoader<RoutinesResponse>(() => apiCall<RoutinesResponse>('routines.list'));

  const handleDuplicate = async (routine: Routine) => {
    setBusy(true);
    try {
      await apiCall('routines.duplicate', { id: routine.id });
      notify('Rutina duplicada.', 'success');
      await reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo duplicar la rutina.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await apiCall('routines.delete', { id: deleting.id });
      notify('Rutina eliminada.', 'success');
      setDeleting(null);
      await reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo eliminar la rutina.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">Rutinas</h1>
          <p className="text-sm text-muted">
            {data ? `${data.routines.length} rutina${data.routines.length === 1 ? '' : 's'} · máximo ${data.maxExercises} ejercicios` : 'Tus planes de entrenamiento'}
          </p>
        </div>
        <Link to="/rutinas/nueva" className={buttonStyles('primary', 'sm')}>
          <Plus className="size-4" aria-hidden /> Nueva
        </Link>
      </div>

      <Link to="/ejercicios" className="flex items-center justify-between rounded-theme border border-line bg-surface px-4 py-3 text-sm hover:bg-surface-raised">
        <span className="flex items-center gap-2">
          <ListChecks className="size-4 text-primary" aria-hidden />
          Biblioteca de ejercicios
        </span>
        <span className="text-muted">Ver →</span>
      </Link>

      {loading && <Spinner label="Cargando rutinas…" />}
      {error && <ErrorState message={error} onRetry={reload} />}

      {data && data.routines.length === 0 && (
        <EmptyState
          icon={<ListChecks className="size-8" aria-hidden />}
          title="Todavía no tenés rutinas"
          description="Creá tu primera rutina y agregá ejercicios de la biblioteca."
          action={
            <Link to="/rutinas/nueva" className={buttonStyles('primary', 'md')}>
              Crear rutina
            </Link>
          }
        />
      )}

      <div className="space-y-3">
        {[...(data?.routines ?? [])]
          .sort((a, b) => Number(b.favorita) - Number(a.favorita) || a.nombre.localeCompare(b.nombre))
          .map((routine) => (
            <Card key={routine.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <button type="button" onClick={() => navigate(`/rutinas/${routine.id}`)} className="min-w-0 flex-1 text-left">
                  <div className="flex items-center gap-2">
                    <h2 className="truncate text-base font-semibold">{routine.nombre}</h2>
                    {routine.favorita && <Star className="size-4 shrink-0 fill-primary text-primary" aria-label="Favorita" />}
                  </div>
                  {routine.descripcion && <p className="mt-0.5 line-clamp-2 text-sm text-muted">{routine.descripcion}</p>}
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span className="flex items-center gap-1">
                      <CalendarDays className="size-3.5" aria-hidden /> {daysLabel(routine.dias)}
                    </span>
                    <span className="flex items-center gap-1">
                      <ListChecks className="size-3.5" aria-hidden /> {routine.ejercicios.length} ejercicios
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="size-3.5" aria-hidden /> ~{estimateRoutineMinutes(routine)} min
                    </span>
                  </div>
                </button>
                <Badge tone={routine.ejercicios.length > (data?.maxExercises ?? 0) ? 'warning' : 'neutral'}>
                  {routine.ejercicios.length}/{data?.maxExercises ?? '—'}
                </Badge>
              </div>

              {routine.ejercicios.length > (data?.maxExercises ?? Infinity) && (
                <p className="mt-2 rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-xs text-amber-300">
                  Esta rutina supera el máximo actual. No se eliminarán ejercicios; se aplicará el límite a nuevas altas.
                </p>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <Link to={`/rutinas/${routine.id}`} className={buttonStyles('secondary', 'sm')}>
                  Editar
                </Link>
                <Link to={`/entrenar?routineId=${routine.id}`} className={buttonStyles('outline', 'sm')}>
                  Entrenar
                </Link>
                <div className="ml-auto flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => handleDuplicate(routine)} disabled={busy} aria-label={`Duplicar ${routine.nombre}`}>
                    <Copy className="size-4" aria-hidden />
                  </Button>
                  {user?.rol !== 'entrenador' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setDeleting(routine)}
                      aria-label={`Eliminar ${routine.nombre}`}
                      className="text-danger"
                    >
                      <Trash2 className="size-4" aria-hidden />
                    </Button>
                  )}
                </div>
              </div>
            </Card>
          ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleting)}
        title="Eliminar rutina"
        message={`¿Eliminás "${deleting?.nombre ?? ''}"? Esta acción no se puede deshacer. El historial de entrenamientos se conserva.`}
        confirmLabel="Eliminar"
        destructive
        loading={busy}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
