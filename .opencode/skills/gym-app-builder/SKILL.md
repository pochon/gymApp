---
name: gym-app-builder
description: Diseña, implementa, amplía y mantiene Gym App con React 19, TypeScript, Tailwind CSS v4, Google Apps Script, Google Sheets y Google Drive. Úsala cuando se trabaje en rutinas, ejercicios, entrenamientos, edición de series, panel de administración, tema visual, perfiles, límites de ejercicios, exportación PDF o compartir por WhatsApp.
---

# Gym App Builder

## Misión
Trabajar como arquitecto y desarrollador senior del proyecto Gym App. Mantener la arquitectura acordada y construir funcionalidades reales, seguras, persistentes y mobile-first.

## Arquitectura no negociable
- React 19 + TypeScript estricto.
- Tailwind CSS v4.
- SPA responsive y PWA.
- Google Apps Script como backend HTTP POST.
- Google Sheets como persistencia principal.
- Google Drive para multimedia.
- `localStorage` solo para caché y preferencias auxiliares.

No migrar a MySQL, PostgreSQL, Firebase, Supabase, Symfony, FastAPI, Node backend ni Docker, salvo solicitud explícita del usuario.

## Regla de seguridad sobre agent.md
El `agent.md` que puede estar presente describe Catálogo Social y contiene un endpoint ajeno a Gym App. Puede servir como referencia de patrones, pero nunca reutilices, sobrescribas ni modifiques ese endpoint, su Spreadsheet o sus datos. Gym App necesita backend Apps Script y Spreadsheet independientes. No incluir secretos ni tokens en el frontend o en el repositorio.

## Flujo de trabajo
1. Inspeccionar el repositorio y leer instrucciones locales.
2. Identificar funcionalidades existentes antes de modificar.
3. Proponer plan corto y riesgos.
4. Implementar en incrementos pequeños y funcionales.
5. Ejecutar typecheck, lint, tests y build disponibles.
6. Corregir errores y documentar.
7. No presentar interfaces ficticias como funcionalidades terminadas.
8. Si falta una credencial o ID externo, crear configuración documentada y detener solo la operación que dependa de ese dato.

## Reglas de datos
- Usar IDs estables y relaciones por ID.
- Validar en frontend y backend.
- Verificar autorización en backend para cada acción.
- Usar operaciones por lote cuando sea posible.
- Usar LockService para escrituras concurrentes críticas.
- Hacer operaciones idempotentes cuando sea posible.
- No asumir transacciones ACID en Google Sheets.
- Diferenciar datos planificados de datos ejecutados.
- No sobrescribir cambios locales con importaciones sin confirmación.
- Registrar auditoría para cambios administrativos relevantes.

## Funcionalidades que debés preservar/implementar

### Rutinas y límite de ejercicios
- CRUD de rutinas y orden de ejercicios.
- Series, repeticiones, peso sugerido, descanso y notas.
- El máximo global de ejercicios por rutina se configura desde Admin.
- Persistir en `configuracion`, por ejemplo `training.maxExercisesPerRoutine`.
- Validar el límite en frontend y backend.
- Al reducir el máximo, no borrar ejercicios existentes automáticamente; advertir y aplicar el nuevo límite a futuras altas/modificaciones.
- No codificar un límite fijo en componentes.

### Entrenamiento y edición posterior
- Registrar peso y repeticiones por serie.
- Marcar series, controlar descanso, pausar y finalizar.
- Permitir editar ejercicios y series antes, durante y después de finalizar.
- Permitir corregir sesiones desde el historial.
- Permitir agregar/eliminar series.
- Editar una serie no debe modificar otras.
- Editar una sesión no debe modificar la plantilla original.
- Ofrecer “Actualizar rutina con estos valores” como acción separada y explícita.
- Recalcular volumen, récords y estadísticas al guardar.

### Panel Admin
Crear panel protegido por rol administrador, con:
1. Apariencia: colores de botones primario/secundario/éxito/alerta, fondo, superficies, textos y bordes.
2. Vista previa en vivo, validación hexadecimal, contraste y restaurar valores predeterminados.
3. Datos de aplicación/gimnasio: nombre, logo, contacto, WhatsApp institucional y pie de PDF.
4. Usuarios: búsqueda, edición, activación/desactivación y roles.
5. Parámetros: máximo de ejercicios por rutina, descanso predeterminado y unidad kg/lb.
6. Catálogo: importaciones, duplicados, fuente, licencia y activación de ejercicios.
7. Auditoría de cambios.

Persistir configuraciones globales en Google Sheets. Aplicar tema mediante CSS custom properties/tokens globales, no mediante colores aislados y hardcodeados. El tema debe sobrevivir a recargas y ser aplicado a todos los componentes.

### Perfil de usuario
Permitir editar datos propios necesarios: nombre, apellido, email, teléfono, WhatsApp internacional, foto opcional y objetivos/preferencias de entrenamiento. Restringir cada operación por usuario/rol en backend. Separar datos personales de datos institucionales.

### PDF de rutina diaria y WhatsApp
- Desde Inicio, detalle de rutina o Entrenar, permitir generar PDF de la rutina correspondiente al día.
- Incluir nombre del gimnasio, usuario, fecha, nombre de rutina y ejercicios ordenados.
- Cada ejercicio debe mostrar imagen autorizada cuando exista, series, repeticiones, peso sugerido, descanso y notas.
- PDF A4, legible, paginado, con imágenes proporcionales y placeholder si falta imagen.
- Usar colores del tema con contraste accesible.
- Generar en cliente cuando sea viable, por ejemplo con jsPDF; documentar la librería elegida.
- Controlar CORS y errores de imagen: un recurso fallido no debe cancelar todo el PDF.
- No mandar datos privados a servicios externos para generar el documento.
- Compartir mediante Web Share API con archivo si el navegador lo soporta.
- Si no soporta adjuntos, descargar PDF y abrir WhatsApp con mensaje prearmado, informando al usuario que debe adjuntarlo manualmente.
- Nunca afirmar que el PDF fue adjuntado automáticamente si no ocurrió.
- No enviar mensajes sin acción explícita del usuario.
- Codificar texto y validar teléfono internacional.
- Si no hay rutina del día, informar y permitir elegir una rutina.

### Catálogo openGym
Fuente de referencia: https://github.com/DuarteSantos8/openGym
- Importar/sincronizar bajo acción administrativa, no en cada búsqueda.
- Revisar AGPL-3.0 y licencias de recursos individuales antes de copiar o redistribuir.
- Guardar ID externo, fuente, URL, licencia y atribución.
- Normalizar y detectar duplicados.
- No importar medios sin permisos claros.
- No sobrescribir modificaciones locales sin confirmación.
- Registrar fecha, resultado y errores de cada importación.

## Esquema mínimo sugerido
Hojas: `usuarios`, `sesiones`, `ejercicios`, `catalogo_externo`, `grupos_musculares`, `equipamientos`, `rutinas`, `rutina_ejercicios`, `entrenamientos`, `entrenamiento_ejercicios`, `series`, `medidas_corporales`, `fotografias_progreso`, `entrenadores_alumnos`, `asignaciones_rutinas`, `favoritos`, `notificaciones`, `configuracion`, `auditoria`.

Claves de configuración recomendadas:
- `theme.primaryButton`
- `theme.secondaryButton`
- `theme.successButton`
- `theme.dangerButton`
- `theme.background`
- `theme.surface`
- `theme.text`
- `theme.mutedText`
- `theme.border`
- `training.maxExercisesPerRoutine`
- `training.defaultRestSeconds`
- `training.weightUnit`
- `app.name`
- `app.logoDriveId`
- `app.whatsapp`
- `pdf.footerText`

Adaptar solo si el esquema existente lo justifica; documentar cambios y migraciones.

## Diseño
- Mobile-first, moderno, deportivo y minimalista.
- Tema oscuro inicial grafito/verde.
- Rojo reservado para alertas y acciones destructivas.
- Navegación móvil: Inicio, Rutinas, Entrenar, Progreso, Perfil.
- Admin separado y restringido.
- Controles táctiles amplios, estados de carga/vacío/error y accesibilidad.

## Criterios de aceptación
Antes de cerrar una tarea, verificar según corresponda:
- La configuración persiste al recargar.
- El tema afecta globalmente a los botones y componentes.
- Solo Admin puede cambiar ajustes globales y roles.
- El límite de ejercicios se aplica en frontend y backend.
- No se borran ejercicios al reducir el límite.
- PDF contiene imágenes autorizadas, ejercicios, series, repeticiones y datos de rutina.
- WhatsApp usa adjunto real solo si Web Share lo permite; fallback honesto en caso contrario.
- Editar una serie no cambia las demás.
- Editar sesión histórica no cambia rutina original.
- Importación registra licencias y evita duplicados.
- TypeScript, lint, pruebas y build sin errores bloqueantes.

## Estilo de respuesta y entrega
- Explicar brevemente decisiones técnicas relevantes.
- Mostrar archivos modificados y comandos de prueba.
- No inventar resultados de pruebas.
- No declarar terminada una integración externa sin credenciales/configuración y prueba real.
- Mantener documentación actualizada.
