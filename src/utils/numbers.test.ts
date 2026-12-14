import { describe, expect, it } from 'vitest';
import { estimateOneRepMax, convertWeight, sanitizeFileName } from './numbers';

describe('estimateOneRepMax', () => {
  it('devuelve el mismo peso para una repetición', () => {
    expect(estimateOneRepMax(100, 1)).toBe(100);
  });

  it('aplica Epley con varias repeticiones', () => {
    expect(estimateOneRepMax(100, 5)).toBe(116.7);
  });

  it('devuelve 0 con datos inválidos', () => {
    expect(estimateOneRepMax(0, 5)).toBe(0);
    expect(estimateOneRepMax(50, 0)).toBe(0);
  });
});

describe('convertWeight', () => {
  it('convierte kg a lb y vuelve', () => {
    const lb = convertWeight(100, 'kg', 'lb');
    expect(lb).toBeCloseTo(220.46, 1);
    expect(convertWeight(lb, 'lb', 'kg')).toBeCloseTo(100, 0);
  });

  it('mantiene el valor si la unidad es la misma', () => {
    expect(convertWeight(42, 'kg', 'kg')).toBe(42);
  });
});

describe('sanitizeFileName', () => {
  it('quita acentos y caracteres inseguros', () => {
    expect(sanitizeFileName('Rutina día 1: ¡Fuerza!')).toBe('rutina-dia-1-fuerza');
  });
});
