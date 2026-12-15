import { useMemo, useState } from 'react';
import type { Bookmark } from '../types';

interface StatsViewProps {
  bookmarks: Bookmark[];
}

type Period = '30d' | '6m' | 'year';

// Paleta de grupos por etiqueta (mismos tonos que las colecciones del sistema)
const GROUP_COLORS = ['#1E9BEF', '#E8913A', '#2FA36B', '#7B6CE0', '#D6578E'];
const OTHER_COLOR = 'rgb(var(--c-line-strong))';
const OTHER_KEY = 'otras';
const MONTH_LABELS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

const toDate = (value: any): Date | null => {
  if (!value) return null;
  if (value instanceof Date) return value;
  if (typeof value.toDate === 'function') return value.toDate();
  if (typeof value.seconds === 'number') return new Date(value.seconds * 1000);
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const monthKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}`;
const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

// Escala "bonita" para el eje Y: 4 divisiones con paso redondo
const niceScale = (max: number) => {
  const raw = Math.max(max, 4) / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map(m => m * magnitude).find(s => s >= raw) || raw;
  return { top: step * 4, ticks: [0, 1, 2, 3, 4].map(i => i * step) };
};

const formatNumber = (value: number) =>
  value.toLocaleString('es', { maximumFractionDigits: 1 });

export default function StatsView({ bookmarks }: StatsViewProps) {
  const [period, setPeriod] = useState<Period>('year');
  const now = new Date();

  const dated = useMemo(
    () => bookmarks
      .map(b => ({ bookmark: b, date: toDate(b.createdAt) }))
      .filter((item): item is { bookmark: Bookmark; date: Date } => item.date !== null),
    [bookmarks]
  );

  // Etiqueta principal = primera etiqueta del enlace
  const primaryTag = (b: Bookmark) => b.tags?.[0]?.trim().toLowerCase() || null;

  const topTags = useMemo(() => {
    const counts = new Map<string, number>();
    bookmarks.forEach(b => {
      const tag = primaryTag(b);
      if (tag) counts.set(tag, (counts.get(tag) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, GROUP_COLORS.length)
      .map(([name]) => name);
  }, [bookmarks]);

  const colorFor = (key: string) => {
    const index = topTags.indexOf(key);
    return index >= 0 ? GROUP_COLORS[index] : OTHER_COLOR;
  };
  const groupOf = (b: Bookmark) => {
    const tag = primaryTag(b);
    return tag && topTags.includes(tag) ? tag : OTHER_KEY;
  };

  // Serie principal según el periodo seleccionado
  const series = useMemo(() => {
    const buckets: { key: string; label: string; date: Date }[] = [];
    if (period === '30d') {
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        buckets.push({ key: dayKey(d), label: i % 5 === 0 ? String(d.getDate()) : '', date: d });
      }
    } else if (period === '6m') {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        buckets.push({ key: monthKey(d), label: MONTH_LABELS[d.getMonth()], date: d });
      }
    } else {
      for (let m = 0; m < 12; m++) {
        const d = new Date(now.getFullYear(), m, 1);
        buckets.push({ key: monthKey(d), label: MONTH_LABELS[m], date: d });
      }
    }
    const counts = new Map<string, number>();
    dated.forEach(({ date }) => {
      const key = period === '30d' ? dayKey(date) : monthKey(date);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return buckets.map(b => ({ ...b, value: counts.get(b.key) || 0 }));
  }, [dated, period]);

  const seriesTotal = series.reduce((sum, s) => sum + s.value, 0);
  const seriesScale = niceScale(Math.max(...series.map(s => s.value)));
  const currentKey = period === '30d' ? dayKey(now) : monthKey(now);

  // Indicadores
  const thisMonth = dated.filter(({ date }) => monthKey(date) === monthKey(now)).length;
  const prevMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevMonth = dated.filter(({ date }) => monthKey(date) === monthKey(prevMonthDate)).length;
  const monthDelta = prevMonth > 0 ? Math.round(((thisMonth - prevMonth) / prevMonth) * 100) : null;
  const yearCount = dated.filter(({ date }) => date.getFullYear() === now.getFullYear()).length;
  const monthlyAverage = yearCount / (now.getMonth() + 1);
  const allTags = new Set(bookmarks.flatMap(b => b.tags || []));
  const activeTagsThisMonth = new Set(
    dated.filter(({ date }) => monthKey(date) === monthKey(now)).flatMap(({ bookmark }) => bookmark.tags || [])
  );
  const untagged = bookmarks.filter(b => !b.tags || b.tags.length === 0).length;

  // Grupos por etiqueta principal (dona)
  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    bookmarks.forEach(b => {
      const key = groupOf(b);
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return [...topTags, OTHER_KEY]
      .map(name => ({ name, count: counts.get(name) || 0 }))
      .filter(g => g.count > 0);
  }, [bookmarks, topTags]);

  const donut = useMemo(() => {
    const total = groups.reduce((sum, g) => sum + g.count, 0);
    if (total === 0) return 'rgb(var(--c-raised))';
    let acc = 0;
    const gap = groups.length > 1 ? 0.8 : 0;
    const stops = groups.flatMap(g => {
      const from = (acc / total) * 360;
      acc += g.count;
      const to = (acc / total) * 360;
      return [
        `${colorFor(g.name)} ${from.toFixed(2)}deg ${(to - gap).toFixed(2)}deg`,
        `rgb(var(--c-surface)) ${(to - gap).toFixed(2)}deg ${to.toFixed(2)}deg`
      ];
    });
    return `conic-gradient(${stops.join(', ')})`;
  }, [groups, topTags]);

  // Etiquetas más usadas este mes vs. mes anterior
  const ranked = useMemo(() => {
    const countTags = (key: string) => {
      const counts = new Map<string, number>();
      dated.forEach(({ bookmark, date }) => {
        if (monthKey(date) !== key) return;
        bookmark.tags?.forEach(tag => counts.set(tag, (counts.get(tag) || 0) + 1));
      });
      return counts;
    };
    const current = countTags(monthKey(now));
    const previous = countTags(monthKey(prevMonthDate));
    const rows = Array.from(current.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, count]) => ({ name, count, delta: count - (previous.get(name) || 0) }));
    const max = rows[0]?.count || 1;
    return rows.map(r => ({ ...r, width: (r.count / max) * 100 }));
  }, [dated]);

  // Etiquetas por mes (últimos 6 meses, apiladas)
  const stacks = useMemo(() => {
    const keys = [...topTags, OTHER_KEY];
    return Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      const inMonth = dated.filter(({ date }) => monthKey(date) === monthKey(d));
      const segs = keys.map(key => ({
        key,
        count: inMonth.filter(({ bookmark }) => groupOf(bookmark) === key).length
      }));
      return { label: MONTH_LABELS[d.getMonth()], total: inMonth.length, segs };
    });
  }, [dated, topTags]);
  const stackScale = niceScale(Math.max(...stacks.map(s => s.total)));

  const periodLabel = period === '30d'
    ? 'Últimos 30 días'
    : period === '6m'
      ? 'Últimos 6 meses'
      : `Enero – ${MONTH_LABELS[11].toLowerCase()} ${now.getFullYear()}`;

  const handleExportCsv = () => {
    const keys = [...topTags, OTHER_KEY];
    const header = ['periodo', 'enlaces', ...keys];
    const rows = series.map(bucket => {
      const inBucket = dated.filter(({ date }) =>
        (period === '30d' ? dayKey(date) : monthKey(date)) === bucket.key
      );
      const byGroup = keys.map(key => inBucket.filter(({ bookmark }) => groupOf(bookmark) === key).length);
      const label = period === '30d'
        ? bucket.date.toISOString().slice(0, 10)
        : `${bucket.date.getFullYear()}-${String(bucket.date.getMonth() + 1).padStart(2, '0')}`;
      return [label, String(bucket.value), ...byGroup.map(String)];
    });
    const csv = [header, ...rows].map(r => r.map(v => `"${v.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `redde-estadisticas-${period}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const stats = [
    {
      label: `Creados en ${MONTH_LABELS[now.getMonth()].toLowerCase()}`,
      value: formatNumber(thisMonth),
      hint: monthDelta === null ? 'sin datos del mes anterior' : `${monthDelta >= 0 ? '+' : '−'}${Math.abs(monthDelta)} % vs. ${MONTH_LABELS[prevMonthDate.getMonth()].toLowerCase()}`,
      hintClass: monthDelta === null ? 'text-muted' : monthDelta >= 0 ? 'text-success' : 'text-danger'
    },
    { label: 'Promedio mensual', value: formatNumber(monthlyAverage), hint: `en ${now.getFullYear()}`, hintClass: 'text-muted' },
    { label: 'Etiquetas en uso', value: formatNumber(allTags.size), hint: `${activeTagsThisMonth.size} activas este mes`, hintClass: 'text-muted' },
    {
      label: 'Sin etiqueta',
      value: formatNumber(untagged),
      hint: bookmarks.length ? `${Math.round((untagged / bookmarks.length) * 100)} % del total` : '—',
      hintClass: 'text-muted'
    }
  ];

  const periods: { id: Period; label: string }[] = [
    { id: '30d', label: '30 días' },
    { id: '6m', label: '6 meses' },
    { id: 'year', label: String(now.getFullYear()) }
  ];

  const card = 'p-6 border border-line rounded-2xl bg-surface flex flex-col gap-5';
  const cardTitle = 'font-display text-xl font-semibold tracking-tight';

  return (
    <div className="flex flex-col gap-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="font-display text-[34px] leading-tight font-semibold tracking-tight">Estadísticas</h1>
          <p className="text-muted">Cuántos enlaces guardas cada mes y cómo se agrupan por etiqueta.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div role="group" aria-label="Periodo" className="flex p-[3px] border border-line rounded-[10px] bg-surface">
            {periods.map(p => (
              <button
                key={p.id}
                type="button"
                aria-pressed={period === p.id}
                onClick={() => setPeriod(p.id)}
                className={`min-h-[36px] px-3.5 rounded-[7px] text-[13px] transition-colors ${
                  period === p.id ? 'bg-raised text-ink font-semibold' : 'text-muted font-medium hover:text-ink'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 border border-line rounded-[10px] bg-surface text-ink font-medium hover:bg-raised transition-colors"
          >
            <svg aria-hidden="true" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3v12M7 10l5 5 5-5M4 21h16" />
            </svg>
            Exportar CSV
          </button>
        </div>
      </div>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        {stats.map(s => (
          <div key={s.label} className="px-5 py-[18px] border border-line rounded-xl bg-surface flex flex-col gap-1.5">
            <span className="text-[13px] text-muted">{s.label}</span>
            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-[30px] leading-tight font-semibold tracking-tight">{s.value}</span>
              <span className={`text-xs font-medium ${s.hintClass}`}>{s.hint}</span>
            </div>
          </div>
        ))}
      </div>

      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className={cardTitle}>Enlaces creados por {period === '30d' ? 'día' : 'mes'}</h2>
            <p className="text-[13px] text-muted">{periodLabel} · {formatNumber(seriesTotal)} enlaces en total</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-muted">
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-accent" />{period === '30d' ? 'Hoy' : 'Mes en curso'}</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-[3px] bg-bar" />Anteriores</span>
          </div>
        </div>
        <div
          role="img"
          aria-label={`Gráfica de barras: enlaces creados por ${period === '30d' ? 'día' : 'mes'}, ${series.filter(s => s.label).map(s => `${s.label} ${s.value}`).join(', ')}`}
          className="flex flex-col gap-2"
        >
          <div className="relative h-60 ml-8">
            {seriesScale.ticks.map(tick => (
              <div key={tick} aria-hidden="true" className="absolute inset-x-0 border-t border-grid" style={{ bottom: `${(tick / seriesScale.top) * 100}%` }}>
                <span className="absolute -left-8 -top-[9px] w-6 text-right font-mono text-[11px] text-muted">{formatNumber(tick)}</span>
              </div>
            ))}
            <div className={`absolute inset-0 flex items-stretch px-1 ${period === '30d' ? 'gap-1' : 'gap-2.5'}`}>
              {series.map(s => {
                const isCurrent = s.key === currentKey;
                return (
                  <div key={s.key} className="flex-1 min-w-0 flex flex-col justify-end items-center gap-1.5">
                    {period !== '30d' && (
                      <span className={`font-mono text-xs ${isCurrent ? 'text-accent-ink font-semibold' : 'text-muted'}`}>{s.value}</span>
                    )}
                    <div
                      className={`w-full max-w-[48px] rounded-t-md rounded-b-sm ${isCurrent ? 'bg-accent' : 'bg-bar'}`}
                      style={{ height: `${(s.value / seriesScale.top) * 100}%` }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
          <div aria-hidden="true" className={`ml-8 flex px-1 ${period === '30d' ? 'gap-1' : 'gap-2.5'}`}>
            {series.map(s => (
              <span key={s.key} className="flex-1 min-w-0 text-center text-xs text-muted">{s.label}</span>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(380px,100%),1fr))] gap-5">
        <section className={card}>
          <div className="flex flex-col gap-0.5">
            <h2 className={cardTitle}>Grupos por etiqueta</h2>
            <p className="text-[13px] text-muted">Reparto de los {formatNumber(bookmarks.length)} enlaces según su etiqueta principal</p>
          </div>
          <div className="flex flex-wrap items-center gap-7">
            <div
              role="img"
              aria-label={`Gráfica de dona: ${groups.map(g => `${g.name} ${g.count}`).join(', ')}`}
              className="relative w-[196px] h-[196px] flex-shrink-0 rounded-full"
              style={{ background: donut }}
            >
              <div className="absolute inset-[34px] rounded-full bg-surface flex flex-col items-center justify-center">
                <span className="font-display text-[32px] leading-tight font-semibold tracking-tight">{formatNumber(bookmarks.length)}</span>
                <span className="text-xs text-muted">enlaces</span>
              </div>
            </div>
            <ul className="flex-[1_1_180px] flex flex-col gap-1">
              {groups.map(g => (
                <li key={g.name} className="flex items-center gap-2.5 min-h-[32px] border-b border-line">
                  <span className="w-2.5 h-2.5 rounded-[3px] flex-shrink-0" style={{ background: colorFor(g.name) }} />
                  <span className="flex-1 font-mono text-[13px] truncate">{g.name}</span>
                  <span className="font-mono text-[13px] font-medium">{g.count}</span>
                  <span className="w-10 text-right text-xs text-muted">
                    {bookmarks.length ? `${Math.round((g.count / bookmarks.length) * 100)} %` : '—'}
                  </span>
                </li>
              ))}
              {groups.length === 0 && <li className="text-sm text-muted">Aún no hay enlaces con etiquetas.</li>}
            </ul>
          </div>
        </section>

        <section className={card}>
          <div className="flex flex-col gap-0.5">
            <h2 className={cardTitle}>Etiquetas más usadas</h2>
            <p className="text-[13px] text-muted">
              {MONTH_LABELS[now.getMonth()]} · cambio frente a {MONTH_LABELS[prevMonthDate.getMonth()].toLowerCase()}
            </p>
          </div>
          {ranked.length > 0 ? (
            <div
              role="img"
              aria-label={`Barras horizontales: uso de etiquetas este mes, ${ranked.map(r => `${r.name} ${r.count}`).join(', ')}`}
              className="flex flex-col gap-3"
            >
              {ranked.map(r => (
                <div key={r.name} className="grid grid-cols-[96px_minmax(0,1fr)_28px_36px] items-center gap-3">
                  <span className="font-mono text-[13px] truncate">#{r.name}</span>
                  <div className="h-2.5 rounded-full bg-raised overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${r.width}%`, background: colorFor(r.name.toLowerCase()) }} />
                  </div>
                  <span className="text-right font-mono text-[13px] font-medium">{r.count}</span>
                  <span className={`text-right font-mono text-xs ${r.delta > 0 ? 'text-success' : r.delta < 0 ? 'text-danger' : 'text-muted'}`}>
                    {r.delta > 0 ? `+${r.delta}` : r.delta < 0 ? `−${Math.abs(r.delta)}` : '0'}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted">Este mes todavía no hay enlaces con etiquetas.</p>
          )}
        </section>
      </div>

      <section className={card}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <h2 className={cardTitle}>Etiquetas por mes</h2>
            <p className="text-[13px] text-muted">Últimos 6 meses · cada barra apila los enlaces por etiqueta principal</p>
          </div>
          <div className="flex flex-wrap items-center gap-3.5 text-xs text-muted">
            {[...topTags, OTHER_KEY].map(key => (
              <span key={key} className="inline-flex items-center gap-1.5 font-mono">
                <span className="w-2.5 h-2.5 rounded-[3px]" style={{ background: colorFor(key) }} />{key}
              </span>
            ))}
          </div>
        </div>
        <div
          role="img"
          aria-label={`Barras apiladas por etiqueta: ${stacks.map(s => `${s.label} ${s.total}`).join(', ')}`}
          className="flex flex-col gap-2"
        >
          <div className="relative h-[220px] ml-8">
            {stackScale.ticks.map(tick => (
              <div key={tick} aria-hidden="true" className="absolute inset-x-0 border-t border-grid" style={{ bottom: `${(tick / stackScale.top) * 100}%` }}>
                <span className="absolute -left-8 -top-[9px] w-6 text-right font-mono text-[11px] text-muted">{formatNumber(tick)}</span>
              </div>
            ))}
            <div className="absolute inset-0 flex items-stretch gap-7 px-4">
              {stacks.map(st => (
                <div key={st.label} className="flex-1 min-w-0 flex flex-col justify-end items-center gap-1.5">
                  <span className="font-mono text-xs font-medium">{st.total}</span>
                  <div
                    className="w-full max-w-[72px] flex flex-col-reverse gap-0.5 rounded-t-md rounded-b-sm overflow-hidden"
                    style={{ height: `${(st.total / stackScale.top) * 100}%` }}
                  >
                    {st.segs.filter(sg => sg.count > 0).map(sg => (
                      <div key={sg.key} className="min-h-[2px]" style={{ flex: `${sg.count} 1 0px`, background: colorFor(sg.key) }} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div aria-hidden="true" className="ml-8 flex gap-7 px-4">
            {stacks.map(st => (
              <span key={st.label} className="flex-1 min-w-0 text-center text-xs text-muted">{st.label}</span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
