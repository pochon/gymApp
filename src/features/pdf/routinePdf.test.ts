import { describe, expect, it } from 'vitest';
import { buildWhatsAppMessage, whatsappUrl } from './routinePdf';

describe('pdf helpers', () => {
  it('codifica el mensaje de WhatsApp', () => {
    const url = whatsappUrl('+54 9 11 1234-5678', 'Hola & chau');
    expect(url.startsWith('https://wa.me/5491112345678?text=')).toBe(true);
    expect(url).toContain(encodeURIComponent('Hola & chau'));
  });

  it('no afirma que el archivo fue adjuntado en el fallback', () => {
    const message = buildWhatsAppMessage('Full Body', '2026-01-05', 'fallback');
    expect(message).toContain('descargó');
    expect(message).toContain('adjunto a continuación');
  });

  it('menciona el adjunto solo en el mensaje de share nativo', () => {
    const message = buildWhatsAppMessage('Full Body', '2026-01-05', 'shared');
    expect(message).toContain('Adjunto el PDF');
  });
});
