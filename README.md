# Gym App

PWA mobile-first para consultar ejercicios, armar rutinas, registrar entrenamientos, editar sesiones después de finalizarlas, analizar progreso y compartir la rutina del día en PDF por WhatsApp. Incluye panel de administración con tema global, usuarios, parámetros, catálogo y auditoría.

## Stack

- React 19 + TypeScript estricto + Vite 6.
- Tailwind CSS v4 con tokens de tema en CSS custom properties.
- PWA (vite-plugin-pwa).
- Google Apps Script como backend HTTP POST (carpeta `backend/apps-script`).
- Google Sheets como persistencia principal y Google Drive para archivos.
- `localStorage` solo para caché de tema, sesión local del modo demo y datos de demostración.

> No se reutiliza ni modifica el endpoint ni la planilla de Catálogo Social. Gym App es independiente.

## Inicio rápido (modo demo)

```bash
npm install
npm run dev
```

Abrí `http://localhost:5173`. Sin variables de entorno, la app funciona con un **adaptador demo local** que persiste en este navegador, para poder probar todos los flujos sin credenciales de Google.

Credenciales demo:

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | `admin@gymapp.local` | `Admin123!` |
| Entrenador | `entrenador@gymapp.local` | `Coach123!` |
| Alumno | `alumno@gymapp.local` | `Alumno123!` |

En la pantalla de login, los botones de rol completan las credenciales. El modo demo se identifica claramente en la app y en Perfil.

## Scripts

```bash
npm run dev        # servidor de desarrollo
npm run typecheck  # TypeScript estricto sin emitir
npm run lint       # ESLint
npm run test       # pruebas unitarias + integración del adaptador demo
npm run build      # typecheck + build de producción y PWA
npm run preview    # sirve dist
```

## Modo producción con Apps Script

1. Creá una planilla nueva de Google Sheets para Gym App.
2. Creá un proyecto independiente de Apps Script y copiá `backend/apps-script/Code.gs` y `appsscript.json`.
3. Configurá Propiedades del script: `SPREADSHEET_ID`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (temporal), opcional `DRIVE_FOLDER_ID`.
4. Ejecutá `initializeApp()` una vez y autorizá los permisos.
5. Implementá como aplicación web (ejecutar como propietario, acceso cualquier usuario).
6. Creá `.env.local` con:

```env
VITE_API_URL=https://script.google.com/macros/s/XXXXXXXX/exec
VITE_APP_MODE=live
```

7. Reiniciá el servidor / recompilá.

Detalle completo en `backend/apps-script/README.md` y `docs/SCHEMA_GOOGLE_SHEETS.md`.

## Estructura

```text
src/
  api/            contrato de acciones, cliente, adaptador demo y Apps Script
  components/     UI y layout reutilizable
  config/         valores predeterminados de configuración
  contexts/       Auth (sesión) y Config (tema/configuración)
  features/
    admin/        secciones del panel
    exercises/    selector de ejercicios
    pdf/          generación jsPDF y compartir
    progress/     cálculos estadísticos
    routines/     reglas de rutinas y límites
    workout/      motor de sesiones
  hooks/          carga de datos
  pages/          pantallas
  types/          dominio tipado
  utils/          fechas, números, tema, validación
backend/apps-script/  backend independiente
docs/                 documentación y checklist
```

## Funcionalidades implementadas

- Login por roles, sesión con expiración y autorización en backend.
- Biblioteca de ejercicios con búsqueda, filtros, favoritos, detalle y CRUD (crear, editar, eliminar) para admin/entrenador.
- Imagen representativa por ejercicio: subida desde el dispositivo (comprimida en cliente; Drive en modo live y data URL en demo) o URL autorizada.
- Selección de ejercicios de la biblioteca al editar una rutina, con opción de crear un ejercicio nuevo sin salir del flujo.
- CRUD de rutinas, orden de ejercicios, series, reps, peso, descanso y notas.
- Límite global de ejercicios por rutina configurable y validado en frontend y backend, sin borrar ejercicios existentes al reducirlo.
- Entrenamiento con series individuales, temporizador de descanso, pausa, reanudación, finalización y autoguardado.
- Edición posterior de series y sesiones desde el historial, sin alterar la plantilla.
- Acción explícita “Actualizar rutina con estos valores”.
- Inicio con rutina del día, resumen semanal y últimos entrenamientos.
- Progreso: volumen, fuerza, récords, 1RM estimado, calendario, historial y medidas corporales.
- Perfil editable con WhatsApp internacional y datos de entrenamiento.
- Panel admin: tema con vista previa y contraste, datos del gimnasio, usuarios y roles, parámetros, catálogo e importación JSON, auditoría.
- PDF A4 generado en cliente con imágenes autorizadas/placeholder, paginación y pie configurable.
- Compartir con Web Share API y fallback honesto por descarga + WhatsApp.
- PWA instalable con caché de assets.

## Limitaciones conocidas (honestas)

- El backend de Apps Script **no está desplegado ni probado contra Google** en este repositorio: faltan credenciales/IDs. El código y el procedimiento están incluidos; el adaptador demo sí está probado.
- El modo demo guarda datos en `localStorage` del navegador y no es multiusuario real.
- La importación openGym es administrativa por JSON normalizado; no se descargan medios automáticamente ni se redistribuyen sin licencia verificada.
- La subida de imágenes a Drive existe en el backend (`files.upload`) y la biblioteca de ejercicios la usa (JPG/PNG/WebP comprimidos en cliente). En demo la imagen se guarda como data URL en `localStorage`; la foto de perfil sigue usando URL y el logo del gimnasio queda como ID de Drive pendiente de conectar.
- Las fotografías de progreso están contempladas en el esquema y pendientes de UI/Drive.
- No hay alta de usuarios ni recuperación de contraseña desde la UI; se documentan como operaciones del backend/administrador.
- En modo demo la sesión se guarda en `localStorage`; en producción el token lo emite Apps Script y expira a los 7 días.

## Documentación

- `docs/DECISIONES_TECNICAS.md`
- `docs/SCHEMA_GOOGLE_SHEETS.md`
- `docs/ROLES_PERMISOS.md`
- `docs/OPEN_GYM.md`
- `docs/PDF_WHATSAPP.md`
- `docs/ACEPTACION.md`
