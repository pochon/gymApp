import type {
  AppConfig,
  AuditEntry,
  BodyMeasurement,
  CatalogImportResult,
  Exercise,
  Role,
  Routine,
  User,
  Workout,
} from '../types/domain';

export interface LoginResult {
  token: string;
  expiraEn: string;
  user: User;
}

export interface ExercisesResponse {
  exercises: Exercise[];
  favoriteIds: string[];
}

export interface UsersResponse {
  users: User[];
}

export interface RoutinesResponse {
  routines: Routine[];
  maxExercises: number;
}

export interface WorkoutsResponse {
  workouts: Workout[];
}

export interface MeasuresResponse {
  measures: BodyMeasurement[];
}

export interface AuditResponse {
  entries: AuditEntry[];
}

export interface CatalogHistoryResponse {
  imports: CatalogImportResult[];
}

export interface CatalogImportPayload {
  fuente: string;
  licencia: string;
  urlOrigen: string;
  atribucion: string;
  ejercicios: Array<{
    idExterno: string;
    nombre: string;
    descripcion?: string;
    grupoMuscular: string;
    musculosSecundarios?: string[];
    equipamiento: string;
    dificultad?: string;
    instrucciones?: string;
    imagenUrl?: string;
    animacionUrl?: string;
  }>;
}

export interface CatalogImportResponse {
  result: CatalogImportResult;
  exercises: Exercise[];
}

export interface ApiErrorShape {
  code: string;
  message: string;
}

export class ApiError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
    this.name = 'ApiError';
  }
}

export interface ApiAdapter {
  call<T>(action: string, payload: Record<string, unknown>): Promise<T>;
}

export type RoleGuard = Role[];
export const ADMIN: RoleGuard = ['admin'];
export const STAFF: RoleGuard = ['admin', 'entrenador'];
export const ANY_ROLE: RoleGuard = ['admin', 'entrenador', 'alumno'];

export interface ConfigResponse {
  config: AppConfig;
}
