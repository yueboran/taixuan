import React, { useState } from 'react';
import { RefreshCw, Download, ExternalLink, BarChart3, MessageCircle, Users, Eye } from 'lucide-react';
import type { PublisherSession } from '../mediaPublisher/MediaPublisherView';
import './account-analytics.css';

type Point = { date: number; value: number | null };
type Metric = { key: string; label: string; unit: string; value: number | null; change: number | null; points: Point[] };
type Period = { start: number | null; end: number | null; summary: string; metrics: Metric[] };
type Audience = { sources: unknown[]; sourceMessage: string; periods: unknown[]; periodMessage: string };
type Comment = { author: string; content: string; date: string; note: string };
export type Analytics = {
  status: string; updatedAt: string;
  account: null | { name: string; redId: string; description: string; followers: number | null; following: number | null; likesAndCollects: number | null };
  periods: { seven: Period | null; thirty: Period | null };
  permission: { message: string; status: number | null };
  audience: { seven: Audience; thirty: Audience };
  notes: null | { total: number | null; empty: boolean; message: string };
  comments?: { rows: Comment[]; message: string; complete: boolean };
  live?: Record<string, number | string | null> | null;
  issues: string[];
};
const date = (value: number | null) => value === null ? '—' : new Date(value).toLocaleDateString('zh-CN', { timeZone: 'Asia/Shanghai', month: '2-digit', day: '2-digit' });
const valueText = (value: number | null | undefined, unit = 'count') => value == null ? '—' : unit === 'percent' ? `${(value * 100).toFixed(2)}%` : unit === 'seconds' ? `${value.toFixed(1)} 秒` : value.toLocaleString('zh-CN');

function Breakdown({ rows, empty }: { rows: unknown[]; empty: string }) {
  const records = rows.filter((row): row is Record<string, unknown> => !!row && typeof row === 'object' && !Array.isArray(row));
  const labels: Record<string, string> = { name: '来源', source: '来源', source_name: '来源', count: '数量', value: '数值', ratio: '占比', percent: '占比', hour: '小时', time: '时段' };
  const keys = [...new Set(records.flatMap(row => Object.keys(row).filter(k => ['string', 'number'].includes(typeof row[k]))))];
  if (!records.length || !keys.length) return <p className="account-empty">{empty}</p>;
  return <div className="account-data-table"><table><thead><tr>{keys.map(k => <th key={k}>{labels[k] || k}</th>)}</tr></thead><tbody>{records.map((row, i) => <tr key={i}>{keys.map(k => <td key={k}>{String(row[k] ?? '—')}</td>)}</tr>)}</tbody></table></div>;
}

function Trend({ metric, color }: { metric: Metric; color: string }) {
  const points = metric.points;
  const present = points.filter((p): p is Point & { value: number } => p.value !== null);
  const min = Math.min(0, ...present.map(p => p.value));
  const max = Math.max(1, ...present.map(p => p.value));
  const y = (v: number) => 155 - (v - min) / (max - min) * 125;
  const x = (i: number) => 48 + i / Math.max(1, points.length - 1) * 480;
  const segments = points.map((p, i) => p.value === null ? '' : `${i === 0 || points[i - 1].value === null ? 'M' : 'L'}${x(i)},${y(p.value)}`).join(' ');
  return <article className="account-chart"><h3>{metric.label}<strong>{valueText(metric.value, metric.unit)}</strong></h3>
    {present.length ? <svg viewBox="0 0 560 195" role="img" aria-label={`${metric.label}逐日趋势，共${present.length}天`}>
      {[0, 0.5, 1].map(t => <g key={t}><line x1="48" x2="535" y1={30 + t * 125} y2={30 + t * 125} stroke="#E8EFFF" strokeDasharray="4 4" /><text x="40" y={34 + t * 125} textAnchor="end">{valueText(max - (max - min) * t, metric.unit)}</text></g>)}
      <path d={segments} fill="none" stroke={color} strokeWidth="2.5" />
      {points.map((p, i) => p.value === null ? null : <circle key={p.date} cx={x(i)} cy={y(p.value)} r="3" fill={color}><title>{date(p.date)}：{valueText(p.value, metric.unit)}</title></circle>)}
      <text x="48" y="182">{date(points[0]?.date)}</text><text x="528" y="182" textAnchor="end">{date(points.at(-1)?.date ?? null)}</text>
    </svg> : <p className="account-empty">平台尚未返回逐日数据</p>}
  </article>;
}

export function AccountAnalytics({ active, session }: { active: boolean; session?: PublisherSession }) {
  const [data, setData] = useState<Analytics | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [range, setRange] = useState<'seven' | 'thirty'>('seven');
  const [group, setGroup] = useState<'traffic' | 'engagement' | 'fans'>('traffic');
  const [search, setSearch] = useState('');
  const inFlight = React.useRef(false);
  async function refresh() {
    if (inFlight.current) return;
    if (session && session.auth.status !== 'logged-in') {
      setError('小红书尚未授权登录，请先在右上角完成【授权登录 ↗】并在浏览器中登录后再同步账号数据');
      return;
    }
    inFlight.current = true; setLoading(true); setError('');
    try {
      const response = await fetch('/social-app/api/analytics/xiaohongshu', { headers: { 'x-social-request': '1' }, signal: AbortSignal.timeout(200000) });
      const result = await response.json();
      if (!response.ok) throw Error(result.error || '账号数据读取失败');
      if (!result.periods || !Array.isArray(result.issues)) throw Error('账号数据格式异常');
      setData(result);
    } catch (cause) { setError(cause instanceof Error ? cause.message : '读取失败，请重试'); }
    finally { inFlight.current = false; setLoading(false); }
  }
  // 用户要求：数据看板界面不要自动弹出同步数据，必须由用户手动点击【同步账号数据】按钮再同步
  const current = data?.periods[range];
  const audience = data?.audience[range];
  const keys = group === 'traffic' ? ['impl_count', 'view_count', 'cover_click_rate', 'home_view_count'] : group === 'engagement' ? ['like_count', 'comment_count', 'collect_count', 'share_count'] : ['net_rise_fans_count', 'rise_fans_count', 'loss_fans_count', 'publish_note_num'];
  const chartMetrics = current?.metrics.filter(m => keys.includes(m.key)) || [];
  const comments = (data?.comments?.rows || []).filter(c => `${c.author} ${c.content} ${c.note}`.toLowerCase().includes(search.toLowerCase()));
  function exportCsv() {
    if (!current) return;
    const escape = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const rows = [['指标', '统计值', '日期', '逐日值'], ...current.metrics.flatMap(m => [[m.label, valueText(m.value, m.unit), '', ''], ...m.points.map(p => [m.label, '', date(p.date), valueText(p.value, m.unit)])])];
    const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(r => r.map(escape).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a'); a.href = url; a.download = `小红书账号数据-${range}.csv`; a.click(); URL.revokeObjectURL(url);
  }
  return <div className="account-analytics" aria-busy={loading}>
    <header className="account-analytics-header"><div><span className="account-eyebrow">ACCOUNT ANALYTICS</span><h2>账号数据看板</h2><p>当前小红书账号的流量、互动与粉丝表现</p></div><div className="account-actions"><button onClick={exportCsv} disabled={!current}><Download size={16} />导出数据</button><button className="primary" onClick={refresh} disabled={loading}><RefreshCw size={16} />{loading ? '正在同步…' : '同步账号数据'}</button></div></header>
    {loading && <p role="status" className="account-notice">正在通过已登录浏览器读取创作中心，首次同步可能需要一至两分钟…</p>}
    {error && <p role="alert" className="account-error">{error}</p>}
    {!data && !loading && (
      <div className="account-empty-card" style={{ padding: '36px 20px', textAlign: 'center', background: '#E8EFFF', borderRadius: 14, border: '1px dashed #C9C5FF', margin: '20px 0' }}>
        <BarChart3 size={32} style={{ margin: '0 auto 12px', color: 'rgba(8, 15, 53, 0.45)' }} />
        <h4 style={{ fontSize: 16, fontWeight: 700, color: 'rgba(8, 15, 53, 0.86)', marginBottom: 6 }}>尚未同步小红书账号数据</h4>
        <p style={{ fontSize: 13, color: 'rgba(8, 15, 53, 0.58)', maxWidth: 520, margin: '0 auto 16px', lineHeight: 1.6 }}>
          为保障界面流畅，数据看板默认不会自动同步。请先确认右上角授权状态为已登录，然后点击右上角【同步账号数据】按钮开始获取平台分析指标。
        </p>
        <button
          type="button"
          className="primary"
          onClick={refresh}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, margin: '0 auto', padding: '9px 18px', borderRadius: 10, cursor: 'pointer' }}
        >
          <RefreshCw size={15} />
          <span>立即同步账号数据</span>
        </button>
      </div>
    )}
    {data?.status === 'login-required' && <p role="alert" className="account-error">创作中心需要重新登录。<a href="https://creator.xiaohongshu.com/new/home" target="_blank" rel="noreferrer">打开创作中心</a>，在独立浏览器完成登录后同步。</p>}
    {data?.account && <section className="account-profile"><div className="account-avatar">{data.account.name.slice(0, 1)}</div><div className="account-profile-info"><h3>{data.account.name}</h3><p>小红书号：{data.account.redId}</p><p className="account-bio">{data.account.description}</p></div><div className="account-profile-stats">{[['关注', data.account.following], ['粉丝', data.account.followers], ['获赞与收藏', data.account.likesAndCollects]].map(([label, count]) => <div key={String(label)}><strong>{valueText(count as number | null)}</strong><span>{label}</span></div>)}</div></section>}
    <div className="account-period"><div><label htmlFor="account-period">统计周期</label><select id="account-period" value={range} onChange={e => setRange(e.target.value as typeof range)}><option value="seven">近 7 日</option><option value="thirty">近 30 日</option></select><span>{current ? `${date(current.start)} — ${date(current.end)}（平台统计日期）` : '等待平台数据'}</span></div>{data && <small>同步于 {new Date(data.updatedAt).toLocaleString('zh-CN', { timeZone: 'Asia/Shanghai' })}</small>}</div>
    {data?.permission.message && <p className="account-notice">平台权限提示：{data.permission.message}。已返回的首页指标仍可查看。</p>}
    {!!data?.issues.length && <p className="account-notice">部分数据未加载：{data.issues.join('；')}</p>}
    <div className="account-metrics">{(current?.metrics || []).map(m => <article key={m.key}><span>{m.label}</span><strong>{valueText(m.value, m.unit)}</strong><small>{m.change === null ? '平台未提供可比环比' : `较上一周期 ${m.change >= 0 ? '+' : ''}${(m.change * 100).toFixed(2)}%`}</small></article>)}</div>
    <section className="account-trends"><div className="account-section-title"><h3><BarChart3 size={20} />逐日数据趋势</h3><div className="account-actions">{([['traffic', '流量'], ['engagement', '互动与评论'], ['fans', '粉丝与创作']] as const).map(([id, label]) => <button key={id} aria-pressed={group === id} onClick={() => setGroup(id)}>{label}</button>)}</div></div><div className="account-chart-grid">{chartMetrics.map((m, i) => <Trend key={m.key} metric={m} color={['#0131CD', '#0131CD', '#C9C5FF', '#0131CD'][i]} />)}</div>{!current && <p className="account-empty">同步账号数据后显示平台逐日曲线；未返回的数据不会补零。</p>}{current?.summary && <p className="account-summary">平台分析：{current.summary}</p>}</section>
    <div className="account-chart-grid"><section className="account-detail-card"><h3><Eye size={18} />流量来源</h3><Breakdown rows={audience?.sources || []} empty={audience?.sourceMessage || '平台尚未返回来源分布'} /></section><section className="account-detail-card"><h3><Users size={18} />观众活跃时段</h3><Breakdown rows={audience?.periods || []} empty={audience?.periodMessage || '平台尚未返回观看时段'} /></section></div>
    <section className="account-detail-card"><h3>粉丝画像</h3><p className="account-empty">粉丝规模、新增关注、取消关注和净涨粉见账号概览及趋势。性别、年龄、地域画像需创作中心开放对应分析权限。</p></section>
    {data?.live && <section className="account-detail-card"><h3>直播数据 · {String(data.live.dtm || '平台当日')}</h3><p>以下为平台当日直播统计，不随笔记周期切换。</p><div className="account-metrics">{[['valid_live_num','有效直播场次'],['num_of_new_fans','直播新增粉丝'],['duration_of_live','直播时长（平台原始值）'],['average_num_of_viewers','场均观看人数'],['average_num_of_interactive','场均互动人数'],['num_of_potato_diamonds','薯钻'],['deal_pkg_cnt','成交订单数'],['seller_real_income_amount','实收金额（平台原始值）']].map(([key,label])=><article key={key}><span>{label}</span><strong>{valueText(typeof data.live?.[key]==='number'?data.live[key] as number:null)}</strong></article>)}</div></section>}
    <section className="account-detail-card"><div className="account-section-title"><h3>笔记表现</h3><a href="https://creator.xiaohongshu.com/new/note-manager" target="_blank" rel="noreferrer">平台笔记管理 <ExternalLink size={14} /></a></div><p>账号笔记总数：{valueText(data?.notes?.total)}</p><p className="account-empty">{data?.notes?.message || '等待同步平台笔记管理数据'}</p></section>
    <section className="account-detail-card"><div className="account-section-title"><h3><MessageCircle size={18} />评论与互动明细</h3><input aria-label="搜索评论" placeholder="搜索评论、作者或笔记" value={search} onChange={e => setSearch(e.target.value)} /></div><p>{data?.comments?.message || data?.notes?.message || '同步后读取当前账号可见的评论数据'}</p>{comments.length ? <div className="account-comment-list">{comments.map((c, i) => <article key={i}><strong>{c.author}</strong><time>{c.date}</time><p>{c.content}</p>{c.note && <small>{c.note}</small>}</article>)}</div> : <p className="account-empty">{search ? '没有匹配的评论' : '暂无可展示的评论明细'}</p>}</section>
    {current && <details className="account-detail-card"><summary>查看逐日数据明细</summary><div className="account-data-table"><table><thead><tr><th>指标</th><th>日期</th><th>数值</th></tr></thead><tbody>{current.metrics.flatMap(m => m.points.map(p => <tr key={`${m.key}-${p.date}`}><td>{m.label}</td><td>{date(p.date)}</td><td>{valueText(p.value, m.unit)}</td></tr>))}</tbody></table></div></details>}
  </div>;
}
