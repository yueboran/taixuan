/// <reference types="vite/client" />
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../../ui/Button';

const base = import.meta.env.DEV ? '/studio-app' : 'http://127.0.0.1:43824/studio-app';

export type PageStudioTab = 'shelf' | 'capture' | 'reader' | 'writer';

interface PageStudioViewProps {
  onFullscreenChange?: (fullscreen: boolean) => void;
  onTabChange?: (tab: PageStudioTab) => void;
}

/** Hosts the root application's original UI, scripts and authenticated local API. */
export function PageStudioView({ onFullscreenChange, onTabChange }: PageStudioViewProps) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [connected, setConnected] = useState(false);
  const [checked, setChecked] = useState(false);
  const [revision, setRevision] = useState(0);
  const [readerFullscreen, setReaderFullscreen] = useState(false);
  const [narrow, setNarrow] = useState(() => window.matchMedia('(max-width:767px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width:767px)');
    const update = () => setNarrow(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    let disposed = false;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      try {
        const response = await fetch(`${base}/health`, { signal: AbortSignal.timeout(4000) });
        const state = await response.json();
        if (!disposed) setConnected(response.ok && state.version === 'root-migration-v1');
      } catch { if (!disposed) setConnected(false); }
      if (!disposed) { setChecked(true); timer = setTimeout(check, 5000); }
    };
    void check();
    return () => { disposed = true; clearTimeout(timer); };
  }, [revision]);
  // 监听来自拾卷 iframe 的视图切换与全屏通知
  useEffect(() => {
    const targetOrigin = new URL(base, location.href).origin;
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== targetOrigin) return;
      if (event.data?.type === 'page-studio:fullscreen') {
        const nextFullscreen = Boolean(event.data.fullscreen);
        setReaderFullscreen(nextFullscreen);
        onFullscreenChange?.(nextFullscreen);
      } else if (event.data?.type === 'page-studio:view') {
        const view = event.data.view;
        if (view === 'shelf' || view === 'capture' || view === 'reader' || view === 'writer') {
          onTabChange?.(view);
        }
      }
    };
    const onCommand = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (!detail || !frame.current?.contentWindow) return;
      frame.current.contentWindow.postMessage({ type: 'page-studio:command', ...detail }, targetOrigin);
    };
    window.addEventListener('message', onMessage);
    window.addEventListener('starmap-page-studio-command', onCommand);
    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('starmap-page-studio-command', onCommand);
    };
  }, [onFullscreenChange, onTabChange]);
  if (!connected) return (
    <div className="w-full min-h-[calc(100vh-65px)] bg-[#E8EFFF] p-4 md:p-6 flex items-start justify-center">
      <div className="w-full max-w-lg rounded-2xl border border-[#C9C5FF] bg-white p-6 space-y-4 shadow-2xs" role="status">
        <h1 className="text-xl font-bold text-[#080F35]">拾卷</h1>
        <p className="text-sm text-[#080F35]/72 leading-relaxed">{checked ? '本机服务未连接。请运行 apps/page-studio/启动项目版.cmd，然后重新连接。' : '正在连接拾卷…'}</p>
        <button
          type="button"
          onClick={() => setRevision(value => value + 1)}
          className="px-4 py-2 rounded-full bg-[#0131CD] hover:bg-[#0131CD]/90 active:bg-[#080F35] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer"
        >
          重新连接
        </button>
      </div>
    </div>
  );
  const workbench = (
    <div className={
      readerFullscreen
        ? 'page-studio-host fixed inset-0 z-[9999] w-screen h-screen flex flex-col overflow-hidden bg-[#E8EFFF]'
        : 'page-studio-host min-w-0 w-full h-full flex-1 flex flex-col overflow-hidden bg-[#E8EFFF]'
    }>
      <style>{`@media(max-width:767px){.page-studio-host{position:fixed;inset:0;z-index:40;background:#E8EFFF;height:100vh;overflow:hidden}.page-studio-host .page-studio-mobile-back{display:block}}`}</style>
      {!readerFullscreen && (
        <a href="#marketplace" className="page-studio-mobile-back hidden shrink-0 px-4 py-3 text-sm font-medium text-[#0131CD] bg-white border-b border-[#C9C5FF]">← 返回应用合集</a>
      )}
      <iframe key={revision} ref={frame} title="拾卷 · 电子书工作台" src={`${base}/`} className="w-full h-full flex-1 min-h-0 border-0 block" />
    </div>
  );
  return narrow ? createPortal(workbench, document.body) : workbench;
}
