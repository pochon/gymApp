// @vitest-environment jsdom
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { webcrypto } from 'node:crypto';
import type { Exercise, Routine, User, Workout } from '../../types/domain';
import type { ExercisesResponse, LoginResult, RoutinesResponse, WorkoutsResponse } from '../types';
import { demoAdapter, resetDemoDatabase } from './demoBackend';
import { DEMO_CREDENTIALS } from './seed';

const call = <T>(action: string, payload: Record<string, unknown> = {}) => demoAdapter.call<T>(action, payload);

beforeAll(() => {
  Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true });
});

beforeEach(async () => {
  await resetDemoDatabase();
});

async function login(role: keyof typeof DEMO_CREDENTIALS): Promise<LoginResult> {
  return call<LoginResult>('auth.login', { email: DEMO_CREDENTIALS[role].email, password: DEMO_CREDENTIALS[role].password });
}

describe('adaptador demo', () => {
  it('rechaza credenciales incorrectas y acepta las válidas', async () => {
    await expect(call('auth.login', { email: DEMO_CREDENTIALS.alumno.email, password: 'incorrecta' })).rejects.toMatchObject({ code: 'AUTH_FAILED' });
    const result = await login('alumno');
    expect(result.user.email).toBe(DEMO_CREDENTIALS.alumno.email);
    expect(result.token).toMatch(/^tok_/);
  });

  it('aplica el límite de ejercicios en el backend sin borrar existentes', async () => {
    const admin = await login('admin');
    const exercises = await call<ExercisesResponse>('exercises.list', { token: admin.token, includeInactive: true });
    const config = await call<{ config: Record<string, unknown> }>('config.get', { token: admin.token });
    await call('config.save', { token: admin.token, config: { ...config.config, 'training.maxExercisesPerRoutine': 4 } });

    const alumno = await login('alumno');
    const routines = await call<RoutinesResponse>('routines.list', { token: alumno.token });
    const existing = routines.routines.find((routine) => routine.id === 'rut_full_a');
    expect(existing?.ejercicios.length).toBe(5);

    // Una rutina existente de 5 conserva sus ejercicios aunque el máximo sea 4.
    await expect(
      call('routines.save', { token: alumno.token, routine: { ...existing, nombre: 'Full A ajustada' } }),
    ).resolves.toBeTruthy();

    const extra = exercises.exercises[exercises.exercises.length - 1];
    const tooMany: Routine = {
      ...(existing as Routine),
      id: '',
      nombre: 'Excede límite',
      ejercicios: [
        ...(existing as Routine).ejercicios,
        {
          id: 'nuevo',
          rutinaId: '',
          ejercicioId: extra.id,
          orden: 5,
          series: 3,
          repeticiones: '10',
          peso: null,
          descansoSegundos: 60,
          notas: '',
        },
      ],
    };
    await expect(call('routines.save', { token: alumno.token, routine: tooMany })).rejects.toMatchObject({ code: 'LIMIT_EXCEEDED' });
  });

  it('edita solo una serie y no altera la rutina original', async () => {
    const alumno = await login('alumno');
    const routines = await call<RoutinesResponse>('routines.list', { token: alumno.token });
    const original = routines.routines.find((routine) => routine.id === 'rut_full_a') as Routine;
    const workouts = await call<WorkoutsResponse>('workouts.list', { token: alumno.token });
    const workout = structuredClone(workouts.workouts[0]);
    const before = workout.ejercicios[0].series.map((set) => set.peso);
    workout.ejercicios[0].series[1] = { ...workout.ejercicios[0].series[1], peso: 99, repeticiones: 3 };

    const saved = await call<{ workout: Workout }>('workouts.save', { token: alumno.token, workout });
    expect(saved.workout.ejercicios[0].series[1].peso).toBe(99);
    expect(saved.workout.ejercicios[0].series[0].peso).toBe(before[0]);
    expect(saved.workout.ejercicios[0].series[2].peso).toBe(before[2]);

    const afterRoutines = await call<RoutinesResponse>('routines.list', { token: alumno.token });
    const after = afterRoutines.routines.find((routine) => routine.id === 'rut_full_a');
    expect(after?.ejercicios).toEqual(original.ejercicios);
  });

  it('permite editar el perfil propio y persiste los cambios', async () => {
    const alumno = await login('alumno');
    await call('profile.update', {
      token: alumno.token,
      data: { nombre: 'Carla', apellido: 'Alumna', email: DEMO_CREDENTIALS.alumno.email, whatsapp: '+5491122223333', objetivo: 'Fuerza' },
    });
    const me = await call<{ user: User }>('auth.me', { token: alumno.token });
    expect(me.user.whatsapp).toBe('+5491122223333');
    expect(me.user.objetivo).toBe('Fuerza');
  });

  it('impide que un alumno cambie la configuración global', async () => {
    const alumno = await login('alumno');
    const config = await call<{ config: Record<string, unknown> }>('config.get', { token: alumno.token });
    await expect(call('config.save', { token: alumno.token, config: config.config })).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });

  it('protege al último administrador activo', async () => {
    const admin = await login('admin');
    await expect(call('users.setActive', { token: admin.token, id: 'usr_admin', activo: false })).rejects.toMatchObject({ code: 'VALIDATION' });
    await expect(call('users.save', { token: admin.token, user: { id: 'usr_admin', rol: 'alumno' } })).rejects.toMatchObject({ code: 'VALIDATION' });
  });

  it('importa catálogo sin duplicar y registra fuente y licencia', async () => {
    const admin = await login('admin');
    const payload = {
      token: admin.token,
      fuente: 'openGym',
      licencia: 'AGPL-3.0',
      urlOrigen: 'https://github.com/DuarteSantos8/openGym',
      atribucion: 'openGym',
      ejercicios: [
        { idExterno: 'og-1', nombre: 'Sentadilla goblet', grupoMuscular: 'Piernas', equipamiento: 'Mancuerna' },
        { idExterno: 'og-2', nombre: 'Press de banca', grupoMuscular: 'Pecho', equipamiento: 'Barra' },
      ],
    };
    const first = await call<{ result: { importados: number; duplicados: number } }>('catalog.import', payload);
    expect(first.result.importados).toBe(1);
    expect(first.result.duplicados).toBe(1);
    const exercises = await call<ExercisesResponse>('exercises.list', { token: admin.token, includeInactive: true });
    const imported = exercises.exercises.find((exercise: Exercise) => exercise.nombre === 'Sentadilla goblet');
    expect(imported?.licencia).toBe('AGPL-3.0');
    expect(imported?.fuente).toBe('openGym');
  });

  it('alterna favoritos por usuario', async () => {
    const alumno = await login('alumno');
    const initial = await call<ExercisesResponse>('exercises.list', { token: alumno.token });
    const target = initial.exercises.find((exercise) => !initial.favoriteIds.includes(exercise.id));
    const result = await call<{ favoriteIds: string[] }>('favorites.toggle', { token: alumno.token, ejercicioId: target?.id });
    expect(result.favoriteIds).toContain(target?.id);
    const removed = await call<{ favoriteIds: string[] }>('favorites.toggle', { token: alumno.token, ejercicioId: target?.id });
    expect(removed.favoriteIds).not.toContain(target?.id);
  });

  it('guarda medidas corporales y las lista', async () => {
    const alumno = await login('alumno');
    await call('measures.save', { token: alumno.token, measure: { id: 'm1', fecha: '2026-01-10', pesoKg: 70.5, notas: '' } });
    const measures = await call<{ measures: Array<{ pesoKg: number | null }> }>('measures.list', { token: alumno.token });
    expect(measures.measures.some((measure) => measure.pesoKg === 70.5)).toBe(true);
  });

  it('crea, edita, sube imagen y elimina ejercicios de la biblioteca', async () => {
    const admin = await login('admin');
    const created = await call<{ exercise: Exercise }>('exercises.save', {
      token: admin.token,
      exercise: { nombre: 'Remo en máquina', grupoMuscular: 'Espalda', equipamiento: 'Máquina', dificultad: 'principiante' },
    });
    expect(created.exercise.id).toBeTruthy();
    expect(created.exercise.imagenUrl).toBe('');

    const uploaded = await call<{ url: string }>('files.upload', {
      token: admin.token,
      base64: 'aGVsbG8=',
      mimeType: 'image/png',
      fileName: 'remo.png',
      target: 'exercise',
      ejercicioId: created.exercise.id,
    });
    expect(uploaded.url).toMatch(/^data:image\/png;base64,/);

    const edited = await call<{ exercise: Exercise }>('exercises.save', {
      token: admin.token,
      exercise: { ...created.exercise, nombre: 'Remo en máquina (editado)', imagenUrl: uploaded.url },
    });
    expect(edited.exercise.nombre).toBe('Remo en máquina (editado)');
    expect(edited.exercise.imagenUrl).toBe(uploaded.url);

    await expect(call('exercises.delete', { token: admin.token, id: created.exercise.id })).resolves.toMatchObject({ ok: true });
    const listed = await call<ExercisesResponse>('exercises.list', { token: admin.token, includeInactive: true });
    expect(listed.exercises.some((exercise) => exercise.id === created.exercise.id)).toBe(false);

    // Un ejercicio usado en rutinas o entrenamientos no se puede borrar.
    await expect(call('exercises.delete', { token: admin.token, id: 'ex_1' })).rejects.toMatchObject({ code: 'IN_USE' });
  });

  it('impide que un alumno gestione la biblioteca de ejercicios', async () => {
    const alumno = await login('alumno');
    await expect(
      call('exercises.save', { token: alumno.token, exercise: { nombre: 'Test', grupoMuscular: 'Core' } }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(call('exercises.delete', { token: alumno.token, id: 'ex_2' })).rejects.toMatchObject({ code: 'FORBIDDEN' });
    await expect(
      call('files.upload', { token: alumno.token, base64: 'aGVsbG8=', mimeType: 'image/png', target: 'exercise' }),
    ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});
