import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import { apiCall, ApiError } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Form';
import { compressImageFile, normalizeImageUrl } from '../../utils/image';

interface ExerciseImageFieldProps {
  value: string;
  ejercicioId?: string;
  onChange: (url: string) => void;
  disabled?: boolean;
}

export function ExerciseImageField({ value, ejercicioId, onChange, disabled }: ExerciseImageFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);

  const previewUrl = normalizeImageUrl(value);
  useEffect(() => {
    setPreviewFailed(false);
  }, [previewUrl]);

  const pick = () => inputRef.current?.click();

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const compressed = await compressImageFile(file);
      const result = await apiCall<{ url: string }>('files.upload', {
        base64: compressed.base64,
        mimeType: compressed.mimeType,
        fileName: compressed.fileName,
        target: 'exercise',
        ejercicioId: ejercicioId ?? '',
      });
      setPreviewFailed(false);
      onChange(result.url);
    } catch (err) {
      setError(err instanceof ApiError || err instanceof Error ? err.message : 'No se pudo subir la imagen.');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-3 rounded-theme border border-line bg-surface-raised p-2.5">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-theme border border-line bg-input">
          {value && !previewFailed ? (
            <img
              src={previewUrl}
              alt="Imagen representativa del ejercicio"
              referrerPolicy="no-referrer"
              className="size-full object-cover"
              onError={() => setPreviewFailed(true)}
            />
          ) : (
            <ImagePlus className="size-7 text-muted" aria-hidden />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-xs text-muted">
            Foto o imagen representativa. Se guarda en Drive (o local en modo demo).
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              type="button"
              onClick={pick}
              loading={uploading}
              icon={<Upload className="size-4" aria-hidden />}
              disabled={disabled}
            >
              {value ? 'Cambiar imagen' : 'Subir imagen'}
            </Button>
            {value && (
              <Button
                size="sm"
                variant="ghost"
                type="button"
                onClick={() => {
                  onChange('');
                  setPreviewFailed(false);
                }}
                disabled={disabled}
                icon={<Trash2 className="size-4" aria-hidden />}
                className="text-danger"
              >
                Quitar
              </Button>
            )}
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            aria-label="Subir imagen del ejercicio"
            onChange={(event) => void upload(event.target.files?.[0])}
          />
        </div>
      </div>
      <Input
        label="O pegá la URL de una imagen autorizada"
        type="url"
        value={value.startsWith('data:') ? '' : value}
        placeholder="https://…"
        onChange={(event) => {
          setPreviewFailed(false);
          onChange(event.target.value.trim());
        }}
        hint="Podés subir un archivo o usar una URL con licencia/autorización."
        optional
      />
      {error && (
        <p className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
