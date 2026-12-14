import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Save, Share2, Star, Trash2 } from 'lucide-react';
import type { Exercise, Routine, RoutineExercise, Weekday } from '../types/domain';
import { apiCall, ApiError } from '../api/client';
import type { ExercisesResponse, RoutinesResponse } from '../api/types';
import { useLoader } from '../hooks/useLoader';
import { useAuth } from '../contexts/AuthContext';
import { useConfig } from '../contexts/ConfigContext';
import { useToast } from '../components/ui/Toast';
import { Button, buttonStyles } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input, Textarea } from '../components/ui/Form';
import { Badge, ErrorState, Spinner } from '../components/ui/Feedback';
import { ExercisePicker } from '../features/exercises/ExercisePicker';
import { ExerciseFormModal } from '../features/exercises/ExerciseFormModal';
import { ExerciseThumb } from '../components/ExerciseThumb';
import { WEEKDAYS } from '../utils/date';
import { emptyRoutine, newRoutineExercise, reorder } from '../features/routines/routineUtils';
import { parseNumberOrNull } from '../utils/numbers';
import { RoutinePdfModal } from '../features/pdf/RoutinePdfModal';

interface EditorData {
  routine: Routine;
  exercises: Exercise[];
  max: number;
}

export function RoutineEditorPage() {
  const { id = 'nueva' } = useParams();
  const isNew = id === 'nueva';
  const { user } = useAuth();
  const { config } = useConfig();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Routine | null>(null);
  const [originalCount, setOriginalCount] = useState(0);
  const [extraExercises, setExtraExercises] = useState<Exercise[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [newExerciseOpen, setNewExerciseOpen] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const { data, loading, error, reload } = useLoader<EditorData>(async () => {
    const [routines, exercises] = await Promise.all([
      apiCall<RoutinesResponse>('routines.list'),
      apiCall<ExercisesResponse>('exercises.list'),
    ]);
    const routine = isNew
      ? emptyRoutine(user?.id ?? '')
      : routines.routines.find((item) => item.id === id);
    if (!routine) throw new ApiError('NOT_FOUND', 'La rutina no existe o no tenés acceso.');
    return {
      routine,
      exercises: exercises.exercises,
      max: routines.maxExercises,
    };
  });

  useEffect(() => {
    if (data) {
      setDraft(structuredClone(data.routine));
      setOriginalCount(data.routine.ejercicios.length);
    }
  }, [data]);

  const allExercises = useMemo(() => {
    const merged = new Map((data?.exercises ?? []).map((e) => [e.id, e]));
    for (const exercise of extraExercises) merged.set(exercise.id, exercise);
    return Array.from(merged.values());
  }, [data, extraExercises]);
  const exerciseMap = useMemo(() => new Map(allExercises.map((e) => [e.id, e])), [allExercises]);
  const canManageLibrary = user?.rol === 'admin' || user?.rol === 'entrenador';
  const max = data?.max ?? config['training.maxExercisesPerRoutine'] ?? 12;
  const effectiveMax = Math.max(max, originalCount);

  if (loading) return <Spinner label="Cargando rutina…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!draft) return null;

  const update = (patch: Partial<Routine>) => setDraft((current) => (current ? { ...current, ...patch } : current));

  const updateExercise = (reId: string, patch: Partial<RoutineExercise>) => {
    setDraft((current) =>
      current
        ? {
            ...current,
            ejercicios: current.ejercicios.map((re) => (re.id === reId ? { ...re, ...patch } : re)),
          }
        : current,
    );
  };

  const addExercise = (exercise: Exercise) => {
    if (draft.ejercicios.length >= effectiveMax) {
      notify(`Límite alcanzado: máximo ${max} ejercicios por rutina.`, 'error');
      return;
    }
    const re = newRoutineExercise(draft.id || 'nueva', exercise.id, draft.ejercicios.length, {
      descanso: config['training.defaultRestSeconds'],
    });
    update({ ejercicios: [...draft.ejercicios, re] });
    setPickerOpen(false);
    notify(`${exercise.nombre} agregado.`, 'success');
  };

  const removeExercise = (reId: string) => {
    update({
      ejercicios: draft.ejercicios.filter((re) => re.id !== reId).map((re, index) => ({ ...re, orden: index })),
    });
  };

  const move = (index: number, direction: -1 | 1) => {
    update({ ejercicios: reorder(draft.ejercicios, index, index + direction) });
  };

  const save = async () => {
    setFormError(null);
    if (!draft.nombre.trim()) {
      setFormError('Poné un nombre a la rutina.');
      return;
    }
    if (draft.ejercicios.length === 0) {
      setFormError('Agregá al menos un ejercicio.');
      return;
    }
    if (draft.ejercicios.length > effectiveMax) {
      setFormError(`El máximo configurado es ${max} ejercicios. Quitá ${draft.ejercicios.length - effectiveMax} para guardar.`);
      return;
    }
    setSaving(true);
    try {
      const response = await apiCall<{ routine: Routine }>('routines.save', { routine: draft });
      notify(isNew ? 'Rutina creada.' : 'Rutina guardada.', 'success');
      navigate(`/rutinas/${response.routine.id}`, { replace: isNew });
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'No se pudo guardar la rutina.');
    } finally {
      setSaving(false);
    }
  };

  const toggleDay = (day: Weekday) => {
    const dias = draft.dias.includes(day) ? draft.dias.filter((d) => d !== day) : [...draft.dias, day];
    update({ dias: dias.sort((a, b) => a - b) });
  };

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between gap-2">
        <Link to="/rutinas" className="flex items-center gap-1 text-sm text-muted hover:text-fg">
          <ArrowLeft className="size-4" aria-hidden /> Rutinas
        </Link>
        <div className="flex items-center gap-2">
          {!isNew && (
            <Button variant="ghost" size="sm" onClick={() => setPdfOpen(true)} aria-label="Compartir rutina en PDF">
              <Share2 className="size-5" aria-hidden />
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={() => update({ favorita: !draft.favorita })} aria-label="Marcar favorita">
            <Star className={`size-5 ${draft.favorita ? 'fill-primary text-primary' : ''}`} aria-hidden />
          </Button>
        </div>
      </div>

      <div>
        <h1 className="text-xl font-bold">{isNew ? 'Nueva rutina' : 'Editar rutina'}</h1>
        <p className="text-sm text-muted">Límite actual: {max} ejercicios por rutina.</p>
      </div>

      <Card className="space-y-3">
        <Input label="Nombre" value={draft.nombre} onChange={(e) => update({ nombre: e.target.value })} placeholder="Ej.: Full Body A" maxLength={60} />
        <Textarea label="Descripción" value={draft.descripcion} onChange={(e) => update({ descripcion: e.target.value })} rows={2} optional />
        <Input label="Objetivo" value={draft.objetivo} onChange={(e) => update({ objetivo: e.target.value })} placeholder="Fuerza, hipertrofia, movilidad…" optional />
        <div>
          <p className="mb-1.5 text-sm font-medium">Días de la semana</p>
          <div className="flex flex-wrap gap-1.5">
            {WEEKDAYS.map((day) => {
              const active = draft.dias.includes(day.value);
              return (
                <button
                  key={day.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => toggleDay(day.value)}
                  className={`min-h-9 rounded-full border px-3 text-sm font-medium transition ${
                    active ? 'border-primary bg-primary text-primary-contrast' : 'border-line bg-input text-fg'
                  }`}
                >
                  {day.short}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-semibold">Ejercicios ({draft.ejercicios.length}/{max})</h2>
        <Button size="sm" onClick={() => setPickerOpen(true)} disabled={draft.ejercicios.length >= effectiveMax}>
          <Plus className="size-4" aria-hidden /> Agregar
        </Button>
      </div>

      {draft.ejercicios.length > max && (
        <p className="rounded-theme border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
          Esta rutina ya tenía {originalCount} ejercicios cuando se redujo el límite. Se conservan; solo se bloquean nuevas altas hasta quedar dentro del máximo.
        </p>
      )}

      <div className="space-y-2">
        {draft.ejercicios.map((re, index) => {
          const exercise = exerciseMap.get(re.ejercicioId);
          return (
            <Card key={re.id} className="p-3">
              <div className="flex items-start gap-3">
                <span className="mt-1 w-5 text-center text-xs font-semibold text-muted tabular">{index + 1}</span>
                {exercise && <ExerciseThumb exercise={exercise} className="size-12" />}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{exercise?.nombre ?? 'Ejercicio eliminado'}</p>
                  <p className="truncate text-xs text-muted">{exercise ? `${exercise.grupoMuscular} · ${exercise.equipamiento}` : 'No disponible en el catálogo'}</p>
                </div>
                <div className="flex flex-col">
                  <div className="flex">
                    <button type="button" onClick={() => move(index, -1)} disabled={index === 0} className="rounded p-1 text-muted hover:bg-surface-raised disabled:opacity-30" aria-label="Subir">
                      <ArrowUp className="size-4" aria-hidden />
                    </button>
                    <button type="button" onClick={() => move(index, 1)} disabled={index === draft.ejercicios.length - 1} className="rounded p-1 text-muted hover:bg-surface-raised disabled:opacity-30" aria-label="Bajar">
                      <ArrowDown className="size-4" aria-hidden />
                    </button>
                    <button type="button" onClick={() => removeExercise(re.id)} className="rounded p-1 text-danger hover:bg-surface-raised" aria-label="Quitar">
                      <Trash2 className="size-4" aria-hidden />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <label className="block text-xs text-muted">
                  Series
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={re.series}
                    onChange={(e) => updateExercise(re.id, { series: Math.max(1, Number(e.target.value) || 1) })}
                    className="mt-1 w-full rounded-theme border border-line bg-input px-2 py-1.5 text-sm text-fg"
                  />
                </label>
                <label className="block text-xs text-muted">
                  Repeticiones
                  <input
                    type="text"
                    value={re.repeticiones}
                    onChange={(e) => updateExercise(re.id, { repeticiones: e.target.value })}
                    className="mt-1 w-full rounded-theme border border-line bg-input px-2 py-1.5 text-sm text-fg"
                    placeholder="8-10"
                  />
                </label>
                <label className="block text-xs text-muted">
                  Peso ({config['training.weightUnit']})
                  <input
                    type="number"
                    step="0.5"
                    min={0}
                    value={re.peso ?? ''}
                    onChange={(e) => updateExercise(re.id, { peso: parseNumberOrNull(e.target.value) })}
                    className="mt-1 w-full rounded-theme border border-line bg-input px-2 py-1.5 text-sm text-fg"
                    placeholder="—"
                  />
                </label>
                <label className="block text-xs text-muted">
                  Descanso (s)
                  <input
                    type="number"
                    min={0}
                    step={15}
                    value={re.descansoSegundos}
                    onChange={(e) => updateExercise(re.id, { descansoSegundos: Math.max(0, Number(e.target.value) || 0) })}
                    className="mt-1 w-full rounded-theme border border-line bg-input px-2 py-1.5 text-sm text-fg"
                  />
                </label>
              </div>
              <input
                type="text"
                value={re.notas}
                onChange={(e) => updateExercise(re.id, { notas: e.target.value })}
                placeholder="Notas o indicaciones…"
                className="mt-2 w-full rounded-theme border border-line bg-input px-2 py-1.5 text-sm text-fg placeholder:text-muted/60"
              />
            </Card>
          );
        })}
      </div>

      {formError && (
        <p className="rounded-theme border border-danger/40 bg-danger/10 px-3 py-2 text-sm" role="alert">
          {formError}
        </p>
      )}

      <div className="flex justify-between gap-2">
        <Link to="/rutinas" className={buttonStyles('outline', 'md')}>
          Cancelar
        </Link>
        <Button onClick={save} loading={saving} icon={<Save className="size-4" aria-hidden />}>
          Guardar rutina
        </Button>
      </div>

      {originalCount > max && <Badge tone="warning">Rutina sobre el límite actual</Badge>}

      <ExercisePicker
        open={pickerOpen}
        exercises={allExercises}
        selectedIds={draft.ejercicios.map((re) => re.ejercicioId)}
        maxReached={draft.ejercicios.length >= effectiveMax}
        onClose={() => setPickerOpen(false)}
        onAdd={addExercise}
        onCreate={
          canManageLibrary
            ? () => {
                setPickerOpen(false);
                setNewExerciseOpen(true);
              }
            : undefined
        }
      />

      <ExerciseFormModal
        open={newExerciseOpen}
        exercise={null}
        onClose={() => setNewExerciseOpen(false)}
        onSaved={(exercise) => {
          setExtraExercises((current) => [...current, exercise]);
          addExercise(exercise);
        }}
      />

      <RoutinePdfModal
        open={pdfOpen}
        onClose={() => setPdfOpen(false)}
        routine={draft}
        exercises={data?.exercises ?? []}
      />
    </div>
  );
}
