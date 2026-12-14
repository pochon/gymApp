import { useEffect, useState } from 'react';
import { Dumbbell, ImageOff } from 'lucide-react';
import type { Exercise } from '../types/domain';
import { normalizeImageUrl } from '../utils/image';

const GROUP_TONES: Record<string, string> = {
  Pecho: 'from-sky-500/30 to-sky-700/10',
  Espalda: 'from-violet-500/30 to-violet-700/10',
  Piernas: 'from-emerald-500/30 to-emerald-700/10',
  Hombros: 'from-amber-500/30 to-amber-700/10',
  Bíceps: 'from-rose-500/30 to-rose-700/10',
  Tríceps: 'from-orange-500/30 to-orange-700/10',
  Core: 'from-teal-500/30 to-teal-700/10',
};

export function ExerciseThumb({
  exercise,
  className = 'size-14',
  rounded = 'rounded-theme',
}: {
  exercise: Pick<Exercise, 'nombre' | 'grupoMuscular' | 'imagenUrl'>;
  className?: string;
  rounded?: string;
}) {
  const [failed, setFailed] = useState(false);
  const tone = GROUP_TONES[exercise.grupoMuscular] ?? 'from-slate-500/30 to-slate-700/10';
  const imageUrl = normalizeImageUrl(exercise.imagenUrl);
  const showImage = Boolean(imageUrl) && !failed;

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  return (
    <div className={`relative flex shrink-0 items-center justify-center overflow-hidden bg-gradient-to-br ${tone} ${rounded} ${className}`}>
      {showImage ? (
        <img
          src={imageUrl}
          alt={exercise.nombre}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="size-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : exercise.imagenUrl ? (
        <ImageOff className="size-1/3 text-danger/80" aria-label="No se pudo cargar la imagen" />
      ) : (
        <Dumbbell className="size-1/3 text-fg/70" aria-label="Sin imagen cargada" />
      )}
    </div>
  );
}
