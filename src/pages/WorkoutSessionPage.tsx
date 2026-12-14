import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Circle,
  Minus,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Save,
  SkipForward,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import type { Exercise, Routine, Workout, WorkoutSet } from '../types/domain';
import { apiCall, ApiError } from '../api/client';
import type { ExercisesResponse, RoutinesResponse, WorkoutsResponse } from '../api/types';
import { useLoader } from '../hooks/useLoader';
import { useConfig } from '../contexts/ConfigContext';
import { useToast } from '../components/ui/Toast';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ErrorState, Spinner } from '../components/ui/Feedback';
import { ConfirmDialog, Modal } from '../components/ui/Modal';
import { ExercisePicker } from '../features/exercises/ExercisePicker';
import { ExerciseThumb } from '../components/ExerciseThumb';
import {
  applyWorkoutToRoutine,
  workoutCompletedSets,
  workoutReps,
  workoutVolume,
  workoutTotalSets,
} from '../features/workout/workoutUtils';
import { routineRestFor } from '../features/workout/workoutUtils';
import { formatClock, formatDuration, formatTime } from '../utils/date';
import { formatVolume, parseNumberOrNull } from '../utils/numbers';
import { newId } from '../utils/id';

interface SessionData {
  workout: Workout;
  routines: Routine[];
  exercises: Exercise[];
}

export function WorkoutSessionPage() {
  const { workoutId = '' } = useParams();
  const navigate = useNavigate();
  const { config } = useConfig();
  const { notify } = useToast();
  const unit = config['training.weightUnit'];

  const { data, loading, error, reload } = useLoader<SessionData>(async () => {
    const [workouts, routines, exercises] = await Promise.all([
      apiCall<WorkoutsResponse>('workouts.list'),
      apiCall<RoutinesResponse>('routines.list'),
      apiCall<ExercisesResponse>('exercises.list'),
    ]);
    const workout = workouts.workouts.find((item) => item.id === workoutId);
    if (!workout) throw new ApiError('NOT_FOUND', 'El entrenamiento no existe o no tenés acceso.');
    return { workout, routines: routines.routines, exercises: exercises.exercises };
  }, [workoutId]);

  const [workout, setWorkout] = useState<Workout | null>(null);
  const [initialized, setInitialized] = useState(false);
  const [runSince, setRunSince] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [restEndsAt, setRestEndsAt] = useState<number | null>(null);
  const [restTotal, setRestTotal] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [summaryOpen, setSummaryOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [routineConfirm, setRoutineConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const workoutRef = useRef<Workout | null>(null);
  workoutRef.current = workout;

  useEffect(() => {
    if (data && !initialized) {
      setWorkout(structuredClone(data.workout));
      setRunSince(data.workout.estado === 'en_curso' ? Date.now() : null);
      setInitialized(true);
    }
  }, [data, initialized]);

  useEffect(() => {
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const elapsed = useMemo(() => {
    if (!workout) return 0;
    if (workout.estado !== 'en_curso' || !runSince) return workout.duracionSegundos;
    return workout.duracionSegundos + Math.floor((now - runSince) / 1000);
  }, [workout, runSince, now]);

  const remainingRest = restEndsAt ? Math.max(0, Math.ceil((restEndsAt - now) / 1000)) : 0;
  const restProgress = restTotal > 0 ? remainingRest / restTotal : 0;

  useEffect(() => {
    if (!restEndsAt) return;
    if (remainingRest <= 0) {
      setRestEndsAt(null);
      if ('vibrate' in navigator) navigator.vibrate([180, 80, 180]);
      notify('Descanso terminado. ¡A la siguiente serie!', 'info');
    }
  }, [remainingRest, restEndsAt, notify]);

  const persist = useCallback(async (value: Workout, silent = true) => {
    setSaveState('saving');
    try {
      await apiCall('workouts.save', { workout: value });
      setSaveState('saved');
    } catch (err) {
      setSaveState('error');
      if (!silent) notify(err instanceof ApiError ? err.message : 'No se pudo guardar.', 'error');
      throw err;
    }
  }, [notify]);

  // Autoguardado con debounce: los cambios se persisten solos.
  useEffect(() => {
    if (!initialized || !workout) return;
    const timer = window.setTimeout(() => {
      void persist(workout).catch(() => undefined);
    }, 800);
    return () => window.clearTimeout(timer);
  }, [workout, initialized, persist]);

  const updateWorkout = (updater: (current: Workout) => Workout) => {
    setWorkout((current) => (current ? updater(current) : current));
  };

  const updateSet = (exerciseId: string, setId: string, patch: Partial<WorkoutSet>) => {
    updateWorkout((current) => ({
      ...current,
      ejercicios: current.ejercicios.map((exercise) =>
        exercise.id === exerciseId
          ? {
              ...exercise,
              series: exercise.series.map((set) => (set.id === setId ? { ...set, ...patch } : set)),
            }
          : exercise,
      ),
    }));
  };

  const toggleSet = (exerciseId: string, set: WorkoutSet) => {
    const nextCompleted = !set.completada;
    updateSet(exerciseId, set.id, { completada: nextCompleted });
    if (nextCompleted) {
      const exercise = workout?.ejercicios.find((item) => item.id === exerciseId);
      const routine = data?.routines.find((item) => item.id === workout?.rutinaId);
      const seconds =
        routine && exercise
          ? routineRestFor(routine, exercise.ejercicioId)
          : config['training.defaultRestSeconds'];
      if (seconds > 0) {
        setRestTotal(seconds);
        setRestEndsAt(Date.now() + seconds * 1000);
      }
    }
  };

  const addSet = (exerciseId: string) => {
    updateWorkout((current) => ({
      ...current,
      ejercicios: current.ejercicios.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        const last = exercise.series[exercise.series.length - 1];
        return {
          ...exercise,
          series: [
            ...exercise.series,
            {
              id: newId('ws'),
              orden: exercise.series.length,
              peso: last?.peso ?? null,
              repeticiones: last?.repeticiones ?? 10,
              completada: false,
              tipo: 'normal',
            },
          ],
        };
      }),
    }));
  };

  const removeSet = (exerciseId: string, setId: string) => {
    updateWorkout((current) => ({
      ...current,
      ejercicios: current.ejercicios.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        if (exercise.series.length <= 1) return exercise;
        return {
          ...exercise,
          series: exercise.series.filter((set) => set.id !== setId).map((set, index) => ({ ...set, orden: index })),
        };
      }),
    }));
  };

  const addExercise = (exercise: Exercise) => {
    updateWorkout((current) => ({
      ...current,
      ejercicios: [
        ...current.ejercicios,
        {
          id: newId('we'),
          ejercicioId: exercise.id,
          nombre: exercise.nombre,
          orden: current.ejercicios.length,
          notas: '',
          series: Array.from({ length: 3 }, (_, index) => ({
            id: newId('ws'),
            orden: index,
            peso: null,
            repeticiones: 10,
            completada: false,
            tipo: 'normal' as const,
          })),
        },
      ],
    }));
    setPickerOpen(false);
    notify(`${exercise.nombre} agregado al entrenamiento.`, 'success');
  };

  const removeExercise = (exerciseId: string) => {
    updateWorkout((current) => ({
      ...current,
      ejercicios: current.ejercicios.filter((exercise) => exercise.id !== exerciseId).map((exercise, index) => ({ ...exercise, orden: index })),
    }));
  };

  const pause = async () => {
    if (!workout) return;
    const next: Workout = { ...workout, estado: 'pausado', duracionSegundos: elapsed };
    setWorkout(next);
    setRunSince(null);
    await persist(next, false);
    notify('Entrenamiento pausado.', 'info');
  };

  const resume = async () => {
    if (!workout) return;
    const next: Workout = { ...workout, estado: 'en_curso' };
    setWorkout(next);
    setRunSince(Date.now());
    await persist(next, false);
  };

  const finish = async () => {
    if (!workout) return;
    setBusy(true);
    try {
      const next: Workout = {
        ...workout,
        estado: 'finalizado',
        duracionSegundos: elapsed,
        finEn: new Date().toISOString(),
      };
      setWorkout(next);
      setRunSince(null);
      await persist(next, false);
      setSummaryOpen(true);
    } finally {
      setBusy(false);
    }
  };

  const saveManually = async () => {
    if (!workout) return;
    setBusy(true);
    try {
      await persist(workout, false);
      notify('Cambios guardados.', 'success');
    } catch {
      // El error ya se informa desde persist.
    } finally {
      setBusy(false);
    }
  };

  const applyToRoutine = async () => {
    if (!workout || !workout.rutinaId) return;
    const routine = data?.routines.find((item) => item.id === workout.rutinaId);
    if (!routine) {
      notify('La rutina original ya no está disponible.', 'error');
      return;
    }
    setBusy(true);
    try {
      const updated = applyWorkoutToRoutine(routine, workout);
      await apiCall('routines.save', { routine: updated });
      notify('Rutina actualizada con los valores ejecutados.', 'success');
      setRoutineConfirm(false);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo actualizar la rutina.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const removeWorkout = async () => {
    if (!workout) return;
    setBusy(true);
    try {
      await apiCall('workouts.delete', { id: workout.id });
      notify('Entrenamiento eliminado.', 'success');
      navigate('/progreso', { replace: true });
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo eliminar.', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Spinner label="Cargando entrenamiento…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!workout) return null;

  const finished = workout.estado === 'finalizado';
  const paused = workout.estado === 'pausado';
  const volume = workoutVolume(workout);
  const routine = data?.routines.find((item) => item.id === workout.rutinaId);

  return (
    <div className="space-y-4 pb-8">
      <div className="flex items-center justify-between gap-2">
        <button type="button" onClick={() => navigate('/entrenar')} className="flex items-center gap-1 text-sm text-muted hover:text-fg">
          <ArrowLeft className="size-4" aria-hidden /> Entrenar
        </button>
        <span className="text-xs text-muted" aria-live="polite">
          {saveState === 'saving' && 'Guardando…'}
          {saveState === 'saved' && 'Guardado ✓'}
          {saveState === 'error' && <span className="text-danger">Sin guardar</span>}
        </span>
      </div>

      <div>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold">{workout.rutinaNombre}</h1>
          {finished && <span className="rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-semibold uppercase text-success">Finalizado</span>}
          {paused && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase text-amber-400">Pausado</span>}
        </div>
        <p className="text-sm text-muted">
          {workout.fecha} · Inicio {formatTime(workout.inicioEn)} · {formatDuration(elapsed)}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-theme border border-line bg-surface p-2.5 text-center">
          <p className="text-[10px] uppercase tracking-wide text-muted">Series</p>
          <p className="text-lg font-semibold tabular">
            {workoutCompletedSets(workout)}/{workoutTotalSets(workout)}
          </p>
        </div>
        <div className="rounded-theme border border-line bg-surface p-2.5 text-center">
          <p className="text-[10px] uppercase tracking-wide text-muted">Volumen</p>
          <p className="text-lg font-semibold tabular">{formatVolume(volume, unit)}</p>
        </div>
        <div className="rounded-theme border border-line bg-surface p-2.5 text-center">
          <p className="text-[10px] uppercase tracking-wide text-muted">Reps</p>
          <p className="text-lg font-semibold tabular">{workoutReps(workout)}</p>
        </div>
      </div>

      <div className="flex gap-2">
        {!finished && (
          <Button
            variant={paused ? 'success' : 'secondary'}
            className="flex-1"
            onClick={paused ? resume : pause}
            icon={paused ? <Play className="size-4" aria-hidden /> : <Pause className="size-4" aria-hidden />}
          >
            {paused ? 'Reanudar' : 'Pausar'}
          </Button>
        )}
        {!finished ? (
          <Button className="flex-1" onClick={finish} loading={busy} icon={<CheckCircle2 className="size-4" aria-hidden />}>
            Finalizar
          </Button>
        ) : (
          <Button className="flex-1" onClick={saveManually} loading={busy} icon={<Save className="size-4" aria-hidden />}>
            Guardar cambios
          </Button>
        )}
      </div>

      {restEndsAt && remainingRest > 0 && (
        <div className="sticky top-14 z-20 overflow-hidden rounded-theme border border-primary/40 bg-surface-raised shadow-lg">
          <div className="flex items-center gap-3 p-3">
            <Timer className="size-5 text-primary" aria-hidden />
            <div className="flex-1">
              <p className="text-xs text-muted">Descanso</p>
              <p className="text-xl font-bold tabular">{formatClock(remainingRest)}</p>
            </div>
            <Button variant="outline" size="sm" onClick={() => { setRestEndsAt(restEndsAt + 15000); setRestTotal(restTotal + 15); }}>
              +15s
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setRestEndsAt(null)} aria-label="Saltar descanso">
              <SkipForward className="size-4" aria-hidden />
            </Button>
          </div>
          <div className="h-1 bg-input">
            <div className="h-full bg-primary transition-all duration-300" style={{ width: `${Math.round(restProgress * 100)}%` }} />
          </div>
        </div>
      )}

      {finished && (
        <div className="rounded-theme border border-line bg-surface p-3 text-sm">
          <p className="font-medium">Entrenamiento finalizado</p>
          <p className="mt-0.5 text-muted">
            Podés corregir peso, repeticiones, series o notas. Los cambios se guardan y recalculan tus estadísticas, sin modificar la rutina original.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setRoutineConfirm(true)} disabled={!workout.rutinaId} icon={<RefreshCw className="size-4" aria-hidden />}>
              Actualizar rutina con estos valores
            </Button>
            <Button variant="ghost" size="sm" className="text-danger" onClick={() => setDeleteOpen(true)} icon={<Trash2 className="size-4" aria-hidden />}>
              Eliminar
            </Button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {workout.ejercicios.map((exercise, exerciseIndex) => (
          <Card key={exercise.id} className="p-3">
            <div className="flex items-start gap-2">
              <span className="mt-1 text-xs font-semibold text-muted tabular">{exerciseIndex + 1}</span>
              {(() => {
                const catalogExercise = data?.exercises.find((item) => item.id === exercise.ejercicioId);
                return catalogExercise ? <ExerciseThumb exercise={catalogExercise} className="size-10" /> : <div className="size-10" />;
              })()}
              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold">{exercise.nombre}</h2>
                <p className="text-xs text-muted">{exercise.series.filter((set) => set.completada).length} de {exercise.series.length} series completadas</p>
              </div>
              <button
                type="button"
                onClick={() => removeExercise(exercise.id)}
                className="rounded p-1.5 text-muted hover:bg-surface-raised hover:text-danger"
                aria-label={`Quitar ${exercise.nombre}`}
              >
                <X className="size-4" aria-hidden />
              </button>
            </div>

            <div className="mt-3 space-y-1.5">
              <div className="grid grid-cols-[2rem_1fr_1fr_2.5rem_2rem] items-center gap-1.5 px-1 text-[10px] uppercase tracking-wide text-muted">
                <span>#</span>
                <span>Peso ({unit})</span>
                <span>Reps</span>
                <span className="text-center">OK</span>
                <span />
              </div>
              {exercise.series.map((set, setIndex) => (
                <div
                  key={set.id}
                  className={`grid grid-cols-[2rem_1fr_1fr_2.5rem_2rem] items-center gap-1.5 rounded-theme px-1 py-1 ${set.completada ? 'bg-success/10' : ''}`}
                >
                  <span className="text-center text-xs text-muted tabular">{setIndex + 1}</span>
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.5"
                    min={0}
                    value={set.peso ?? ''}
                    onChange={(event) => updateSet(exercise.id, set.id, { peso: parseNumberOrNull(event.target.value) })}
                    placeholder="—"
                    aria-label={`Peso serie ${setIndex + 1} de ${exercise.nombre}`}
                    className="w-full rounded border border-line bg-input px-2 py-2 text-center text-sm tabular"
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    value={set.repeticiones || ''}
                    onChange={(event) => updateSet(exercise.id, set.id, { repeticiones: Math.max(0, Number(event.target.value) || 0) })}
                    aria-label={`Repeticiones serie ${setIndex + 1} de ${exercise.nombre}`}
                    className="w-full rounded border border-line bg-input px-2 py-2 text-center text-sm tabular"
                  />
                  <button
                    type="button"
                    onClick={() => toggleSet(exercise.id, set)}
                    aria-pressed={set.completada}
                    aria-label={`Marcar serie ${setIndex + 1} como completada`}
                    className={`mx-auto flex size-9 items-center justify-center rounded-full border ${
                      set.completada ? 'border-success bg-success text-success-contrast' : 'border-line text-muted'
                    }`}
                  >
                    {set.completada ? <Check className="size-4" aria-hidden /> : <Circle className="size-4" aria-hidden />}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeSet(exercise.id, set.id)}
                    disabled={exercise.series.length <= 1}
                    className="flex size-8 items-center justify-center rounded text-muted hover:text-danger disabled:opacity-30"
                    aria-label={`Eliminar serie ${setIndex + 1}`}
                  >
                    <Minus className="size-4" aria-hidden />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-2 flex items-center gap-2">
              <Button variant="outline" size="sm" onClick={() => addSet(exercise.id)} icon={<Plus className="size-3.5" aria-hidden />}>
                Serie
              </Button>
              <span className="text-xs text-muted">
                Descanso: {routine ? routineRestFor(routine, exercise.ejercicioId) : config['training.defaultRestSeconds']}s
              </span>
            </div>

            <input
              type="text"
              value={exercise.notas}
              onChange={(event) =>
                updateWorkout((current) => ({
                  ...current,
                  ejercicios: current.ejercicios.map((item) => (item.id === exercise.id ? { ...item, notas: event.target.value } : item)),
                }))
              }
              placeholder="Notas del ejercicio…"
              className="mt-2 w-full rounded border border-line bg-input px-2 py-1.5 text-sm placeholder:text-muted/60"
            />
          </Card>
        ))}
      </div>

      <Button variant="outline" className="w-full" onClick={() => setPickerOpen(true)} icon={<Plus className="size-4" aria-hidden />}>
        Agregar ejercicio
      </Button>

      <div>
        <label className="text-sm font-medium" htmlFor="workout-notes">
          Observaciones del entrenamiento
        </label>
        <textarea
          id="workout-notes"
          value={workout.notas}
          onChange={(event) => updateWorkout((current) => ({ ...current, notas: event.target.value }))}
          rows={2}
          placeholder="Cómo te sentiste, molestias, cambios…"
          className="mt-1 w-full rounded-theme border border-line bg-input px-3 py-2 text-sm"
        />
      </div>

      <ExercisePicker
        open={pickerOpen}
        exercises={data?.exercises ?? []}
        selectedIds={workout.ejercicios.map((exercise) => exercise.ejercicioId)}
        maxReached={false}
        onClose={() => setPickerOpen(false)}
        onAdd={addExercise}
      />

      <Modal
        open={summaryOpen}
        title="Entrenamiento completado"
        onClose={() => setSummaryOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setSummaryOpen(false)}>
              Seguir editando
            </Button>
            <Button onClick={() => navigate('/progreso')}>Ver progreso</Button>
          </div>
        }
      >
        <div className="space-y-3 text-sm">
          <p className="flex items-center gap-2 text-success">
            <CheckCircle2 className="size-5" aria-hidden /> ¡Buen trabajo!
          </p>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-theme bg-surface-raised p-2.5">
              <p className="text-xs text-muted">Duración</p>
              <p className="font-semibold">{formatDuration(elapsed)}</p>
            </div>
            <div className="rounded-theme bg-surface-raised p-2.5">
              <p className="text-xs text-muted">Series completadas</p>
              <p className="font-semibold">{workoutCompletedSets(workout)}</p>
            </div>
            <div className="rounded-theme bg-surface-raised p-2.5">
              <p className="text-xs text-muted">Volumen</p>
              <p className="font-semibold">{formatVolume(workoutVolume(workout), unit)}</p>
            </div>
            <div className="rounded-theme bg-surface-raised p-2.5">
              <p className="text-xs text-muted">Repeticiones</p>
              <p className="font-semibold">{workoutReps(workout)}</p>
            </div>
          </div>
          <p className="text-xs text-muted">
            Podés corregir cualquier serie desde el historial. La rutina original no se modifica automáticamente.
          </p>
        </div>
      </Modal>

      <ConfirmDialog
        open={routineConfirm}
        title="Actualizar rutina"
        message="Se reemplazarán series, repeticiones y pesos de la plantilla con los valores ejecutados en esta sesión. Esta acción no afecta el historial."
        confirmLabel="Actualizar rutina"
        loading={busy}
        onCancel={() => setRoutineConfirm(false)}
        onConfirm={applyToRoutine}
      />

      <ConfirmDialog
        open={deleteOpen}
        title="Eliminar entrenamiento"
        message="Se eliminarán la sesión y sus series registradas. Las estadísticas se recalcularán."
        confirmLabel="Eliminar"
        destructive
        loading={busy}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={removeWorkout}
      />
    </div>
  );
}
