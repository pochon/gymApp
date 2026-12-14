import { describe, expect, it } from 'vitest';
import type { Exercise, Routine, Workout } from '../../types/domain';
import { applyWorkoutToRoutine, createWorkoutFromRoutine, parsePlannedReps, workoutVolume } from './workoutUtils';

const exercise: Exercise = {
  id: 'ex1',
  nombre: 'Press',
  descripcion: '',
  grupoMuscular: 'Pecho',
  musculosSecundarios: [],
  equipamiento: 'Barra',
  dificultad: 'intermedio',
  instrucciones: '',
  imagenUrl: '',
  animacionUrl: '',
  activo: true,
  fuente: '',
  idExterno: '',
  urlOrigen: '',
  licencia: '',
  atribucion: '',
  creadoEn: '',
  actualizadoEn: '',
};

const routine: Routine = {
  id: 'r1',
  usuarioId: 'u1',
  nombre: 'Full',
  descripcion: '',
  objetivo: '',
  dias: [1],
  favorita: false,
  ejercicios: [
    {
      id: 're1',
      rutinaId: 'r1',
      ejercicioId: 'ex1',
      orden: 0,
      series: 3,
      repeticiones: '8-10',
      peso: 40,
      descansoSegundos: 90,
      notas: '',
    },
  ],
  creadoEn: '',
  actualizadoEn: '',
};

describe('workout utils', () => {
  it('interpreta la primera repetición planificada', () => {
    expect(parsePlannedReps('8-10')).toBe(8);
    expect(parsePlannedReps('12 por pierna')).toBe(12);
    expect(parsePlannedReps('sin dato')).toBe(10);
  });

  it('crea series a partir de la rutina sin marcar completadas', () => {
    const workout = createWorkoutFromRoutine(routine, [exercise], 'u1');
    expect(workout.ejercicios[0].series).toHaveLength(3);
    expect(workout.ejercicios[0].series.every((set) => !set.completada)).toBe(true);
    expect(workout.estado).toBe('en_curso');
  });

  it('calcula volumen solo con series completadas y no de calentamiento', () => {
    const workout = createWorkoutFromRoutine(routine, [exercise], 'u1');
    workout.ejercicios[0].series[0] = { ...workout.ejercicios[0].series[0], peso: 40, repeticiones: 10, completada: true };
    workout.ejercicios[0].series[1] = { ...workout.ejercicios[0].series[1], peso: 40, repeticiones: 10, completada: false };
    workout.ejercicios[0].series[2] = { ...workout.ejercicios[0].series[2], peso: 100, repeticiones: 10, completada: true, tipo: 'calentamiento' };
    expect(workoutVolume(workout)).toBe(400);
  });

  it('actualiza la rutina sin mutar la original y usa valores ejecutados', () => {
    const workout: Workout = {
      id: 'w1',
      usuarioId: 'u1',
      rutinaId: 'r1',
      rutinaNombre: 'Full',
      fecha: '2026-01-01',
      inicioEn: '',
      finEn: '',
      duracionSegundos: 100,
      estado: 'finalizado',
      notas: '',
      ejercicios: [
        {
          id: 'we1',
          ejercicioId: 'ex1',
          nombre: 'Press',
          orden: 0,
          notas: '',
          series: [
            { id: 's1', orden: 0, peso: 50, repeticiones: 8, completada: true, tipo: 'normal' },
            { id: 's2', orden: 1, peso: 50, repeticiones: 7, completada: true, tipo: 'normal' },
          ],
        },
      ],
      creadoEn: '',
      actualizadoEn: '',
    };
    const updated = applyWorkoutToRoutine(routine, workout);
    expect(updated.ejercicios[0].series).toBe(2);
    expect(updated.ejercicios[0].peso).toBe(50);
    expect(updated.ejercicios[0].repeticiones).toBe('8');
    expect(routine.ejercicios[0].series).toBe(3);
    expect(routine.ejercicios[0].peso).toBe(40);
  });
});
