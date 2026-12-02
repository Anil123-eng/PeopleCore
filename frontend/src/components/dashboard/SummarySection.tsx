import type { ReactNode } from 'react';

export interface SummaryMetric {
  label: string;
  value: string | number;
  hint?: string;
}

export interface SummaryChartDatum {
  label: string;
  value: number;
  color?: string;
}

interface SummarySectionProps {
  title: string;
  subtitle?: string;
  metrics: SummaryMetric[];
  chart?: SummaryChartDatum[];
  chartLabel?: string;
  emptyLabel?: string;
  action?: ReactNode;
}

export function SummarySection({
  title,
  subtitle,
  metrics,
  chart,
  chartLabel,
  emptyLabel = 'No data to display yet.',
  action,
}: SummarySectionProps) {
  const max = chart && chart.length > 0 ? Math.max(...chart.map((d) => d.value), 1) : 1;

  return (
    <section className="card">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">{title}</h2>
          {subtitle && <p className="mt-1 text-sm text-gray-600">{subtitle}</p>}
        </div>
        {action}
      </div>

      <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-lg border border-gray-100 bg-gray-50 p-4">
            <p className="text-2xl font-bold text-gray-900">{metric.value}</p>
            <p className="mt-1 text-sm font-medium text-gray-600">{metric.label}</p>
            {metric.hint && <p className="mt-1 text-xs text-gray-400">{metric.hint}</p>}
          </div>
        ))}
      </div>
      {metrics.length === 0 && <div className="mt-5" />}

      {chart && chart.length > 0 && (
        <div className="mt-6">
          {chartLabel && <p className="mb-3 text-sm font-medium text-gray-700">{chartLabel}</p>}
          <ul className="space-y-3">
            {chart.map((datum) => (
              <li key={datum.label}>
                <div className="mb-1 flex items-center justify-between text-sm">
                  <span className="font-medium text-gray-700">{datum.label}</span>
                  <span className="text-gray-500">{datum.value}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-gray-100">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${Math.round((datum.value / max) * 100)}%`,
                      backgroundColor: datum.color ?? '#2563eb',
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(!chart || chart.length === 0) && (
        <p className="mt-6 text-sm text-gray-500">{emptyLabel}</p>
      )}
    </section>
  );
}