export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_IMAGE_INPUT_BYTES = 6 * 1024 * 1024;

/**
 * Normaliza enlaces de Google Drive a una URL que se puede usar directamente en <img>.
 * Los enlaces `uc?export=view` suelen fallar o redirigir a una página de aviso.
 */
export function normalizeImageUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return '';
  const patterns = [
    /drive\.google\.com\/file\/d\/([^/?#]+)/,
    /drive\.google\.com\/(?:uc|open|thumbnail)\?(?:[^#]*?&)?id=([^&#]+)/,
    /lh3\.googleusercontent\.com\/d\/([^=/?#]+)/,
  ];
  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return `https://lh3.googleusercontent.com/d/${match[1]}=w1200`;
  }
  return trimmed;
}

export interface CompressedImage {
  dataUrl: string;
  base64: string;
  mimeType: string;
  fileName: string;
}

export function isAllowedImageType(type: string): boolean {
  return (ALLOWED_IMAGE_TYPES as readonly string[]).includes(type);
}

/**
 * Redimensiona y comprime una imagen en el cliente antes de enviarla al backend.
 * Mantiene el PDF liviano y evita superar el límite de tamaño de Apps Script.
 */
export async function compressImageFile(file: File, maxDimension = 960, quality = 0.8): Promise<CompressedImage> {
  if (!isAllowedImageType(file.type)) {
    throw new Error('Formato no permitido. Usá JPG, PNG o WebP.');
  }
  if (file.size > MAX_IMAGE_INPUT_BYTES) {
    throw new Error('La imagen supera los 6 MB. Elegí una más liviana.');
  }

  const source = await readFileAsDataUrl(file);
  const image = await loadImage(source);
  const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
  const width = Math.max(1, Math.round((image.naturalWidth || 1) * scale));
  const height = Math.max(1, Math.round((image.naturalHeight || 1) * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No se pudo procesar la imagen en este navegador.');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, width, height);
  context.drawImage(image, 0, 0, width, height);

  // Siempre JPEG: evita que un PNG pesado agote localStorage en modo demo.
  const mimeType = 'image/jpeg';
  const dataUrl = canvas.toDataURL(mimeType, quality);
  const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  return {
    dataUrl,
    base64,
    mimeType,
    fileName: `${file.name.replace(/\.[^.]+$/, '') || 'ejercicio'}.jpg`,
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('La imagen no se pudo interpretar.'));
    image.src = src;
  });
}
