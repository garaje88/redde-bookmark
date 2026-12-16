interface DashboardStatsProps {
  totalLinks: number;
  totalCollections: number;
  totalTags: number;
  pinnedCount: number;
}

export default function DashboardStats({
  totalLinks,
  totalCollections,
  totalTags,
  pinnedCount
}: DashboardStatsProps) {
  const stats = [
    { label: 'Enlaces', value: totalLinks },
    { label: 'Colecciones', value: totalCollections },
    { label: 'Etiquetas', value: totalTags },
    { label: 'Fijados', value: pinnedCount }
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      {stats.map(stat => (
        <div key={stat.label} className="px-5 py-[18px] bg-surface border border-line rounded-xl flex flex-col gap-1.5">
          <span className="text-[13px] text-muted">{stat.label}</span>
          <span className="font-display text-[30px] leading-tight font-semibold tracking-tight">
            {stat.value.toLocaleString('es')}
          </span>
        </div>
      ))}
    </div>
  );
}
