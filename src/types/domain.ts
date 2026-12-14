export type Role = 'admin' | 'entrenador' | 'alumno';

export type Difficulty = 'principiante' | 'intermedio' | 'avanzado';

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface User {
  id: string;
  nombre: string;
  apellido: string;
  nombreVisible: string;
  email: string;
  telefono: string;
  whatsapp: string;
  fotoUrl: string;
  fechaNacimiento: string;
  alturaCm: number | null;
  objetivo: string;
  preferencias: string;
  rol: Role;
  activo: boolean;
  entrenadorId: string | null;
  creadoEn: string;
  actualizadoEn: string;
}

export interface Session {
  token: string;
  usuarioId: string;
  expiraEn: string;
}

export interface Exercise {
  id: string;
  nombre: string;
  descripcion: string;
  grupoMuscular: string;
  musculosSecundarios: string[];
  equipamiento: string;
  dificultad: Difficulty;
  instrucciones: string;
  imagenUrl: string;
  animacionUrl: string;
  activo: boolean;
  fuente: string;
  idExterno: string;
  urlOrigen: string;
  licencia: string;
  atribucion: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface RoutineExercise {
  id: string;
  rutinaId: string;
  ejercicioId: string;
  orden: number;
  series: number;
  repeticiones: string;
  peso: number | null;
  descansoSegundos: number;
  notas: string;
}

export interface Routine {
  id: string;
  usuarioId: string;
  nombre: string;
  descripcion: string;
  objetivo: string;
  dias: Weekday[];
  favorita: boolean;
  ejercicios: RoutineExercise[];
  creadoEn: string;
  actualizadoEn: string;
}

export interface WorkoutSet {
  id: string;
  orden: number;
  peso: number | null;
  repeticiones: number;
  completada: boolean;
  tipo: 'normal' | 'calentamiento';
}

export interface WorkoutExercise {
  id: string;
  ejercicioId: string;
  nombre: string;
  orden: number;
  notas: string;
  series: WorkoutSet[];
}

export type WorkoutStatus = 'en_curso' | 'pausado' | 'finalizado';

export interface Workout {
  id: string;
  usuarioId: string;
  rutinaId: string | null;
  rutinaNombre: string;
  fecha: string;
  inicioEn: string;
  finEn: string | null;
  duracionSegundos: number;
  estado: WorkoutStatus;
  notas: string;
  ejercicios: WorkoutExercise[];
  creadoEn: string;
  actualizadoEn: string;
}

export interface BodyMeasurement {
  id: string;
  usuarioId: string;
  fecha: string;
  pesoKg: number | null;
  grasaPct: number | null;
  cinturaCm: number | null;
  pechoCm: number | null;
  brazoCm: number | null;
  piernaCm: number | null;
  notas: string;
  creadoEn: string;
}

export interface AuditEntry {
  id: string;
  usuarioId: string;
  usuarioEmail: string;
  accion: string;
  entidad: string;
  entidadId: string;
  detalle: string;
  fecha: string;
}

export interface CatalogImportResult {
  id: string;
  fecha: string;
  fuente: string;
  total: number;
  importados: number;
  duplicados: number;
  errores: number;
  estado: 'ok' | 'parcial' | 'error';
  detalle: string;
}

export interface AppConfig {
  'theme.primaryButton': string;
  'theme.secondaryButton': string;
  'theme.successButton': string;
  'theme.dangerButton': string;
  'theme.background': string;
  'theme.surface': string;
  'theme.text': string;
  'theme.mutedText': string;
  'theme.border': string;
  'theme.radius': string;
  'training.maxExercisesPerRoutine': number;
  'training.defaultRestSeconds': number;
  'training.weightUnit': 'kg' | 'lb';
  'app.name': string;
  'app.gymName': string;
  'app.contact': string;
  'app.whatsapp': string;
  'app.logoDriveId': string;
  'pdf.footerText': string;
  'app.timezone': string;
}

export type ConfigKey = keyof AppConfig;

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}
