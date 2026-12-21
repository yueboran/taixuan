import React, { useEffect, useState } from 'react';
import { HardDrive, ChevronDown, Check } from 'lucide-react';

type Snapshot = {
  settings: { contentMB: number; translationMB: number };
  content: { bytes: number; entries: number };
  translation: { bytes: number; entries: number };
  policy: string;
};

export function GithubCacheSettings({ active = true }: { active?: boolean }) {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [limits, setLimits] = useState({ contentMB: 100, translationMB: 20 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const read = async () => {
    try {
      const r = await fetch('/social-app/api/github/cache', {
        headers: { 'x-social-request': '1' },
        signal: AbortSignal.timeout(5000),
      });
      const d = await r.json();
      if (!r.ok || !d.settings) throw Error(d.error || '暂时无法读取缓存状态');
      setSnapshot(d);
      setLimits(d.settings);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : '缓存状态读取失败');
    }
  };

  useEffect(() => {
    if (active) void read();
  }, [active]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const r = await fetch('/social-app/api/github/cache', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-social-request': '1' },
        body: JSON.stringify(limits),
        signal: AbortSignal.timeout(10000),
      });
      const d = await r.json();
      if (!r.ok || !d.settings) throw Error(d.error || '保存缓存上限失败');
      setSnapshot(d);
      setLimits(d.settings);
    } catch (e) {
      setError(e instanceof Error ? e.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[#C9C5FF]/90 bg-white px-4 py-2.5 sm:py-3 text-sm shadow-2xs">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="github-cache-settings"
          onClick={() => {
            setOpen(!open);
            if (!open) void read();
          }}
          className="font-semibold text-[#080F35]/72 hover:text-[#0131CD] transition-colors inline-flex items-center gap-2 cursor-pointer"
        >
          <HardDrive size={15} className="text-[#0131CD]" />
          <span>缓存设置</span>
          {snapshot ? (
            <span className="text-xs font-normal text-[#080F35]/58 font-mono">
              · 内容 {(snapshot.content.bytes / 1048576).toFixed(2)} MB / {snapshot.settings.contentMB} MB · 翻译 {(snapshot.translation.bytes / 1048576).toFixed(2)} MB / {snapshot.settings.translationMB} MB
            </span>
          ) : null}
          <ChevronDown size={14} className={`text-[#080F35]/45 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {open && (
        <form id="github-cache-settings" onSubmit={save} className="mt-3 pt-3 border-t border-[#E8EFFF] space-y-3 animate-in fade-in duration-150">
          <p className="text-xs text-[#080F35]/58 leading-relaxed">
            本地持久化缓存按写入时间先进先出，读取不续期。达到空间上限自动删除最早的条目；调低上限立即清理。0 表示关闭缓存。收藏项目的内容和翻译独立永久保存，不计额度，取消收藏自动删除；笔记和登录数据不受影响。
          </p>
          <div className="flex flex-wrap items-end gap-3 sm:gap-4">
            {(
              [
                ['contentMB', '项目内容缓存上限 (MB)'],
                ['translationMB', '翻译缓存上限 (MB)'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="space-y-1">
                <span className="block text-xs font-semibold text-[#080F35]/72">{label}</span>
                <input
                  type="number"
                  min={0}
                  max={1024}
                  step={1}
                  required
                  value={limits[key]}
                  onChange={(e) => setLimits({ ...limits, [key]: Number(e.target.value) })}
                  className="w-44 sm:w-48 rounded-xl border border-[#C9C5FF] px-3 py-1.5 text-xs text-[#080F35] focus:border-[#0131CD] focus:outline-none focus:ring-2 focus:ring-[#0131CD]/15"
                />
              </label>
            ))}
            <button
              type="submit"
              disabled={busy}
              className="rounded-xl bg-[#080F35] hover:bg-[#080F35] text-white px-4 py-1.5 text-xs font-bold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {busy ? '保存中…' : '保存缓存上限'}
            </button>
          </div>
          {snapshot && (
            <p role="status" className="text-xs text-[#080F35]/58">
              已缓存项目内容 {snapshot.content.entries} 条、翻译 {snapshot.translation.entries} 条；单条超过上限时只展示，不写入缓存。
            </p>
          )}
          {error && <p role="alert" className="text-xs text-[#080F35] font-medium">{error}</p>}
        </form>
      )}
    </section>
  );
}

