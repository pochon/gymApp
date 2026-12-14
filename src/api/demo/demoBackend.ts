import type { AppConfig, AuditEntry, BodyMeasurement, CatalogImportResult, Exercise, Role, Routine, User, Workout } from '../../types/domain';
import { CONFIG_KEYS, DEFAULT_CONFIG } from '../../config/defaults';
import { ApiError, type ApiAdapter, type CatalogImportPayload } from '../types';
import { normalizeText } from '../../utils/numbers';
import { newId } from '../../utils/id';
import { localDateKey } from '../../utils/date';
import { readStorage, writeStorage } from '../../services/storage';
import { checkRoutineLimit } from '../../features/routines/limits';
import { DEMO_CREDENTIALS, createSeedDatabase, type DemoDatabase, type DemoUserRecord } from './seed';

const DB_KEY = 'demo-db';
const SESSIONS_KEY = 'demo-sessions';
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredSession {
  token: string;
  usuarioId: string;
  expiraEn: string;
}

let dbPromise: Promise<DemoDatabase> | null = null;

async function sha256(value: string): Promise<string> {
  const bytes = new TextEncoder().encode(`gymapp-demo:${value}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function loadDatabase(): Promise<DemoDatabase> {
  const stored = readStorage<DemoDatabase | null>(DB_KEY, null);
  if (stored && stored.version === 1) return stored;
  const hashes = {
    admin: await sha256(DEMO_CREDENTIALS.admin.password),
    entrenador: await sha256(DEMO_CREDENTIALS.entrenador.password),
    alumno: await sha256(DEMO_CREDENTIALS.alumno.password),
  };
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
  writeStorage(DB_KEY, db);
  return db;
}

function getDatabase(): Promise<DemoDatabase> {
  if (!dbPromise) dbPromise = loadDatabase();
  return dbPromise;
}

function persist(db: DemoDatabase): void {
  if (!writeStorage(DB_KEY, db)) {
    throw new ApiError(
      'STORAGE_FULL',
      'No hay espacio local para guardar la imagen. Usá una foto más liviana o restablecé los datos demo desde Administración.',
    );
  }
}

function publicUser(user: DemoUserRecord): User {
  const copy: DemoUserRecord = { ...user };
  delete (copy as Partial<DemoUserRecord>).passwordHash;
  return copy;
}

function readSessions(): StoredSession[] {
  return readStorage<StoredSession[]>(SESSIONS_KEY, []);
}

function writeSessions(sessions: StoredSession[]): void {
  writeStorage(SESSIONS_KEY, sessions);
}

function createAudit(
  db: DemoDatabase,
  actor: DemoUserRecord,
  accion: string,
  entidad: string,
  entidadId: string,
  detalle: string,
): void {
  const entry: AuditEntry = {
    id: newId('aud'),
    usuarioId: actor.id,
    usuarioEmail: actor.email,
    accion,
    entidad,
    entidadId,
    detalle,
    fecha: new Date().toISOString(),
  };
  db.audit.unshift(entry);
  db.audit = db.audit.slice(0, 500);
}

function authenticate(db: DemoDatabase, token: unknown): DemoUserRecord {
  if (typeof token !== 'string' || !token) {
    throw new ApiError('UNAUTHORIZED', 'Sesión no válida. Iniciá sesión nuevamente.');
  }
  const sessions = readSessions();
  const session = sessions.find((item) => item.token === token);
  if (!session) {
    throw new ApiError('UNAUTHORIZED', 'Sesión no válida o expirada.');
  }
  if (new Date(session.expiraEn).getTime() < Date.now()) {
    writeSessions(sessions.filter((item) => item.token !== token));
    throw new ApiError('UNAUTHORIZED', 'La sesión expiró. Iniciá sesión nuevamente.');
  }
  const user = db.users.find((item) => item.id === session.usuarioId);
  if (!user || !user.activo) {
    throw new ApiError('FORBIDDEN', 'La cuenta está desactivada.');
  }
  return user;
}

function requireRole(user: DemoUserRecord, roles: Role[], message = 'No tenés permisos para esta acción.'): void {
  if (!roles.includes(user.rol)) throw new ApiError('FORBIDDEN', message);
}

function asString(value: unknown, fallback = ''): string {
  return typeof value === 'string' ? value : fallback;
}

function asNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function sanitizeRoutine(db: DemoDatabase, user: DemoUserRecord, raw: unknown): Routine {
  const input = raw as Routine;
  if (!input || typeof input !== 'object') throw new ApiError('VALIDATION', 'Rutina inválida.');
  const nombre = asString(input.nombre).trim();
  if (!nombre) throw new ApiError('VALIDATION', 'El nombre de la rutina es obligatorio.');
  if (!Array.isArray(input.ejercicios)) throw new ApiError('VALIDATION', 'Los ejercicios deben ser una lista.');

  const targetUserId = user.rol === 'admin' && input.usuarioId ? input.usuarioId : user.id;
  const targetUser = db.users.find((item) => item.id === targetUserId);
  if (!targetUser) throw new ApiError('VALIDATION', 'Usuario destino inexistente.');

  const existing = db.routines.find((item) => item.id === input.id && item.usuarioId === targetUserId);
  const max = Number(db.config['training.maxExercisesPerRoutine']);
  const limit = checkRoutineLimit(max, existing?.ejercicios.length ?? 0, input.ejercicios.length);
  if (!limit.ok) {
    throw new ApiError('LIMIT_EXCEEDED', limit.message);
  }

  const seen = new Set<string>();
  const ejercicios = input.ejercicios.map((re, index) => {
    const ejercicio = db.exercises.find((item) => item.id === re.ejercicioId);
    if (!ejercicio) throw new ApiError('VALIDATION', `El ejercicio de la posición ${index + 1} no existe.`);
    if (seen.has(re.ejercicioId)) {
      throw new ApiError('VALIDATION', `El ejercicio "${ejercicio.nombre}" está repetido en la rutina.`);
    }
    seen.add(re.ejercicioId);
    return {
      id: re.id || newId('re'),
      rutinaId: input.id || '',
      ejercicioId: re.ejercicioId,
      orden: index,
      series: Math.max(1, Math.round(asNumber(re.series) ?? 3)),
      repeticiones: asString(re.repeticiones, '10').trim() || '10',
      peso: asNumber(re.peso),
      descansoSegundos: Math.max(0, Math.round(asNumber(re.descansoSegundos) ?? 90)),
      notas: asString(re.notas),
    };
  });

  const now = new Date().toISOString();
  const id = input.id || newId('rut');
  return {
    id,
    usuarioId: targetUserId,
    nombre,
    descripcion: asString(input.descripcion),
    objetivo: asString(input.objetivo),
    dias: Array.isArray(input.dias)
      ? (input.dias.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6) as Routine['dias'])
      : [],
    favorita: Boolean(input.favorita),
    ejercicios: ejercicios.map((re) => ({ ...re, rutinaId: id })),
    creadoEn: existing?.creadoEn ?? now,
    actualizadoEn: now,
  };
}

function cloneRoutine(routine: Routine, targetUserId: string, nombre: string): Routine {
  const now = new Date().toISOString();
  const id = newId('rut');
  return {
    ...routine,
    id,
    usuarioId: targetUserId,
    nombre,
    ejercicios: routine.ejercicios.map((re) => ({ ...re, id: newId('re'), rutinaId: id })),
    creadoEn: now,
    actualizadoEn: now,
    favorita: false,
  };
}

function sanitizeWorkout(db: DemoDatabase, user: DemoUserRecord, raw: unknown): Workout {
  const input = raw as Workout;
  if (!input || typeof input !== 'object') throw new ApiError('VALIDATION', 'Entrenamiento inválido.');
  const existing = input.id ? db.workouts.find((item) => item.id === input.id) : undefined;
  if (existing && existing.usuarioId !== user.id) {
    throw new ApiError('FORBIDDEN', 'No podés modificar un entrenamiento de otro usuario.');
  }
  if (!Array.isArray(input.ejercicios)) throw new ApiError('VALIDATION', 'Ejercicios inválidos.');
  const now = new Date().toISOString();
  const finEn = input.finEn ?? null;
  const inicioEn = asString(input.inicioEn, now);
  const duracion = finEn
    ? Math.max(0, Math.round((new Date(finEn).getTime() - new Date(inicioEn).getTime()) / 1000))
    : Math.max(0, Math.round(asNumber(input.duracionSegundos) ?? 0));
  return {
    id: input.id || newId('wkt'),
    usuarioId: user.id,
    rutinaId: input.rutinaId ?? null,
    rutinaNombre: asString(input.rutinaNombre, 'Entrenamiento libre'),
    fecha: asString(input.fecha, localDateKey()),
    inicioEn,
    finEn,
    duracionSegundos: duracion,
    estado: input.estado === 'finalizado' || input.estado === 'pausado' ? input.estado : 'en_curso',
    notas: asString(input.notas),
    ejercicios: input.ejercicios.map((ex, index) => ({
      id: ex.id || newId('we'),
      ejercicioId: asString(ex.ejercicioId),
      nombre: asString(ex.nombre, 'Ejercicio'),
      orden: index,
      notas: asString(ex.notas),
      series: (Array.isArray(ex.series) ? ex.series : []).map((set, setIndex) => ({
        id: set.id || newId('ws'),
        orden: setIndex,
        peso: asNumber(set.peso),
        repeticiones: Math.max(0, Math.round(asNumber(set.repeticiones) ?? 0)),
        completada: Boolean(set.completada),
        tipo: set.tipo === 'calentamiento' ? 'calentamiento' : 'normal',
      })),
    })),
    creadoEn: existing?.creadoEn ?? now,
    actualizadoEn: now,
  };
}

function sanitizeConfig(raw: unknown): AppConfig {
  if (!raw || typeof raw !== 'object') throw new ApiError('VALIDATION', 'Configuración inválida.');
  const input = raw as Record<string, unknown>;
  const output = { ...DEFAULT_CONFIG } as Record<string, unknown>;
  for (const key of CONFIG_KEYS) {
    if (!(key in input)) continue;
    const fallback = DEFAULT_CONFIG[key];
    if (typeof fallback === 'number') {
      const n = Number(input[key]);
      if (!Number.isFinite(n) || n < 0) throw new ApiError('VALIDATION', `Valor inválido para ${key}.`);
      output[key] = n;
    } else if (key === 'training.weightUnit') {
      const value = input[key];
      if (value !== 'kg' && value !== 'lb') throw new ApiError('VALIDATION', 'Unidad de peso inválida.');
      output[key] = value;
    } else {
      output[key] = asString(input[key]);
    }
  }
  const max = Number(output['training.maxExercisesPerRoutine']);
  if (max < 1 || max > 50) {
    throw new ApiError('VALIDATION', 'El máximo de ejercicios por rutina debe estar entre 1 y 50.');
  }
  const rest = Number(output['training.defaultRestSeconds']);
  if (rest < 0 || rest > 3600) {
    throw new ApiError('VALIDATION', 'El descanso predeterminado debe estar entre 0 y 3600 segundos.');
  }
  return output as unknown as AppConfig;
}

async function handle(action: string, payload: Record<string, unknown>): Promise<unknown> {
  const db = await getDatabase();

  if (action === 'auth.login') {
    const email = asString(payload.email).trim().toLowerCase();
    const password = asString(payload.password);
    const user = db.users.find((item) => item.email.toLowerCase() === email);
    if (!user) throw new ApiError('AUTH_FAILED', 'Correo o contraseña incorrectos.');
    if (!user.activo) throw new ApiError('FORBIDDEN', 'La cuenta está desactivada. Contactá al administrador.');
    const hash = await sha256(password);
    if (hash !== user.passwordHash) throw new ApiError('AUTH_FAILED', 'Correo o contraseña incorrectos.');
    const token = newId('tok');
    const expiraEn = new Date(Date.now() + TOKEN_TTL_MS).toISOString();
    writeSessions([...readSessions().filter((s) => s.usuarioId !== user.id), { token, usuarioId: user.id, expiraEn }]);
    return { token, expiraEn, user: publicUser(user) };
  }

  if (action === 'auth.me') {
    const user = authenticate(db, payload.token);
    return { user: publicUser(user) };
  }

  if (action === 'auth.logout') {
    const token = payload.token;
    if (typeof token === 'string') writeSessions(readSessions().filter((s) => s.token !== token));
    return { ok: true };
  }

  const user = authenticate(db, payload.token);

  switch (action) {
    case 'config.get':
      return { config: db.config };

    case 'config.save': {
      requireRole(user, ['admin'], 'Solo un administrador puede cambiar la configuración global.');
      const config = sanitizeConfig(payload.config);
      const previousMax = db.config['training.maxExercisesPerRoutine'];
      db.config = config;
      createAudit(db, user, 'config.save', 'configuracion', 'global', `Máximo de ejercicios: ${previousMax} → ${config['training.maxExercisesPerRoutine']}`);
      persist(db);
      return { config };
    }

    case 'users.list': {
      requireRole(user, ['admin', 'entrenador'], 'No tenés acceso a la gestión de usuarios.');
      return { users: db.users.map(publicUser) };
    }

    case 'profile.update': {
      const data = payload.data as Partial<User>;
      const target = db.users.find((item) => item.id === user.id);
      if (!target) throw new ApiError('NOT_FOUND', 'Usuario inexistente.');
      const email = asString(data.email, target.email).trim().toLowerCase();
      if (!email || !email.includes('@')) throw new ApiError('VALIDATION', 'Correo electrónico inválido.');
      if (db.users.some((item) => item.id !== user.id && item.email.toLowerCase() === email)) {
        throw new ApiError('VALIDATION', 'Ese correo ya está registrado.');
      }
      const nombre = asString(data.nombre, target.nombre).trim();
      const apellido = asString(data.apellido, target.apellido).trim();
      if (!nombre || !apellido) throw new ApiError('VALIDATION', 'Nombre y apellido son obligatorios.');
      const telefono = asString(data.telefono, target.telefono);
      const whatsapp = asString(data.whatsapp, target.whatsapp);
      if (whatsapp && !/^\+[1-9]\d{7,14}$/.test(whatsapp.replace(/[\s()-]/g, ''))) {
        throw new ApiError('VALIDATION', 'El WhatsApp debe estar en formato internacional, por ejemplo +54911...');
      }
      Object.assign(target, {
        nombre,
        apellido,
        nombreVisible: asString(data.nombreVisible, `${nombre} ${apellido}`).trim() || `${nombre} ${apellido}`,
        email,
        telefono,
        whatsapp,
        fotoUrl: asString(data.fotoUrl, target.fotoUrl),
        fechaNacimiento: asString(data.fechaNacimiento, target.fechaNacimiento),
        alturaCm: asNumber(data.alturaCm),
        objetivo: asString(data.objetivo, target.objetivo),
        preferencias: asString(data.preferencias, target.preferencias),
        actualizadoEn: new Date().toISOString(),
      });
      persist(db);
      return { user: publicUser(target) };
    }

    case 'users.save': {
      requireRole(user, ['admin'], 'Solo un administrador puede editar usuarios.');
      const data = payload.user as Partial<User> & { id?: string };
      if (!data || !data.id) throw new ApiError('VALIDATION', 'Usuario inválido.');
      const target = db.users.find((item) => item.id === data.id);
      if (!target) throw new ApiError('NOT_FOUND', 'Usuario inexistente.');
      const email = asString(data.email, target.email).trim().toLowerCase();
      if (db.users.some((item) => item.id !== target.id && item.email.toLowerCase() === email)) {
        throw new ApiError('VALIDATION', 'Ese correo ya está asignado a otro usuario.');
      }
      const rol = (data.rol ?? target.rol) as Role;
      if (!['admin', 'entrenador', 'alumno'].includes(rol)) throw new ApiError('VALIDATION', 'Rol inválido.');
      if (target.rol === 'admin' && rol !== 'admin') {
        const admins = db.users.filter((item) => item.rol === 'admin' && item.activo);
        if (admins.length <= 1) throw new ApiError('VALIDATION', 'No podés quitar el rol al último administrador activo.');
      }
      Object.assign(target, {
        nombre: asString(data.nombre, target.nombre).trim(),
        apellido: asString(data.apellido, target.apellido).trim(),
        nombreVisible: asString(data.nombreVisible, target.nombreVisible),
        email,
        telefono: asString(data.telefono, target.telefono),
        whatsapp: asString(data.whatsapp, target.whatsapp),
        rol,
        objetivo: asString(data.objetivo, target.objetivo),
        entrenadorId: data.entrenadorId === undefined ? target.entrenadorId : data.entrenadorId,
        actualizadoEn: new Date().toISOString(),
      });
      createAudit(db, user, 'users.save', 'usuarios', target.id, `Rol: ${rol}`);
      persist(db);
      return { user: publicUser(target) };
    }

    case 'users.setActive': {
      requireRole(user, ['admin'], 'Solo un administrador puede activar o desactivar cuentas.');
      const target = db.users.find((item) => item.id === payload.id);
      if (!target) throw new ApiError('NOT_FOUND', 'Usuario inexistente.');
      const activo = Boolean(payload.activo);
      if (!activo && target.rol === 'admin') {
        const admins = db.users.filter((item) => item.rol === 'admin' && item.activo && item.id !== target.id);
        if (admins.length === 0) throw new ApiError('VALIDATION', 'Debe quedar al menos un administrador activo.');
      }
      target.activo = activo;
      target.actualizadoEn = new Date().toISOString();
      createAudit(db, user, 'users.setActive', 'usuarios', target.id, activo ? 'Cuenta activada' : 'Cuenta desactivada');
      persist(db);
      return { user: publicUser(target) };
    }

    case 'exercises.list': {
      const includeInactive = user.rol !== 'alumno' && Boolean(payload.includeInactive);
      return {
        exercises: db.exercises.filter((item) => includeInactive || item.activo),
        favoriteIds: db.favorites.filter((f) => f.usuarioId === user.id).map((f) => f.ejercicioId),
      };
    }

    case 'exercises.save': {
      requireRole(user, ['admin', 'entrenador'], 'No podés editar el catálogo.');
      const input = payload.exercise as Partial<Exercise>;
      if (!input || !asString(input.nombre).trim()) throw new ApiError('VALIDATION', 'El nombre es obligatorio.');
      if (!asString(input.grupoMuscular).trim()) throw new ApiError('VALIDATION', 'El grupo muscular es obligatorio.');
      const now = new Date().toISOString();
      const existing = input.id ? db.exercises.find((item) => item.id === input.id) : undefined;
      if (input.id && !existing) throw new ApiError('NOT_FOUND', 'Ejercicio inexistente.');
      const record: Exercise = {
        id: existing?.id ?? newId('ex'),
        nombre: asString(input.nombre).trim(),
        descripcion: asString(input.descripcion),
        grupoMuscular: asString(input.grupoMuscular).trim(),
        musculosSecundarios: Array.isArray(input.musculosSecundarios) ? input.musculosSecundarios.map(String) : [],
        equipamiento: asString(input.equipamiento, 'Sin equipamiento'),
        dificultad: input.dificultad === 'avanzado' || input.dificultad === 'principiante' ? input.dificultad : 'intermedio',
        instrucciones: asString(input.instrucciones),
        imagenUrl: asString(input.imagenUrl),
        animacionUrl: asString(input.animacionUrl),
        activo: input.activo === undefined ? true : Boolean(input.activo),
        fuente: asString(input.fuente, existing?.fuente ?? 'Gym App'),
        idExterno: asString(input.idExterno, existing?.idExterno ?? ''),
        urlOrigen: asString(input.urlOrigen, existing?.urlOrigen ?? ''),
        licencia: asString(input.licencia, existing?.licencia ?? 'Contenido propio'),
        atribucion: asString(input.atribucion, existing?.atribucion ?? ''),
        creadoEn: existing?.creadoEn ?? now,
        actualizadoEn: now,
      };
      if (existing) Object.assign(existing, record);
      else db.exercises.push(record);
      createAudit(db, user, existing ? 'exercises.update' : 'exercises.create', 'ejercicios', record.id, record.nombre);
      persist(db);
      return { exercise: record };
    }

    case 'exercises.setActive': {
      requireRole(user, ['admin'], 'Solo un administrador puede activar ejercicios.');
      const exercise = db.exercises.find((item) => item.id === payload.id);
      if (!exercise) throw new ApiError('NOT_FOUND', 'Ejercicio inexistente.');
      exercise.activo = Boolean(payload.activo);
      exercise.actualizadoEn = new Date().toISOString();
      createAudit(db, user, 'exercises.setActive', 'ejercicios', exercise.id, exercise.activo ? 'Activado' : 'Desactivado');
      persist(db);
      return { exercise };
    }

    case 'exercises.delete': {
      requireRole(user, ['admin', 'entrenador'], 'No podés eliminar ejercicios del catálogo.');
      const id = asString(payload.id);
      const exercise = db.exercises.find((item) => item.id === id);
      if (!exercise) throw new ApiError('NOT_FOUND', 'Ejercicio inexistente.');
      const routineUsage = db.routines.filter((routine) => routine.ejercicios.some((re) => re.ejercicioId === id)).length;
      const workoutUsage = db.workouts.filter((workout) => workout.ejercicios.some((item) => item.ejercicioId === id)).length;
      if (routineUsage > 0 || workoutUsage > 0) {
        throw new ApiError(
          'IN_USE',
          `No se puede eliminar "${exercise.nombre}": está en ${routineUsage} rutina(s) y ${workoutUsage} entrenamiento(s). Desactivalo para ocultarlo de la biblioteca.`,
        );
      }
      db.exercises = db.exercises.filter((item) => item.id !== id);
      db.favorites = db.favorites.filter((favorite) => favorite.ejercicioId !== id);
      createAudit(db, user, 'exercises.delete', 'ejercicios', id, exercise.nombre);
      persist(db);
      return { ok: true };
    }

    case 'files.upload': {
      requireRole(user, ['admin', 'entrenador'], 'No podés subir imágenes del catálogo.');
      if (asString(payload.target, 'profile') !== 'exercise') {
        throw new ApiError('VALIDATION', 'Destino de archivo no permitido.');
      }
      const mimeType = asString(payload.mimeType, 'image/jpeg');
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        throw new ApiError('VALIDATION', 'Tipo de archivo no permitido.');
      }
      const base64 = asString(payload.base64);
      if (!base64) throw new ApiError('VALIDATION', 'Archivo vacío.');
      if (base64.length > 8 * 1024 * 1024) throw new ApiError('VALIDATION', 'La imagen supera el tamaño máximo permitido.');
      const url = `data:${mimeType};base64,${base64}`;
      const ejercicioId = asString(payload.ejercicioId);
      const exercise = ejercicioId ? db.exercises.find((item) => item.id === ejercicioId) : undefined;
      if (exercise) {
        exercise.imagenUrl = url;
        exercise.actualizadoEn = new Date().toISOString();
        persist(db);
      }
      return { fileId: `demo_${Date.now()}`, url };
    }

    case 'favorites.toggle': {
      const ejercicioId = asString(payload.ejercicioId);
      if (!db.exercises.some((item) => item.id === ejercicioId)) throw new ApiError('NOT_FOUND', 'Ejercicio inexistente.');
      const exists = db.favorites.some((f) => f.usuarioId === user.id && f.ejercicioId === ejercicioId);
      db.favorites = exists
        ? db.favorites.filter((f) => !(f.usuarioId === user.id && f.ejercicioId === ejercicioId))
        : [...db.favorites, { usuarioId: user.id, ejercicioId }];
      persist(db);
      return { favoriteIds: db.favorites.filter((f) => f.usuarioId === user.id).map((f) => f.ejercicioId) };
    }

    case 'routines.list': {
      const targetId = user.rol === 'admin' && typeof payload.usuarioId === 'string' ? payload.usuarioId : user.id;
      return {
        routines: db.routines.filter((item) => item.usuarioId === targetId),
        maxExercises: Number(db.config['training.maxExercisesPerRoutine']),
      };
    }

    case 'routines.all': {
      requireRole(user, ['admin'], 'Solo un administrador puede consultar todas las rutinas.');
      return { routines: db.routines, maxExercises: Number(db.config['training.maxExercisesPerRoutine']) };
    }

    case 'routines.save': {
      const routine = sanitizeRoutine(db, user, payload.routine);
      const existingIndex = db.routines.findIndex((item) => item.id === routine.id);
      if (existingIndex >= 0) {
        if (db.routines[existingIndex].usuarioId !== routine.usuarioId) {
          throw new ApiError('FORBIDDEN', 'No podés modificar una rutina de otro usuario.');
        }
        db.routines[existingIndex] = routine;
      } else {
        db.routines.push(routine);
      }
      persist(db);
      return { routine, maxExercises: Number(db.config['training.maxExercisesPerRoutine']) };
    }

    case 'routines.delete': {
      const id = asString(payload.id);
      const routine = db.routines.find((item) => item.id === id);
      if (!routine) throw new ApiError('NOT_FOUND', 'Rutina inexistente.');
      if (routine.usuarioId !== user.id && user.rol !== 'admin') throw new ApiError('FORBIDDEN', 'No podés eliminar esta rutina.');
      db.routines = db.routines.filter((item) => item.id !== id);
      createAudit(db, user, 'routines.delete', 'rutinas', id, routine.nombre);
      persist(db);
      return { ok: true };
    }

    case 'routines.duplicate': {
      const routine = db.routines.find((item) => item.id === payload.id && item.usuarioId === user.id);
      if (!routine) throw new ApiError('NOT_FOUND', 'Rutina inexistente.');
      const copy = cloneRoutine(routine, user.id, `${routine.nombre} (copia)`);
      db.routines.push(copy);
      persist(db);
      return { routine: copy };
    }

    case 'workouts.list': {
      const targetId = user.rol === 'admin' && typeof payload.usuarioId === 'string' ? payload.usuarioId : user.id;
      return { workouts: db.workouts.filter((item) => item.usuarioId === targetId) };
    }

    case 'workouts.save': {
      const workout = sanitizeWorkout(db, user, payload.workout);
      const index = db.workouts.findIndex((item) => item.id === workout.id);
      if (index >= 0) db.workouts[index] = workout;
      else db.workouts.push(workout);
      persist(db);
      return { workout };
    }

    case 'workouts.delete': {
      const id = asString(payload.id);
      const workout = db.workouts.find((item) => item.id === id);
      if (!workout) throw new ApiError('NOT_FOUND', 'Entrenamiento inexistente.');
      if (workout.usuarioId !== user.id) throw new ApiError('FORBIDDEN', 'No podés eliminar este entrenamiento.');
      db.workouts = db.workouts.filter((item) => item.id !== id);
      persist(db);
      return { ok: true };
    }

    case 'measures.list':
      return { measures: db.measures.filter((item) => item.usuarioId === user.id) };

    case 'measures.save': {
      const input = payload.measure as Partial<BodyMeasurement>;
      const now = new Date().toISOString();
      const existing = input.id ? db.measures.find((item) => item.id === input.id && item.usuarioId === user.id) : undefined;
      const measure: BodyMeasurement = {
        id: existing?.id ?? newId('med'),
        usuarioId: user.id,
        fecha: asString(input.fecha, localDateKey()),
        pesoKg: asNumber(input.pesoKg),
        grasaPct: asNumber(input.grasaPct),
        cinturaCm: asNumber(input.cinturaCm),
        pechoCm: asNumber(input.pechoCm),
        brazoCm: asNumber(input.brazoCm),
        piernaCm: asNumber(input.piernaCm),
        notas: asString(input.notas),
        creadoEn: existing?.creadoEn ?? now,
      };
      if (existing) Object.assign(existing, measure);
      else db.measures.push(measure);
      persist(db);
      return { measure };
    }

    case 'measures.delete': {
      db.measures = db.measures.filter((item) => !(item.id === payload.id && item.usuarioId === user.id));
      persist(db);
      return { ok: true };
    }

    case 'catalog.import': {
      requireRole(user, ['admin'], 'Solo un administrador puede importar el catálogo.');
      const input = payload as unknown as CatalogImportPayload;
      if (!Array.isArray(input.ejercicios) || input.ejercicios.length === 0) {
        throw new ApiError('VALIDATION', 'No hay ejercicios para importar.');
      }
      const fuente = asString(input.fuente, 'openGym');
      const licencia = asString(input.licencia, 'Revisar licencia');
      let importados = 0;
      let duplicados = 0;
      let errores = 0;
      const now = new Date().toISOString();
      for (const item of input.ejercicios) {
        if (!item.nombre || !item.grupoMuscular || !item.equipamiento) {
          errores += 1;
          continue;
        }
        const normalized = normalizeText(item.nombre);
        const duplicate =
          db.exercises.some((ex) => normalizeText(ex.nombre) === normalized) ||
          (item.idExterno && db.exercises.some((ex) => ex.idExterno === item.idExterno && ex.fuente === fuente));
        if (duplicate) {
          duplicados += 1;
          continue;
        }
        db.exercises.push({
          id: newId('ex'),
          nombre: item.nombre.trim(),
          descripcion: asString(item.descripcion),
          grupoMuscular: item.grupoMuscular,
          musculosSecundarios: Array.isArray(item.musculosSecundarios) ? item.musculosSecundarios.map(String) : [],
          equipamiento: item.equipamiento,
          dificultad: item.dificultad === 'avanzado' || item.dificultad === 'principiante' ? item.dificultad : 'intermedio',
          instrucciones: asString(item.instrucciones),
          imagenUrl: asString(item.imagenUrl),
          animacionUrl: asString(item.animacionUrl),
          activo: true,
          fuente,
          idExterno: asString(item.idExterno),
          urlOrigen: asString(input.urlOrigen),
          licencia,
          atribucion: asString(input.atribucion),
          creadoEn: now,
          actualizadoEn: now,
        });
        importados += 1;
      }
      const result: CatalogImportResult = {
        id: newId('imp'),
        fecha: now,
        fuente,
        total: input.ejercicios.length,
        importados,
        duplicados,
        errores,
        estado: errores > 0 && importados === 0 ? 'error' : errores > 0 ? 'parcial' : 'ok',
        detalle: `${importados} importados, ${duplicados} duplicados, ${errores} con errores.`,
      };
      db.imports.unshift(result);
      createAudit(db, user, 'catalog.import', 'catalogo_externo', result.id, result.detalle);
      persist(db);
      return { result, exercises: db.exercises };
    }

    case 'catalog.history': {
      requireRole(user, ['admin'], 'Solo un administrador puede ver el historial de importaciones.');
      return { imports: db.imports };
    }

    case 'audit.list': {
      requireRole(user, ['admin'], 'Solo un administrador puede ver la auditoría.');
      return { entries: db.audit };
    }

    default:
      throw new ApiError('UNKNOWN_ACTION', `Acción no reconocida: ${action}`);
  }
}

export const demoAdapter: ApiAdapter = {
  async call<T>(action: string, payload: Record<string, unknown>): Promise<T> {
    // Simula latencia de red breve para ejercitar estados de carga reales.
    await new Promise((resolve) => setTimeout(resolve, 120));
    return (await handle(action, payload)) as T;
  },
};

export async function resetDemoDatabase(): Promise<void> {
  dbPromise = null;
  writeStorage(DB_KEY, null);
  writeStorage(SESSIONS_KEY, []);
}
