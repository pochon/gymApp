import type { AppConfig } from '../types/domain';

export const HEX_COLOR_RE = /^#([0-9a-fA-F]{6})$/;

export function isValidHex(value: string): boolean {
  return HEX_COLOR_RE.test(value.trim());
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hext(hex);
  return [
    parseInt(clean.slice(1, 3), 16),
    parseInt(clean.slice(3, 5), 16),
    parseInt(clean.slice(5, 7), 16),
  ];
}

function hext(hex: string): string {
  return hex.length === 4
    ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}`
    : hex;
}

function channelLuminance(channel: number): number {
  const c = channel / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

/** Contraste WCAG entre dos colores hexadecimales (1 a 21). */
export function contrastRatio(a: string, b: string): number {
  const l1 = relativeLuminance(a);
  const l2 = relativeLuminance(b);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function readableTextColor(background: string): '#0b0d10' | '#ffffff' {
  if (!isValidHex(background)) return '#ffffff';
  return contrastRatio(background, '#ffffff') >= contrastRatio(background, '#0b0d10')
    ? '#ffffff'
    : '#0b0d10';
}

export interface ThemeTokens {
  primary: string;
  secondary: string;
  success: string;
  danger: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
  border: string;
  radius: string;
}

export function themeTokensFromConfig(config: AppConfig): ThemeTokens {
  return {
    primary: config['theme.primaryButton'],
    secondary: config['theme.secondaryButton'],
    success: config['theme.successButton'],
    danger: config['theme.dangerButton'],
    background: config['theme.background'],
    surface: config['theme.surface'],
    text: config['theme.text'],
    muted: config['theme.mutedText'],
    border: config['theme.border'],
    radius: config['theme.radius'],
  };
}

/** Aplica el tema como variables CSS globales (fuente única de verdad). */
export function applyThemeToDocument(config: AppConfig): void {
  const t = themeTokensFromConfig(config);
  const root = document.documentElement;
  root.style.setProperty('--theme-primary', t.primary);
  root.style.setProperty('--theme-primary-contrast', readableTextColor(t.primary));
  root.style.setProperty('--theme-secondary', t.secondary);
  root.style.setProperty('--theme-secondary-contrast', readableTextColor(t.secondary));
  root.style.setProperty('--theme-success', t.success);
  root.style.setProperty('--theme-success-contrast', readableTextColor(t.success));
  root.style.setProperty('--theme-danger', t.danger);
  root.style.setProperty('--theme-danger-contrast', readableTextColor(t.danger));
  root.style.setProperty('--theme-background', t.background);
  root.style.setProperty('--theme-surface', t.surface);
  root.style.setProperty('--theme-text', t.text);
  root.style.setProperty('--theme-muted', t.muted);
  root.style.setProperty('--theme-border', t.border);
  root.style.setProperty('--theme-radius', t.radius);
  root.style.setProperty('--theme-surface-raised', mixHex(t.surface, t.text, 0.06));
  root.style.setProperty('--theme-input', mixHex(t.surface, t.text, 0.09));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', t.background);
}

/** Mezcla dos colores hex; amount 0 = a, 1 = b. */
export function mixHex(a: string, b: string, amount: number): string {
  if (!isValidHex(a) || !isValidHex(b)) return a;
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  const mixed = ca.map((value, index) => Math.round(value + (cb[index] - value) * amount));
  return `#${mixed.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

export interface ThemeWarning {
  key: string;
  message: string;
}

/** Advertencias de legibilidad para la vista previa del panel admin. */
export function themeWarnings(config: AppConfig): ThemeWarning[] {
  const warnings: ThemeWarning[] = [];
  const checks: { key: string; label: string; fg: string; bg: string; min: number }[] = [
    { key: 'theme.text', label: 'Texto principal sobre fondo', fg: config['theme.text'], bg: config['theme.background'], min: 4.5 },
    { key: 'theme.mutedText', label: 'Texto secundario sobre superficie', fg: config['theme.mutedText'], bg: config['theme.surface'], min: 4.5 },
    { key: 'theme.primaryButton', label: 'Texto sobre botón principal', fg: readableTextColor(config['theme.primaryButton']), bg: config['theme.primaryButton'], min: 4.5 },
    { key: 'theme.secondaryButton', label: 'Texto sobre botón secundario', fg: readableTextColor(config['theme.secondaryButton']), bg: config['theme.secondaryButton'], min: 4.5 },
    { key: 'theme.dangerButton', label: 'Texto sobre botón de alerta', fg: readableTextColor(config['theme.dangerButton']), bg: config['theme.dangerButton'], min: 4.5 },
  ];
  for (const check of checks) {
    if (!isValidHex(check.fg) || !isValidHex(check.bg)) continue;
    const ratio = contrastRatio(check.fg, check.bg);
    if (ratio < check.min) {
      warnings.push({
        key: check.key,
        message: `${check.label}: contraste ${ratio.toFixed(2)}:1 (se recomienda ≥ ${check.min}:1).`,
      });
    }
  }
  return warnings;
}
