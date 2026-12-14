import { describe, expect, it } from 'vitest';
import { contrastRatio, isValidHex, mixHex, readableTextColor, themeWarnings } from './theme';
import { DEFAULT_CONFIG } from '../config/defaults';

describe('theme utils', () => {
  it('valida colores hexadecimales de 6 dígitos', () => {
    expect(isValidHex('#22c55e')).toBe(true);
    expect(isValidHex('#fff')).toBe(false);
    expect(isValidHex('22c55e')).toBe(false);
  });

  it('calcula contraste WCAG', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
  });

  it('elige texto legible sobre el botón principal', () => {
    expect(readableTextColor('#22c55e')).toBe('#0b0d10');
    expect(readableTextColor('#111827')).toBe('#ffffff');
  });

  it('advierte combinaciones de bajo contraste', () => {
    const warnings = themeWarnings({
      ...DEFAULT_CONFIG,
      'theme.mutedText': '#202020',
      'theme.surface': '#1a1a1a',
    });
    expect(warnings.some((warning) => warning.key === 'theme.mutedText')).toBe(true);
  });

  it('mezcla colores de forma estable', () => {
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
  });
});
