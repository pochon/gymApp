import type { AppConfig, ConfigKey } from '../types/domain';

export const DEFAULT_CONFIG: AppConfig = {
  'theme.primaryButton': '#22c55e',
  'theme.secondaryButton': '#334155',
  'theme.successButton': '#16a34a',
  'theme.dangerButton': '#ef4444',
  'theme.background': '#0f1115',
  'theme.surface': '#171a21',
  'theme.text': '#f3f4f6',
  'theme.mutedText': '#9ca3af',
  'theme.border': '#2a2f3a',
  'theme.radius': '0.75rem',
  'training.maxExercisesPerRoutine': 12,
  'training.defaultRestSeconds': 90,
  'training.weightUnit': 'kg',
  'app.name': 'Gym App',
  'app.gymName': 'Mi Gimnasio',
  'app.contact': '',
  'app.whatsapp': '',
  'app.logoDriveId': '',
  'pdf.footerText': 'Entrená con constancia. Consultá a tu entrenador ante cualquier duda.',
  'app.timezone': 'America/Argentina/Buenos_Aires',
};

export const CONFIG_KEYS = Object.keys(DEFAULT_CONFIG) as ConfigKey[];

export const PRIVATE_KEYS: ConfigKey[] = [];
