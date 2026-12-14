export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** Teléfono/WhatsApp internacional: + y 8 a 15 dígitos. */
export function isValidInternationalPhone(value: string): boolean {
  const normalized = value.replace(/[\s()-]/g, '');
  return /^\+[1-9]\d{7,14}$/.test(normalized);
}

export function normalizePhone(value: string): string {
  const trimmed = value.trim().replace(/[\s()-]/g, '');
  if (trimmed.startsWith('+')) return trimmed;
  if (trimmed.startsWith('00')) return `+${trimmed.slice(2)}`;
  return `+${trimmed}`;
}

export interface FormErrors {
  [field: string]: string;
}

export function required(value: string, label: string): string | null {
  return value.trim() ? null : `${label} es obligatorio.`;
}
