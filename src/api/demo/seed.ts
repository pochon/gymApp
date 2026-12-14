import type { Exercise, Routine, User, Workout, AppConfig } from '../../types/domain';
import { DEFAULT_CONFIG } from '../../config/defaults';
import { addDaysKey, todayKey } from '../../utils/date';

export interface DemoUserRecord extends User {
  passwordHash: string;
}

export interface FavoriteRecord {
  usuarioId: string;
  ejercicioId: string;
}

export interface DemoDatabase {
  version: 1;
  users: DemoUserRecord[];
  exercises: Exercise[];
  routines: Routine[];
  workouts: Workout[];
  measures: import('../../types/domain').BodyMeasurement[];
  audit: import('../../types/domain').AuditEntry[];
  imports: import('../../types/domain').CatalogImportResult[];
  favorites: FavoriteRecord[];
  config: AppConfig;
}

export const DEMO_CREDENTIALS = {
  admin: { email: 'admin@gymapp.local', password: 'Admin123!' },
  entrenador: { email: 'entrenador@gymapp.local', password: 'Coach123!' },
  alumno: { email: 'alumno@gymapp.local', password: 'Alumno123!' },
} as const;

const iso = (offsetDays = 0): string => new Date(Date.now() + offsetDays * 86400000).toISOString();

const SEED = [
  ['Press de banca', 'Pecho', ['Tríceps', 'Hombros'], 'Barra', 'intermedio', 'Acostado en banco plano, bajá la barra al pecho y empujá sin rebotar.', 3, '8-10', 40, 120],
  ['Press inclinado con mancuernas', 'Pecho', ['Hombros'], 'Mancuernas', 'intermedio', 'Banco a 30°, bajá controlado y empujá hacia arriba.', 3, '10-12', 18, 90],
  ['Aperturas en polea', 'Pecho', [], 'Polea', 'principiante', 'Codos semiflexionados, juntá las manos frente al pecho.', 3, '12-15', 12, 60],
  ['Remo con barra', 'Espalda', ['Bíceps'], 'Barra', 'intermedio', 'Torso inclinado, llevá la barra al abdomen bajo sin redondear la espalda.', 4, '8-10', 40, 120],
  ['Jalón al pecho', 'Espalda', ['Bíceps'], 'Polea', 'principiante', 'Escápulas abajo, llevá la barra al pecho sin balanceo.', 3, '10-12', 35, 90],
  ['Remo unilateral con mancuerna', 'Espalda', ['Bíceps'], 'Mancuernas', 'principiante', 'Apoyá una rodilla en el banco y remá hacia la cadera.', 3, '10-12', 16, 90],
  ['Sentadilla libre', 'Piernas', ['Glúteos', 'Core'], 'Barra', 'avanzado', 'Pies al ancho de hombros, bajá con el pecho alto y rodillas alineadas.', 4, '6-8', 60, 150],
  ['Prensa 45', 'Piernas', ['Glúteos'], 'Máquina', 'principiante', 'Apoyá la espalda completa y no bloquees las rodillas arriba.', 3, '12-15', 100, 90],
  ['Zancadas con mancuernas', 'Piernas', ['Glúteos'], 'Mancuernas', 'intermedio', 'Paso largo, rodilla trasera cerca del piso, empujá con la delantera.', 3, '10 por pierna', 14, 90],
  ['Peso muerto rumano', 'Piernas', ['Glúteos', 'Espalda baja'], 'Barra', 'intermedio', 'Bisagra de cadera con piernas casi extendidas y espalda neutra.', 3, '8-10', 50, 120],
  ['Extensión de cuádriceps', 'Piernas', [], 'Máquina', 'principiante', 'Extendé sin impulso y bajá controlando la negativa.', 3, '12-15', 30, 60],
  ['Press militar', 'Hombros', ['Tríceps'], 'Barra', 'intermedio', 'Core firme, empujá la barra sobre la cabeza sin arquear la espalda.', 3, '8-10', 25, 120],
  ['Elevaciones laterales', 'Hombros', [], 'Mancuernas', 'principiante', 'Subí con los codos guiando hasta la altura de los hombros.', 3, '12-15', 8, 60],
  ['Curl con barra', 'Bíceps', ['Antebrazo'], 'Barra', 'principiante', 'Codos fijos al torso, subí sin balancear el cuerpo.', 3, '10-12', 20, 60],
  ['Fondos en paralelas', 'Tríceps', ['Pecho'], 'Peso corporal', 'avanzado', 'Bajá hasta 90° de codo y empujá sin encoger los hombros.', 3, '8-12', null, 90],
  ['Extensión de tríceps en polea', 'Tríceps', [], 'Polea', 'principiante', 'Codos pegados al torso, extendé completamente y controlá la vuelta.', 3, '12-15', 20, 60],
  ['Plancha abdominal', 'Core', ['Hombros'], 'Peso corporal', 'principiante', 'Cuerpo en línea recta, abdomen activo y respiración constante.', 3, '30-45 seg', null, 45],
] as const;

function buildExercises(): Exercise[] {
  const created = iso(-60);
  return SEED.map(([nombre, grupo, secundarios, equipamiento, dificultad, instrucciones], index) => ({
    id: `ex_${index + 1}`,
    nombre,
    descripcion: `${nombre} — trabajo de ${grupo.toLowerCase()}.`,
    grupoMuscular: grupo,
    musculosSecundarios: [...secundarios],
    equipamiento,
    dificultad,
    instrucciones,
    imagenUrl: '',
    animacionUrl: '',
    activo: true,
    fuente: 'Gym App (catálogo base)',
    idExterno: '',
    urlOrigen: '',
    licencia: 'Contenido propio',
    atribucion: 'Gym App',
    creadoEn: created,
    actualizadoEn: created,
  }));
}

function buildUsers(): DemoUserRecord[] {
  const base = (rol: User['rol'], nombre: string, apellido: string, email: string, whatsapp: string): DemoUserRecord => ({
    id: `usr_${rol}`,
    nombre,
    apellido,
    nombreVisible: `${nombre} ${apellido}`,
    email,
    telefono: whatsapp,
    whatsapp,
    fotoUrl: '',
    fechaNacimiento: '',
    alturaCm: null,
    objetivo: rol === 'alumno' ? 'Hipertrofia y fuerza' : 'Acompañar procesos de entrenamiento',
    preferencias: '',
    rol,
    activo: true,
    entrenadorId: rol === 'alumno' ? 'usr_entrenador' : null,
    creadoEn: iso(-90),
    actualizadoEn: iso(-90),
    passwordHash: '',
  });
  return [
    base('admin', 'Ana', 'Admin', DEMO_CREDENTIALS.admin.email, '+5491100000001'),
    base('entrenador', 'Bruno', 'Coach', DEMO_CREDENTIALS.entrenador.email, '+5491100000002'),
    base('alumno', 'Carla', 'Alumna', DEMO_CREDENTIALS.alumno.email, '+5491100000003'),
  ];
}

function routine(
  id: string,
  nombre: string,
  descripcion: string,
  objetivo: string,
  dias: Routine['dias'],
  exerciseIndexes: number[],
): Routine {
  return {
    id,
    usuarioId: 'usr_alumno',
    nombre,
    descripcion,
    objetivo,
    dias,
    favorita: id === 'rut_full_a',
    ejercicios: exerciseIndexes.map((index, orden) => {
      const seed = SEED[index];
      return {
        id: `${id}_re_${orden}`,
        rutinaId: id,
        ejercicioId: `ex_${index + 1}`,
        orden,
        series: seed[6],
        repeticiones: seed[7],
        peso: seed[8] as number | null,
        descansoSegundos: seed[9],
        notas: '',
      };
    }),
    creadoEn: iso(-45),
    actualizadoEn: iso(-10),
  };
}

function buildRoutines(): Routine[] {
  return [
    routine('rut_full_a', 'Full Body A', 'Rutina de cuerpo completo con foco en fuerza.', 'Fuerza general', [1, 4], [0, 3, 6, 11, 16]),
    routine('rut_torso_b', 'Torso B', 'Empuje y tracción para tren superior.', 'Hipertrofia', [3], [1, 4, 12, 13, 15]),
    routine('rut_piernas_c', 'Piernas C', 'Trabajo de piernas completo.', 'Hipertrofia', [5], [7, 8, 9, 10]),
  ];
}

function buildWorkouts(): Workout[] {
  const templates = buildRoutines();
  const sessions: Workout[] = [];
  const dayOffsets = [-38, -35, -31, -28, -24, -21, -17, -14, -10, -7, -3];
  dayOffsets.forEach((offset, index) => {
    const template = templates[index % 3];
    const date = addDaysKey(todayKey(), offset);
    const start = new Date(`${date}T18:00:00`);
    const factor = 1 + index * 0.015;
    const ejercicios = template.ejercicios.map((re, exIndex) => {
      const seed = SEED[Number(re.ejercicioId.replace('ex_', '')) - 1];
      const baseWeight = (seed[8] as number | null) ?? 0;
      return {
        id: `${template.id}_w${index}_e${exIndex}`,
        ejercicioId: re.ejercicioId,
        nombre: seed[0],
        orden: exIndex,
        notas: '',
        series: Array.from({ length: re.series }, (_, setIndex) => ({
          id: `${template.id}_w${index}_e${exIndex}_s${setIndex}`,
          orden: setIndex,
          peso: baseWeight ? Math.round(baseWeight * factor * 2) / 2 : null,
          repeticiones: Number.parseInt(String(seed[7]), 10) || 10,
          completada: true,
          tipo: 'normal' as const,
        })),
      };
    });
    sessions.push({
      id: `wkt_${index + 1}`,
      usuarioId: 'usr_alumno',
      rutinaId: template.id,
      rutinaNombre: template.nombre,
      fecha: date,
      inicioEn: start.toISOString(),
      finEn: new Date(start.getTime() + 55 * 60000).toISOString(),
      duracionSegundos: 3300 + index * 30,
      estado: 'finalizado',
      notas: '',
      ejercicios,
      creadoEn: start.toISOString(),
      actualizadoEn: start.toISOString(),
    });
  });
  return sessions;
}

function buildMeasures(): import('../../types/domain').BodyMeasurement[] {
  return [-60, -30, -7].map((offset, index) => ({
    id: `med_${index + 1}`,
    usuarioId: 'usr_alumno',
    fecha: addDaysKey(todayKey(), offset),
    pesoKg: 68 + index * 0.6,
    grasaPct: 22 - index * 0.4,
    cinturaCm: 78 - index,
    pechoCm: 94,
    brazoCm: 32 + index * 0.2,
    piernaCm: 55,
    notas: '',
    creadoEn: iso(offset),
  }));
}

export function createSeedDatabase(): DemoDatabase {
  return {
    version: 1,
    users: buildUsers(),
    exercises: buildExercises(),
    routines: buildRoutines(),
    workouts: buildWorkouts(),
    measures: buildMeasures(),
    audit: [],
    imports: [],
    favorites: [
      { usuarioId: 'usr_alumno', ejercicioId: 'ex_1' },
      { usuarioId: 'usr_alumno', ejercicioId: 'ex_7' },
    ],
    config: { ...DEFAULT_CONFIG },
  };
}

export function seedPasswordHashes(hashes: Record<'admin' | 'entrenador' | 'alumno', string>): DemoDatabase {
  const db = createSeedDatabase();
  const map: Record<string, keyof typeof hashes> = {
    usr_admin: 'admin',
    usr_entrenador: 'entrenador',
    usr_alumno: 'alumno',
  };
  for (const user of db.users) {
    const key = map[user.id];
    if (key) user.passwordHash = hashes[key];
  }
  return db;
}
