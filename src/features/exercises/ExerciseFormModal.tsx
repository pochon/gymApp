import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import type { Exercise } from '../../types/domain';
import { apiCall, ApiError } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Input, Select, Textarea } from '../../components/ui/Form';
import { Modal } from '../../components/ui/Modal';
import { useToast } from '../../components/ui/Toast';
import { ExerciseImageField } from './ExerciseImageField';

const EMPTY_EXERCISE: Partial<Exercise> = {
  nombre: '',
  descripcion: '',
  grupoMuscular: '',
  musculosSecundarios: [],
  equipamiento: '',
  dificultad: 'intermedio',
  instrucciones: '',
  imagenUrl: '',
  animacionUrl: '',
  activo: true,
  fuente: 'Gym App',
  idExterno: '',
  urlOrigen: '',
  licencia: 'Contenido propio',
  atribucion: '',
};

interface ExerciseFormModalProps {
  open: boolean;
  exercise: Exercise | null;
  onClose: () => void;
  onSaved: (exercise: Exercise) => void;
}

export function ExerciseFormModal({ open, exercise, onClose, onSaved }: ExerciseFormModalProps) {
  const { notify } = useToast();
  const [draft, setDraft] = useState<Partial<Exercise>>({ ...EMPTY_EXERCISE });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(exercise ? { ...exercise } : { ...EMPTY_EXERCISE });
    setFormError(null);
  }, [open, exercise]);

  const patch = (value: Partial<Exercise>) => setDraft((current) => ({ ...current, ...value }));

  const save = async () => {
    setFormError(null);
    if (!draft.nombre?.trim() || !draft.grupoMuscular?.trim()) {
      setFormError('Nombre y grupo muscular son obligatorios.');
      return;
    }
    setSaving(true);
    try {
      const response = await apiCall<{ exercise: Exercise }>('exercises.save', { exercise: draft });
      notify(draft.id ? 'Ejercicio actualizado.' : 'Ejercicio creado.', 'success');
      onSaved(response.exercise);
      onClose();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'No se pudo guardar el ejercicio.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      title={draft.id ? 'Editar ejercicio' : 'Nuevo ejercicio'}
      onClose={onClose}
      wide
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={save} loading={saving} icon={<Save className="size-4" aria-hidden />}>
            Guardar ejercicio
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Input
          label="Nombre"
          value={draft.nombre ?? ''}
          onChange={(event) => patch({ nombre: event.target.value })}
          wrapperClassName="sm:col-span-2"
          maxLength={80}
        />
        <Input
          label="Grupo muscular"
          value={draft.grupoMuscular ?? ''}
          onChange={(event) => patch({ grupoMuscular: event.target.value })}
          placeholder="Pecho, Espalda, Piernas…"
          list="grupos-musculares"
        />
        <Input
          label="Equipamiento"
          value={draft.equipamiento ?? ''}
          onChange={(event) => patch({ equipamiento: event.target.value })}
          placeholder="Barra, Mancuernas, Máquina…"
          list="equipamientos"
        />
        <Select
          label="Dificultad"
          value={draft.dificultad ?? 'intermedio'}
          onChange={(event) => patch({ dificultad: event.target.value as Exercise['dificultad'] })}
        >
          <option value="principiante">Principiante</option>
          <option value="intermedio">Intermedio</option>
          <option value="avanzado">Avanzado</option>
        </Select>
        <Input
          label="Músculos secundarios"
          value={(draft.musculosSecundarios ?? []).join(', ')}
          onChange={(event) =>
            patch({
              musculosSecundarios: event.target.value
                .split(',')
                .map((item) => item.trim())
                .filter(Boolean),
            })
          }
          hint="Separados por coma."
        />
        <Textarea
          label="Descripción"
          value={draft.descripcion ?? ''}
          onChange={(event) => patch({ descripcion: event.target.value })}
          rows={2}
          wrapperClassName="sm:col-span-2"
          optional
        />
        <Textarea
          label="Instrucciones de ejecución"
          value={draft.instrucciones ?? ''}
          onChange={(event) => patch({ instrucciones: event.target.value })}
          rows={3}
          wrapperClassName="sm:col-span-2"
          optional
        />

        <div className="sm:col-span-2">
          <p className="mb-1.5 text-sm font-medium">Imagen representativa</p>
          <ExerciseImageField
            value={draft.imagenUrl ?? ''}
            ejercicioId={draft.id}
            onChange={(url) => patch({ imagenUrl: url })}
            disabled={saving}
          />
        </div>

        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input
            type="checkbox"
            checked={draft.activo ?? true}
            onChange={(event) => patch({ activo: event.target.checked })}
            className="size-4 accent-[var(--theme-primary)]"
          />
          Visible en la biblioteca de ejercicios
        </label>

        <details className="rounded-theme border border-line bg-surface-raised p-3 sm:col-span-2">
          <summary className="cursor-pointer text-sm font-medium">Fuente, licencia y atribución</summary>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Input label="Fuente" value={draft.fuente ?? ''} onChange={(event) => patch({ fuente: event.target.value })} optional />
            <Input label="Licencia" value={draft.licencia ?? ''} onChange={(event) => patch({ licencia: event.target.value })} optional />
            <Input label="ID externo" value={draft.idExterno ?? ''} onChange={(event) => patch({ idExterno: event.target.value })} optional />
            <Input label="URL de origen" value={draft.urlOrigen ?? ''} onChange={(event) => patch({ urlOrigen: event.target.value })} optional />
            <Input
              label="Atribución"
              value={draft.atribucion ?? ''}
              onChange={(event) => patch({ atribucion: event.target.value })}
              wrapperClassName="sm:col-span-2"
              optional
            />
          </div>
        </details>

        {formError && (
          <p className="rounded-theme border border-danger/40 bg-danger/10 px-3 py-2 text-sm sm:col-span-2" role="alert">
            {formError}
          </p>
        )}
      </div>

      <datalist id="grupos-musculares">
        {['Pecho', 'Espalda', 'Piernas', 'Hombros', 'Bíceps', 'Tríceps', 'Core', 'Glúteos', 'Cardio'].map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
      <datalist id="equipamientos">
        {['Barra', 'Mancuernas', 'Máquina', 'Polea', 'Peso corporal', 'Banda elástica', 'Kettlebell', 'Sin equipamiento'].map((item) => (
          <option key={item} value={item} />
        ))}
      </datalist>
    </Modal>
  );
}
