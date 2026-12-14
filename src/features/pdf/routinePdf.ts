import { jsPDF } from 'jspdf';
import type { AppConfig, Exercise, Routine, User } from '../../types/domain';
import { formatDateLong } from '../../utils/date';
import { sanitizeFileName, formatWeight } from '../../utils/numbers';
import { mixHex, readableTextColor } from '../../utils/theme';
import { normalizeImageUrl } from '../../utils/image';
import { exercisesForRoutine } from '../workout/workoutUtils';

const PAGE_WIDTH = 210;
const MARGIN = 14;
const FOOTER_Y = 283;
const CONTENT_BOTTOM = 276;

interface ImageAsset {
  dataUrl: string;
  format: 'PNG' | 'JPEG';
  width: number;
  height: number;
}

async function loadImage(url: string, timeoutMs = 6000): Promise<ImageAsset | null> {
  if (!url) return null;
  try {
    if (url.startsWith('data:image/')) {
      return await decodeDataUrl(url);
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch(url, { mode: 'cors', signal: controller.signal, credentials: 'omit' });
    clearTimeout(timeout);
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!/^image\/(png|jpe?g)$/i.test(blob.type)) return null;
    const dataUrl = await blobToDataUrl(blob);
    return await decodeDataUrl(dataUrl);
  } catch {
    // CORS, red o formato no soportado: se usa placeholder, nunca se cancela el PDF.
    return null;
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function decodeDataUrl(dataUrl: string): Promise<ImageAsset | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => {
      const format = dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG';
      resolve({ dataUrl, format, width: image.naturalWidth || 1, height: image.naturalHeight || 1 });
    };
    image.onerror = () => resolve(null);
    image.src = dataUrl;
  });
}

function drawContainedImage(doc: jsPDF, asset: ImageAsset, x: number, y: number, maxW: number, maxH: number): void {
  const ratio = Math.min(maxW / asset.width, maxH / asset.height);
  const w = asset.width * ratio;
  const h = asset.height * ratio;
  const offsetX = x + (maxW - w) / 2;
  const offsetY = y + (maxH - h) / 2;
  doc.addImage(asset.dataUrl, asset.format, offsetX, offsetY, w, h);
}

export interface RoutinePdfInput {
  routine: Routine;
  exercises: Exercise[];
  user: User;
  config: AppConfig;
  dateKey: string;
}

export interface RoutinePdfOutput {
  blob: Blob;
  fileName: string;
}

export async function generateRoutinePdf(input: RoutinePdfInput): Promise<RoutinePdfOutput> {
  const { routine, exercises, user, config, dateKey } = input;
  const ordered = exercisesForRoutine(routine);
  const exerciseMap = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const primary = config['theme.primaryButton'];
  const headerText = readableTextColor(primary);
  const cardFill = mixHex('#ffffff', primary, 0.07);
  const borderColor = mixHex('#ffffff', config['theme.border'], 0.75);
  const unit = config['training.weightUnit'];
  const safePrimary = primary;
  const darkText = '#14171c';
  const mutedText = '#5b6470';

  const assets = await Promise.all(
    ordered.map(async (re) => {
      const exercise = exerciseMap.get(re.ejercicioId);
      return exercise?.imagenUrl ? await loadImage(normalizeImageUrl(exercise.imagenUrl)) : null;
    }),
  );

  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const userName = user.nombreVisible || `${user.nombre} ${user.apellido}`.trim();

  const drawHeader = () => {
    doc.setFillColor(safePrimary);
    doc.rect(0, 0, PAGE_WIDTH, 30, 'F');
    doc.setTextColor(headerText);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(18);
    doc.text(config['app.gymName'] || config['app.name'], MARGIN, 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.text(`${config['app.name']} · Rutina del día`, MARGIN, 20);
    doc.setFontSize(9);
    doc.text(formatDateLong(dateKey), PAGE_WIDTH - MARGIN, 20, { align: 'right' });
  };

  const drawPageFooter = (page: number, total: number) => {
    doc.setDrawColor(borderColor);
    doc.setLineWidth(0.2);
    doc.line(MARGIN, FOOTER_Y - 3, PAGE_WIDTH - MARGIN, FOOTER_Y - 3);
    doc.setTextColor(mutedText);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    const footer = doc.splitTextToSize(config['pdf.footerText'] || '', 150);
    doc.text(footer.slice(0, 2), MARGIN, FOOTER_Y);
    doc.text(`Página ${page} de ${total}`, PAGE_WIDTH - MARGIN, FOOTER_Y, { align: 'right' });
  };

  drawHeader();

  let y = 38;
  doc.setTextColor(darkText);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  const titleLines = doc.splitTextToSize(routine.nombre, PAGE_WIDTH - MARGIN * 2);
  doc.text(titleLines, MARGIN, y);
  y += titleLines.length * 7;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(mutedText);
  const subtitle = [
    `Alumno: ${userName}`,
    routine.objetivo ? `Objetivo: ${routine.objetivo}` : '',
    `${ordered.length} ejercicios`,
  ]
    .filter(Boolean)
    .join('  ·  ');
  doc.text(subtitle, MARGIN, y);
  y += 5;
  if (routine.descripcion) {
    const descriptionLines = doc.splitTextToSize(routine.descripcion, PAGE_WIDTH - MARGIN * 2);
    doc.text(descriptionLines, MARGIN, y);
    y += descriptionLines.length * 4.2;
  }
  y += 4;

  ordered.forEach((re, index) => {
    const exercise = exerciseMap.get(re.ejercicioId);
    const nombre = exercise?.nombre ?? 'Ejercicio';
    const grupo = exercise ? `${exercise.grupoMuscular} · ${exercise.equipamiento}` : '';
    const imageWidth = 32;
    const textX = MARGIN + imageWidth + 8;
    const textWidth = PAGE_WIDTH - MARGIN * 2 - imageWidth - 12;

    const titleLines = doc.splitTextToSize(`${index + 1}. ${nombre}`, textWidth);
    const meta = [
      grupo,
      re.descansoSegundos > 0 ? `Descanso ${re.descansoSegundos}s` : '',
    ]
      .filter(Boolean)
      .join('  ·  ');
    const setLine = `${re.series} series × ${re.repeticiones} reps${
      re.peso !== null ? ` · Peso sugerido: ${formatWeight(re.peso, unit)}` : ''
    }`;
    const notesLines = re.notas ? doc.splitTextToSize(`Notas: ${re.notas}`, textWidth) : [];
    const textHeight =
      titleLines.length * 4.8 + 4 + 4.5 + (notesLines.length ? notesLines.length * 4 + 1.5 : 0);
    const blockHeight = Math.max(39, textHeight + 8);

    if (y + blockHeight > CONTENT_BOTTOM) {
      doc.addPage();
      drawHeader();
      y = 38;
      doc.setTextColor(darkText);
    }

    doc.setFillColor(cardFill);
    doc.setDrawColor(borderColor);
    doc.setLineWidth(0.2);
    doc.roundedRect(MARGIN, y, PAGE_WIDTH - MARGIN * 2, blockHeight, 2, 2, 'FD');
    doc.setFillColor(safePrimary);
    doc.roundedRect(MARGIN, y, 1.6, blockHeight, 0.8, 0.8, 'F');

    const imageY = y + 4;
    const asset = assets[index];
    if (asset) {
      try {
        drawContainedImage(doc, asset, MARGIN + 4, imageY, imageWidth, imageWidth);
      } catch {
        asset.dataUrl = '';
      }
    }
    if (!asset || !asset.dataUrl) {
      doc.setFillColor('#eef1f4');
      doc.roundedRect(MARGIN + 4, imageY, imageWidth, imageWidth, 1.5, 1.5, 'F');
      doc.setTextColor(mutedText);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.text('Sin imagen', MARGIN + 4 + imageWidth / 2, imageY + imageWidth / 2 + 1, { align: 'center' });
    }

    let textY = y + 7;
    doc.setTextColor(darkText);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(titleLines, textX, textY);
    textY += titleLines.length * 4.8;

    if (meta) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(mutedText);
      doc.text(meta, textX, textY);
      textY += 4.5;
    }

    doc.setTextColor(darkText);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.text(setLine, textX, textY);
    textY += 4.5;

    if (notesLines.length) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(7.8);
      doc.setTextColor(mutedText);
      doc.text(notesLines, textX, textY);
    }

    y += blockHeight + 3;
  });

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    drawPageFooter(page, pageCount);
  }

  const blob = doc.output('blob');
  const fileName = sanitizeFileName(`rutina-${dateKey}-${user.nombre}-${user.apellido}`) + '.pdf';
  return { blob, fileName };
}

export type ShareResult = 'shared' | 'downloaded' | 'cancelled' | 'error';

export function buildWhatsAppMessage(routineName: string, dateKey: string, mode: 'shared' | 'fallback'): string {
  const date = formatDateLong(dateKey);
  if (mode === 'shared') {
    return `Hola, te comparto mi rutina "${routineName}" del ${date}. Adjunto el PDF.`;
  }
  return `Hola, te comparto mi rutina "${routineName}" del ${date}. El PDF se descargó en mi dispositivo; lo adjunto a continuación.`;
}

export function whatsappUrl(phone: string, message: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  const base = digits ? `https://wa.me/${digits}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function downloadPdf(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export async function sharePdf(
  blob: Blob,
  fileName: string,
  options: { phone: string; routineName: string; dateKey: string },
): Promise<{ result: ShareResult; method: 'share' | 'download' }> {
  const nav = navigator as Navigator & {
    canShare?: (data?: { files?: File[] }) => boolean;
    share?: (data: { files?: File[]; title?: string; text?: string }) => Promise<void>;
  };

  if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && typeof File === 'function') {
    try {
      const file = new File([blob], fileName, { type: 'application/pdf' });
      if (nav.canShare({ files: [file] })) {
        try {
          await nav.share({
            files: [file],
            title: 'Rutina del día',
            text: `Rutina "${options.routineName}"`,
          });
          return { result: 'shared', method: 'share' };
        } catch (error) {
          if (error instanceof DOMException && error.name === 'AbortError') {
            return { result: 'cancelled', method: 'share' };
          }
          // Si falla el share con archivo, se usa el fallback honesto.
        }
      }
    } catch {
      // File no disponible: se continúa con la descarga.
    }
  }

  downloadPdf(blob, fileName);
  const message = buildWhatsAppMessage(options.routineName, options.dateKey, 'fallback');
  // Enlace programático: más confiable que window.open tras una operación async.
  const anchor = document.createElement('a');
  anchor.href = whatsappUrl(options.phone, message);
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  return { result: 'downloaded', method: 'download' };
}
