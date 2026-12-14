import { useMemo } from 'react';
import { ScrollText } from 'lucide-react';
import { apiCall } from '../../api/client';
import type { AuditResponse } from '../../api/types';
import { useLoader } from '../../hooks/useLoader';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState, ErrorState, Spinner } from '../../components/ui/Feedback';
import { formatDateShort, formatTime } from '../../utils/date';

export function AuditSection() {
  const { data, loading, error, reload } = useLoader<AuditResponse>(() => apiCall<AuditResponse>('audit.list'));
  const entries = useMemo(() => data?.entries ?? [], [data]);

  return (
    <Card>
      <CardHeader
        title="Auditoría"
        subtitle="Cambios administrativos relevantes, con usuario y fecha."
        icon={<ScrollText className="size-5" aria-hidden />}
      />
      {loading && <Spinner label="Cargando auditoría…" />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {!loading && entries.length === 0 && (
        <EmptyState title="Sin registros" description="Las acciones administrativas aparecerán aquí." />
      )}
      <ul className="divide-y divide-line">
        {entries.map((entry) => (
          <li key={entry.id} className="py-2.5 text-sm">
            <div className="flex items-start justify-between gap-2">
              <p className="font-medium">{entry.accion}</p>
              <span className="shrink-0 text-xs text-muted">
                {formatDateShort(entry.fecha.slice(0, 10))} {formatTime(entry.fecha)}
              </span>
            </div>
            <p className="text-xs text-muted">{entry.detalle}</p>
            <p className="text-[11px] text-muted">
              {entry.usuarioEmail} · {entry.entidad} {entry.entidadId}
            </p>
          </li>
        ))}
      </ul>
    </Card>
  );
}
