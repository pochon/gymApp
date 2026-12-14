import { useMemo, useState } from 'react';
import { Download, FileText, MessageCircle, Share2 } from 'lucide-react';
import type { Exercise, Routine } from '../../types/domain';
import { useAuth } from '../../contexts/AuthContext';
import { useConfig } from '../../contexts/ConfigContext';
import { useToast } from '../../components/ui/Toast';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { ExerciseThumb } from '../../components/ExerciseThumb';
import { exercisesForRoutine } from '../workout/workoutUtils';
import { todayKey } from '../../utils/date';
import { formatWeight } from '../../utils/numbers';

interface RoutinePdfModalProps {
  open: boolean;
  onClose: () => void;
  routine: Routine | null;
  exercises: Exercise[];
  dateKey?: string;
}

export function RoutinePdfModal({ open, onClose, routine, exercises, dateKey = todayKey() }: RoutinePdfModalProps) {
  const { user } = useAuth();
  const { config } = useConfig();
  const { notify } = useToast();
  const [busy, setBusy] = useState<'download' | 'share' | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);

  const ordered = useMemo(() => (routine ? exercisesForRoutine(routine) : []), [routine]);
  const map = useMemo(() => new Map(exercises.map((exercise) => [exercise.id, exercise])), [exercises]);
  const unit = config['training.weightUnit'];

  if (!routine || !user) return null;

  const generate = async () => {
    const { generateRoutinePdf } = await import('./routinePdf');
    return generateRoutinePdf({ routine, exercises, user, config, dateKey });
  };

  const download = async () => {
    setBusy('download');
    try {
      const { downloadPdf } = await import('./routinePdf');
      const { blob, fileName } = await generate();
      downloadPdf(blob, fileName);
      notify('PDF descargado.', 'success');
    } catch {
      notify('No se pudo generar el PDF. Revisá las imágenes o intentá nuevamente.', 'error');
    } finally {
      setBusy(null);
    }
  };

  const share = async () => {
    setBusy('share');
    setFallbackNotice(null);
    try {
      const { sharePdf } = await import('./routinePdf');
      const { blob, fileName } = await generate();
      const phone = user.whatsapp || config['app.whatsapp'];
      const result = await sharePdf(blob, fileName, { phone, routineName: routine.nombre, dateKey });
      if (result.result === 'shared') {
        notify('PDF compartido.', 'success');
      } else if (result.result === 'downloaded') {
        const message = phone
          ? 'PDF descargado. Abrimos WhatsApp con el mensaje preparado: tenés que adjuntar el archivo manualmente.'
          : 'PDF descargado. Abrimos WhatsApp sin número destino: elegí el contacto y adjuntá el archivo manualmente.';
        setFallbackNotice(message);
        notify('El PDF quedó descargado para adjuntar manualmente.', 'info');
      }
    } catch {
      notify('No se pudo preparar el PDF para compartir.', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      open={open}
      title="Vista previa de la rutina"
      onClose={onClose}
      wide
      footer={
        <div className="flex flex-col gap-2">
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={download} loading={busy === 'download'} icon={<Download className="size-4" aria-hidden />}>
              Descargar PDF
            </Button>
            <Button className="flex-1" onClick={share} loading={busy === 'share'} icon={<MessageCircle className="size-4" aria-hidden />}>
              Compartir
            </Button>
          </div>
          <p className="text-[11px] text-muted">
            Si el navegador no permite adjuntar archivos, el PDF se descarga y se abre WhatsApp para adjuntarlo manualmente. No se envía nada sin tu acción.
          </p>
        </div>
      }
    >
      <div className="space-y-3">
        <div className="overflow-hidden rounded-theme border border-line">
          <div className="bg-primary px-4 py-3 text-primary-contrast">
            <p className="text-sm font-bold">{config['app.gymName'] || config['app.name']}</p>
            <p className="text-[11px] opacity-80">{config['app.name']} · Rutina del día</p>
          </div>
          <div className="bg-white p-4 text-[#14171c]">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-base font-bold">{routine.nombre}</h3>
                <p className="text-xs text-[#5b6470]">
                  {user.nombreVisible || `${user.nombre} ${user.apellido}`} · {dateKey}
                </p>
              </div>
              <FileText className="size-5 text-[#5b6470]" aria-hidden />
            </div>
            {routine.objetivo && <p className="mt-1 text-xs text-[#5b6470]">Objetivo: {routine.objetivo}</p>}
            <ul className="mt-3 space-y-2">
              {ordered.map((re, index) => {
                const exercise = map.get(re.ejercicioId);
                return (
                  <li key={re.id} className="flex items-center gap-2 border-b border-[#eef1f4] pb-2 last:border-0">
                    {exercise && <ExerciseThumb exercise={exercise} className="size-10" rounded="rounded" />}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{index + 1}. {exercise?.nombre ?? 'Ejercicio'}</p>
                      <p className="text-[11px] text-[#5b6470]">
                        {re.series} × {re.repeticiones}
                        {re.peso !== null ? ` · ${formatWeight(re.peso, unit)}` : ''}
                        {re.descansoSegundos > 0 ? ` · descanso ${re.descansoSegundos}s` : ''}
                      </p>
                      {re.notas && <p className="truncate text-[10px] italic text-[#5b6470]">Notas: {re.notas}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
            {config['pdf.footerText'] && <p className="mt-3 border-t border-[#eef1f4] pt-2 text-[9px] text-[#5b6470]">{config['pdf.footerText']}</p>}
          </div>
        </div>

        {fallbackNotice && (
          <p className="rounded-theme border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300" role="status">
            {fallbackNotice}
          </p>
        )}

        <p className="flex items-start gap-1.5 text-[11px] text-muted">
          <Share2 className="mt-0.5 size-3.5 shrink-0" aria-hidden />
          El PDF se genera en tu dispositivo con jsPDF. No se envían datos a servicios externos. Las imágenes solo se incluyen si tienen una URL autorizada y permiten CORS; si fallan, se muestra un placeholder.
        </p>
      </div>
    </Modal>
  );
}
