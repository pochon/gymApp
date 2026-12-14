# Checklist de aceptación

Los 13 criterios obligatorios del prompt maestro, con su estado y cómo se verifican.

Leyenda: **Verificado (demo)** = probado con el backend demo y tests; **Pendiente (real)** = requiere
credenciales reales de Google Apps Script/Sheets/Drive.

| # | Criterio | Estado | Cómo se verifica |
|---|---|---|---|
| 1 | Admin cambia color principal/secundario, ve vista previa, guarda y persiste al recargar | Verificado (demo) | Admin → Tema: edición en vivo, guardar, recargar; los colores se aplican vía variables CSS y se cachean; persistencia real vía `config.update`. |
| 2 | Usuario edita datos personales permitidos y persisten | Verificado (demo) | Perfil → editar nombre/teléfono/objetivos; `profile.update`; recarga mantiene cambios. |
| 3 | Admin gestiona usuarios y roles según permisos | Verificado (demo) | Admin → Usuarios: cambiar rol/activación; backend valida rol admin. Entrenador solo lectura. |
| 4 | Admin cambia máximo de ejercicios por rutina; frontend y backend rechazan exceder el límite | Verificado (demo) | Admin → Parámetros; `checkRoutineLimit` en frontend y validación equivalente en backend demo y Apps Script. |
| 5 | Reducir el límite no elimina ejercicios existentes | Verificado (demo) | Regla `allowed = max(configMax, existingCount)`; test de límites; no hay borrado automático. |
| 6 | PDF de rutina diaria con nombre, fecha, ejercicios, imágenes, series, reps, peso y descansos | Verificado (demo) | `routinePdf.ts`; modal de vista previa; test de generación. |
| 7 | Compartir por WhatsApp si el navegador lo soporta; si no, descarga + paso manual; sin simular adjuntos | Verificado (demo) | Web Share nivel 2 con `canShare({files})`; fallback descarga + `wa.me`. |
| 8 | PDF legible con varias páginas o sin imágenes | Verificado (demo) | Salto de página automático y placeholders ante CORS/errores; prueba manual con muchas filas. |
| 9 | Editar peso/reps de una serie completada actualiza solo esa serie y recalcula estadísticas | Verificado (demo) | `WorkoutSessionPage` edita por índice de serie; tests de sesión; estadísticas derivadas de la sesión. |
| 10 | Editar una sesión no altera la plantilla original de la rutina | Verificado (demo) | La sesión copia datos; "Actualizar rutina" es una acción explícita; test de `apply-to-routine`. |
| 11 | Ejercicios importados registran fuente/licencia y no generan duplicados | Verificado (demo) | `catalog.import` con dedupe por `fuente`+`idExterno`; test de importación; historial. |
| 12 | Operaciones administrativas protegidas también en backend | Verificado (demo) / Pendiente (real) | Backend demo valida rol en cada acción admin; Apps Script replica `requireAdmin_` con token. Falta prueba contra despliegue real. |
| 13 | Build y chequeos TypeScript sin errores bloqueantes | Verificado | `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` exitosos. |

## Comandos de verificación

```bash
npm run typecheck
npm run lint
npm run test
npm run build
```

## Pendiente por falta de credenciales reales

- Ejecutar la misma matriz contra un despliegue real de Apps Script + Sheets + Drive
  (`SPREADSHEET_ID`, URL `/exec`, cuenta con permisos).
- Verificar CORS/Drive para imágenes reales en el PDF.
- Probar Web Share con archivos en dispositivos móviles reales.

## Funcionalidad pendiente (documentada, no bloqueante)

- UI de subida de fotos/logo a Drive.
- Creación de usuarios y reseteo de contraseña desde el panel.
- Fotos de progreso.
