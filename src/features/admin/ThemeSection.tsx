import { useEffect, useState } from 'react';
import { AlertTriangle, Palette, RotateCcw, Save } from 'lucide-react';
import type { AppConfig } from '../../types/domain';
import { DEFAULT_CONFIG } from '../../config/defaults';
import { useConfig } from '../../contexts/ConfigContext';
import { useToast } from '../../components/ui/Toast';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Feedback';
import { applyThemeToDocument, isValidHex, themeWarnings } from '../../utils/theme';
import { ApiError } from '../../api/client';

const THEME_FIELDS: { key: keyof AppConfig; label: string }[] = [
  { key: 'theme.primaryButton', label: 'Botón principal' },
  { key: 'theme.secondaryButton', label: 'Botón secundario' },
  { key: 'theme.successButton', label: 'Acción / confirmación' },
  { key: 'theme.dangerButton', label: 'Alerta / destructivo' },
  { key: 'theme.background', label: 'Fondo' },
  { key: 'theme.surface', label: 'Superficies' },
  { key: 'theme.text', label: 'Texto principal' },
  { key: 'theme.mutedText', label: 'Texto secundario' },
  { key: 'theme.border', label: 'Bordes' },
];

export function ThemeSection() {
  const { config, saveConfig } = useConfig();
  const { notify } = useToast();
  const [draft, setDraft] = useState<AppConfig>(config);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const warnings = themeWarnings(draft);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  useEffect(() => {
    applyThemeToDocument(draft);
    return () => applyThemeToDocument(config);
  }, [draft, config]);

  const updateColor = (key: keyof AppConfig, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const restoreDefaults = () => {
    const next = { ...draft };
    for (const field of THEME_FIELDS) {
      (next[field.key] as string) = DEFAULT_CONFIG[field.key] as string;
    }
    next['theme.radius'] = DEFAULT_CONFIG['theme.radius'];
    setDraft(next);
    notify('Tema predeterminado aplicado en la vista previa. Guardá para persistirlo.', 'info');
  };

  const save = async () => {
    const invalid = THEME_FIELDS.find((field) => !isValidHex(String(draft[field.key])));
    if (invalid) {
      setError(`Color inválido en "${invalid.label}". Usá formato #RRGGBB.`);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await saveConfig(draft);
      notify('Tema guardado y aplicado globalmente.', 'success');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudo guardar el tema.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader
          title="Apariencia"
          subtitle="El tema se aplica mediante tokens CSS globales."
          icon={<Palette className="size-5" aria-hidden />}
        />
        <div className="space-y-3">
          {THEME_FIELDS.map((field) => {
            const value = String(draft[field.key]);
            const valid = isValidHex(value);
            return (
              <div key={field.key} className="flex items-center gap-2">
                <input
                  type="color"
                  value={valid ? value : '#000000'}
                  onChange={(event) => updateColor(field.key, event.target.value)}
                  aria-label={`Selector de color: ${field.label}`}
                  className="size-10 shrink-0 cursor-pointer rounded border border-line bg-transparent p-1"
                />
                <div className="min-w-0 flex-1">
                  <label className="block text-xs text-muted" htmlFor={`hex-${field.key}`}>
                    {field.label}
                  </label>
                  <input
                    id={`hex-${field.key}`}
                    value={value}
                    onChange={(event) => updateColor(field.key, event.target.value)}
                    className={`w-full rounded border bg-input px-2 py-1 font-mono text-sm uppercase ${
                      valid ? 'border-line' : 'border-danger'
                    }`}
                    maxLength={7}
                  />
                </div>
              </div>
            );
          })}
          <div>
            <label className="block text-xs text-muted" htmlFor="theme-radius">
              Radio de bordes (CSS)
            </label>
            <select
              id="theme-radius"
              value={String(draft['theme.radius'])}
              onChange={(event) => setDraft((current) => ({ ...current, 'theme.radius': event.target.value }))}
              className="mt-1 w-full rounded border border-line bg-input px-2 py-2 text-sm"
            >
              <option value="0rem">Cuadrado (0)</option>
              <option value="0.375rem">Suave (6px)</option>
              <option value="0.75rem">Medio (12px)</option>
              <option value="1rem">Redondeado (16px)</option>
            </select>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="Vista previa en vivo" subtitle="Se actualiza mientras editás los colores." />
        <div className="rounded-theme border border-line bg-bg p-3">
          <div className="rounded-theme bg-surface p-3">
            <p className="text-sm font-semibold">Título de ejemplo</p>
            <p className="text-xs text-muted">Texto secundario sobre superficie.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm">Principal</Button>
              <Button size="sm" variant="secondary">Secundario</Button>
              <Button size="sm" variant="success">Guardar</Button>
              <Button size="sm" variant="danger">Eliminar</Button>
            </div>
            <div className="mt-2 flex gap-1">
              <Badge tone="primary">Principal</Badge>
              <Badge tone="success">Éxito</Badge>
              <Badge tone="danger">Alerta</Badge>
            </div>
          </div>
        </div>
        <div className="mt-3 space-y-1.5">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Contraste</p>
          {warnings.length === 0 ? (
            <p className="rounded border border-success/30 bg-success/10 px-2 py-1.5 text-xs text-success">
              Combinaciones principales con contraste suficiente.
            </p>
          ) : (
            warnings.map((warning) => (
              <p key={warning.key} className="flex items-start gap-1.5 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1.5 text-xs text-amber-300">
                <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden /> {warning.message}
              </p>
            ))
          )}
        </div>
        {error && <p className="mt-2 text-sm text-danger" role="alert">{error}</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={save} loading={saving} icon={<Save className="size-4" aria-hidden />}>Guardar tema</Button>
          <Button variant="outline" onClick={restoreDefaults} icon={<RotateCcw className="size-4" aria-hidden />}>Restaurar predeterminado</Button>
        </div>
        <p className="mt-2 text-[11px] text-muted">
          Solo un administrador puede modificar el tema. Los cambios guardados persisten en la hoja de configuración y sobreviven a recargas.
        </p>
      </Card>
    </div>
  );
}
