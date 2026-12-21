import type { BossJobItem } from './BossWorkspace';

export function BossAnalytics({ jobs }: { jobs: BossJobItem[] }) {
  if (!jobs.length) return <p className="p-8 text-center">暂无入库职位，采集后可查看分布。</p>;
  const groups = [
    { label: '城市', values: jobs.map(job => job.city) },
    { label: '公司', values: jobs.map(job => job.company) },
    { label: '职位标签', values: jobs.flatMap(job => [...new Set(job.tags)]) },
  ];
  return <section className="p-5">
    <h2 className="mb-4 font-bold">已入库 {jobs.length} 个职位 · 各项按职位数展示前 10 名</h2>
    <div className="grid gap-4 lg:grid-cols-3">{groups.map(({label, values}) => {
      const counts = new Map<string, number>();
      for (const value of values) if (value) counts.set(value, (counts.get(value) ?? 0) + 1);
      return <div key={label} className="rounded-2xl bg-white p-5">
        <h3 className="font-bold mb-3">{label}</h3>
        {!counts.size && '暂无数据'}
        {[...counts].sort((a,b) => b[1] - a[1]).slice(0,10).map(([name,count]) =>
          <div key={name} className="flex justify-between gap-3 py-2 text-sm"><span>{name}</span><strong>{count}</strong></div>)}
      </div>;
    })}</div>
  </section>;
}
