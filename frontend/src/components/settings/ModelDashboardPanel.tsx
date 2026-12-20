import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  BarChart3,
  Clock,
  Coins,
  Database,
  LoaderCircle,
  RefreshCw,
  Zap,
} from 'lucide-react';

export interface DashboardStatsResponse {
  range: string;
  todayTokens: {
    total: number;
    input: number;
    output: number;
    cache: number;
    cost: number;
  };
  totalTokens: {
    total: number;
    input: number;
    output: number;
    cache: number;
    cost: number;
  };
  requests: {
    total: number;
    today: number;
    successRate: number;
    avgDurationMs: number;
  };
  modelDistribution: Array<{
    providerId: string;
    modelId: string;
    requests: number;
    inputTokens: number;
    outputTokens: number;
    cacheTokens: number;
    totalTokens: number;
    totalCost: number;
    ratio: number;
  }>;
  trend: Array<{
    date: string;
    input: number;
    output: number;
    cache: number;
    total: number;
    cost: number;
    requests: number;
  }>;
}

const DONUT_COLORS = [
  '#0131CD',
  '#080F35',
  '#B9FC01',
  '#C9C5FF',
  '#E8EFFF',
  '#0131CD',
  '#080F35',
  '#C9C5FF',
];

function formatCompactTokens(val: number): string {
  if (!val) return '0';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return String(val);
}

function formatCost(val: number): string {
  return `¥${(Number(val) || 0).toFixed(4)}`;
}

export const ModelDashboardPanel: React.FC = () => {
  const [range, setRange] = useState<'today' | '7d' | '30d' | 'all'>('7d');
  const [metricMode, setMetricMode] = useState<'tokens' | 'cost'>('tokens');
  const [stats, setStats] = useState<DashboardStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');

  const loadStats = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/opencode-api/model-settings/usage/dashboard?range=${range}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || '加载仪表盘数据失败');
      }
      const json: DashboardStatsResponse = await res.json();
      setStats(json);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void loadStats();
  }, [loadStats]);

  const handleSyncSessions = async () => {
    setSyncing(true);
    try {
      await fetch('/opencode-api/model-settings/usage/sync-sessions', { method: 'POST' });
      await loadStats();
    } catch {
      // 忽略同步异常，保留当前展示
    } finally {
      setSyncing(false);
    }
  };

  // 构建环形图圆弧数据
  const donutSegments = (() => {
    const dist = stats?.modelDistribution || [];
    const totalVal = dist.reduce(
      (acc, cur) => acc + (metricMode === 'cost' ? cur.totalCost : cur.totalTokens),
      0
    );
    if (totalVal <= 0) return [];
    const radius = 54;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return dist.slice(0, 8).map((item, idx) => {
      const val = metricMode === 'cost' ? item.totalCost : item.totalTokens;
      const frac = val / totalVal;
      const dash = frac * circumference;
      const seg = {
        key: `${item.providerId}-${item.modelId}`,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
        dasharray: `${dash} ${circumference - dash}`,
        dashoffset: -offset,
      };
      offset += dash;
      return seg;
    });
  })();

  // 构建折线图 SVG 坐标
  const trendData = stats?.trend || [];
  const chartW = 520;
  const chartH = 210;
  const padL = 48;
  const padR = 16;
  const padT = 18;
  const padB = 28;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;

  const maxTrendVal = Math.max(
    1,
    ...trendData.map((d) => (metricMode === 'cost' ? d.cost : d.total))
  );

  const buildPolyline = (getter: (d: DashboardStatsResponse['trend'][number]) => number) => {
    if (trendData.length === 0) return '';
    return trendData
      .map((d, idx) => {
        const x =
          trendData.length === 1
            ? padL + innerW / 2
            : padL + (idx / (trendData.length - 1)) * innerW;
        const y = padT + innerH - (getter(d) / maxTrendVal) * innerH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  return (
    <div className="space-y-4">
      {/* 顶部控制栏：时间范围 + 计量/计费模式切换 */}
      <div className="bg-white rounded-2xl border border-[#C9C5FF] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="text-xs font-medium text-[#080F35]/58">时间范围：</span>
          <div className="flex items-center p-0.5 rounded-lg bg-[#E8EFFF] border border-[#C9C5FF] text-xs">
            {[
              { id: 'today', label: '今日' },
              { id: '7d', label: '近一周' },
              { id: '30d', label: '近一月' },
              { id: 'all', label: '全部时间' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setRange(item.id as 'today' | '7d' | '30d' | 'all')}
                className={`px-2.5 py-1 rounded-md font-medium cursor-pointer transition-all ${
                  range === item.id
                    ? 'bg-white text-[#0131CD] shadow-2xs font-semibold'
                    : 'text-[#080F35]/58 hover:text-[#080F35]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center p-0.5 rounded-lg bg-[#E8EFFF] border border-[#C9C5FF] text-xs">
            <button
              type="button"
              onClick={() => setMetricMode('tokens')}
              className={`px-3 py-1 rounded-md font-medium cursor-pointer transition-all ${
                metricMode === 'tokens'
                  ? 'bg-[#0131CD] text-white shadow-2xs'
                  : 'text-[#080F35]/72 hover:text-[#080F35]'
              }`}
            >
              计量模式
            </button>
            <button
              type="button"
              onClick={() => setMetricMode('cost')}
              className={`px-3 py-1 rounded-md font-medium cursor-pointer transition-all ${
                metricMode === 'cost'
                  ? 'bg-[#0131CD] text-white shadow-2xs'
                  : 'text-[#080F35]/72 hover:text-[#080F35]'
              }`}
            >
              计费模式
            </button>
          </div>

          <button
            type="button"
            onClick={() => void handleSyncSessions()}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-xs font-medium text-[#080F35] cursor-pointer disabled:opacity-50"
            title="从 OpenCode 历史会话中同步 Token 统计"
          >
            <Database size={12.5} className={syncing ? 'animate-pulse text-[#0131CD]' : 'text-[#0131CD]'} />
            <span>{syncing ? '同步中...' : '同步历史会话'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadStats()}
            disabled={loading}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-xs font-medium text-[#080F35] cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={12.5} className={loading ? 'animate-spin text-[#0131CD]' : 'text-[#0131CD]'} />
            <span>刷新</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-xl bg-[#080F35] border border-[#080F35] text-white text-xs">
          {error}
        </div>
      )}

      {/* 3 张核心 KPI 指标卡片 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-[#C9C5FF] p-4 flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#B9FC01] border border-[#080F35]/20 text-[#080F35] flex items-center justify-center shrink-0">
            {metricMode === 'cost' ? <Coins size={18} /> : <Zap size={18} />}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-[#080F35]/58">
              {metricMode === 'cost' ? '今日费用' : '今日 Token'}
            </div>
            <div className="text-2xl font-bold text-[#080F35] mt-0.5 tabular-nums">
              {loading && !stats
                ? '...'
                : metricMode === 'cost'
                ? formatCost(stats?.todayTokens.cost || 0)
                : formatCompactTokens(stats?.todayTokens.total || 0)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1 truncate">
              输入: {formatCompactTokens(stats?.todayTokens.input || 0)} · 输出:{' '}
              {formatCompactTokens(stats?.todayTokens.output || 0)} · 缓存:{' '}
              {formatCompactTokens(stats?.todayTokens.cache || 0)}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF]/70 text-[#0131CD] flex items-center justify-center shrink-0">
            <BarChart3 size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">
              {metricMode === 'cost' ? '累计费用' : '累计 Token'}
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5 tabular-nums">
              {loading && !stats
                ? '...'
                : metricMode === 'cost'
                ? formatCost(stats?.totalTokens.cost || 0)
                : formatCompactTokens(stats?.totalTokens.total || 0)}
            </div>
            <div className="text-[11px] text-slate-400 mt-1 truncate">
              输入: {formatCompactTokens(stats?.totalTokens.input || 0)} · 输出:{' '}
              {formatCompactTokens(stats?.totalTokens.output || 0)} · 缓存:{' '}
              {formatCompactTokens(stats?.totalTokens.cache || 0)}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/90 p-4 flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#B9FC01] border border-[#C9C5FF]/70 text-[#080F35] flex items-center justify-center shrink-0">
            <Activity size={18} />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">请求数</div>
            <div className="text-2xl font-bold text-slate-900 mt-0.5 tabular-nums">
              {loading && !stats ? '...' : stats?.requests.total || 0}
            </div>
            <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2">
              <span>今日 {stats?.requests.today || 0} 次</span>
              <span>· 成功率 {stats?.requests.successRate ?? 100}%</span>
              <span className="inline-flex items-center gap-0.5">
                <Clock size={10} />
                {stats?.requests.avgDurationMs
                  ? `${(stats.requests.avgDurationMs / 1000).toFixed(1)}s`
                  : '0s'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 下方双栏图表区：模型分布 + Token 使用趋势 */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* 模型分布 */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">模型分布</h3>
            <span className="text-[11px] text-slate-400">
              {stats?.modelDistribution.length || 0} 个活跃模型
            </span>
          </div>

          {loading && !stats ? (
            <div className="h-56 flex items-center justify-center text-slate-400 text-xs gap-2">
              <LoaderCircle size={16} className="animate-spin" />
              <span>加载中...</span>
            </div>
          ) : !stats || stats.modelDistribution.length === 0 ? (
            <div className="h-56 flex flex-col items-center justify-center text-slate-400 text-xs text-center gap-2">
              <BarChart3 size={24} className="text-slate-300" />
              <span>当前时间范围内暂无模型调用数据</span>
              <button
                type="button"
                onClick={() => void handleSyncSessions()}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium cursor-pointer"
              >
                同步 OpenCode 历史会话记录
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-4 items-center">
              {/* SVG 环形图 */}
              <div className="relative w-[144px] h-[144px] mx-auto">
                <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90">
                  <circle
                    cx="70"
                    cy="70"
                    r="54"
                    fill="none"
                    stroke="#E8EFFF"
                    strokeWidth="16"
                  />
                  {donutSegments.map((seg) => (
                    <circle
                      key={seg.key}
                      cx="70"
                      cy="70"
                      r="54"
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="16"
                      strokeDasharray={seg.dasharray}
                      strokeDashoffset={seg.dashoffset}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                  <span className="text-sm font-bold text-slate-900 tabular-nums">
                    {metricMode === 'cost'
                      ? formatCost(stats.totalTokens.cost)
                      : formatCompactTokens(stats.totalTokens.total)}
                  </span>
                  <span className="text-[10px] text-slate-400">总计</span>
                </div>
              </div>

              {/* 分布明细表 */}
              <div className="overflow-x-auto max-h-56 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-100">
                      <th className="text-left py-1.5 font-medium">模型</th>
                      <th className="text-right py-1.5 font-medium">请求数</th>
                      <th className="text-right py-1.5 font-medium">
                        {metricMode === 'cost' ? '费用' : '累计 Token'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stats.modelDistribution.map((row, idx) => (
                      <tr key={`${row.providerId}-${row.modelId}`} className="hover:bg-slate-50/70">
                        <td className="py-2 pr-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{
                                backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length],
                              }}
                            />
                            <span className="font-medium text-slate-800 truncate max-w-[150px]" title={row.modelId}>
                              {row.modelId}
                            </span>
                          </div>
                        </td>
                        <td className="py-2 text-right text-slate-600 tabular-nums">
                          {row.requests}
                        </td>
                        <td className="py-2 text-right font-medium text-slate-800 tabular-nums">
                          {metricMode === 'cost'
                            ? formatCost(row.totalCost)
                            : formatCompactTokens(row.totalTokens)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Token 使用趋势 */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              {metricMode === 'cost' ? '费用使用趋势' : 'Token 使用趋势'}
            </h3>
            <div className="flex items-center gap-3 text-[11px] text-slate-500">
              {metricMode === 'tokens' ? (
                <>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#0131CD]" />
                    输入
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#B9FC01]" />
                    输出
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#0131CD]" />
                    缓存
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-[#C9C5FF]" />
                    总 Token
                  </span>
                </>
              ) : (
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#C9C5FF]" />
                  每日费用 (¥)
                </span>
              )}
            </div>
          </div>

          <div className="flex-1 flex items-center justify-center">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="w-full h-52">
              {/* 横向网格与 Y 轴刻度 */}
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padT + innerH - ratio * innerH;
                const val = maxTrendVal * ratio;
                return (
                  <g key={ratio}>
                    <line
                      x1={padL}
                      y1={y}
                      x2={chartW - padR}
                      y2={y}
                      stroke="#E8EFFF"
                      strokeWidth="1"
                    />
                    <text
                      x={padL - 6}
                      y={y + 3}
                      textAnchor="end"
                      fontSize="9.5"
                      fill="rgba(8, 15, 53, 0.45)"
                    >
                      {metricMode === 'cost'
                        ? val.toFixed(2)
                        : formatCompactTokens(Math.round(val))}
                    </text>
                  </g>
                );
              })}

              {/* 折线 */}
              {trendData.length > 0 && (
                <>
                  {metricMode === 'tokens' && (
                    <>
                      <polyline
                        fill="none"
                        stroke="#0131CD"
                        strokeWidth="2"
                        points={buildPolyline((d) => d.input)}
                      />
                      <polyline
                        fill="none"
                        stroke="#B9FC01"
                        strokeWidth="2"
                        points={buildPolyline((d) => d.output)}
                      />
                      <polyline
                        fill="none"
                        stroke="#C9C5FF"
                        strokeWidth="2"
                        points={buildPolyline((d) => d.cache)}
                      />
                    </>
                  )}
                  <polyline
                    fill="none"
                    stroke="#C9C5FF"
                    strokeWidth="2.2"
                    points={buildPolyline((d) =>
                      metricMode === 'cost' ? d.cost : d.total
                    )}
                  />
                </>
              )}

              {/* X 轴日期标签（最多抽样显示 8 个） */}
              {trendData.map((d, idx) => {
                const step = Math.max(1, Math.ceil(trendData.length / 8));
                if (idx % step !== 0 && idx !== trendData.length - 1) return null;
                const x =
                  trendData.length === 1
                    ? padL + innerW / 2
                    : padL + (idx / (trendData.length - 1)) * innerW;
                return (
                  <text
                    key={d.date}
                    x={x}
                    y={chartH - 6}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill="rgba(8, 15, 53, 0.45)"
                  >
                    {d.date}
                  </text>
                );
              })}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};
