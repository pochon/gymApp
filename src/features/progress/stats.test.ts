import { describe, expect, it } from 'vitest';
import type { Workout } from '../../types/domain';
import { exerciseWeightSeries, monthMatrix, personalRecords, volumeSeries } from './stats';

function makeWorkout(id: string, fecha: string, peso: number, reps: number): Workout {
  return {
    id,
    usuarioId: 'u1',
    rutinaId: 'r1',
    rutinaNombre: 'Full',
    fecha,
    inicioEn: `${fecha}T10:00:00.000Z`,
    finEn: `${fecha}T11:00:00.000Z`,
    duracionSegundos: 3600,
    estado: 'finalizado',
    notas: '',
    ejercicios: [
      {
        id: `${id}-e`,
        ejercicioId: 'ex1',
        nombre: 'Press',
        orden: 0,
        notas: '',
        series: [{ id: `${id}-s`, orden: 0, peso, repeticiones: reps, completada: true, tipo: 'normal' }],
      },
    ],
    creadoEn: '',
    actualizadoEn: '',
  };
}

describe('progress stats', () => {
  it('calcula récord personal y 1RM estimado', () => {
    const records = personalRecords([makeWorkout('w1', '2026-01-01', 40, 10), makeWorkout('w2', '2026-01-08', 50, 5)]);
    expect(records).toHaveLength(1);
    expect(records[0].maxWeight).toBe(50);
    expect(records[0].estimated1RM).toBeGreaterThan(50);
  });

  it('arma la serie de peso máximo por sesión', () => {
    const series = exerciseWeightSeries([makeWorkout('w2', '2026-01-08', 50, 5), makeWorkout('w1', '2026-01-01', 40, 10)], 'ex1');
    expect(series.map((point) => point.value)).toEqual([40, 50]);
  });

  it('limita el gráfico de volumen a las últimas 12 sesiones', () => {
    const workouts = Array.from({ length: 15 }, (_, index) => makeWorkout(`w${index}`, `2026-01-${String(index + 1).padStart(2, '0')}`, 10, 10));
    expect(volumeSeries(workouts)).toHaveLength(12);
  });

  it('genera filas de calendario que empiezan en lunes', () => {
    const rows = monthMatrix(2026, 0);
    expect(rows[0][0]).toBeNull();
    expect(rows[0][3]).toBe('2026-01-01');
  });
});
