import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Database,
  LoaderCircle,
  RotateCcw,
  Search,
  Trash2,
  XCircle,
} from 'lucide-react';

export interface UsageLogItem {
  id: string;
  timestamp: number;
  providerId: string;
  modelId: string;
  keyMask: string;
  keyOwner: string;
  purpose: string;
  inputTokens: number;
  outputTokens: number;
  cacheTokens: number;
  totalTokens: number;
  inputCost: number;
  outputCost: number;
  cacheCost: number;
  totalCost: number;
  durationMs: number;
  status: 'success' | 'error';
  errorMessage?: string;
}

function formatDateTime(ts: number): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '-';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function formatTokens(val: number): string {
  if (!val) return '0';
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}M`;
  if (val >= 1_000) return `${(val / 1_000).toFixed(1)}K`;
  return String(val);
}

function formatDuration(ms: number): string {
  if (!ms) return '-';
  const sec = ms / 1000;
  if (sec < 60) return `${sec.toFixed(1)}s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m}m ${s}s`;
}

export const ModelUsageLogsPanel: React.FC = () => {
  const [keyFilter, setKeyFilter] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('');
  const [modelFilter, setModelFilter] = useState('');
  const [rangeFilter, setRangeFilter] = useState<'all' | 'today' | '7d' | '30d'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'error'>('all');

  const [logs, setLogs] = useState<UsageLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({
        key: keyFilter.trim(),
        owner: ownerFilter.trim(),
        model: modelFilter.trim(),
        range: rangeFilter,
        status: statusFilter,
        page: '1',
        pageSize: '100',
      });
      const res = await fetch(`/opencode-api/model-settings/usage/logs?${qs.toString()}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || '读取调用日志失败');
      }
      const json = await res.json();
      setLogs(json.items || []);
      setTotal(json.total || 0);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [keyFilter, modelFilter, ownerFilter, rangeFilter, statusFilter]);

  useEffect(() => {
    void fetchLogs();
  }, [fetchLogs]);

  const handleReset = () => {
    setKeyFilter('');
    setOwnerFilter('');
    setModelFilter('');
    setRangeFilter('all');
    setStatusFilter('all');
  };

  const handleSyncSessions = async () => {
    setSyncing(true);
    try {
      await fetch('/opencode-api/model-settings/usage/sync-sessions', { method: 'POST' });
      await fetchLogs();
    } finally {
      setSyncing(false);
    }
  };

  const handleClearLogs = async () => {
    if (!window.confirm('确定清空全部模型调用使用记录吗？此操作不可恢复。')) return;
    await fetch('/opencode-api/model-settings/usage/logs', { method: 'DELETE' });
    await fetchLogs();
  };

  return (
    <div className="space-y-4">
      {/* 顶部多条件检索栏 */}
      <div className="bg-white rounded-2xl border border-[#C9C5FF] p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-[#080F35]/58 mb-1">
              用户秘钥
            </label>
            <input
              type="text"
              value={keyFilter}
              onChange={(e) => setKeyFilter(e.target.value)}
              placeholder="输入脱敏秘钥筛选"
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#C9C5FF] bg-white text-[#080F35] placeholder:text-[#080F35]/45 focus:outline-none focus:border-2 focus:border-[#0131CD]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#080F35]/58 mb-1">
              秘钥使用方 / 用途
            </label>
            <input
              type="text"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              placeholder="如：对话智能体"
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#C9C5FF] bg-white text-[#080F35] placeholder:text-[#080F35]/45 focus:outline-none focus:border-2 focus:border-[#0131CD]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#080F35]/58 mb-1">
              平台模型名
            </label>
            <input
              type="text"
              value={modelFilter}
              onChange={(e) => setModelFilter(e.target.value)}
              placeholder="输入模型 ID"
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#C9C5FF] bg-white text-[#080F35] placeholder:text-[#080F35]/45 focus:outline-none focus:border-2 focus:border-[#0131CD]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#080F35]/58 mb-1">
              时间范围
            </label>
            <select
              value={rangeFilter}
              onChange={(e) => setRangeFilter(e.target.value as 'all' | 'today' | '7d' | '30d')}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#C9C5FF] bg-white text-[#080F35] focus:outline-none focus:border-2 focus:border-[#0131CD]"
            >
              <option value="all">全部时间</option>
              <option value="today">今日</option>
              <option value="7d">近 7 天</option>
              <option value="30d">近 30 天</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-[#080F35]/58 mb-1">
              调用状态
            </label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'success' | 'error')}
              className="w-full px-3 py-1.5 text-xs rounded-lg border border-[#C9C5FF] bg-white text-[#080F35] focus:outline-none focus:border-2 focus:border-[#0131CD]"
            >
              <option value="all">全部状态</option>
              <option value="success">成功</option>
              <option value="error">失败</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-[#E8EFFF]">
          <div className="text-xs text-[#080F35]/58">
            共检索到 <span className="font-semibold text-[#080F35]">{total}</span> 条调用记录
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-xs text-[#080F35]/72 cursor-pointer"
            >
              <RotateCcw size={12.5} />
              <span>重置</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSyncSessions()}
              disabled={syncing}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-xs text-[#080F35] cursor-pointer disabled:opacity-50"
            >
              <Database size={12.5} className="text-[#0131CD]" />
              <span>{syncing ? '同步中...' : '同步历史调用'}</span>
            </button>
            {logs.length > 0 && (
              <button
                type="button"
                onClick={() => void handleClearLogs()}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#080F35] bg-[#080F35] hover:bg-[#080F35]/90 text-xs text-white cursor-pointer"
              >
                <Trash2 size={12.5} />
                <span>清空</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void fetchLogs()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0131CD] hover:bg-[#080F35] text-white text-xs font-medium cursor-pointer"
            >
              <Search size={12.5} />
              <span>搜索</span>
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="px-4 py-2.5 rounded-xl bg-[#080F35] border border-[#080F35] text-white text-xs">
          {error}
        </div>
      )}

      {/* 调用日志数据表格 */}
      <div className="bg-white rounded-2xl border border-[#C9C5FF] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left whitespace-nowrap">
            <thead className="bg-[#E8EFFF] border-b border-[#C9C5FF] text-[#080F35]/72">
              <tr>
                <th className="px-3.5 py-2.5 font-medium">时间</th>
                <th className="px-3.5 py-2.5 font-medium">平台模型名</th>
                <th className="px-3.5 py-2.5 font-medium">用户秘钥</th>
                <th className="px-3.5 py-2.5 font-medium">秘钥使用方</th>
                <th className="px-3.5 py-2.5 font-medium">秘钥用途</th>
                <th className="px-3 py-2.5 font-medium text-right">输入 Token</th>
                <th className="px-3.5 py-2.5 font-medium text-right">输出 Token</th>
                <th className="px-3.5 py-2.5 font-medium text-right">缓存 Token</th>
                <th className="px-3.5 py-2.5 font-medium text-right">总 Token</th>
                <th className="px-3.5 py-2.5 font-medium text-right">输入费用</th>
                <th className="px-3.5 py-2.5 font-medium text-right">输出费用</th>
                <th className="px-3.5 py-2.5 font-medium text-right">缓存费用</th>
                <th className="px-3.5 py-2.5 font-medium text-right">总费用</th>
                <th className="px-3.5 py-2.5 font-medium text-right">耗时</th>
                <th className="px-3.5 py-2.5 font-medium text-center">状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={15} className="py-12 text-center text-slate-400">
                    <span className="inline-flex items-center gap-2">
                      <LoaderCircle size={15} className="animate-spin" />
                      正在加载使用日志...
                    </span>
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={15} className="py-14 text-center text-slate-400">
                    暂无模型调用使用记录，在对话智能体发送消息后将自动采集真实 Token 与耗时明细。
                  </td>
                </tr>
              ) : (
                logs.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-3.5 py-2.5 text-slate-600 tabular-nums">
                      {formatDateTime(row.timestamp)}
                    </td>
                    <td className="px-3.5 py-2.5">
                      <div className="font-medium text-slate-900">{row.modelId}</div>
                      <div className="text-[10px] text-slate-400">{row.providerId}</div>
                    </td>
                    <td className="px-3.5 py-2.5">
                      <code className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-mono">
                        {row.keyMask}
                      </code>
                    </td>
                    <td className="px-3.5 py-2.5 text-slate-700">{row.keyOwner}</td>
                    <td className="px-3.5 py-2.5 text-slate-500 max-w-[160px] truncate" title={row.purpose}>
                      {row.purpose}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                      {formatTokens(row.inputTokens)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                      {formatTokens(row.outputTokens)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-700">
                      {formatTokens(row.cacheTokens)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                      {formatTokens(row.totalTokens)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-600">
                      ¥{Number(row.inputCost || 0).toFixed(4)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-600">
                      ¥{Number(row.outputCost || 0).toFixed(4)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-600">
                      ¥{Number(row.cacheCost || 0).toFixed(4)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold text-slate-900">
                      ¥{Number(row.totalCost || 0).toFixed(4)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right tabular-nums text-slate-600">
                      {formatDuration(row.durationMs)}
                    </td>
                    <td className="px-3.5 py-2.5 text-center">
                      {row.status === 'success' ? (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#B9FC01] text-[#080F35] text-[11px] font-medium"
                          title="调用成功"
                        >
                          <CheckCircle2 size={11} />
                          成功
                        </span>
                      ) : (
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#080F35] text-white text-[11px] font-medium"
                          title={row.errorMessage || '调用失败'}
                        >
                          <XCircle size={11} />
                          失败
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
