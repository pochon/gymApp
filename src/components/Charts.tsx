import { useMemo } from 'react';

export interface SeriesPoint {
  label: string;
  value: number;
}

export function LineChart({
  points,
  unit,
  height = 160,
  color = 'var(--theme-primary)',
}: {
  points: SeriesPoint[];
  unit?: string;
  height?: number;
  color?: string;
}) {
  const { path, areaPath, min, max } = useMemo(() => {
    const values = points.map((p) => p.value);
    const minValue = values.length ? Math.min(...values) : 0;
    const maxValue = values.length ? Math.max(...values) : 1;
    const padding = Math.max((maxValue - minValue) * 0.15, maxValue * 0.05, 1);
    const lo = Math.max(0, minValue - padding);
    const hi = maxValue + padding;
    const width = 320;
    const innerHeight = 110;
    const stepX = points.length > 1 ? width / (points.length - 1) : width;
    const coords = points.map((point, index) => {
      const x = points.length === 1 ? width / 2 : index * stepX;
      const y = innerHeight - ((point.value - lo) / (hi - lo || 1)) * innerHeight;
      return { x, y };
    });
    const line = coords.map((c, i) => `${i === 0 ? 'M' : 'L'}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
    const area = `${line} L${coords[coords.length - 1]?.x ?? 0},${innerHeight} L${coords[0]?.x ?? 0},${innerHeight} Z`;
    return { path: line, areaPath: area, min: lo, max: hi };
  }, [points]);

  if (points.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">Sin datos para el período seleccionado.</p>;
  }

  return (
    <div className="w-full">
      <svg viewBox="0 0 320 120" className="w-full" style={{ height }} role="img" aria-label="Gráfico de evolución">
        <defs>
          <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.35" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill="url(#chart-fill)" />
        <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((point, index) => {
          const x = points.length === 1 ? 160 : (index * 320) / (points.length - 1);
          const y = 110 - ((point.value - min) / (max - min || 1)) * 110;
          return <circle key={`${point.label}-${index}`} cx={x} cy={y} r="3" fill={color} />;
        })}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{points[0]?.label}</span>
        <span className="font-semibold text-fg">
          Último: {points[points.length - 1]?.value}
          {unit ? ` ${unit}` : ''}
        </span>
        <span>{points[points.length - 1]?.label}</span>
      </div>
    </div>
  );
}

export function BarChart({ points, unit, height = 150 }: { points: SeriesPoint[]; unit?: string; height?: number }) {
  const max = Math.max(...points.map((p) => p.value), 1);
  if (points.length === 0) {
    return <p className="py-8 text-center text-sm text-muted">Sin datos para el período seleccionado.</p>;
  }
  return (
    <div className="w-full">
      <div className="flex items-end gap-1.5" style={{ height }} role="img" aria-label="Gráfico de barras">
        {points.map((point) => (
          <div key={point.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="text-[10px] text-muted tabular">
              {point.value >= 1000 ? `${(point.value / 1000).toFixed(1)}k` : Math.round(point.value)}
            </span>
            <div
              className="w-full rounded-t bg-primary/80 transition-all"
              style={{ height: `${Math.max(4, (point.value / max) * 100)}%` }}
              title={`${point.label}: ${point.value}${unit ? ` ${unit}` : ''}`}
            />
            <span className="w-full truncate text-center text-[10px] text-muted">{point.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
