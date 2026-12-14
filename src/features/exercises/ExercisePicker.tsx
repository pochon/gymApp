import { useMemo, useState } from 'react';
import { Plus, Check, PlusCircle } from 'lucide-react';
import type { Exercise } from '../../types/domain';
import { Modal } from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/Form';
import { Button } from '../../components/ui/Button';
import { ExerciseThumb } from '../../components/ExerciseThumb';
import { normalizeText } from '../../utils/numbers';

interface ExercisePickerProps {
  open: boolean;
  exercises: Exercise[];
  selectedIds: string[];
  maxReached: boolean;
  onClose: () => void;
  onAdd: (exercise: Exercise) => void;
  onCreate?: () => void;
}

export function ExercisePicker({ open, exercises, selectedIds, maxReached, onClose, onAdd, onCreate }: ExercisePickerProps) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState('all');
  const [equipment, setEquipment] = useState('all');

  const groups = useMemo(() => Array.from(new Set(exercises.map((e) => e.grupoMuscular))).sort(), [exercises]);
  const equipmentList = useMemo(() => Array.from(new Set(exercises.map((e) => e.equipamiento))).sort(), [exercises]);

  const filtered = useMemo(() => {
    const q = normalizeText(query);
    return exercises
      .filter((exercise) => (group === 'all' ? true : exercise.grupoMuscular === group))
      .filter((exercise) => (equipment === 'all' ? true : exercise.equipamiento === equipment))
      .filter((exercise) => (q ? normalizeText(exercise.nombre).includes(q) : true))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [exercises, query, group, equipment]);

  return (
    <Modal open={open} title="Agregar ejercicio" onClose={onClose} wide>
      <div className="space-y-3">
        {maxReached && (
          <p className="rounded-theme border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
            Alcanzaste el máximo de ejercicios permitido para esta rutina. Eliminá uno para agregar otro.
          </p>
        )}
        <Input
          label="Buscar"
          placeholder="Nombre del ejercicio"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          wrapperClassName="[&>label]:sr-only"
        />
        {onCreate && (
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={onCreate}
            icon={<PlusCircle className="size-4" aria-hidden />}
          >
            Crear ejercicio nuevo en la biblioteca
          </Button>
        )}
        <div className="grid grid-cols-2 gap-2">
          <Select label="Grupo" value={group} onChange={(event) => setGroup(event.target.value)}>
            <option value="all">Todos</option>
            {groups.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
          <Select label="Equipamiento" value={equipment} onChange={(event) => setEquipment(event.target.value)}>
            <option value="all">Todos</option>
            {equipmentList.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </Select>
        </div>

        <ul className="divide-y divide-line">
          {filtered.map((exercise) => {
            const selected = selectedIds.includes(exercise.id);
            return (
              <li key={exercise.id}>
                <button
                  type="button"
                  disabled={selected || maxReached}
                  onClick={() => onAdd(exercise)}
                  className="flex w-full items-center gap-3 py-2.5 text-left disabled:opacity-60"
                >
                  <ExerciseThumb exercise={exercise} className="size-11" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{exercise.nombre}</span>
                    <span className="block truncate text-xs text-muted">
                      {exercise.grupoMuscular} · {exercise.equipamiento}
                    </span>
                  </span>
                  {selected ? (
                    <Check className="size-5 text-success" aria-label="Ya agregado" />
                  ) : (
                    <Plus className="size-5 text-primary" aria-hidden />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        {filtered.length === 0 && <p className="py-6 text-center text-sm text-muted">No hay ejercicios que coincidan con el filtro.</p>}
      </div>
    </Modal>
  );
}
