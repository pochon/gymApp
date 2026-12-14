import type { Routine, RoutineExercise, Weekday } from '../../types/domain';
import { newId } from '../../utils/id';
import { WEEKDAYS } from '../../utils/date';

export function emptyRoutine(usuarioId: string): Routine {
  const now = new Date().toISOString();
  return {
    id: '',
    usuarioId,
    nombre: '',
    descripcion: '',
    objetivo: '',
    dias: [],
    favorita: false,
    ejercicios: [],
    creadoEn: now,
    actualizadoEn: now,
  };
}

export function newRoutineExercise(rutinaId: string, ejercicioId: string, orden: number, defaults?: { series?: number; repeticiones?: string; peso?: number | null; descanso?: number }): RoutineExercise {
  return {
    id: newId('re'),
    rutinaId,
    ejercicioId,
    orden,
    series: defaults?.series ?? 3,
    repeticiones: defaults?.repeticiones ?? '10',
    peso: defaults?.peso ?? null,
    descansoSegundos: defaults?.descanso ?? 90,
    notas: '',
  };
}

export function reorder<T>(items: T[], from: number, to: number): T[] {
  if (to < 0 || to >= items.length) return items;
  const copy = [...items];
  const [item] = copy.splice(from, 1);
  copy.splice(to, 0, item);
  return copy.map((value, index) => ({ ...value, orden: index }));
}

export function daysLabel(dias: Weekday[]): string {
  if (dias.length === 0) return 'Sin días asignados';
  if (dias.length === 7) return 'Todos los días';
  return WEEKDAYS.filter((d) => dias.includes(d.value))
    .map((d) => d.short)
    .join(' · ');
}

export function estimateRoutineMinutes(routine: Routine): number {
  let seconds = 0;
  for (const re of routine.ejercicios) {
    seconds += re.series * (40 + re.descansoSegundos);
  }
  return Math.round(seconds / 60);
}

export function routineDaysSorted(dias: Weekday[]): Weekday[] {
  return [...dias].sort((a, b) => a - b);
}
