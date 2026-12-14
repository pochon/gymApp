import { useMemo, useState } from 'react';
import { BookOpen, Download, FileUp, Pencil, Plus, Search } from 'lucide-react';
import type { CatalogImportResult, Exercise } from '../../types/domain';
import { apiCall, ApiError } from '../../api/client';
import type { CatalogHistoryResponse, CatalogImportPayload, CatalogImportResponse, ExercisesResponse } from '../../api/types';
import { useLoader } from '../../hooks/useLoader';
import { useToast } from '../../components/ui/Toast';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge, ErrorState, Spinner, Switch } from '../../components/ui/Feedback';
import { Input, Textarea } from '../../components/ui/Form';
import { Modal } from '../../components/ui/Modal';
import { ExerciseThumb } from '../../components/ExerciseThumb';
import { ExerciseFormModal } from '../exercises/ExerciseFormModal';
import { normalizeText } from '../../utils/numbers';
import { formatDateShort } from '../../utils/date';

interface CatalogData {
  exercises: Exercise[];
  imports: CatalogImportResult[];
}

const IMPORT_EXAMPLE = `[
  {
    "idExterno": "opengym-001",
    "nombre": "Sentadilla goblet",
    "grupoMuscular": "Piernas",
    "equipamiento": "Mancuerna",
    "dificultad": "principiante",
    "instrucciones": "Sostené la mancuerna al pecho y bajá controlado."
  }
]`;

export function CatalogSection() {
  const { notify } = useToast();
  const [query, setQuery] = useState('');
  const [onlyInactive, setOnlyInactive] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [importSource, setImportSource] = useState({ fuente: 'openGym', licencia: 'AGPL-3.0 (verificar recursos)', urlOrigen: 'https://github.com/DuarteSantos8/openGym', atribucion: 'openGym / DuarteSantos8' });
  const [importing, setImporting] = useState(false);
  const [lastResult, setLastResult] = useState<CatalogImportResult | null>(null);

  const { data, loading, error, reload } = useLoader<CatalogData>(async () => {
    const [exercises, history] = await Promise.all([
      apiCall<ExercisesResponse>('exercises.list', { includeInactive: true }),
      apiCall<CatalogHistoryResponse>('catalog.history'),
    ]);
    return { exercises: exercises.exercises, imports: history.imports };
  });

  const filtered = useMemo(() => {
    const q = normalizeText(query);
    return (data?.exercises ?? [])
      .filter((exercise) => (onlyInactive ? !exercise.activo : true))
      .filter((exercise) => (q ? normalizeText(exercise.nombre).includes(q) : true))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [data, query, onlyInactive]);

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };
  const openEdit = (exercise: Exercise) => {
    setEditing(exercise);
    setFormOpen(true);
  };

  const handleSaved = async () => {
    setFormOpen(false);
    setEditing(null);
    await reload();
  };

  const toggleActive = async (exercise: Exercise) => {
    setBusyId(exercise.id);
    try {
      await apiCall('exercises.setActive', { id: exercise.id, activo: !exercise.activo });
      await reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo cambiar el estado.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const runImport = async () => {
    let parsed: unknown;
    try {
      parsed = JSON.parse(importJson);
    } catch {
      notify('El JSON no es válido. Revisá comas y comillas.', 'error');
      return;
    }
    if (!Array.isArray(parsed) || parsed.length === 0) {
      notify('El JSON debe ser una lista con al menos un ejercicio.', 'error');
      return;
    }
    setImporting(true);
    try {
      const payload: CatalogImportPayload = {
        ...importSource,
        ejercicios: parsed as CatalogImportPayload['ejercicios'],
      };
      const response = await apiCall<CatalogImportResponse>('catalog.import', { ...payload });
      setLastResult(response.result);
      notify(response.result.detalle, response.result.estado === 'error' ? 'error' : 'success');
      setImportJson('');
      await reload();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'No se pudo importar.', 'error');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <CardHeader
          title="Catálogo de ejercicios"
          subtitle="Importación administrativa, deduplicación y control de licencias."
          icon={<BookOpen className="size-5" aria-hidden />}
        />
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={openNew} icon={<Plus className="size-4" aria-hidden />}>Nuevo ejercicio</Button>
          <Button size="sm" variant="outline" onClick={() => setImportOpen(true)} icon={<FileUp className="size-4" aria-hidden />}>Importar JSON</Button>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar en el catálogo…"
              aria-label="Buscar en el catálogo"
              className="w-full rounded-theme border border-line bg-input py-2.5 pl-9 pr-3 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyInactive} onChange={(e) => setOnlyInactive(e.target.checked)} className="size-4 accent-[var(--theme-primary)]" />
            Solo inactivos
          </label>
        </div>
      </Card>

      {loading && <Spinner label="Cargando catálogo…" />}
      {error && <ErrorState message={error} onRetry={reload} />}

      <ul className="space-y-2">
        {filtered.map((exercise) => (
          <li key={exercise.id} className="flex items-center gap-3 rounded-theme border border-line bg-surface p-3">
            <ExerciseThumb exercise={exercise} className="size-12" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{exercise.nombre}</p>
              <p className="truncate text-xs text-muted">{exercise.grupoMuscular} · {exercise.equipamiento}</p>
              <div className="mt-1 flex flex-wrap gap-1">
                {!exercise.activo && <Badge tone="danger">Inactivo</Badge>}
                {exercise.fuente && exercise.fuente !== 'Gym App' && <Badge>{exercise.fuente}</Badge>}
                {exercise.licencia && <Badge tone="neutral">{exercise.licencia}</Badge>}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Switch checked={exercise.activo} onChange={() => toggleActive(exercise)} label={`Activar ${exercise.nombre}`} disabled={busyId === exercise.id} />
              <Button variant="ghost" size="sm" onClick={() => openEdit(exercise)} aria-label={`Editar ${exercise.nombre}`}>
                <Pencil className="size-4" aria-hidden />
              </Button>
            </div>
          </li>
        ))}
      </ul>

      <Card>
        <CardHeader title="Historial de importaciones" subtitle="Cada importación registra fuente, licencia y resultado." />
        {(data?.imports ?? []).length === 0 ? (
          <p className="text-sm text-muted">Sin importaciones registradas.</p>
        ) : (
          <ul className="divide-y divide-line">
            {data?.imports.map((item) => (
              <li key={item.id} className="py-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">{item.fuente}</span>
                  <Badge tone={item.estado === 'ok' ? 'success' : item.estado === 'parcial' ? 'warning' : 'danger'}>{item.estado}</Badge>
                </div>
                <p className="text-xs text-muted">
                  {formatDateShort(item.fecha.slice(0, 10))} · {item.detalle}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <p className="text-[11px] text-muted">
        openGym declara licencia AGPL-3.0. Antes de importar medios verificá la licencia de cada recurso. No se descargan imágenes automáticamente.
      </p>

      <ExerciseFormModal
        open={formOpen}
        exercise={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      <Modal
        open={importOpen}
        title="Importar catálogo"
        onClose={() => setImportOpen(false)}
        wide
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setImportOpen(false)}>Cerrar</Button>
            <Button onClick={runImport} loading={importing} icon={<Download className="size-4" aria-hidden />}>Importar</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <p className="rounded-theme border border-line bg-surface-raised p-2.5 text-xs text-muted">
            La importación es una acción administrativa explícita. Se deduplican nombres normalizados e ID externos. Registrá siempre fuente, licencia y atribución.
            Si un recurso no tiene licencia clara, no importes sus medios.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <Input label="Fuente" value={importSource.fuente} onChange={(e) => setImportSource({ ...importSource, fuente: e.target.value })} />
            <Input label="Licencia" value={importSource.licencia} onChange={(e) => setImportSource({ ...importSource, licencia: e.target.value })} />
            <Input label="URL de origen" value={importSource.urlOrigen} onChange={(e) => setImportSource({ ...importSource, urlOrigen: e.target.value })} wrapperClassName="col-span-2" />
            <Input label="Atribución" value={importSource.atribucion} onChange={(e) => setImportSource({ ...importSource, atribucion: e.target.value })} wrapperClassName="col-span-2" />
          </div>
          <Textarea
            label="Ejercicios normalizados (JSON)"
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            placeholder={IMPORT_EXAMPLE}
            rows={8}
            className="font-mono text-xs"
          />
          {lastResult && (
            <div className="rounded-theme border border-line bg-surface-raised p-2.5 text-xs">
              <p className="font-semibold">Resultado</p>
              <p className="text-muted">{lastResult.detalle}</p>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
