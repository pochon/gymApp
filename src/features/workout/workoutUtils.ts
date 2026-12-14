import type { Exercise, Routine, RoutineExercise, Workout, WorkoutExercise, WorkoutSet } from '../../types/domain';
import { newId } from '../../utils/id';
import { localDateKey, weekdayOf } from '../../utils/date';

export function parsePlannedReps(value: string): number {
  const match = value.match(/\d+/);
  return match ? Number(match[0]) : 10;
}

export function exercisesForRoutine(routine: Routine): RoutineExercise[] {
  return [...routine.ejercicios].sort((a, b) => a.orden - b.orden);
}

export function createWorkoutFromRoutine(routine: Routine, exercises: Exercise[], usuarioId: string): Workout {
  const map = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const now = new Date();
  const workoutExercises: WorkoutExercise[] = exercisesForRoutine(routine).map((re, index) => ({
    id: newId('we'),
    ejercicioId: re.ejercicioId,
    nombre: map.get(re.ejercicioId)?.nombre ?? 'Ejercicio',
    orden: index,
    notas: re.notas,
    series: Array.from({ length: re.series }, (_, setIndex) => ({
      id: newId('ws'),
      orden: setIndex,
      peso: re.peso,
      repeticiones: parsePlannedReps(re.repeticiones),
      completada: false,
      tipo: 'normal' as const,
    })),
  }));

  return {
    id: newId('wkt'),
    usuarioId,
    rutinaId: routine.id,
    rutinaNombre: routine.nombre,
    fecha: localDateKey(now),
    inicioEn: now.toISOString(),
    finEn: null,
    duracionSegundos: 0,
    estado: 'en_curso',
    notas: '',
    ejercicios: workoutExercises,
    creadoEn: now.toISOString(),
    actualizadoEn: now.toISOString(),
  };
}

export function createEmptyWorkout(usuarioId: string): Workout {
  const now = new Date();
  return {
    id: newId('wkt'),
    usuarioId,
    rutinaId: null,
    rutinaNombre: 'Entrenamiento libre',
    fecha: localDateKey(now),
    inicioEn: now.toISOString(),
    finEn: null,
    duracionSegundos: 0,
    estado: 'en_curso',
    notas: '',
    ejercicios: [],
    creadoEn: now.toISOString(),
    actualizadoEn: now.toISOString(),
  };
}

export function setVolume(set: WorkoutSet): number {
  if (!set.completada || set.tipo === 'calentamiento') return 0;
  return (set.peso ?? 0) * set.repeticiones;
}

export function workoutVolume(workout: Workout): number {
  return workout.ejercicios.reduce(
    (total, exercise) => total + exercise.series.reduce((sum, set) => sum + setVolume(set), 0),
    0,
  );
}

export function workoutCompletedSets(workout: Workout): number {
  return workout.ejercicios.reduce((total, exercise) => total + exercise.series.filter((set) => set.completada).length, 0);
}

export function workoutTotalSets(workout: Workout): number {
  return workout.ejercicios.reduce((total, exercise) => total + exercise.series.length, 0);
}

export function workoutReps(workout: Workout): number {
  return workout.ejercicios.reduce(
    (total, exercise) => total + exercise.series.filter((set) => set.completada).reduce((sum, set) => sum + set.repeticiones, 0),
    0,
  );
}

export function routinesForDate(routines: Routine[], dateKey: string): Routine[] {
  const day = weekdayOf(dateKey);
  return routines.filter((routine) => routine.dias.includes(day));
}

/** Actualiza la plantilla de rutina a partir de los valores ejecutados. Acción explícita. */
export function applyWorkoutToRoutine(routine: Routine, workout: Workout): Routine {
  const byExercise = new Map(workout.ejercicios.map((exercise) => [exercise.ejercicioId, exercise]));
  const updated = routine.ejercicios.map((re) => {
    const performed = byExercise.get(re.ejercicioId);
    if (!performed) return re;
    const completedSets = performed.series.filter((set) => set.completada);
    const referenceSets = completedSets.length > 0 ? completedSets : performed.series;
    if (referenceSets.length === 0) return re;
    const weights = referenceSets.map((set) => set.peso).filter((value): value is number => value !== null);
    const reps = referenceSets.map((set) => set.repeticiones).filter((value) => value > 0);
    const avgWeight = weights.length ? Math.round((weights.reduce((a, b) => a + b, 0) / weights.length) * 2) / 2 : re.peso;
    const maxReps = reps.length ? Math.max(...reps) : parsePlannedReps(re.repeticiones);
    const restSeconds = performed.series.length > 0 ? routineRestFor(routine, performed.ejercicioId) : re.descansoSegundos;
    return {
      ...re,
      series: referenceSets.length,
      peso: avgWeight,
      repeticiones: String(maxReps),
      descansoSegundos: restSeconds,
    };
  });
  return { ...routine, ejercicios: updated, actualizadoEn: new Date().toISOString() };
}

export function routineRestFor(routine: Routine, ejercicioId: string): number {
  const re = routine.ejercicios.find((item) => item.ejercicioId === ejercicioId);
  return re?.descansoSegundos ?? 90;
}

export function workoutFromSets(
  workout: Workout,
  exerciseId: string,
  nombre: string,
  seriesCount: number,
  weight: number | null,
  reps: number,
): WorkoutExercise {
  return {
    id: newId('we'),
    ejercicioId: exerciseId,
    nombre,
    orden: workout.ejercicios.length,
    notas: '',
    series: Array.from({ length: seriesCount }, (_, index) => ({
      id: newId('ws'),
      orden: index,
      peso: weight,
      repeticiones: reps,
      completada: false,
      tipo: 'normal' as const,
    })),
  };
}
