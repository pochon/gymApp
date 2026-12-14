import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, CalendarCheck, ChevronRight, Dumbbell, Flame, Play, Plus, Share2, ShieldCheck, TrendingUp } from 'lucide-react';
import type { Exercise, Routine, Workout } from '../types/domain';
import { apiCall } from '../api/client';
import type { ExercisesResponse, RoutinesResponse, WorkoutsResponse } from '../api/types';
import { useLoader } from '../hooks/useLoader';
import { useAuth } from '../contexts/AuthContext';
import { useConfig } from '../contexts/ConfigContext';
import { buttonStyles } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Badge, ErrorState, Spinner } from '../components/ui/Feedback';
import { daysLabel, estimateRoutineMinutes } from '../features/routines/routineUtils';
import { routinesForDate, workoutVolume, workoutCompletedSets } from '../features/workout/workoutUtils';
import { addDaysKey, formatDateLong, startOfWeekKey, todayKey } from '../utils/date';
import { formatVolume } from '../utils/numbers';
import { RoutinePdfModal } from '../features/pdf/RoutinePdfModal';

interface HomeData {
  routines: Routine[];
  workouts: Workout[];
  exercises: Exercise[];
}

export function HomePage() {
  const { user } = useAuth();
  const { config } = useConfig();
  const navigate = useNavigate();
  const unit = config['training.weightUnit'];
  const today = todayKey();
  const [pdfRoutine, setPdfRoutine] = useState<Routine | null>(null);
  const { data, loading, error, reload } = useLoader<HomeData>(async () => {
    const [routines, workouts, exercises] = await Promise.all([
      apiCall<RoutinesResponse>('routines.list'),
      apiCall<WorkoutsResponse>('workouts.list'),
      apiCall<ExercisesResponse>('exercises.list'),
    ]);
    return { routines: routines.routines, workouts: workouts.workouts, exercises: exercises.exercises };
  });

  const finished = useMemo(() => (data?.workouts ?? []).filter((workout) => workout.estado === 'finalizado'), [data]);
  const todayRoutines = useMemo(() => routinesForDate(data?.routines ?? [], today), [data, today]);
  const inProgress = (data?.workouts ?? []).find((workout) => workout.estado !== 'finalizado');
  const weekStart = startOfWeekKey();
  const weekWorkouts = finished.filter((workout) => workout.fecha >= weekStart);
  const weekVolume = weekWorkouts.reduce((sum, workout) => sum + workoutVolume(workout), 0);
  const streak = useMemo(() => {
    let count = 0;
    let cursor = weekStart;
    const weeks = new Set(finished.map((workout) => startOfWeekKey(new Date(`${workout.fecha}T12:00:00`))));
    while (weeks.has(cursor)) {
      count += 1;
      cursor = startOfWeekKey(new Date(`${addDaysKey(cursor, -7)}T12:00:00`));
    }
    return count;
  }, [finished, weekStart]);

  const recent = useMemo(() => [...finished].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 3), [finished]);
  const firstName = user?.nombre ?? '';

  if (loading) return <Spinner label="Cargando tu inicio…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-sm text-muted">{formatDateLong(today)}</p>
        <h1 className="text-2xl font-bold">Hola, {firstName}</h1>
      </div>

      {inProgress && (
        <Card className="border-primary/40 bg-primary/5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <Badge tone="primary">En curso</Badge>
              <p className="mt-1.5 truncate font-semibold">{inProgress.rutinaNombre}</p>
              <p className="text-xs text-muted">{workoutCompletedSets(inProgress)} series registradas</p>
            </div>
            <Link to={`/entrenar/sesion/${inProgress.id}`} className={buttonStyles('primary', 'sm')}>
              <Play className="size-4" aria-hidden /> Continuar
            </Link>
          </div>
        </Card>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold">Rutina de hoy</h2>
          <Link to="/rutinas" className="text-xs text-muted hover:text-fg">Ver todas</Link>
        </div>
        {todayRoutines.length === 0 ? (
          <Card className="text-sm">
            <div className="flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-surface-raised">
                <CalendarCheck className="size-5 text-muted" aria-hidden />
              </div>
              <div>
                <p className="font-semibold">Hoy no tenés rutina programada</p>
                <p className="mt-0.5 text-muted">Podés elegir otra rutina o entrenar libremente.</p>
                <Link to="/entrenar" className={buttonStyles('outline', 'sm', 'mt-2')}>
                  Elegir rutina
                </Link>
              </div>
            </div>
          </Card>
        ) : (
          <div className="space-y-2">
            {todayRoutines.map((routine) => (
              <Card key={routine.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">{routine.nombre}</h3>
                    <p className="mt-0.5 text-xs text-muted">
                      {routine.ejercicios.length} ejercicios · ~{estimateRoutineMinutes(routine)} min
                    </p>
                    <p className="mt-1 text-xs text-muted">{daysLabel(routine.dias)}</p>
                  </div>
                  <Link to={`/entrenar?routineId=${routine.id}`} className={buttonStyles('primary', 'sm')}>
                    <Play className="size-4" aria-hidden /> Entrenar
                  </Link>
                </div>
                <div className="mt-2 flex flex-wrap gap-1">
                  {routine.ejercicios.slice(0, 6).map((re) => (
                    <span key={re.id} className="rounded-full bg-surface-raised px-2 py-0.5 text-[11px] text-muted">
                      {data?.exercises.find((exercise) => exercise.id === re.ejercicioId)?.nombre ?? 'Ejercicio'}
                    </span>
                  ))}
                </div>
                <div className="mt-3 flex items-center gap-3 border-t border-line pt-2">
                  <button type="button" onClick={() => navigate(`/rutinas/${routine.id}`)} className="flex items-center gap-0.5 text-xs text-muted hover:text-fg">
                    Ver detalle <ChevronRight className="size-3.5" aria-hidden />
                  </button>
                  <button type="button" onClick={() => navigate(`/rutinas/${routine.id}`)} className="flex items-center gap-1 text-xs text-muted hover:text-fg">
                    <Dumbbell className="size-3.5" aria-hidden /> Editar
                  </button>
                  <button type="button" onClick={() => setPdfRoutine(routine)} className="ml-auto flex items-center gap-1 text-xs text-primary hover:underline">
                    <Share2 className="size-3.5" aria-hidden /> Compartir PDF
                  </button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-base font-semibold">Esta semana</h2>
        <div className="grid grid-cols-3 gap-2">
          <Card className="p-3">
            <Activity className="size-4 text-primary" aria-hidden />
            <p className="mt-1 text-xl font-bold tabular">{weekWorkouts.length}</p>
            <p className="text-[11px] text-muted">Entrenamientos</p>
          </Card>
          <Card className="p-3">
            <TrendingUp className="size-4 text-success" aria-hidden />
            <p className="mt-1 text-base font-bold tabular">{formatVolume(weekVolume, unit)}</p>
            <p className="text-[11px] text-muted">Volumen</p>
          </Card>
          <Card className="p-3">
            <Flame className="size-4 text-amber-400" aria-hidden />
            <p className="mt-1 text-xl font-bold tabular">{streak}</p>
            <p className="text-[11px] text-muted">Semanas seguidas</p>
          </Card>
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold">Últimos entrenamientos</h2>
          <Link to="/progreso" className="text-xs text-muted hover:text-fg">Ver historial</Link>
        </div>
        {recent.length === 0 ? (
          <Card className="text-sm text-muted">Todavía no registraste entrenamientos finalizados.</Card>
        ) : (
          <ul className="space-y-2">
            {recent.map((workout) => (
              <li key={workout.id}>
                <Link
                  to={`/entrenar/sesion/${workout.id}`}
                  className="flex items-center justify-between gap-3 rounded-theme border border-line bg-surface p-3 hover:bg-surface-raised"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{workout.rutinaNombre}</p>
                    <p className="text-xs text-muted">
                      {workout.fecha} · {workout.ejercicios.length} ejercicios · {formatVolume(workoutVolume(workout), unit)}
                    </p>
                  </div>
                  <ChevronRight className="size-4 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid grid-cols-2 gap-2">
        <Link to="/ejercicios" className="flex items-center gap-2 rounded-theme border border-line bg-surface p-3 text-sm hover:bg-surface-raised">
          <Dumbbell className="size-4 text-primary" aria-hidden /> Biblioteca
        </Link>
        <Link to="/rutinas/nueva" className="flex items-center gap-2 rounded-theme border border-line bg-surface p-3 text-sm hover:bg-surface-raised">
          <Plus className="size-4 text-primary" aria-hidden /> Nueva rutina
        </Link>
        {user?.rol === 'admin' && (
          <Link to="/admin" className="col-span-2 flex items-center gap-2 rounded-theme border border-line bg-surface p-3 text-sm hover:bg-surface-raised">
            <ShieldCheck className="size-4 text-primary" aria-hidden /> Panel de administración
          </Link>
        )}
      </section>

      <RoutinePdfModal
        open={Boolean(pdfRoutine)}
        onClose={() => setPdfRoutine(null)}
        routine={pdfRoutine}
        exercises={data?.exercises ?? []}
      />
    </div>
  );
}
