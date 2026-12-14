import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CalendarDays, ChevronRight, ListChecks, Play, Plus, Share2, Timer, Trash2 } from 'lucide-react';
import type { Exercise, Routine, Workout } from '../types/domain';
import { apiCall, ApiError } from '../api/client';
import type { ExercisesResponse, RoutinesResponse, WorkoutsResponse } from '../api/types';
import { useLoader } from '../hooks/useLoader';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../components/ui/Toast';
import { Button, buttonStyles } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge, EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { ConfirmDialog } from '../components/ui/Modal';
import { daysLabel, estimateRoutineMinutes } from '../features/routines/routineUtils';
import { createEmptyWorkout, createWorkoutFromRoutine, routinesForDate } from '../features/workout/workoutUtils';
import { formatDateLong, formatDuration, formatTime, todayKey } from '../utils/date';
import { RoutinePdfModal } from '../features/pdf/RoutinePdfModal';

interface TrainData {
  routines: Routine[];
  exercises: Exercise[];
  workouts: Workout[];
  max: number;
}

export function TrainPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const selectedFromQuery = params.get('routineId');
  const [startingId, setStartingId] = useState<string | null>(null);
  const [discard, setDiscard] = useState<Workout | null>(null);
  const [pdfRoutine, setPdfRoutine] = useState<Routine | null>(null);
  const [busy, setBusy] = useState(false);

  const { data, loading, error, reload } = useLoader<TrainData>(async () => {
    const [routines, exercises, workouts] = await Promise.all([
      apiCall<RoutinesResponse>('routines.list'),
      apiCall<ExercisesResponse>('exercises.list'),
      apiCall<WorkoutsResponse>('workouts.list'),
    ]);
    return { routines: routines.routines, exercises: exercises.exercises, workouts: workouts.workouts, max: routines.maxExercises };
  });

  const today = todayKey();
  const todayRoutines = useMemo(() => routinesForDate(data?.routines ?? [], today), [data, today]);
  const inProgress = useMemo(
    () => (data?.workouts ?? []).filter((workout) => workout.estado !== 'finalizado').sort((a, b) => b.inicioEn.localeCompare(a.inicioEn)),
    [data],
  );

  const start = async (routine: Routine) => {
    if (!user) return;
    setStartingId(routine.id);
    try {
      const workout = createWorkoutFromRoutine(routine, data?.exercises ?? [], user.id);
      await apiCall('workouts.save', { workout });
      navigate(`/entrenar/sesion/${workout.id}`);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo iniciar el entrenamiento.', 'error');
    } finally {
      setStartingId(null);
    }
  };

  const startFree = async () => {
    if (!user) return;
    setStartingId('free');
    try {
      const workout = createEmptyWorkout(user.id);
      await apiCall('workouts.save', { workout });
      navigate(`/entrenar/sesion/${workout.id}`);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo iniciar el entrenamiento.', 'error');
    } finally {
      setStartingId(null);
    }
  };

  const discardWorkout = async () => {
    if (!discard) return;
    setBusy(true);
    try {
      await apiCall('workouts.delete', { id: discard.id });
      notify('Entrenamiento descartado.', 'success');
      setDiscard(null);
      await reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo descartar.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const orderedRoutines = useMemo(() => {
    const routines = data?.routines ?? [];
    if (selectedFromQuery) {
      const selected = routines.find((r) => r.id === selectedFromQuery);
      if (selected) return [selected, ...routines.filter((r) => r.id !== selected.id)];
    }
    return [...routines].sort((a, b) => Number(todayRoutines.includes(b)) - Number(todayRoutines.includes(a)));
  }, [data, selectedFromQuery, todayRoutines]);

  if (loading) return <Spinner label="Preparando entrenamiento…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Entrenar</h1>
        <p className="text-sm text-muted">{formatDateLong(today)}</p>
      </div>

      {inProgress.length > 0 && (
        <Card className="border-primary/40 bg-primary/5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <Badge tone="primary">En curso</Badge>
              <h2 className="mt-2 text-base font-semibold">{inProgress[0].rutinaNombre}</h2>
              <p className="mt-0.5 text-sm text-muted">
                Iniciado a las {formatTime(inProgress[0].inicioEn)} · {inProgress[0].ejercicios.length} ejercicios
              </p>
            </div>
            <Timer className="size-6 text-primary" aria-hidden />
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={() => navigate(`/entrenar/sesion/${inProgress[0].id}`)} className={buttonStyles('primary', 'md', 'flex-1')}>
              <Play className="size-4" aria-hidden /> Continuar
            </button>
            <Button variant="outline" onClick={() => setDiscard(inProgress[0])} aria-label="Descartar entrenamiento">
              <Trash2 className="size-4 text-danger" aria-hidden />
            </Button>
          </div>
        </Card>
      )}

      <Card>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Entrenamiento libre</h2>
            <p className="text-sm text-muted">Sin rutina. Agregá ejercicios mientras entrenás.</p>
          </div>
          <Button variant="outline" size="sm" onClick={startFree} loading={startingId === 'free'} icon={<Plus className="size-4" aria-hidden />}>
            Empezar
          </Button>
        </div>
      </Card>

      <div>
        <h2 className="mb-2 text-base font-semibold">Tus rutinas</h2>
        {orderedRoutines.length === 0 ? (
          <EmptyState
            icon={<ListChecks className="size-8" aria-hidden />}
            title="No tenés rutinas"
            description="Creá una rutina para iniciar un entrenamiento guiado."
            action={
              <button type="button" onClick={() => navigate('/rutinas/nueva')} className={buttonStyles('primary', 'md')}>
                Crear rutina
              </button>
            }
          />
        ) : (
          <div className="space-y-2">
            {orderedRoutines.map((routine) => {
              const isToday = todayRoutines.some((item) => item.id === routine.id);
              return (
                <Card key={routine.id} className="p-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-semibold">{routine.nombre}</h3>
                        {isToday && <Badge tone="primary">Hoy</Badge>}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        <CalendarDays className="mr-1 inline size-3.5" aria-hidden />
                        {daysLabel(routine.dias)} · {routine.ejercicios.length} ejercicios · ~{estimateRoutineMinutes(routine)} min
                      </p>
                    </div>
                    <Button
                      size="sm"
                      onClick={() => start(routine)}
                      loading={startingId === routine.id}
                      disabled={routine.ejercicios.length === 0}
                      icon={<Play className="size-4" aria-hidden />}
                    >
                      Empezar
                    </Button>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <button type="button" onClick={() => navigate(`/rutinas/${routine.id}`)} className="flex items-center gap-0.5 text-xs text-muted hover:text-fg">
                      Ver rutina <ChevronRight className="size-3.5" aria-hidden />
                    </button>
                    <button type="button" onClick={() => setPdfRoutine(routine)} className="flex items-center gap-1 text-xs text-primary hover:underline">
                      <Share2 className="size-3.5" aria-hidden /> Compartir PDF
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {inProgress.length > 1 && (
        <div className="space-y-1">
          <h2 className="text-sm font-semibold">Otros entrenamientos sin finalizar</h2>
          {inProgress.slice(1).map((workout) => (
            <button
              key={workout.id}
              type="button"
              onClick={() => navigate(`/entrenar/sesion/${workout.id}`)}
              className="flex w-full items-center justify-between rounded-theme border border-line bg-surface px-3 py-2 text-sm"
            >
              <span>{workout.rutinaNombre} · {workout.fecha}</span>
              <span className="text-muted">{formatDuration(workout.duracionSegundos)}</span>
            </button>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(discard)}
        title="Descartar entrenamiento"
        message="Se eliminará esta sesión y las series registradas. Esta acción no se puede deshacer."
        confirmLabel="Descartar"
        destructive
        loading={busy}
        onCancel={() => setDiscard(null)}
        onConfirm={discardWorkout}
      />

      <RoutinePdfModal
        open={Boolean(pdfRoutine)}
        onClose={() => setPdfRoutine(null)}
        routine={pdfRoutine}
        exercises={data?.exercises ?? []}
        dateKey={today}
      />
    </div>
  );
}
