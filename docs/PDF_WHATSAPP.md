# PDF de rutina y compartir por WhatsApp

## Objetivo

Generar un PDF de la rutina **diaria** con:

- nombre del alumno y fecha;
- nombre de la rutina y del gimnasio;
- ejercicios con series, repeticiones, peso sugerido y descanso;
- notas del ejercicio/rutina;
- imágenes autorizadas (opcionales) y logo del gimnasio (opcional);
- branding del tema (colores configurables) y pie de página.

## Implementación

- Librería: **jsPDF**, ejecutada enteramente en el cliente.
- Se importa de forma **dinámica** (`await import(...)`) para no cargar el chunk de PDF en la
  pantalla inicial. El bundle principal queda liviano; el chunk de PDF se descarga solo al usarlo.
- Entradas: rutina, ejercicios, usuario, configuración y fecha. Ver
  `src/features/pdf/routinePdf.ts`.
- Salida: `Blob` `application/pdf` + nombre de archivo saneado.

### Diseño del documento

- A4, márgenes de 14 mm, pie de página fijo.
- Encabezado con nombre del gimnasio, título de rutina, alumno y fecha larga.
- Tabla de ejercicios: nombre, series × reps, peso, descanso y notas.
- Salto de página automático cuando el contenido supera el área útil; el pie se repite.
- Colores derivados del tema activo (se mezclan para fondos y se elige texto legible por contraste).

## Imágenes y fallback

`loadImage` intenta cargar cada imagen con:

1. `data:` URLs → decodificación directa.
2. `http(s)` → `fetch` con `mode: 'cors'`, `credentials: 'omit'` y timeout de 6 s.
3. Validación de tipo `image/png` o `image/jpeg`.

Si falla por **CORS, red, timeout o formato no soportado**:

- no se cancela la generación del PDF;
- se dibuja un **placeholder** con el nombre del ejercicio / inicial del gimnasio;
- el documento sigue siendo legible.

> Nota: para que las imágenes se incrusten, el origen debe permitir CORS. Las imágenes alojadas en
> Google Drive suelen requerir URL directa/publicada o un proxy; si no, se usa el placeholder.

## Compartir por WhatsApp

El botón de compartir intenta, en este orden:

1. **Web Share API nivel 2** (`navigator.canShare({ files: [...] })`): comparte el PDF adjunto
   directamente al selector del sistema, donde el usuario elige WhatsApp.
2. **Descarga + WhatsApp Web/App**: descarga el PDF y abre `https://wa.me/?text=...` con un mensaje
   que explica adjuntar manualmente el archivo descargado.

Reglas de honestidad:

- **No se simula** un adjunto. Si el navegador no soporta compartir archivos, se informa
  claramente que hay que adjuntar el PDF descargado a mano.
- La apertura de WhatsApp en el fallback se hace con un click programático sobre un `<a>`, no con
  `window.open`, para sobrevivir al bloqueo de popups tras operaciones asíncronas.
- En escritorio sin Web Share, el flujo es descarga + WhatsApp Web.

## Dónde se usa

- **Inicio**: PDF de la rutina de hoy.
- **Entrenar**: PDF de la rutina en curso/seleccionada.
- **Editor de rutina**: PDF de vista previa.
- Modal de vista previa (`RoutinePdfModal`) con opción de descargar o compartir.

## Limitaciones conocidas

- El aspecto exacto del PDF depende de las fuentes estándar de jsPDF (sin fuentes embebidas
  personalizadas).
- Las imágenes remotas sin CORS se muestran como placeholder.
- Web Share con archivos no está disponible en todos los navegadores de escritorio; el fallback es
  el comportamiento esperado, no un error.
- El PDF se genera en el dispositivo; no se sube a ningún servidor.

## Pruebas

- `src/features/pdf/routinePdf.test.ts`: cubre generación, saneado de nombre y contenido básico.
- Verificación manual: generar PDF con y sin imágenes, con muchas filas (varias páginas) y compartir
  en móvil/escritorio.
