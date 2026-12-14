import type { BodyMeasurement, Workout } from '../../types/domain';
import { estimateOneRepMax } from '../../utils/numbers';
import { addDaysKey, todayKey } from '../../utils/date';
import { workoutVolume } from '../workout/workoutUtils';

export type Period = '4w' | '8w' | '12w' | 'all';

export const PERIOD_LABELS: Record<Period, string> = {
  '4w': '4 semanas',
  '8w': '8 semanas',
  '12w': '12 semanas',
  all: 'Todo',
};

export function periodStart(period: Period): string {
  if (period === 'all') return '0000-01-01';
  const weeks = period === '4w' ? 4 : period === '8w' ? 8 : 12;
  return addDaysKey(todayKey(), -weeks * 7);
}

export function filterByPeriod(workouts: Workout[], period: Period): Workout[] {
  const start = periodStart(period);
  return workouts.filter((workout) => workout.fecha >= start && workout.estado === 'finalizado');
}

export interface PersonalRecord {
  ejercicioId: string;
  nombre: string;
  maxWeight: number;
  reps: number;
  estimated1RM: number;
  volume: number;
  fecha: string;
}

export function personalRecords(workouts: Workout[]): PersonalRecord[] {
  const map = new Map<string, PersonalRecord>();
  for (const workout of workouts) {
    if (workout.estado !== 'finalizado') continue;
    for (const exercise of workout.ejercicios) {
      for (const set of exercise.series) {
        if (!set.completada || set.tipo === 'calentamiento' || !set.peso || set.peso <= 0) continue;
        const current = map.get(exercise.ejercicioId);
        const volume = set.peso * set.repeticiones;
        const oneRm = estimateOneRepMax(set.peso, set.repeticiones);
        if (!current) {
          map.set(exercise.ejercicioId, {
            ejercicioId: exercise.ejercicioId,
            nombre: exercise.nombre,
            maxWeight: set.peso,
            reps: set.repeticiones,
            estimated1RM: oneRm,
            volume,
            fecha: workout.fecha,
          });
          continue;
        }
        if (set.peso > current.maxWeight || (set.peso === current.maxWeight && set.repeticiones > current.reps)) {
          current.maxWeight = set.peso;
          current.reps = set.repeticiones;
          current.fecha = workout.fecha;
        }
        current.estimated1RM = Math.max(current.estimated1RM, oneRm);
        current.volume = Math.max(current.volume, volume);
      }
    }
  }
  return Array.from(map.values()).sort((a, b) => b.estimated1RM - a.estimated1RM);
}

export function volumeSeries(workouts: Workout[]): { label: string; value: number; fecha: string }[] {
  return [...workouts]
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .slice(-12)
    .map((workout) => ({
      label: workout.fecha.slice(5),
      value: Math.round(workoutVolume(workout)),
      fecha: workout.fecha,
    }));
}

export function exerciseWeightSeries(workouts: Workout[], ejercicioId: string): { label: string; value: number }[] {
  return [...workouts]
    .filter((workout) => workout.estado === 'finalizado')
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((workout) => {
      const exercise = workout.ejercicios.find((item) => item.ejercicioId === ejercicioId);
      if (!exercise) return null;
      const completed = exercise.series.filter((set) => set.completada && set.tipo !== 'calentamiento');
      const weights = completed.map((set) => set.peso ?? 0).filter((weight) => weight > 0);
      if (weights.length === 0) return null;
      return { label: workout.fecha.slice(5), value: Math.max(...weights) };
    })
    .filter((point): point is { label: string; value: number } => point !== null);
}

export function exerciseVolumeSeries(workouts: Workout[], ejercicioId: string): { label: string; value: number }[] {
  return [...workouts]
    .filter((workout) => workout.estado === 'finalizado')
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((workout) => {
      const exercise = workout.ejercicios.find((item) => item.ejercicioId === ejercicioId);
      if (!exercise) return null;
      const volume = exercise.series
        .filter((set) => set.completada)
        .reduce((sum, set) => sum + (set.peso ?? 0) * set.repeticiones, 0);
      return { label: workout.fecha.slice(5), value: Math.round(volume) };
    })
    .filter((point): point is { label: string; value: number } => point !== null);
}

export function measurementSeries(measures: BodyMeasurement[], field: 'pesoKg' | 'grasaPct'): { label: string; value: number }[] {
  return [...measures]
    .filter((measure) => measure[field] !== null)
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .map((measure) => ({ label: measure.fecha.slice(5), value: measure[field] as number }));
}

export function usedExercises(workouts: Workout[]): { id: string; nombre: string }[] {
  const map = new Map<string, string>();
  for (const workout of workouts) {
    if (workout.estado !== 'finalizado') continue;
    for (const exercise of workout.ejercicios) {
      if (!map.has(exercise.ejercicioId)) map.set(exercise.ejercicioId, exercise.nombre);
    }
  }
  return Array.from(map.entries())
    .map(([id, nombre]) => ({ id, nombre }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre));
}

export function workoutDayKeys(workouts: Workout[]): Set<string> {
  return new Set(workouts.filter((workout) => workout.estado === 'finalizado').map((workout) => workout.fecha));
}

export function monthMatrix(year: number, month: number): (string | null)[][] {
  const first = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startWeekday = (first.getDay() + 6) % 7; // lunes = 0
  const cells: (string | null)[] = Array.from({ length: startWeekday }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let index = 0; index < cells.length; index += 7) rows.push(cells.slice(index, index + 7));
  return rows;
}
