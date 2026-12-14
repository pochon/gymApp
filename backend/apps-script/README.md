# Despliegue del backend Apps Script

Este backend es **independiente**. No reutilices el endpoint ni la planilla de Catálogo Social.

## 1. Planilla

1. Creá una planilla nueva en Google Sheets (por ejemplo “Gym App — Datos”).
2. Copiá su ID desde la URL: `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`.
3. No cargues datos manualmente todavía: `initializeApp()` crea hojas y encabezados.

## 2. Proyecto Apps Script

1. Creá un proyecto nuevo en <https://script.google.com> llamado “Gym App API”.
2. Reemplazá `Code.gs` por el contenido de este directorio.
3. En Configuración del proyecto, activá “Mostrar archivo `appsscript.json`” y pegá el JSON incluido.
4. Zona horaria recomendada: `America/Argentina/Buenos_Aires` (ajustable).

## 3. Propiedades del script

En Configuración → Propiedades del script:

| Propiedad | Obligatoria | Uso |
|---|---|---|
| `SPREADSHEET_ID` | Sí | Planilla propia de Gym App |
| `ADMIN_EMAIL` | Solo primer arranque | Correo del administrador inicial |
| `ADMIN_PASSWORD` | Solo primer arranque | Contraseña temporal (cambiar luego) |
| `DRIVE_FOLDER_ID` | Opcional | Carpeta para imágenes de perfil/ejercicios |

Nunca subas estas propiedades al repositorio.

## 4. Inicialización

1. Ejecutá la función `initializeApp` desde el editor.
2. Autorizá los permisos de Sheets y Drive.
3. Verificá que se crearon las hojas listadas en `docs/SCHEMA_GOOGLE_SHEETS.md`.
4. El administrador inicial queda creado con hash SHA-256 + salt. No se guardan contraseñas en texto plano.

Para agregar más usuarios, insertalos en la hoja `usuarios` con `passwordHash` y `passwordSalt` generados con `hash_(password, salt)` o mediante una tarea administrativa controlada. No inventes valores en producción.

## 5. Implementación web

1. Implementar → Nueva implementación → Aplicación web.
2. Ejecutar como: **el propietario**.
3. Acceso: **cualquier usuario** (la API valida token y roles).
4. Copiá la URL `/exec`.
5. Definí en el frontend:

```env
VITE_API_URL=https://script.google.com/macros/s/XXXX/exec
VITE_APP_MODE=live
```

El cliente envía `POST` con `Content-Type: text/plain` para evitar preflight CORS; el cuerpo es `{ "action": "...", "payload": { ..., "token": "..." } }`.

## 6. Verificación

```bash
curl -L "<URL_EXEC>"
```

Debe devolver `{"ok":true,"data":{"service":"gym-app","status":"ready"}}`. Luego probá login desde la app.

## 7. Acciones disponibles

`auth.login`, `auth.me`, `auth.logout`, `config.get`, `config.save`, `users.list`, `users.save`, `users.setActive`, `profile.update`, `exercises.list`, `exercises.save`, `exercises.setActive`, `exercises.delete`, `favorites.toggle`, `routines.list`, `routines.all`, `routines.save`, `routines.delete`, `routines.duplicate`, `workouts.list`, `workouts.save`, `workouts.delete`, `measures.list`, `measures.save`, `measures.delete`, `catalog.import`, `catalog.history`, `audit.list`, `files.upload`.

## 8. Seguridad y límites

- Cada acción valida token, expiración y rol en el servidor.
- El máximo de ejercicios por rutina se valida en backend con la misma política que el frontend.
- Se usa `LockService` para serializar escrituras.
- Google Sheets no ofrece transacciones ACID: las escrituras críticas se hacen por lotes y el cliente puede reintentar de forma idempotente por ID.
- No se registran contraseñas ni tokens en logs.
- Los errores devuelven código y mensaje, sin stack traces.

## 9. Limitaciones operativas

- El plan gratuito de Apps Script tiene cuotas de ejecución y tiempos máximos; catálogos muy grandes deberían paginarse.
- `files.upload` publica el archivo con enlace de lectura. Revisá la política de privacidad del gimnasio antes de usarlo.
- Para imágenes en el PDF se requiere que la URL permita CORS; si falla, el PDF usa placeholder sin romperse.
