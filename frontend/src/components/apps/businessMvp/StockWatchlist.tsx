import { Fragment, useEffect, useMemo, useState } from 'react';
import {
  AShareClassification,
  AShareListing,
  fetchAShareCatalog,
  fetchAShareClassification,
} from '../../../services/stockService';
import { StockResearchItem } from './businessMvpTypes';

const pageSize = 30;

function stockKey(stock: Pick<StockResearchItem, 'market' | 'ticker'>) {
  return stock.market === 'A_SHARE' ? stock.ticker.split('.')[0] : stock.ticker.toUpperCase();
}

interface StockWatchlistProps {
  stocks: StockResearchItem[];
  onAddStock: (stock: StockResearchItem) => void;
  onUpdateStock: (stock: StockResearchItem) => void;
}

interface WatchlistRow extends AShareListing {
  stock?: StockResearchItem;
}

export function StockWatchlist({ stocks, onAddStock, onUpdateStock }: StockWatchlistProps) {
  const [mode, setMode] = useState<'saved' | 'catalog'>('saved');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [catalog, setCatalog] = useState<AShareListing[]>([]);
  const [catalogStatus, setCatalogStatus] = useState<'loading' | 'ready' | 'stale' | 'error'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState<string>();
  const [classifications, setClassifications] = useState<Record<string, AShareClassification | 'loading' | 'error'>>({});

  useEffect(() => {
    const controller = new AbortController();
    setCatalogStatus('loading');
    fetchAShareCatalog(controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setCatalog(result.stocks);
      setCatalogStatus(result.stale ? 'stale' : 'ready');
    }).catch(() => {
      if (!controller.signal.aborted) setCatalogStatus('error');
    });
    return () => controller.abort();
  }, [attempt]);

  const savedByKey = useMemo(() => new Map(stocks.map(stock => [stockKey(stock), stock])), [stocks]);
  const catalogByCode = useMemo(() => new Map(catalog.map(stock => [stock.ticker.split('.')[0], stock])), [catalog]);
  const saved = stocks.filter(stock => stock.isStarred);
  const listings: WatchlistRow[] = mode === 'catalog' ? catalog : saved.map(stock => {
    const listing = stock.market === 'A_SHARE' ? catalogByCode.get(stockKey(stock)) : undefined;
    return {
      ticker: listing?.ticker ?? stock.ticker,
      name: listing?.name ?? stock.name,
      industry: listing?.industry ?? (stock.market === 'A_SHARE' ? '' : stock.sector),
      stock,
    };
  });
  const term = query.trim().toLowerCase();
  const rows = listings.filter(row =>
    [row.name, row.ticker, row.industry].some(value => value.toLowerCase().includes(term)),
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const visiblePage = Math.min(page, pageCount - 1);

  function loadClassification(ticker: string) {
    setClassifications(previous => ({ ...previous, [ticker]: 'loading' }));
    fetchAShareClassification(ticker).then(result => {
      setClassifications(previous => ({ ...previous, [ticker]: result }));
    }).catch(() => {
      setClassifications(previous => ({ ...previous, [ticker]: 'error' }));
    });
  }

  function toggleStock(row: AShareListing, existing?: StockResearchItem) {
    if (existing) {
      onUpdateStock({ ...existing, isStarred: !existing.isStarred });
      return;
    }
    onAddStock({
      id: `a-share-${row.ticker}`,
      ticker: row.ticker,
      name: row.name,
      market: 'A_SHARE',
      marketLabel: 'A股',
      sector: row.industry,
      currency: '¥',
      price: 0,
      changePercent: 0,
      changeAmount: 0,
      marketCap: '--',
      peTtm: 0,
      pb: 0,
      ps: 0,
      revenueGrowth: '--',
      grossMargin: '--',
      netMargin: '--',
      roe: '--',
      thesis: '',
      catalysts: [],
      risks: [],
      isStarred: true,
      rating: 'WATCH',
      updatedAt: '',
      quarterlyTrend: [],
    });
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 text-slate-900">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(['saved', 'catalog'] as const).map(view => (
          <button key={view} type="button" aria-pressed={mode === view}
            className={`rounded-lg px-3 py-2 text-sm font-medium ${mode === view ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}
            onClick={() => { setMode(view); setPage(0); setExpanded(undefined); }}>
            {view === 'saved' ? `我的自选 (${saved.length})` : `全部 A 股${catalog.length ? ` (${catalog.length})` : ''}`}
          </button>
        ))}
        <input type="search" aria-label="搜索标的" placeholder="搜索代码、名称或行业"
          className="ml-auto min-w-0 rounded-lg border border-slate-200 px-3 py-2 text-sm"
          value={query} onChange={event => { setQuery(event.target.value); setPage(0); setExpanded(undefined); }} />
      </div>
      {mode === 'catalog' && catalogStatus === 'loading' && <p role="status" className="py-4 text-sm">正在加载沪深京 A 股目录…</p>}
      {(catalogStatus === 'error' || catalogStatus === 'stale') && (
        <p role="status" className="mb-3 text-sm text-slate-600">
          {catalogStatus === 'stale' ? '目录刷新失败，正在显示上次完整目录。' : 'A 股目录暂不可用。'}
          <button type="button" className="ml-2 text-blue-700 underline" onClick={() => setAttempt(value => value + 1)}>重试</button>
        </p>
      )}
      {rows.length ? (
        <div className="overflow-x-auto">
          <table aria-label={mode === 'catalog' ? '全部 A 股' : '我的自选'} className="w-full min-w-[560px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr>
              <th scope="col" className="px-3 py-2">代码</th>
              <th scope="col" className="px-3 py-2">名称</th>
              <th scope="col" className="px-3 py-2">所属行业</th>
              <th scope="col" className="px-3 py-2">板块与概念</th>
              <th scope="col" className="px-3 py-2">自选</th>
            </tr></thead>
            <tbody>
              {rows.slice(visiblePage * pageSize, (visiblePage + 1) * pageSize).map(row => {
                const existing = row.stock ?? savedByKey.get(row.ticker.split('.')[0]);
                const ticker = row.ticker;
                const isAShare = !existing || existing.market === 'A_SHARE';
                const canClassify = isAShare && /^\d{6}\.(SH|SZ|BJ)$/.test(ticker);
                const classification = classifications[ticker];
                return (
                  <Fragment key={existing?.id ?? ticker}>
                    <tr className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-600">{ticker}</td>
                      <th scope="row" className="whitespace-nowrap px-3 py-2 font-medium">{row.name}</th>
                      <td className="px-3 py-2">{row.industry || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-2">
                        {canClassify ? <button type="button" className="text-blue-700 hover:underline"
                          aria-label={`${row.name}的板块与概念`} aria-expanded={expanded === ticker}
                          onClick={() => {
                            setExpanded(expanded === ticker ? undefined : ticker);
                            if (!classification) loadClassification(ticker);
                          }}>{expanded === ticker ? '收起' : '查看'}</button> : '—'}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <button type="button" aria-label={`${existing?.isStarred ? '移出自选' : '加入自选'} ${row.name}`}
                          className={existing?.isStarred ? 'text-slate-600 hover:underline' : 'font-medium text-blue-700 hover:underline'}
                          onClick={() => toggleStock(row, existing)}>
                          {existing?.isStarred ? '移出' : '+ 加入'}
                        </button>
                      </td>
                    </tr>
                    {expanded === ticker && (
                      <tr className="bg-slate-50"><td colSpan={5} className="space-y-1 px-3 py-3">
                        {classification === 'loading' && <p role="status">正在查询板块与概念…</p>}
                        {classification === 'error' && <p role="status">板块与概念暂不可用。
                          <button type="button" onClick={() => loadClassification(ticker)} className="ml-2 text-blue-700 underline">重试</button>
                        </p>}
                        {classification && typeof classification === 'object' && <>
                          <p><strong>板块</strong>　{classification.boards.join('、') || '暂无数据'}</p>
                          <p><strong>概念</strong>　{classification.conceptsUnavailable ? '概念接口暂不可用' : classification.concepts.join('、') || '暂无数据'}
                            {classification.conceptsUnavailable && <button type="button" onClick={() => loadClassification(ticker)} className="ml-2 text-blue-700 underline">重试</button>}
                          </p>
                        </>}
                      </td></tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (mode === 'saved' || catalogStatus === 'ready' || catalogStatus === 'stale') && (
        <p role="status" className="py-6 text-center text-sm text-slate-600">
          {query.trim() ? '没有匹配的标的。' : '暂无标的，可在「全部 A 股」中加入自选。'}
        </p>
      )}
      {pageCount > 1 && (
        <nav aria-label="标的列表分页" className="mt-4 flex items-center justify-end gap-3 text-sm">
          <button type="button" className="rounded border px-2 py-1 disabled:opacity-40" disabled={visiblePage === 0}
            onClick={() => setPage(visiblePage - 1)}>上一页</button>
          <span>{visiblePage + 1} / {pageCount} 页 · {rows.length} 只</span>
          <button type="button" className="rounded border px-2 py-1 disabled:opacity-40" disabled={visiblePage === pageCount - 1}
            onClick={() => setPage(visiblePage + 1)}>下一页</button>
        </nav>
      )}
    </section>
  );
}
