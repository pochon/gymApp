import { describe, expect, it } from 'vitest';
import { checkRoutineLimit } from './limits';
import { daysLabel, reorder } from './routineUtils';
import type { Weekday } from '../../types/domain';

describe('checkRoutineLimit', () => {
  it('permite guardar dentro del máximo', () => {
    expect(checkRoutineLimit(12, 0, 12).ok).toBe(true);
  });

  it('rechaza nuevas altas por encima del máximo', () => {
    const result = checkRoutineLimit(12, 0, 13);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('12');
  });

  it('conserva ejercicios existentes al reducir el límite', () => {
    expect(checkRoutineLimit(8, 10, 10).ok).toBe(true);
    expect(checkRoutineLimit(8, 10, 9).ok).toBe(true);
    expect(checkRoutineLimit(8, 10, 11).ok).toBe(false);
  });
});

describe('routine utils', () => {
  it('ordena días y muestra etiquetas', () => {
    expect(daysLabel([5, 1, 3] as Weekday[])).toBe('Lun · Mié · Vie');
    expect(daysLabel([])).toBe('Sin días asignados');
  });

  it('reordena sin mutar el arreglo original', () => {
    const items = [{ orden: 0, id: 'a' }, { orden: 1, id: 'b' }, { orden: 2, id: 'c' }];
    const result = reorder(items, 0, 2);
    expect(result.map((item) => item.id)).toEqual(['b', 'c', 'a']);
    expect(items[0].id).toBe('a');
  });
});
