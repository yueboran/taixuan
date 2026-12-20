import React, { useCallback, useEffect, useRef, useState } from 'react';

import { WorkflowPanel } from './WorkflowPanel';
import { XiaohongshuWorkspace } from './XiaohongshuWorkspace';
import { SocialWorkspaceTabs } from './SocialWorkspaceTabs';
import './social-workbench.css';

export function SocialMediaView({
  initialTab = 'discover',
  initialPlatform = 'xiaohongshu',
}: {
  initialTab?: 'discover' | 'design' | 'publish' | 'dashboard';
  initialPlatform?: any;
}) {
  const [auth, setAuth] = useState<{status:string;message:string;desktopUrl?:string}>({ status: 'checking', message: '授权状态：正在检测…' });
  const [opening, setOpening] = useState(false);
  const [error, setError] = useState('');
  const [openMessage, setOpenMessage] = useState('');
  const checking = useRef(false);
  const refreshAuth = useCallback(async () => {
    if (checking.current || document.hidden) return;
    checking.current = true;
    try {
      const response = await fetch('/social-app/api/state', { headers: { 'x-social-request': '1' }, signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw new Error();
      setAuth(await response.json());
    } catch { setAuth({ status: 'unknown', message: '授权状态：本机服务暂不可用，请重试' }); }
    finally { checking.current = false; }
  }, []);
  useEffect(() => {
    refreshAuth();
    const timer = window.setInterval(refreshAuth, 5000);
    window.addEventListener('focus', refreshAuth);
    document.addEventListener('visibilitychange', refreshAuth);
    return () => { clearInterval(timer); window.removeEventListener('focus', refreshAuth); document.removeEventListener('visibilitychange', refreshAuth); };
  }, [refreshAuth]);
  const openBrowser = async () => {
    setOpening(true); setError(''); setOpenMessage('');
    try {
      const response = await fetch('/social-app/api/open', { method: 'POST', headers: { 'x-social-request': '1' }, signal: AbortSignal.timeout(65000) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || '打开浏览器失败');
      setOpenMessage(result.message || '小红书浏览器已打开');
    } catch (cause) { setError(cause instanceof Error ? cause.message : '打开浏览器失败，请重试'); }
    finally { setOpening(false); await refreshAuth(); }
  };
  return (
    <div className="relative min-h-screen bg-[#E8EFFF] p-4 sm:p-5 overflow-hidden">
      {/* 太玄天青板岩环境光晕与极简网格微点阵 */}
      <div className="pointer-events-none absolute -top-40 -left-40 w-96 h-96 rounded-full bg-[#E8EFFF]/35 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute top-20 -right-40 w-96 h-96 rounded-full bg-[#E8EFFF]/30 blur-3xl" aria-hidden="true" />
      <div className="pointer-events-none absolute bottom-10 right-10 w-80 h-80 rounded-full bg-[#E8EFFF]/50 blur-3xl" aria-hidden="true" />

      {/* 极简网格微点阵 */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.25]"
        style={{
          backgroundImage: 'radial-gradient(rgba(8, 15, 53, 0.45) 1.1px, transparent 1.1px)',
          backgroundSize: '24px 24px',
        }}
        aria-hidden="true"
      />

      <div className="relative z-10 social-workbench mx-auto w-full max-w-[1680px] space-y-3">
        {auth.desktopUrl?.startsWith('/browser-desktop/') && (
          <a
            href={auth.desktopUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] px-4 py-2 text-sm font-semibold text-[#0131CD] hover:bg-[#E8EFFF] underline"
          >
            打开代理浏览器桌面
          </a>
        )}
        <SocialWorkspaceTabs initialPlatform={initialPlatform}>
          <XiaohongshuWorkspace initialTab={initialTab} session={{ auth, refresh: refreshAuth, open: openBrowser, opening }}>
            {error && (
              <p role="alert" className="rounded-xl border border-[#080F35] bg-[#E8EFFF] px-4 py-2.5 text-xs font-semibold text-[#080F35] shadow-2xs">
                {error}
              </p>
            )}
            {openMessage && (
              <p role="status" className="rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] px-4 py-2.5 text-xs font-semibold text-[#0131CD] shadow-2xs">
                {openMessage}
              </p>
            )}

            <WorkflowPanel authStatus={auth.status} authMessage={auth.message} />
          </XiaohongshuWorkspace>
        </SocialWorkspaceTabs>
      </div>
    </div>
  );
}
