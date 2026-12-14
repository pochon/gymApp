# PROMPT MAESTRO — GYM APP
## Aplicación de entrenamiento, rutinas, seguimiento y administración

Actuá como arquitecto de software senior, diseñador UX/UI mobile-first y desarrollador full-stack experto en React, TypeScript, Google Apps Script y Google Sheets. Tu tarea es continuar y construir una aplicación de gimnasio inspirada funcionalmente en aplicaciones modernas de seguimiento de entrenamiento como Hevy, sin copiar su marca, identidad visual ni código propietario.

## 1. Objetivo

Construir una aplicación web progresiva (PWA), mobile-first, para que los usuarios puedan:
- Consultar una biblioteca de ejercicios.
- Crear, organizar y ejecutar rutinas.
- Registrar series, repeticiones, peso y descansos.
- Editar los datos de un ejercicio incluso después de finalizarlo.
- Consultar historial, estadísticas y evolución.
- Compartir la rutina del día mediante un PDF con imágenes por WhatsApp.
- Administrar usuarios y parámetros generales desde un panel protegido.

La aplicación debe ser usable desde celular y escritorio, con prioridad absoluta a una experiencia rápida durante el entrenamiento.

## 2. Arquitectura obligatoria

Respetá estas tecnologías:
- Frontend: React 19 + TypeScript estricto.
- Estilos: Tailwind CSS v4.
- Aplicación: SPA responsive, Mobile First y preparada como PWA.
- Backend: Google Apps Script expuesto mediante API HTTP POST.
- Persistencia principal: Google Sheets.
- Multimedia: Google Drive.
- `localStorage`: únicamente caché, preferencias locales y datos auxiliares; nunca como única persistencia de datos importantes.

### Restricciones y protección del proyecto
El archivo `agent.md` disponible en el proyecto describe la arquitectura de otra aplicación llamada Catálogo Social y contiene un endpoint de Apps Script de ese proyecto. Usalo solamente como referencia técnica de patrones compatibles. **No reutilices, sobrescribas, alteres ni hagas operaciones destructivas sobre ese endpoint o su planilla.** Creá un proyecto independiente de Google Apps Script y una planilla propia para Gym App. No expongas credenciales ni tokens en el frontend.

No incorporar como backend ni infraestructura principal: MySQL, PostgreSQL, Firebase, Supabase, Symfony, FastAPI, Node.js, Docker u otros servicios incompatibles con la arquitectura solicitada. No cambies el stack por iniciativa propia.

## 3. Proceso de trabajo obligatorio

Antes de programar:
1. Inspeccioná el repositorio, archivos existentes, `agent.md`, dependencias y estado actual.
2. Identificá qué módulos ya existen y cuáles faltan. No recrees ni rompas funcionalidades existentes.
3. Presentá un plan breve por etapas y detectá riesgos técnicos.
4. Verificá el endpoint y los recursos existentes. Nunca supongas que el endpoint de Catálogo Social pertenece a Gym App.
5. Si faltan credenciales o configuración de Google, implementá adaptadores y variables de configuración documentadas, sin inventar valores.

Trabajá por etapas funcionales. Al terminar cada etapa:
- Ejecutá los chequeos disponibles (TypeScript, lint, build y pruebas).
- Corregí errores antes de avanzar.
- Actualizá documentación y checklist.
- Informá qué quedó implementado, qué falta y cómo probarlo.

No entregues botones decorativos o pantallas simuladas como si fueran funciones terminadas. Toda acción visible debe funcionar o estar claramente marcada como pendiente.

## 4. Módulos funcionales

### 4.1 Usuarios, acceso y perfiles
Implementar autenticación y autorización por roles:
- Administrador.
- Entrenador.
- Alumno/usuario.

Cada usuario debe contar con perfil editable:
- Nombre y apellido.
- Nombre visible.
- Correo electrónico.
- Teléfono.
- Número de WhatsApp con código de país.
- Foto de perfil opcional.
- Fecha de nacimiento opcional.
- Altura y datos personales de entrenamiento opcionales.
- Objetivo de entrenamiento.
- Preferencias y estado de cuenta.

No solicitar ni almacenar datos personales que no sean necesarios. Validar permisos en backend, no solamente ocultar botones en frontend. Un usuario normal solo puede modificar su propio perfil; el administrador puede gestionar los usuarios según sus permisos.

### 4.2 Biblioteca de ejercicios
Biblioteca con:
- Nombre y descripción.
- Grupo muscular principal y músculos secundarios.
- Equipamiento.
- Nivel de dificultad.
- Instrucciones de ejecución.
- Imagen y/o animación demostrativa cuando exista un recurso autorizado.
- Búsqueda por nombre.
- Filtros por grupo muscular, equipamiento y dificultad.
- Favoritos.

#### Fuente externa openGym
Consultar como fuente de referencia el repositorio público:
https://github.com/DuarteSantos8/openGym

El repositorio declara licencia AGPL-3.0. Antes de copiar, redistribuir o integrar código, imágenes, animaciones o datos, revisar la licencia del repositorio y las licencias individuales de los recursos. No asumir que todos los medios tienen idénticos permisos. Registrar fuente y licencia de cada recurso importado.

La integración debe ser un proceso administrativo de importación/sincronización, no una consulta remota a GitHub cada vez que el usuario busca un ejercicio. Implementar:
- Importación inicial y sincronización manual desde el panel de administración, cuando técnicamente sea viable.
- Normalización de nombres, grupos musculares y equipamientos.
- Identificador externo y fuente original.
- Detección de duplicados.
- Registro de licencia, atribución y URL de origen.
- Opción de activar/desactivar ejercicios importados.
- Manejo de errores y resumen de importación.
- No descargar ni redistribuir medios si sus permisos no están claros.

### 4.3 Rutinas
Permitir:
- Crear, editar, duplicar y eliminar rutinas.
- Asignar nombre, descripción, objetivo y días.
- Agregar ejercicios desde la biblioteca.
- Ordenar ejercicios.
- Configurar series, repeticiones objetivo, peso sugerido, descanso y notas por ejercicio.
- Marcar rutinas como favoritas.
- Asignar rutinas a usuarios por parte del entrenador, si corresponde.

**Cantidad máxima de ejercicios por rutina parametrizable:** el administrador debe poder establecer un máximo global de ejercicios permitidos por rutina. El valor debe ser configurable desde el panel de administración, persistido en Google Sheets y validado tanto en frontend como en backend. Al intentar superar el máximo, informar claramente el límite y no guardar el ejercicio excedente. Definir un valor inicial razonable y permitir que el administrador lo cambie. No fijar el límite de forma rígida en el código.

La configuración global debe poder complementarse con una excepción por rutina solo si se justifica y se documenta; por defecto se aplica el límite global.

### 4.4 Entrenamiento en curso
La pantalla de entrenamiento debe ser simple y rápida:
- Mostrar rutina y ejercicio actual.
- Mostrar series previstas.
- Registrar peso y repeticiones por serie.
- Marcar series como completadas.
- Temporizador de descanso configurable.
- Avanzar al siguiente ejercicio.
- Pausar, reanudar y finalizar entrenamiento.
- Registrar fecha, duración y observaciones.
- Guardar automáticamente los cambios relevantes y evitar pérdida de datos ante recargas o cortes de conexión.

### 4.5 Edición posterior del ejercicio y del entrenamiento
La edición debe estar disponible antes, durante y después de completar un ejercicio, también desde el historial de entrenamientos.

El usuario podrá:
- Editar peso y repeticiones de cada serie individual.
- Editar descansos y observaciones.
- Agregar o eliminar series.
- Corregir datos aunque el ejercicio o entrenamiento ya figure como finalizado.

Al terminar un ejercicio, mostrar un resumen de sus series y una acción visible **Editar ejercicio**. Desde el historial debe existir una opción equivalente.

Reglas críticas:
- Diferenciar los valores planificados de la rutina de los valores reales ejecutados.
- Editar un entrenamiento histórico no debe modificar la rutina original ni otras sesiones.
- Ofrecer una acción separada y explícita “Actualizar rutina con estos valores” si el usuario desea trasladar los cambios a la plantilla.
- Al guardar, recalcular volumen, récords, estadísticas y resúmenes afectados.
- Mantener fecha y trazabilidad de modificaciones relevantes.

Criterios de aceptación:
- Cambiar el peso de la segunda serie no altera la primera ni la tercera.
- Cambiar repeticiones actualiza únicamente la serie seleccionada.
- Se puede agregar y eliminar una serie.
- La rutina original permanece igual al editar una sesión ejecutada.
- Las estadísticas reflejan los valores corregidos.

### 4.6 Historial, progreso y estadísticas
- Calendario de entrenamientos.
- Historial por fecha y rutina.
- Volumen total por sesión, ejercicio y período.
- Evolución de peso y repeticiones.
- Récords personales.
- Estimación de 1RM cuando corresponda.
- Gráficos claros y filtros por período.
- Medidas corporales y fotografías de progreso opcionales.
- Mapa muscular si los datos disponibles lo permiten.

Los cálculos deben basarse en sesiones efectivamente registradas y no mezclar valores planificados con ejecutados.

### 4.7 Panel de Administración
Crear una sección independiente, protegida por rol administrador, con navegación clara y responsive. Incluir como mínimo estas áreas:

#### A. Apariencia y tema visual
Permitir configurar:
- Color principal de botones.
- Color secundario de botones.
- Color de botones de acción/confirmación.
- Color de botones de alerta o acciones destructivas.
- Color de fondo y superficies.
- Color de texto principal y secundario.
- Color de bordes y estados.
- Radio de bordes y estilo de botones, si es viable.

Requisitos:
- Selector visual de color y campo hexadecimal.
- Vista previa en vivo antes de guardar.
- Botón para restaurar tema predeterminado.
- Validación de contraste y legibilidad; advertir si una combinación dificulta la lectura.
- Guardar la configuración en la hoja `configuracion` o `ajustes_gym`.
- Aplicar los colores de manera global mediante variables CSS/tokens de tema, sin codificar colores aislados en cada componente.
- Cargar tema persistido al iniciar la app y actualizarlo al cambiar la configuración.
- No permitir que un usuario sin permisos altere el tema global.

#### B. Datos de la aplicación y del gimnasio
Permitir configurar:
- Nombre de la aplicación/gimnasio.
- Logo opcional.
- Datos de contacto.
- Número de WhatsApp del gimnasio, si se utiliza para comunicaciones institucionales.
- Mensaje o texto de pie de página de los PDF.
- Zona horaria y preferencias regionales, si corresponde.

Distinguir los datos institucionales de los datos personales del usuario.

#### C. Gestión de usuarios
- Listar, buscar y filtrar usuarios.
- Ver y editar perfil.
- Activar/desactivar cuentas.
- Asignar roles según permisos.
- Consultar entrenador asociado, cuando corresponda.
- Validar que el administrador no pueda dejar el sistema sin ningún administrador activo por accidente.

#### D. Parámetros de entrenamiento
- Máximo global de ejercicios por rutina.
- Duración de descanso predeterminada.
- Unidades de peso (kg/lb).
- Preferencias de registro.
- Otros parámetros generales que se incorporen en el futuro.

El máximo de ejercicios por rutina debe ser editable, validado y persistente. Si se reduce el límite por debajo de la cantidad de ejercicios que ya tiene una rutina, no borrar ejercicios automáticamente: mostrar advertencia y definir una política segura para rutinas existentes. El límite nuevo debe aplicarse a futuras altas y modificaciones.

#### E. Catálogo de ejercicios
- Importar/sincronizar desde openGym.
- Consultar historial de importaciones.
- Revisar duplicados y errores.
- Activar/desactivar ejercicios.
- Revisar fuente, licencia y atribución.
- No sobrescribir ediciones locales sin confirmación.

#### F. Auditoría y mantenimiento
- Registrar quién modificó configuraciones importantes y cuándo.
- Confirmaciones para acciones destructivas.
- Mensajes de éxito/error comprensibles.
- No exponer tokens, secretos ni datos sensibles.

### 4.8 Compartir rutina diaria como PDF por WhatsApp
El usuario debe poder compartir la rutina correspondiente al día desde la pantalla de inicio, detalle de rutina o pantalla de entrenamiento.

Flujo esperado:
1. Identificar la rutina del día del usuario.
2. Mostrar una vista previa del documento.
3. Generar un PDF descargable y compartible.
4. Ofrecer la acción “Compartir por WhatsApp”.
5. Si el dispositivo soporta compartir archivos mediante Web Share API (`navigator.canShare` / `navigator.share` con archivos), utilizarla para adjuntar el PDF.
6. Si no está soportado, descargar el PDF y abrir WhatsApp con un mensaje preparado que indique que el PDF quedó descargado para adjuntarlo manualmente. No afirmar que se adjuntó automáticamente.
7. Si no existe rutina asignada para ese día, permitir elegir una rutina o informar que no hay rutina programada.

Contenido obligatorio del PDF:
- Nombre del gimnasio/aplicación.
- Nombre del usuario.
- Fecha.
- Nombre de la rutina.
- Lista ordenada de ejercicios.
- Imagen representativa de cada ejercicio, si existe y su uso está autorizado.
- Series.
- Repeticiones objetivo por serie o rango.
- Peso sugerido, cuando esté definido.
- Tiempo de descanso.
- Notas o indicaciones relevantes.

Diseño del PDF:
- Formato A4, legible, profesional y optimizado para celular e impresión.
- Mantener cada ejercicio visualmente agrupado; evitar que imagen y datos queden separados por un salto de página.
- Ajustar imágenes proporcionalmente sin deformarlas.
- Incluir paginación si hay varias páginas.
- Mostrar un placeholder prolijo cuando un ejercicio no tenga imagen.
- Respetar colores de marca configurados, manteniendo contraste suficiente.
- Nombre de archivo sugerido: `rutina-AAAA-MM-DD-nombre-usuario.pdf` (sanitizado).

Implementación:
- Evaluar una librería compatible con React/TypeScript para PDF, por ejemplo jsPDF, y documentar la decisión.
- Cargar las imágenes de forma segura, controlar errores CORS y evitar que una imagen impida generar todo el PDF.
- No incrustar imágenes sin permiso/licencia.
- El PDF debe poder generarse sin enviar datos privados a un servicio externo.
- No enviar mensajes automáticamente ni iniciar conversaciones sin una acción explícita del usuario.
- Codificar correctamente el texto para WhatsApp y validar el número en formato internacional.

### 4.9 Comunidad y notificaciones
Dejar preparado el diseño modular para publicaciones, comentarios, reacciones y notificaciones, sin priorizarlo sobre los módulos esenciales anteriores. Si se implementa, debe respetar privacidad, permisos y controles de moderación.

## 5. Modelo de datos sugerido en Google Sheets

Diseñar hojas independientes, con identificadores únicos y relaciones por ID. Como mínimo:
- `usuarios`
- `sesiones`
- `ejercicios`
- `catalogo_externo`
- `grupos_musculares`
- `equipamientos`
- `rutinas`
- `rutina_ejercicios`
- `entrenamientos`
- `entrenamiento_ejercicios`
- `series`
- `medidas_corporales`
- `fotografias_progreso`
- `entrenadores_alumnos`
- `asignaciones_rutinas`
- `favoritos`
- `notificaciones`
- `configuracion`
- `auditoria`

Definir columnas, tipos, claves, estados y relaciones antes de implementar. En `catalogo_externo` registrar como mínimo: `id_local`, `id_externo`, `nombre`, `descripcion`, `grupo_muscular`, `musculos_secundarios`, `equipamiento`, `dificultad`, `imagen`, `animacion`, `fuente`, `url_origen`, `licencia`, `atribucion`, `fecha_importacion`, `fecha_actualizacion`, `activo`.

La configuración global debe guardar claves estructuradas, por ejemplo:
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

Podés adaptar el esquema si encontrás una estructura existente mejor, pero documentá cualquier cambio y mantené integridad de datos.

## 6. Backend Google Apps Script
Crear un backend independiente para Gym App:
- Enrutamiento de acciones mediante POST.
- Validación de entrada y salida JSON consistente.
- Autenticación por token y expiración.
- Autorización por roles en cada operación.
- Validación del máximo de ejercicios por rutina también en backend.
- Lecturas/escrituras por lotes cuando sea posible.
- `LockService` para operaciones concurrentes críticas.
- Manejo centralizado de errores.
- Paginación o filtros para catálogos grandes.
- Subida de imágenes a Drive solo cuando sea necesario y autorizado.
- No guardar secretos en el repositorio.
- Documentar despliegue, permisos, configuración de Spreadsheet ID y URL de API.

No asumir que Google Sheets ofrece transacciones completas. Diseñar operaciones idempotentes, validaciones y recuperación ante fallos parciales.

## 7. Diseño UX/UI
- Estética moderna, deportiva, minimalista y profesional.
- Tema oscuro inicial con grafito y verde deportivo; permitir personalización desde Admin.
- Rojo para acciones destructivas o alertas.
- Navegación inferior en móvil: Inicio, Rutinas, Entrenar, Progreso y Perfil.
- Panel Admin separado y accesible solo a administradores.
- Controles táctiles grandes y accesibles.
- Formularios cortos y mensajes claros.
- Estados de carga, vacío, error y confirmación.
- Accesibilidad: contraste, etiquetas, foco y navegación por teclado.
- No sacrificar legibilidad por estética.

## 8. Organización de código sugerida
Mantener una arquitectura modular, por ejemplo:
- `src/api/`
- `src/components/`
- `src/pages/`
- `src/hooks/`
- `src/contexts/`
- `src/services/`
- `src/types/`
- `src/utils/`
- `src/features/admin/`
- `src/features/routines/`
- `src/features/workout/`
- `src/features/exercises/`
- `src/features/progress/`
- `src/features/pdf/`

Separar lógica de negocio, presentación, acceso a API y persistencia. Usar tipos explícitos y evitar `any`.

## 9. Seguridad, privacidad y calidad
- Validar datos en frontend y backend.
- Verificar permisos en backend.
- Proteger sesiones y datos personales.
- Evitar XSS y exposición de tokens.
- No registrar contraseñas ni secretos en logs.
- Confirmar acciones destructivas.
- Manejar errores de red y reintentos sin duplicar operaciones.
- No perder entrenamientos en curso.
- Optimizar imágenes y evitar descargas innecesarias.
- Probar responsive, teclado y lectores de pantalla en lo esencial.

## 10. Criterios de aceptación obligatorios

La versión no se considera terminada hasta verificar:

1. Un administrador puede cambiar el color principal y secundario de botones, ver una vista previa, guardar y comprobar que el tema persiste al recargar.
2. Un usuario puede editar sus datos personales permitidos y esos cambios quedan persistidos.
3. Un administrador puede gestionar usuarios y roles según permisos.
4. Un administrador puede cambiar el máximo de ejercicios por rutina; el frontend y backend rechazan altas que exceden el límite.
5. Reducir el límite no elimina ejercicios existentes automáticamente.
6. El usuario puede generar un PDF de su rutina diaria con nombre, fecha, ejercicios, imágenes autorizadas, series, repeticiones, peso sugerido y descansos.
7. El usuario puede compartir el archivo por WhatsApp cuando el navegador lo soporte; en caso contrario, se descarga y se informa el paso manual. No simular adjuntos.
8. El PDF sigue siendo legible cuando tiene varias páginas o faltan imágenes.
9. Editar peso/repeticiones de una serie completada actualiza solo esa serie y recalcula estadísticas.
10. Editar una sesión no altera la plantilla original de la rutina.
11. Los ejercicios importados registran fuente/licencia y no generan duplicados.
12. Las operaciones administrativas están protegidas también en backend.
13. La app supera build y chequeos TypeScript sin errores bloqueantes.

## 11. Entregables

Al finalizar, entregar:
- Aplicación funcional y código organizado.
- Proyecto independiente de Google Apps Script.
- Esquema de Google Sheets y procedimiento de inicialización.
- `README.md` con instalación, configuración, despliegue y uso.
- `.env.example` solo con nombres de variables, nunca secretos reales.
- Documentación de roles y permisos.
- Documentación de importación openGym y licencias.
- Documentación de generación PDF y limitaciones de WhatsApp.
- Pruebas/checklist de aceptación.
- Registro de decisiones técnicas.

## 12. Primera acción

Comenzá inspeccionando el proyecto actual y el archivo `agent.md`. Confirmá qué partes de Gym App ya están implementadas. Luego proponé el plan de trabajo y comenzá por la base de datos, configuración global y permisos, para que el Panel Admin, el tema visual y el límite de ejercicios tengan una fuente única de verdad. No sobrescribas el backend ni la planilla de Catálogo Social.
