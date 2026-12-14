import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Save, SlidersHorizontal } from 'lucide-react';
import type { AppConfig, Routine } from '../../types/domain';
import { apiCall, ApiError } from '../../api/client';
import { useConfig } from '../../contexts/ConfigContext';
import { useLoader } from '../../hooks/useLoader';
import { useToast } from '../../components/ui/Toast';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Input, Select } from '../../components/ui/Form';
import { Spinner } from '../../components/ui/Feedback';

export function TrainingSection() {
  const { config, saveConfig } = useConfig();
  const { notify } = useToast();
  const [draft, setDraft] = useState<AppConfig>(config);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data, loading } = useLoader<{ routines: Routine[] }>(() => apiCall<{ routines: Routine[] }>('routines.all'));

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const max = Number(draft['training.maxExercisesPerRoutine']);
  const affected = useMemo(
    () => (data?.routines ?? []).filter((routine) => routine.ejercicios.length > max),
    [data, max],
  );

  const save = async () => {
    if (!Number.isInteger(max) || max < 1 || max > 50) {
      setError('El máximo debe ser un número entero entre 1 y 50.');
      return;
    }
    const rest = Number(draft['training.defaultRestSeconds']);
    if (!Number.isFinite(rest) || rest < 0 || rest > 3600) {
      setError('El descanso debe estar entre 0 y 3600 segundos.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveConfig({ ...config, ...draft });
      notify('Parámetros de entrenamiento guardados.', 'success');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron guardar los parámetros.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="space-y-3">
      <CardHeader
        title="Parámetros de entrenamiento"
        subtitle="Se validan en frontend y backend. No se codifican límites fijos en los componentes."
        icon={<SlidersHorizontal className="size-5" aria-hidden />}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Input
          label="Máximo de ejercicios por rutina"
          type="number"
          min={1}
          max={50}
          value={String(draft['training.maxExercisesPerRoutine'])}
          onChange={(e) => setDraft((current) => ({ ...current, 'training.maxExercisesPerRoutine': Number(e.target.value) }))}
          hint="Entre 1 y 50."
        />
        <Input
          label="Descanso predeterminado (segundos)"
          type="number"
          min={0}
          max={3600}
          step={15}
          value={String(draft['training.defaultRestSeconds'])}
          onChange={(e) => setDraft((current) => ({ ...current, 'training.defaultRestSeconds': Number(e.target.value) }))}
        />
        <Select
          label="Unidad de peso"
          value={String(draft['training.weightUnit'])}
          onChange={(e) => setDraft((current) => ({ ...current, 'training.weightUnit': e.target.value as 'kg' | 'lb' }))}
        >
          <option value="kg">Kilogramos (kg)</option>
          <option value="lb">Libras (lb)</option>
        </Select>
      </div>

      {loading && <Spinner label="Revisando rutinas existentes…" />}
      {affected.length > 0 && (
        <div className="rounded-theme border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-300">
          <p className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="size-4" aria-hidden /> {affected.length} rutina{affected.length === 1 ? '' : 's'} supera{affected.length === 1 ? '' : 'n'} el nuevo límite
          </p>
          <ul className="mt-1 list-inside list-disc text-xs">
            {affected.slice(0, 5).map((routine) => (
              <li key={routine.id}>
                {routine.nombre}: {routine.ejercicios.length} ejercicios
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs">
            No se eliminará ningún ejercicio automáticamente. El nuevo límite se aplicará a futuras altas y modificaciones; las rutinas existentes podrán conservar sus ejercicios actuales.
          </p>
        </div>
      )}

      {error && <p className="text-sm text-danger" role="alert">{error}</p>}
      <Button onClick={save} loading={saving} icon={<Save className="size-4" aria-hidden />}>Guardar parámetros</Button>
    </Card>
  );
}
