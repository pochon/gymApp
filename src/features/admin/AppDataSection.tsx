import { useEffect, useState } from 'react';
import { Building2, Save } from 'lucide-react';
import type { AppConfig } from '../../types/domain';
import { useConfig } from '../../contexts/ConfigContext';
import { useToast } from '../../components/ui/Toast';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { Input, Textarea } from '../../components/ui/Form';
import { ApiError } from '../../api/client';
import { isValidInternationalPhone, normalizePhone } from '../../utils/validation';

export function AppDataSection() {
  const { config, saveConfig } = useConfig();
  const { notify } = useToast();
  const [draft, setDraft] = useState<AppConfig>(config);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const update = <K extends keyof AppConfig>(key: K, value: AppConfig[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const save = async () => {
    if (!String(draft['app.name']).trim() || !String(draft['app.gymName']).trim()) {
      setError('El nombre de la aplicación y del gimnasio son obligatorios.');
      return;
    }
    if (draft['app.whatsapp'] && !isValidInternationalPhone(String(draft['app.whatsapp']))) {
      setError('El WhatsApp institucional debe incluir código de país, ej.: +5491123456789.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const next = {
        ...draft,
        'app.whatsapp': draft['app.whatsapp'] ? normalizePhone(String(draft['app.whatsapp'])) : '',
      };
      await saveConfig(next);
      notify('Datos de la aplicación guardados.', 'success');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'No se pudieron guardar los datos.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <CardHeader
          title="Datos de la aplicación y del gimnasio"
          subtitle="Se muestran en la app y en los PDF. No reemplazan los datos personales del usuario."
          icon={<Building2 className="size-5" aria-hidden />}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Nombre de la aplicación" value={String(draft['app.name'])} onChange={(e) => update('app.name', e.target.value)} maxLength={40} />
          <Input label="Nombre del gimnasio" value={String(draft['app.gymName'])} onChange={(e) => update('app.gymName', e.target.value)} maxLength={60} />
          <Input label="Contacto" value={String(draft['app.contact'])} onChange={(e) => update('app.contact', e.target.value)} placeholder="Teléfono, dirección o correo" optional wrapperClassName="sm:col-span-2" />
          <Input
            label="WhatsApp institucional"
            value={String(draft['app.whatsapp'])}
            onChange={(e) => update('app.whatsapp', e.target.value)}
            placeholder="+5491123456789"
            hint="Formato internacional con código de país."
            optional
          />
          <Input label="Zona horaria" value={String(draft['app.timezone'])} onChange={(e) => update('app.timezone', e.target.value)} placeholder="America/Argentina/Buenos_Aires" optional />
          <Input
            label="Logo en Google Drive (ID)"
            value={String(draft['app.logoDriveId'])}
            onChange={(e) => update('app.logoDriveId', e.target.value)}
            hint="Pendiente de integración con Drive. Guardá solo el ID del archivo, nunca un token."
            optional
            wrapperClassName="sm:col-span-2"
          />
          <Textarea
            label="Texto de pie de los PDF"
            value={String(draft['pdf.footerText'])}
            onChange={(e) => update('pdf.footerText', e.target.value)}
            rows={2}
            optional
            wrapperClassName="sm:col-span-2"
          />
        </div>
        {error && <p className="text-sm text-danger" role="alert">{error}</p>}
        <Button onClick={save} loading={saving} icon={<Save className="size-4" aria-hidden />}>Guardar datos</Button>
      </Card>
      <p className="text-[11px] text-muted">
        La subida real de logo y fotografías a Google Drive requiere el despliegue del backend independiente de Apps Script con permisos de Drive.
        No se inventan credenciales ni se simula una subida.
      </p>
    </div>
  );
}
