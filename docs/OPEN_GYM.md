# Importación openGym y licencias

## Qué es openGym

[openGym](https://github.com/DuarteSantos8/openGym) es un proyecto abierto de ejercicios.
Gym App **no** está acoplada a él: la importación es una herramienta administrativa opcional
que carga un JSON con ejercicios y guarda trazabilidad de la fuente.

> **Decisión:** no se reutiliza el backend ni la planilla del Catálogo Social. Gym App tiene su
> propio backend de Apps Script y su propia hoja de ejercicios. openGym solo aporta datos que el
> administrador decide importar.

## Licencia: AGPL-3.0

openGym declara licencia **AGPL-3.0**. Antes de importar cualquier recurso:

1. Revisá el archivo `LICENSE` del repositorio en la versión/fecha que uses.
2. Verificá la licencia **de cada recurso multimedia** (imágenes, animaciones, videos). La licencia
   del código no garantiza automáticamente la de los medios.
3. Conservá la atribución exigida por la licencia en los campos `atribucion`, `urlOrigen` y
   `licencia` de cada ejercicio importado.
4. Si distribuís una versión modificada del material AGPL, evaluá las obligaciones de la licencia
   con asesoría legal. Gym App no incluye ni redistribuye el código de openGym.

## Cómo importar

1. Ingresá como **administrador** → Panel Admin → **Catálogo**.
2. Abrí la sección de importación.
3. Pegá un JSON con un array de ejercicios. Ejemplo mínimo:

```json
[
  {
    "idExterno": "opengym-001",
    "nombre": "Sentadilla goblet",
    "grupoMuscular": "Piernas",
    "equipamiento": "Mancuerna",
    "dificultad": "principiante",
    "instrucciones": "Sostené la mancuerna al pecho y bajá controlado."
  }
]
```

4. Completá/confirmá los metadatos de fuente. Por defecto la UI propone:
   - `fuente`: `openGym`
   - `licencia`: `AGPL-3.0 (verificar recursos)`
   - `urlOrigen`: `https://github.com/DuarteSantos8/openGym`
   - `atribucion`: `openGym / DuarteSantos8`
5. Confirmá la importación. El backend valida y devuelve un resumen: importados, omitidos y errores.

Campos aceptados: `idExterno`, `nombre`, `grupoMuscular`, `equipamiento`, `dificultad`,
`instrucciones`, `imagenUrl`, `animacionUrl`, `activo` y los metadatos de fuente.

## Deduplicación

- La clave de dedupe es `idExterno` **dentro de la fuente** (`fuente` + `idExterno`).
- Si el ejercicio ya existe, se omite y se cuenta en `omitidos`; no se sobrescribe.
- Sin `idExterno`, se usa el nombre normalizado como respaldo para evitar duplicados evidentes.
- La importación es idempotente: repetir el mismo JSON no crea copias.

## Historial de importaciones

Cada importación registra una fila en el historial de catálogo (hoja `catalogo_importaciones`):

- fecha/hora, usuario que importó, fuente, licencia, URL de origen, atribución;
- cantidad importada, omitida y errores.

Ese historial es visible desde el Panel Admin → Catálogo y queda también en auditoría.

## Medios: no hay descarga automática

- Gym App **no** descarga imágenes ni animaciones de openGym automáticamente.
- Si el JSON trae `imagenUrl`/`animacionUrl`, solo se guarda la URL. La descarga/parseo de medios
  queda a cargo del administrador, que debe confirmar la licencia del recurso.
- El PDF usa esas URLs como imágenes opcionales; si fallan por CORS o formato, se dibuja un
  placeholder (ver `docs/PDF_WHATSAPP.md`).

## Checklist antes de importar

- [ ] Revisé la licencia del repositorio openGym en la versión usada.
- [ ] Verifiqué la licencia de cada imagen/animación que voy a usar.
- [ ] Completé `fuente`, `licencia`, `urlOrigen` y `atribucion`.
- [ ] El JSON tiene `nombre` y, preferentemente, `idExterno` estable.
- [ ] Revisé el resumen de importación (importados/omitidos/errores).
