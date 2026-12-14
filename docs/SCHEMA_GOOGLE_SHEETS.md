# Esquema de Google Sheets

Persistencia principal de Gym App. Todas las hojas usan IDs estables y relaciones por ID. Los campos con listas se guardan como JSON (por ejemplo `dias`, `musculosSecundarios`). Los booleanos se guardan como `TRUE/FALSE`.

## Hojas mínimas

| Hoja | Clave | Contenido |
|---|---|---|
| `usuarios` | `id` | Perfil, rol, estado, hash y salt de contraseña |
| `sesiones` | `token` | Token, usuario, expiración |
| `ejercicios` | `id` | Biblioteca y metadatos de licencia |
| `catalogo_externo` | combinación `idLocal/idExterno/fuente` | Trazabilidad de importaciones |
| `grupos_musculares` | `id` | Catálogo de grupos |
| `equipamientos` | `id` | Catálogo de equipamiento |
| `rutinas` | `id` | Plantilla de rutina |
| `rutina_ejercicios` | `id` | Ejercicios ordenados de la rutina |
| `entrenamientos` | `id` | Sesión ejecutada, fecha, estado, duración |
| `entrenamiento_ejercicios` | `id` | Ejercicios ejecutados (copia, no referencia mutable) |
| `series` | `id` | Serie individual ejecutada |
| `medidas_corporales` | `id` | Evolución corporal |
| `fotografias_progreso` | `id` | Referencias a Drive (UI pendiente) |
| `entrenadores_alumnos` | combinación | Relación entrenador-alumno |
| `asignaciones_rutinas` | `id` | Rutinas asignadas |
| `favoritos` | `usuarioId + ejercicioId` | Favoritos por usuario |
| `notificaciones` | `id` | Preparado para comunidad/avisos |
| `configuracion` | `clave` | Configuración global tipada |
| `auditoria` | `id` | Cambios administrativos |
| `importaciones` | `id` | Historial de importaciones de catálogo |

## Columnas

### usuarios

`id, nombre, apellido, nombreVisible, email, telefono, whatsapp, fotoUrl, fechaNacimiento, alturaCm, objetivo, preferencias, rol, activo, entrenadorId, passwordHash, passwordSalt, creadoEn, actualizadoEn`

- `rol`: `admin | entrenador | alumno`.
- `passwordHash`: SHA-256 de `password:salt` con `Utilities.computeDigest`.
- Nunca se devuelve `passwordHash` ni `passwordSalt` al frontend.

### ejercicios

`id, nombre, descripcion, grupoMuscular, musculosSecundarios, equipamiento, dificultad, instrucciones, imagenUrl, animacionUrl, activo, fuente, idExterno, urlOrigen, licencia, atribucion, creadoEn, actualizadoEn`

- `musculosSecundarios`: JSON array.
- `activo`: permite despublicar sin borrar.
- La fuente y licencia son obligatorias para recursos externos.

### rutinas / rutina_ejercicios

`rutinas`: `id, usuarioId, nombre, descripcion, objetivo, dias, favorita, creadoEn, actualizadoEn`

`rutina_ejercicios`: `id, rutinaId, ejercicioId, orden, series, repeticiones, peso, descansoSegundos, notas`

- `dias`: JSON array de enteros 0 (domingo) a 6 (sábado).
- `repeticiones`: texto para permitir rangos (“8-10”) y aclaraciones (“10 por pierna”).
- `peso`: número o vacío; la unidad se define globalmente.

### entrenamientos / entrenamiento_ejercicios / series

`entrenamientos`: `id, usuarioId, rutinaId, rutinaNombre, fecha, inicioEn, finEn, duracionSegundos, estado, notas, creadoEn, actualizadoEn`

`entrenamiento_ejercicios`: `id, entrenamientoId, ejercicioId, nombre, orden, notas`

`series`: `id, entrenamientoEjercicioId, orden, peso, repeticiones, completada, tipo`

- El nombre del ejercicio se copia al ejecutar: editar la sesión no altera la rutina ni el catálogo.
- `estado`: `en_curso | pausado | finalizado`.
- `tipo`: `normal | calentamiento`. El calentamiento no suma al volumen ni a récords.
- Cada fila de `series` es independiente: editar una no modifica otras.

### medidas_corporales

`id, usuarioId, fecha, pesoKg, grasaPct, cinturaCm, pechoCm, brazoCm, piernaCm, notas, creadoEn`

## Configuración

Hoja `configuracion`: `clave, valor, tipo, actualizadoEn, actualizadoPor`.

Claves:

- `theme.primaryButton`, `theme.secondaryButton`, `theme.successButton`, `theme.dangerButton`
- `theme.background`, `theme.surface`, `theme.text`, `theme.mutedText`, `theme.border`, `theme.radius`
- `training.maxExercisesPerRoutine` (entero 1–50)
- `training.defaultRestSeconds` (0–3600)
- `training.weightUnit` (`kg` | `lb`)
- `app.name`, `app.gymName`, `app.contact`, `app.whatsapp`, `app.logoDriveId`, `app.timezone`
- `pdf.footerText`

## Inicialización

`initializeApp()` crea hojas y encabezados, inserta claves de configuración faltantes y, si no hay usuarios, crea el administrador inicial a partir de `ADMIN_EMAIL` y `ADMIN_PASSWORD` en Propiedades del script.

## Política del límite de ejercicios

1. El límite se lee siempre de `training.maxExercisesPerRoutine`.
2. Al guardar una rutina, el máximo permitido es `max(nuevoLímite, cantidadExistente)`.
3. Reducir el límite nunca elimina filas de `rutina_ejercicios`.
4. Las altas nuevas por encima del límite se rechazan en frontend y backend.
5. Duplicar una rutina que supera el límite actual se rechaza para evitar crear otra rutina fuera de política.
