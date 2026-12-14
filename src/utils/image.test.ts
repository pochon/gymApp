import { describe, expect, it } from 'vitest';
import { normalizeImageUrl } from './image';

describe('normalizeImageUrl', () => {
  it('convierte enlaces de Drive a una URL apta para <img>', () => {
    expect(normalizeImageUrl('https://drive.google.com/file/d/abc123/view?usp=sharing')).toBe(
      'https://lh3.googleusercontent.com/d/abc123=w1200',
    );
    expect(normalizeImageUrl('https://drive.google.com/uc?export=view&id=abc123')).toBe(
      'https://lh3.googleusercontent.com/d/abc123=w1200',
    );
    expect(normalizeImageUrl('https://drive.google.com/open?id=abc123')).toBe(
      'https://lh3.googleusercontent.com/d/abc123=w1200',
    );
  });

  it('deja intactas las URLs normales y vacías', () => {
    expect(normalizeImageUrl('https://example.com/foto.jpg')).toBe('https://example.com/foto.jpg');
    expect(normalizeImageUrl('')).toBe('');
    expect(normalizeImageUrl('  https://example.com/foto.jpg  ')).toBe('https://example.com/foto.jpg');
  });
});
