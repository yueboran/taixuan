/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 开发日志视图 (DevChangelogView)
 * 紧凑型快速提单、状态流转与完成记录工作台
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Clock,
  Plus,
  Search,
  Trash2,
  RotateCcw,
} from 'lucide-react';

export type TicketStatus = 'open' | 'in_progress' | 'done';
export type TicketKind = 'feature' | 'bug' | 'optimize';

export interface DevTicket {
  id: string;
  code: string;
  title: string;
  kind: TicketKind;
  module: string;
  status: TicketStatus;
  createdAt: string;
  completedAt?: string;
}

const STORAGE_KEY = 'taixuan_dev_changelog_tickets:v1';

const KIND_META: Record<TicketKind, { label: string; cls: string }> = {
  feature: { label: '需求', cls: 'bg-[#E8EFFF] text-[#0131CD] border-[#C9C5FF]' },
  bug: { label: '缺陷', cls: 'bg-rose-50 text-rose-700 border-rose-200' },
  optimize: { label: '优化', cls: 'bg-amber-50 text-amber-700 border-amber-200' },
};

const STATUS_META: Record<TicketStatus, { label: string; cls: string }> = {
  open: { label: '已提单', cls: 'bg-slate-100 text-[#080F35]/75 border-slate-200' },
  in_progress: { label: '进行中', cls: 'bg-[#E8EFFF] text-[#0131CD] border-[#C9C5FF]' },
  done: { label: '已完成', cls: 'bg-[#B9FC01]/35 text-[#080F35] border-[#B9FC01]' },
};

const MODULE_OPTIONS = ['太玄手记', '拾卷', '万象归枢', '太玄大殿', '架构与工程', '其他'];

const INITIAL_TICKETS: DevTicket[] = [
  {
    id: 'tk-104',
    code: '#104',
    title: '太玄手记支持 Word / Markdown / Excel / CSV / PDF 多格式导入',
    kind: 'feature',
    module: '太玄手记',
    status: 'done',
    createdAt: '2026-12-21 11:40',
    completedAt: '2026-12-21 11:45',
  },
  {
    id: 'tk-103',
    code: '#103',
    title: '太玄手记右上角支持按目录切分左右滚动阅读模式',
    kind: 'feature',
    module: '太玄手记',
    status: 'done',
    createdAt: '2026-12-21 16:05',
    completedAt: '2026-12-21 16:11',
  },
  {
    id: 'tk-102',
    code: '#102',
    title: '网站快速导航改造为扇形错落卡片轮播与总卡片数指示',
    kind: 'optimize',
    module: '太玄大殿',
    status: 'done',
    createdAt: '2026-12-21 14:03',
    completedAt: '2026-12-21 14:08',
  },
  {
    id: 'tk-101',
    code: '#101',
    title: '拾卷新增按章节新建与管理的沉浸式写作工作台',
    kind: 'feature',
    module: '拾卷',
    status: 'done',
    createdAt: '2026-12-16 09:36',
    completedAt: '2026-12-16 09:41',
  },
];

function formatNow(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function loadTickets(): DevTicket[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_TICKETS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : INITIAL_TICKETS;
  } catch {
    return INITIAL_TICKETS;
  }
}

export const DevChangelogView: React.FC = () => {
  const [tickets, setTickets] = useState<DevTicket[]>(loadTickets);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftKind, setDraftKind] = useState<TicketKind>('feature');
  const [draftModule, setDraftModule] = useState<string>('太玄手记');
  const [statusFilter, setStatusFilter] = useState<'all' | TicketStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(tickets));
    } catch {
      // 忽略受限存储环境错误
    }
  }, [tickets]);

  const counts = useMemo(() => {
    let open = 0;
    let inProgress = 0;
    let done = 0;
    for (const t of tickets) {
      if (t.status === 'open') open += 1;
      else if (t.status === 'in_progress') inProgress += 1;
      else done += 1;
    }
    return { all: tickets.length, open, in_progress: inProgress, done };
  }, [tickets]);

  const visibleTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (!q) return true;
      return (
        t.title.toLowerCase().includes(q) ||
        t.module.toLowerCase().includes(q) ||
        t.code.toLowerCase().includes(q)
      );
    });
  }, [tickets, statusFilter, searchQuery]);

  const handleSubmitTicket = (e: React.FormEvent) => {
    e.preventDefault();
    const title = draftTitle.trim();
    if (!title) return;

    const maxNum = tickets.reduce((max, item) => {
      const n = Number(item.code.replace('#', ''));
      return Number.isFinite(n) && n > max ? n : max;
    }, 100);

    const newTicket: DevTicket = {
      id: `tk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      code: `#${maxNum + 1}`,
      title,
      kind: draftKind,
      module: draftModule,
      status: 'open',
      createdAt: formatNow(),
    };

    setTickets((prev) => [newTicket, ...prev]);
    setDraftTitle('');
  };

  const updateTicketStatus = (id: string, nextStatus: TicketStatus) => {
    setTickets((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        return {
          ...t,
          status: nextStatus,
          completedAt: nextStatus === 'done' ? formatNow() : undefined,
        };
      })
    );
  };

  const deleteTicket = (id: string) => {
    setTickets((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <div className="min-h-[calc(100vh-64px)] w-full bg-[#E8EFFF]/55 p-4 sm:p-5">
      <div className="mx-auto w-full max-w-5xl space-y-3">
        {/* 1. 紧凑型快速输入提单栏 */}
        <form
          onSubmit={handleSubmitTicket}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 rounded-2xl border border-[#C9C5FF] bg-white p-2.5 shadow-2xs"
        >
          <input
            type="text"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            placeholder="快速输入开发需求、待修缺陷或优化事项，回车直接提单…"
            aria-label="快速输入提单内容"
            className="min-w-0 flex-1 rounded-xl border border-[#E8EFFF] bg-[#FAFBFD] px-3.5 py-2 text-sm text-[#080F35] placeholder:text-[#080F35]/40 focus:border-[#0131CD] focus:bg-white focus:outline-none"
          />

          <div className="flex items-center gap-2 shrink-0">
            <select
              aria-label="提单类型"
              value={draftKind}
              onChange={(e) => setDraftKind(e.target.value as TicketKind)}
              className="h-9 rounded-xl border border-[#E8EFFF] bg-[#F8FAFF] px-2.5 text-xs font-semibold text-[#080F35] focus:border-[#0131CD] focus:outline-none cursor-pointer"
            >
              <option value="feature">需求</option>
              <option value="bug">缺陷</option>
              <option value="optimize">优化</option>
            </select>

            <select
              aria-label="所属模块"
              value={draftModule}
              onChange={(e) => setDraftModule(e.target.value)}
              className="h-9 rounded-xl border border-[#E8EFFF] bg-[#F8FAFF] px-2.5 text-xs font-semibold text-[#080F35] focus:border-[#0131CD] focus:outline-none cursor-pointer"
            >
              {MODULE_OPTIONS.map((mod) => (
                <option key={mod} value={mod}>
                  {mod}
                </option>
              ))}
            </select>

            <button
              type="submit"
              disabled={!draftTitle.trim()}
              className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#0131CD] hover:bg-[#080F35] px-4 text-xs font-semibold text-white shadow-2xs transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Plus size={14} strokeWidth={2.5} />
              <span>提单</span>
            </button>
          </div>
        </form>

        {/* 2. 状态筛选与搜索条 */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#C9C5FF]/70 bg-white px-3 py-2">
          <div className="flex flex-wrap items-center gap-1" role="tablist" aria-label="工单状态筛选">
            {(
              [
                { key: 'all', label: '全部', count: counts.all },
                { key: 'open', label: '已提单', count: counts.open },
                { key: 'in_progress', label: '进行中', count: counts.in_progress },
                { key: 'done', label: '已完成', count: counts.done },
              ] as const
            ).map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setStatusFilter(tab.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0131CD] text-white font-semibold'
                      : 'text-[#080F35]/70 hover:bg-[#E8EFFF] hover:text-[#0131CD] font-medium'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10.5px] tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-[#E8EFFF] text-[#0131CD]'
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-56">
            <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[#080F35]/40" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索工单标题或模块…"
              aria-label="搜索工单"
              className="w-full rounded-lg border border-[#E8EFFF] bg-[#FAFBFD] py-1.5 pl-8 pr-2.5 text-xs text-[#080F35] focus:border-[#0131CD] focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* 3. 高密度工单列表 */}
        <div className="overflow-hidden rounded-2xl border border-[#C9C5FF]/80 bg-white shadow-2xs divide-y divide-[#E8EFFF]">
          {visibleTickets.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#080F35]/50">
              暂无符合条件的开发工单，在上方输入框快速提单吧。
            </div>
          ) : (
            visibleTickets.map((ticket) => {
              const kindInfo = KIND_META[ticket.kind];
              const statusInfo = STATUS_META[ticket.status];
              const isDone = ticket.status === 'done';

              return (
                <div
                  key={ticket.id}
                  className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 px-3.5 py-2.5 transition-colors hover:bg-[#F8FAFF] ${
                    isDone ? 'bg-[#FAFBFD]/70' : ''
                  }`}
                >
                  {/* 左侧：一键完成勾选 + 单号 + 类型 + 标题 */}
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => updateTicketStatus(ticket.id, isDone ? 'open' : 'done')}
                      title={isDone ? '重新打开工单' : '标记为已完成'}
                      aria-label={isDone ? `重开 ${ticket.title}` : `完成 ${ticket.title}`}
                      className="shrink-0 text-[#0131CD] hover:scale-110 transition-transform cursor-pointer"
                    >
                      {isDone ? (
                        <CheckCircle2 size={17} className="text-[#0131CD]" />
                      ) : ticket.status === 'in_progress' ? (
                        <Clock size={17} className="text-[#0131CD]" />
                      ) : (
                        <Circle size={17} className="text-[#080F35]/35 hover:text-[#0131CD]" />
                      )}
                    </button>

                    <span className="shrink-0 font-mono text-[11px] font-semibold text-[#080F35]/45">
                      {ticket.code}
                    </span>

                    <span className={`shrink-0 rounded border px-1.5 py-0.5 text-[10.5px] font-semibold ${kindInfo.cls}`}>
                      {kindInfo.label}
                    </span>

                    <span
                      className={`min-w-0 truncate text-[13.5px] font-medium ${
                        isDone ? 'line-through text-[#080F35]/45' : 'text-[#080F35]'
                      }`}
                      title={ticket.title}
                    >
                      {ticket.title}
                    </span>
                  </div>

                  {/* 右侧：模块 + 时间 + 状态切换操作 */}
                  <div className="flex shrink-0 items-center gap-2 pl-7 sm:pl-0">
                    <span className="rounded-md bg-[#E8EFFF]/80 px-2 py-0.5 text-[11px] font-medium text-[#080F35]/75">
                      {ticket.module}
                    </span>

                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusInfo.cls}`}>
                      {statusInfo.label}
                    </span>

                    <span className="hidden md:inline text-[11px] text-[#080F35]/45 tabular-nums">
                      {isDone && ticket.completedAt ? `完成 ${ticket.completedAt}` : ticket.createdAt}
                    </span>

                    {ticket.status === 'open' && (
                      <button
                        type="button"
                        onClick={() => updateTicketStatus(ticket.id, 'in_progress')}
                        className="rounded-lg border border-[#C9C5FF] bg-white px-2 py-1 text-[11px] font-semibold text-[#0131CD] hover:bg-[#E8EFFF] cursor-pointer transition-colors"
                      >
                        开始
                      </button>
                    )}

                    {ticket.status !== 'done' ? (
                      <button
                        type="button"
                        onClick={() => updateTicketStatus(ticket.id, 'done')}
                        className="rounded-lg bg-[#0131CD] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#080F35] cursor-pointer transition-colors"
                      >
                        完成
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => updateTicketStatus(ticket.id, 'open')}
                        title="重新打开"
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E8EFFF] bg-white px-2 py-1 text-[11px] text-[#080F35]/65 hover:border-[#C9C5FF] hover:text-[#0131CD] cursor-pointer transition-colors"
                      >
                        <RotateCcw size={11} />
                        <span>重开</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => deleteTicket(ticket.id)}
                      title="删除工单"
                      aria-label={`删除 ${ticket.title}`}
                      className="rounded-lg p-1 text-[#080F35]/35 hover:bg-rose-50 hover:text-rose-600 cursor-pointer transition-colors"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default DevChangelogView;
