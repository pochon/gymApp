# Decisiones técnicas

## 1. Frontend y estilos

- **React 19 + TypeScript estricto + Vite**. `noUnusedLocals`, `noUnusedParameters` y `no-explicit-any` activos.
- **Tailwind v4** con `@theme inline` mapeado a CSS custom properties (`--theme-primary`, `--theme-surface`, etc.).
- El tema se aplica en `document.documentElement`, no con colores aislados por componente. `applyThemeToDocument` es la única vía de aplicación.
- Se cachea la última configuración en `localStorage` para evitar flash de tema al recargar; al iniciar sesión se recarga desde `configuracion`.

## 2. Capa de API

- Un único contrato `action + payload → data` compartido por el adaptador demo y Apps Script, lo que evita divergencias.
- `appsScript.ts` envía `Content-Type: text/plain` para evitar preflight CORS que Apps Script no responde.
- `client.ts` agrega el token, maneja expiración y emite `gymapp:unauthorized`.
- **Modo demo**: si no hay `VITE_API_URL`, se usa un backend local en `localStorage` con las mismas acciones, validaciones y roles. Está claramente identificado en la UI. No se presenta como persistencia de producción.
- **Modo live**: si `VITE_API_URL` existe o `VITE_APP_MODE=live`.

## 3. Autenticación

- Token opaco con expiración de 7 días almacenado en la hoja `sesiones`.
- Contraseñas con SHA-256 + salt por usuario. No se guardan en texto plano.
- Autorización en cada acción del backend. Ocultar botones en el frontend no se considera seguridad.
- El administrador inicial se crea con variables de Script Properties, nunca con secretos en el repositorio.

## 4. Modelo de datos

- Rutinas y entrenamientos separados: `rutina_ejercicios` es la plantilla y `entrenamiento_ejercicios` + `series` son la ejecución.
- Al iniciar un entrenamiento se copian nombre, orden y valores planificados. Editar la sesión no toca la plantilla.
- “Actualizar rutina con estos valores” es una acción explícita que reescribe la plantilla a partir de las series ejecutadas.
- Los IDs se generan en el backend (o cliente demo) con UUID; las operaciones de guardado son idempotentes por ID.

## 5. Límite de ejercicios

- Regla única en `src/features/routines/limits.ts`, replicada en el backend.
- `máximoPermitido = max(config, cantidadExistente)`.
- Reducir el límite advierte en Admin y en el editor, y nunca borra ejercicios automáticamente.

## 6. Entrenamiento y autoguardado

- Estado local con autoguardado con debounce (800 ms) contra `workouts.save`.
- Temporizador de descanso en cliente con `endsAt` para sobrevivir rerenders.
- Duración acumulada en `duracionSegundos` al pausar y al finalizar; si se recarga una sesión en curso se retoma desde el último guardado, sin inventar tiempo transcurrido.
- Cada serie se identifica por ID; las actualizaciones usan `map` sobre esa serie únicamente.

## 7. Progreso

- Todos los cálculos usan sesiones `finalizado` y series `completada`, excluyendo calentamientos para volumen y récords.
- 1RM con fórmula de Epley, etiquetado explícitamente como estimación.
- Gráficos SVG propios para evitar dependencias pesadas y mantener el control del tema.

## 8. PDF

- **jsPDF** elegido por generar en cliente, sin enviar datos a servicios externos y con salida A4.
- Carga diferida (`import()` dinámico) para no incluir jsPDF en el bundle inicial.
- Imágenes vía `fetch` con CORS y timeout; cualquier fallo deriva en placeholder y nunca cancela el documento.
- Se dibuja cada ejercicio como bloque, se evita cortarlo entre páginas y se agrega encabezado/pie en cada página.
- Nombre de archivo sanitizado: `rutina-AAAA-MM-DD-nombre-apellido.pdf`.

## 9. Compartir

- Web Share API con `canShare({files})` cuando está disponible.
- Fallback: descarga real del PDF + enlace a WhatsApp con mensaje que aclara que el archivo debe adjuntarse manualmente. La UI nunca afirma un adjunto automático inexistente.
- Teléfonos validados en formato internacional; mensaje codificado con `encodeURIComponent`.

## 10. Apps Script

- Enrutamiento por POST, respuesta JSON uniforme `{ok, data|error}`.
- `LockService` en cada POST para serializar escrituras.
- Escrituras por lote en `appendRows_`; las sesiones se reconstruyen por ID.
- No hay transacciones ACID: se prioriza idempotencia y recuperación por reintento.
- Archivos en Drive opcionales vía `DRIVE_FOLDER_ID`; nunca se suben medios sin acción del usuario.

## 11. Importación openGym

- No se consulta GitHub en cada búsqueda ni se descargan medios automáticamente.
- La importación es una acción admin con JSON normalizado, deduplicación por nombre normalizado/ID externo, y registro de fuente, licencia, URL y atribución en `catalogo_externo`.
- Se documenta AGPL-3.0 y la necesidad de revisar licencias individuales de recursos.

## 12. Limitaciones y próximos pasos

- Probar el backend real contra una planilla de staging (requiere credenciales).
- UI de subida de imágenes a Drive y logo.
- Alta de usuarios/recuperación de contraseña.
- Fotografías de progreso.
- Paginación de catálogo para volúmenes grandes.
- Notificaciones/comunidad (estructura de hojas preparada).
