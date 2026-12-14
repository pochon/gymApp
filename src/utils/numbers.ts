export function clampNumber(value: number, min: number, max: number): number {
  if (Number.isNaN(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function formatWeight(value: number | null, unit: 'kg' | 'lb'): string {
  if (value === null || Number.isNaN(value)) return '—';
  return `${roundTo(value, 2)} ${unit}`;
}

export function formatVolume(value: number, unit: 'kg' | 'lb'): string {
  if (!Number.isFinite(value) || value === 0) return `0 ${unit}`;
  const abs = Math.abs(value);
  if (abs >= 10000) return `${roundTo(value / 1000, 1)} t`;
  return `${Math.round(value)} ${unit}`;
}

/** Estimación de 1RM (Epley). */
export function estimateOneRepMax(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return roundTo(weight * (1 + reps / 30), 1);
}

export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function sanitizeFileName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

export function parseNumberOrNull(value: string): number | null {
  if (value.trim() === '') return null;
  const parsed = Number(value.replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
}

/** Convierte un valor de peso entre kg y lb. */
export function convertWeight(value: number, from: 'kg' | 'lb', to: 'kg' | 'lb'): number {
  if (from === to) return value;
  return from === 'kg' ? roundTo(value * 2.20462, 2) : roundTo(value / 2.20462, 2);
}
