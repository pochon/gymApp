import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Dumbbell, Plus, Ruler, Trophy } from 'lucide-react';
import type { BodyMeasurement, Workout } from '../types/domain';
import { apiCall, ApiError } from '../api/client';
import type { MeasuresResponse, WorkoutsResponse } from '../api/types';
import { useLoader } from '../hooks/useLoader';
import { useConfig } from '../contexts/ConfigContext';
import { useToast } from '../components/ui/Toast';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input, Select, Textarea } from '../components/ui/Form';
import { Badge, EmptyState, ErrorState, Spinner } from '../components/ui/Feedback';
import { BarChart, LineChart } from '../components/Charts';
import { Modal, ConfirmDialog } from '../components/ui/Modal';
import {
  PERIOD_LABELS,
  exerciseWeightSeries,
  filterByPeriod,
  measurementSeries,
  monthMatrix,
  personalRecords,
  usedExercises,
  volumeSeries,
  workoutDayKeys,
  type Period,
} from '../features/progress/stats';
import { workoutVolume, workoutCompletedSets } from '../features/workout/workoutUtils';
import { formatDateShort, formatDuration, todayKey } from '../utils/date';
import { formatVolume, parseNumberOrNull } from '../utils/numbers';
import { newId } from '../utils/id';

interface ProgressData {
  workouts: Workout[];
  measures: BodyMeasurement[];
}

const EMPTY_MEASURE: Omit<BodyMeasurement, 'id' | 'usuarioId' | 'creadoEn'> = {
  fecha: todayKey(),
  pesoKg: null,
  grasaPct: null,
  cinturaCm: null,
  pechoCm: null,
  brazoCm: null,
  piernaCm: null,
  notas: '',
};

export function ProgressPage() {
  const { config } = useConfig();
  const { notify } = useToast();
  const navigate = useNavigate();
  const unit = config['training.weightUnit'];
  const [period, setPeriod] = useState<Period>('8w');
  const [selectedExercise, setSelectedExercise] = useState('');
  const [measureOpen, setMeasureOpen] = useState(false);
  const [measureDraft, setMeasureDraft] = useState(EMPTY_MEASURE);
  const [editingMeasureId, setEditingMeasureId] = useState<string | null>(null);
  const [savingMeasure, setSavingMeasure] = useState(false);
  const [deletingMeasure, setDeletingMeasure] = useState<BodyMeasurement | null>(null);
  const [calendar, setCalendar] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const { data, loading, error, reload } = useLoader<ProgressData>(async () => {
    const [workouts, measures] = await Promise.all([
      apiCall<WorkoutsResponse>('workouts.list'),
      apiCall<MeasuresResponse>('measures.list'),
    ]);
    return { workouts: workouts.workouts, measures: measures.measures };
  });

  const periodWorkouts = useMemo(() => filterByPeriod(data?.workouts ?? [], period), [data, period]);
  const exercises = useMemo(() => usedExercises(data?.workouts ?? []), [data]);
  const records = useMemo(() => personalRecords(data?.workouts ?? []), [data]);
  const days = useMemo(() => workoutDayKeys(data?.workouts ?? []), [data]);

  useEffect(() => {
    if (exercises.length > 0 && !exercises.some((exercise) => exercise.id === selectedExercise)) {
      setSelectedExercise(exercises[0].id);
    }
  }, [exercises, selectedExercise]);

  const weightPoints = useMemo(
    () => (selectedExercise ? exerciseWeightSeries(data?.workouts ?? [], selectedExercise) : []),
    [data, selectedExercise],
  );
  const volumePoints = useMemo(() => volumeSeries(periodWorkouts), [periodWorkouts]);
  const bodyWeightPoints = useMemo(() => measurementSeries(data?.measures ?? [], 'pesoKg'), [data]);

  const totals = useMemo(() => {
    const volume = periodWorkouts.reduce((sum, workout) => sum + workoutVolume(workout), 0);
    const duration = periodWorkouts.reduce((sum, workout) => sum + workout.duracionSegundos, 0);
    const sets = periodWorkouts.reduce((sum, workout) => sum + workoutCompletedSets(workout), 0);
    return {
      count: periodWorkouts.length,
      volume,
      avgDuration: periodWorkouts.length ? duration / periodWorkouts.length : 0,
      sets,
    };
  }, [periodWorkouts]);

  const history = useMemo(() => {
    const list = selectedDate
      ? (data?.workouts ?? []).filter((workout) => workout.fecha === selectedDate)
      : (data?.workouts ?? []).filter((workout) => workout.estado === 'finalizado');
    return [...list].sort((a, b) => b.fecha.localeCompare(a.fecha));
  }, [data, selectedDate]);

  const monthRows = useMemo(() => monthMatrix(calendar.year, calendar.month), [calendar]);
  const monthLabel = new Date(calendar.year, calendar.month, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });

  const openNewMeasure = () => {
    setEditingMeasureId(null);
    setMeasureDraft({ ...EMPTY_MEASURE, fecha: todayKey() });
    setMeasureOpen(true);
  };

  const openEditMeasure = (measure: BodyMeasurement) => {
    setEditingMeasureId(measure.id);
    setMeasureDraft({
      fecha: measure.fecha,
      pesoKg: measure.pesoKg,
      grasaPct: measure.grasaPct,
      cinturaCm: measure.cinturaCm,
      pechoCm: measure.pechoCm,
      brazoCm: measure.brazoCm,
      piernaCm: measure.piernaCm,
      notas: measure.notas,
    });
    setMeasureOpen(true);
  };

  const saveMeasure = async () => {
    setSavingMeasure(true);
    try {
      await apiCall('measures.save', {
        measure: {
          id: editingMeasureId ?? newId('med'),
          ...measureDraft,
        },
      });
      notify(editingMeasureId ? 'Medida actualizada.' : 'Medida registrada.', 'success');
      setMeasureOpen(false);
      await reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo guardar la medida.', 'error');
    } finally {
      setSavingMeasure(false);
    }
  };

  const removeMeasure = async () => {
    if (!deletingMeasure) return;
    try {
      await apiCall('measures.delete', { id: deletingMeasure.id });
      notify('Medida eliminada.', 'success');
      setDeletingMeasure(null);
      await reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo eliminar.', 'error');
    }
  };

  const shiftMonth = (delta: number) => {
    setCalendar((current) => {
      const date = new Date(current.year, current.month + delta, 1);
      return { year: date.getFullYear(), month: date.getMonth() };
    });
    setSelectedDate(null);
  };

  if (loading) return <Spinner label="Calculando estadísticas…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;

  return (
    <div className="space-y-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-xl font-bold">Progreso</h1>
          <p className="text-sm text-muted">Basado en sesiones finalizadas y series completadas.</p>
        </div>
        <Select
          label="Período"
          value={period}
          onChange={(e) => setPeriod(e.target.value as Period)}
          wrapperClassName="[&>label]:sr-only w-40"
        >
          {(Object.keys(PERIOD_LABELS) as Period[]).map((key) => (
            <option key={key} value={key}>
              {PERIOD_LABELS[key]}
            </option>
          ))}
        </Select>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Card className="p-3">
          <p className="text-[11px] uppercase tracking-wide text-muted">Sesiones</p>
          <p className="text-xl font-bold tabular">{totals.count}</p>
        </Card>
        <Card className="p-3">
          <p className="text-[11px] uppercase tracking-wide text-muted">Volumen</p>
          <p className="text-lg font-bold tabular">{formatVolume(totals.volume, unit)}</p>
        </Card>
        <Card className="p-3">
          <p className="text-[11px] uppercase tracking-wide text-muted">Series</p>
          <p className="text-xl font-bold tabular">{totals.sets}</p>
        </Card>
        <Card className="p-3">
          <p className="text-[11px] uppercase tracking-wide text-muted">Duración media</p>
          <p className="text-base font-bold tabular">{formatDuration(totals.avgDuration)}</p>
        </Card>
      </div>

      <Card>
        <div className="mb-2 flex items-center gap-2">
          <Dumbbell className="size-4 text-primary" aria-hidden />
          <h2 className="text-sm font-semibold">Evolución de fuerza</h2>
        </div>
        {exercises.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">Registrá entrenamientos para ver tu evolución.</p>
        ) : (
          <>
            <Select label="Ejercicio" value={selectedExercise} onChange={(e) => setSelectedExercise(e.target.value)}>
              {exercises.map((exercise) => (
                <option key={exercise.id} value={exercise.id}>
                  {exercise.nombre}
                </option>
              ))}
            </Select>
            <div className="mt-3">
              <LineChart points={weightPoints} unit={unit} />
            </div>
            <p className="mt-1 text-center text-[11px] text-muted">Peso máximo registrado por sesión.</p>
          </>
        )}
      </Card>

      <Card>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <CalendarDays className="size-4 text-primary" aria-hidden /> Volumen por sesión
        </h2>
        <BarChart points={volumePoints.map((p) => ({ label: p.label, value: p.value }))} unit={unit} />
      </Card>

      <Card>
        <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold">
          <Trophy className="size-4 text-amber-400" aria-hidden /> Récords personales
        </h2>
        {records.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted">Todavía no hay récords registrados.</p>
        ) : (
          <ul className="divide-y divide-line">
            {records.slice(0, 8).map((record) => (
              <li key={record.ejercicioId} className="flex items-center justify-between gap-2 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{record.nombre}</p>
                  <p className="text-xs text-muted">
                    {record.maxWeight} {unit} × {record.reps} reps · {formatDateShort(record.fecha)}
                  </p>
                </div>
                <Badge tone="primary">1RM ~{record.estimated1RM} {unit}</Badge>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] text-muted">1RM estimado con fórmula de Epley; es una referencia, no una medición directa.</p>
      </Card>

      <Card>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <CalendarDays className="size-4 text-primary" aria-hidden /> Calendario
          </h2>
          <div className="flex items-center gap-1">
            <button type="button" onClick={() => shiftMonth(-1)} className="rounded p-1.5 hover:bg-surface-raised" aria-label="Mes anterior">
              <ChevronLeft className="size-4" aria-hidden />
            </button>
            <span className="min-w-32 text-center text-xs capitalize text-muted">{monthLabel}</span>
            <button type="button" onClick={() => shiftMonth(1)} className="rounded p-1.5 hover:bg-surface-raised" aria-label="Mes siguiente">
              <ChevronRight className="size-4" aria-hidden />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[10px] uppercase text-muted">
          {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((day) => (
            <span key={day}>{day}</span>
          ))}
        </div>
        <div className="mt-1 space-y-1">
          {monthRows.map((row, rowIndex) => (
            <div key={rowIndex} className="grid grid-cols-7 gap-1">
              {row.map((date, index) => {
                if (!date) return <span key={index} />;
                const trained = days.has(date);
                const isToday = date === todayKey();
                const isSelected = date === selectedDate;
                return (
                  <button
                    key={date}
                    type="button"
                    onClick={() => setSelectedDate(isSelected ? null : trained ? date : null)}
                    aria-label={`${date}${trained ? ', con entrenamiento' : ''}`}
                    aria-pressed={isSelected}
                    className={`relative flex aspect-square items-center justify-center rounded-theme text-xs tabular ${
                      isSelected ? 'bg-primary text-primary-contrast' : trained ? 'bg-primary/15 text-primary' : 'text-muted'
                    } ${isToday ? 'ring-1 ring-primary' : ''}`}
                  >
                    {Number(date.slice(8))}
                    {trained && !isSelected && <span className="absolute bottom-1 size-1 rounded-full bg-primary" />}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        {selectedDate && (
          <button type="button" onClick={() => setSelectedDate(null)} className="mt-2 text-xs text-primary underline-offset-2 hover:underline">
            Quitar filtro de fecha ({selectedDate})
          </button>
        )}
      </Card>

      <section>
        <h2 className="mb-2 text-base font-semibold">Historial</h2>
        {history.length === 0 ? (
          <EmptyState title="Sin entrenamientos" description={selectedDate ? 'No hay sesiones en esa fecha.' : 'Cuando finalices una sesión aparecerá acá.'} />
        ) : (
          <ul className="space-y-2">
            {history.map((workout) => (
              <li key={workout.id}>
                <button
                  type="button"
                  onClick={() => navigate(`/entrenar/sesion/${workout.id}`)}
                  className="flex w-full items-center justify-between gap-3 rounded-theme border border-line bg-surface p-3 text-left hover:bg-surface-raised"
                >
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-sm font-medium">
                      <span className="truncate">{workout.rutinaNombre}</span>
                      {workout.estado !== 'finalizado' && <Badge tone="warning">Sin finalizar</Badge>}
                    </p>
                    <p className="text-xs text-muted">
                      {formatDateShort(workout.fecha)} · {workout.ejercicios.length} ejercicios · {workout.ejercicios.reduce((n, ex) => n + ex.series.length, 0)} series
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular">{formatVolume(workoutVolume(workout), unit)}</p>
                    <p className="text-[11px] text-muted">{formatDuration(workout.duracionSegundos)}</p>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-base font-semibold">Medidas corporales</h2>
          <Button size="sm" variant="outline" onClick={openNewMeasure} icon={<Plus className="size-4" aria-hidden />}>
            Registrar
          </Button>
        </div>
        <Card>
          <div className="flex items-center gap-2">
            <Ruler className="size-4 text-primary" aria-hidden />
            <h3 className="text-sm font-semibold">Evolución del peso corporal</h3>
          </div>
          <LineChart points={bodyWeightPoints} unit="kg" />
        </Card>
        {(data?.measures ?? []).length === 0 ? (
          <p className="mt-2 text-center text-sm text-muted">Todavía no registraste medidas.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line rounded-theme border border-line bg-surface">
            {[...(data?.measures ?? [])]
              .sort((a, b) => b.fecha.localeCompare(a.fecha))
              .map((measure) => (
                <li key={measure.id} className="flex items-center justify-between gap-2 p-3">
                  <button type="button" onClick={() => openEditMeasure(measure)} className="min-w-0 flex-1 text-left">
                    <p className="text-sm font-medium">{formatDateShort(measure.fecha)}</p>
                    <p className="text-xs text-muted">
                      {measure.pesoKg !== null && `${measure.pesoKg} kg`}
                      {measure.grasaPct !== null && ` · ${measure.grasaPct}% grasa`}
                      {measure.cinturaCm !== null && ` · cintura ${measure.cinturaCm} cm`}
                    </p>
                  </button>
                  <button type="button" onClick={() => setDeletingMeasure(measure)} className="text-xs text-danger hover:underline">
                    Eliminar
                  </button>
                </li>
              ))}
          </ul>
        )}
        <p className="mt-2 text-[11px] text-muted">Fotografías de progreso: pendientes de integración con Google Drive (requiere configuración del backend).</p>
      </section>

      <Modal
        open={measureOpen}
        title={editingMeasureId ? 'Editar medida' : 'Nueva medida'}
        onClose={() => setMeasureOpen(false)}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setMeasureOpen(false)}>Cancelar</Button>
            <Button onClick={saveMeasure} loading={savingMeasure}>Guardar</Button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-3">
          <Input label="Fecha" type="date" value={measureDraft.fecha} onChange={(e) => setMeasureDraft({ ...measureDraft, fecha: e.target.value })} wrapperClassName="col-span-2" />
          <Input label="Peso (kg)" type="number" step="0.1" value={measureDraft.pesoKg ?? ''} onChange={(e) => setMeasureDraft({ ...measureDraft, pesoKg: parseNumberOrNull(e.target.value) })} />
          <Input label="Grasa (%)" type="number" step="0.1" value={measureDraft.grasaPct ?? ''} onChange={(e) => setMeasureDraft({ ...measureDraft, grasaPct: parseNumberOrNull(e.target.value) })} />
          <Input label="Cintura (cm)" type="number" step="0.1" value={measureDraft.cinturaCm ?? ''} onChange={(e) => setMeasureDraft({ ...measureDraft, cinturaCm: parseNumberOrNull(e.target.value) })} />
          <Input label="Pecho (cm)" type="number" step="0.1" value={measureDraft.pechoCm ?? ''} onChange={(e) => setMeasureDraft({ ...measureDraft, pechoCm: parseNumberOrNull(e.target.value) })} />
          <Input label="Brazo (cm)" type="number" step="0.1" value={measureDraft.brazoCm ?? ''} onChange={(e) => setMeasureDraft({ ...measureDraft, brazoCm: parseNumberOrNull(e.target.value) })} />
          <Input label="Pierna (cm)" type="number" step="0.1" value={measureDraft.piernaCm ?? ''} onChange={(e) => setMeasureDraft({ ...measureDraft, piernaCm: parseNumberOrNull(e.target.value) })} />
          <Textarea label="Notas" wrapperClassName="col-span-2" rows={2} value={measureDraft.notas} onChange={(e) => setMeasureDraft({ ...measureDraft, notas: e.target.value })} optional />
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deletingMeasure)}
        title="Eliminar medida"
        message={`¿Eliminás la medición del ${deletingMeasure ? formatDateShort(deletingMeasure.fecha) : ''}?`}
        confirmLabel="Eliminar"
        destructive
        onCancel={() => setDeletingMeasure(null)}
        onConfirm={removeMeasure}
      />

      <p className="pb-2 text-center text-xs text-muted">
        <Link to="/entrenar" className="text-primary hover:underline">Ir a entrenar</Link>
      </p>
    </div>
  );
}
