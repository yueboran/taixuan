import React, { useEffect, useRef, useState } from 'react';
import { Globe, X } from 'lucide-react';

type Config = { mode: 'system' | 'direct' | 'proxy'; server: string };

async function api(route: string, data?: Config) {
  const response = await fetch('/social-app/api/browser/network' + route, {
    method: data ? 'POST' : 'GET',
    headers: {
      'x-social-request': '1',
      ...(data ? { 'Content-Type': 'application/json' } : {}),
    },
    body: data ? JSON.stringify(data) : undefined,
    signal: AbortSignal.timeout(40000),
  });
  const value = await response.json();
  if (!response.ok) throw Error(value.error || '网络设置操作失败');
  return value;
}

/** 浏览器网络设置组件：置于自媒体工作台右上角固定的代理设置按钮与浮层配置面板 */
export function BrowserNetworkSettings({
  label = '浏览器代理',
  variant = 'default',
}: {
  label?: string;
  variant?: 'default' | 'header';
}) {
  const [open, setOpen] = useState(false);
  const [config, setConfig] = useState<Config>({ mode: 'system', server: '' });
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  // 点击外部自动收起浮层
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    return () => window.removeEventListener('mousedown', handlePointerDown);
  }, [open]);

  const toggle = async () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && !loaded) {
      setBusy(true);
      try {
        setConfig(await api(''));
        setLoaded(true);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    }
  };

  const act = async (test: boolean) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await api(test ? '/test' : '', config);
      setMessage(result.message);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div ref={containerRef} className="relative inline-flex items-center shrink-0">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-label="浏览器网络设置"
        className={
          variant === 'header'
            ? 'inline-flex items-center gap-1.5 h-[36px] px-3 rounded-lg border border-white/20 bg-white/12 hover:bg-white/22 text-white text-xs sm:text-[13px] font-semibold transition-all whitespace-nowrap cursor-pointer'
            : 'inline-flex items-center gap-1.5 min-h-[38px] px-3.5 py-1.5 rounded-full border border-[#C9C5FF]/90 bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 hover:text-[#0131CD] text-xs sm:text-[13px] font-semibold transition-all shadow-2xs whitespace-nowrap cursor-pointer hover:border-[#C9C5FF]'
        }
      >
        <Globe
          size={14}
          className={variant === 'header' ? 'text-white/85 shrink-0' : 'text-[#080F35]/45 group-hover:text-[#0131CD] shrink-0'}
          aria-hidden="true"
        />
        <span>{label}</span>
      </button>

      {open && (
        <section
          aria-label="浏览器网络设置"
          className="absolute right-0 top-full mt-2 z-50 w-[380px] max-w-[90vw] space-y-3 rounded-2xl border border-[#C9C5FF] bg-white p-4 text-sm shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-[#E8EFFF] pb-2">
            <h4 className="text-xs font-bold text-[#080F35] flex items-center gap-1.5">
              <Globe size={14} className="text-[#0131CD]" />
              <span>浏览器独立网络代理</span>
            </h4>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-[#080F35]/45 hover:text-[#080F35]/58 p-0.5 rounded cursor-pointer"
              title="关闭"
            >
              <X size={14} />
            </button>
          </div>

          <p className="text-xs text-[#080F35]/58">仅作用于小红书独立浏览器。直连无法绕过 VPN 的 TUN 或系统路由。</p>

          <label className="block text-xs font-semibold text-[#080F35]/72">
            连接方式
            <select
              disabled={busy || !loaded}
              className="ml-3 rounded-lg border border-[#C9C5FF] p-1.5 bg-[#E8EFFF] text-[#080F35] font-medium"
              value={config.mode}
              onChange={(e) => {
                setConfig({ ...config, mode: e.target.value as Config['mode'] });
                setMessage('');
              }}
            >
              <option value="system">跟随系统</option>
              <option value="direct">浏览器直连</option>
              <option value="proxy">指定代理</option>
            </select>
          </label>

          {config.mode === 'proxy' && (
            <label className="block text-xs font-semibold text-[#080F35]/72">
              代理地址（HTTP / HTTPS / SOCKS5，无账号密码）
              <input
                className="mt-1 block w-full rounded-lg border border-[#C9C5FF] p-2 text-xs bg-[#E8EFFF]"
                disabled={busy}
                value={config.server}
                placeholder="socks5://127.0.0.1:7890"
                onChange={(e) => {
                  setConfig({ ...config, server: e.target.value });
                  setMessage('');
                }}
              />
            </label>
          )}

          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={busy || !loaded}
              onClick={() => act(true)}
              className="rounded-lg border border-[#C9C5FF] px-3 py-1.5 text-xs font-semibold text-[#0131CD] hover:bg-[#E8EFFF] disabled:opacity-40 cursor-pointer"
            >
              {busy ? '正在处理…' : '测试国内站连接'}
            </button>
            <button
              type="button"
              disabled={busy || !loaded}
              onClick={() => act(false)}
              className="rounded-lg bg-[#0131CD] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0131CD] disabled:opacity-40 cursor-pointer"
            >
              保存并关闭独立浏览器
            </button>
          </div>

          <p className="text-[11px] text-[#080F35]/45 leading-normal">
            保存会关闭现有独立浏览器窗口；未保存的网页草稿可能丢失。下次打开时生效，登录会话保留。连接测试使用临时浏览器，不改变当前登录或页面。
          </p>

          {message && <p role="status" className="rounded-lg bg-[#E8EFFF] p-2.5 text-xs text-[#0131CD]">{message}</p>}
          {error && <p role="alert" className="text-xs text-[#080F35]">{error}</p>}
        </section>
      )}
    </div>
  );
}
