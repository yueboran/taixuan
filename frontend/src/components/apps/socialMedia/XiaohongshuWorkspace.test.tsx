// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { XiaohongshuWorkspace } from './XiaohongshuWorkspace';
afterEach(() => { cleanup(); vi.unstubAllGlobals(); localStorage.clear(); });
const session = { auth: { status: 'logged-in', message: '已登录' }, refresh: vi.fn(async () => {}), open: vi.fn(async () => {}), opening: false };
it('switching workspaces retains publisher text and reuses parent authorization without another state poll', async () => {
  const request = vi.fn(async (_input: RequestInfo | URL) => ({ ok: true, json: async () => ({ ok: true }) }));
  vi.stubGlobal('fetch', request);
  render(<XiaohongshuWorkspace session={session}><p>采集页面</p></XiaohongshuWorkspace>);
  expect(screen.getByRole('tab', { name: '信息处理台' })).toBeTruthy();
  expect(screen.getByRole('tab', { name: '内容设计台' })).toBeTruthy();
  expect(screen.getByRole('tab', { name: '一键发布' })).toBeTruthy();
  expect(screen.getByRole('tab', { name: '数据看板' })).toBeTruthy();

  fireEvent.click(screen.getByRole('tab', { name: '一键发布' }));
  const title = screen.getByLabelText('小红书标题');
  fireEvent.change(title, { target: { value: '切换后保留' } });
  expect(screen.queryByRole('tablist', { name: '分发平台' })).toBeNull();

  // 切换到内容设计台验证
  fireEvent.click(screen.getByRole('tab', { name: '内容设计台' }));
  expect(screen.getByText('图文拆解与AI透视')).toBeTruthy();

  fireEvent.click(screen.getByRole('tab', { name: '信息处理台' }));
  fireEvent.click(screen.getByRole('tab', { name: '一键发布' }));
  expect((screen.getByLabelText('小红书标题') as HTMLInputElement).value).toBe('切换后保留');
  expect(request.mock.calls.some(args => String(args[0]).endsWith('/api/state'))).toBe(false);
  fireEvent.keyDown(screen.getByRole('tablist', { name: '小红书工作区' }), { key: 'Home' });
  expect(screen.getByRole('tab', { name: '信息处理台' }).getAttribute('aria-selected')).toBe('true');
});
it('dashboard uses the logged-in account API instead of local collection counts', async () => {
  const request=vi.fn(async(_input: RequestInfo | URL)=>({ok:true,json:async()=>({status:'ready',updatedAt:'2026-10-26T12:00:00Z',account:{name:'账号测试',redId:'123',description:'简介',followers:14,following:331,likesAndCollects:16},periods:{seven:{start:1792252800000,end:1792771200000,summary:'',metrics:[{key:'view_count',label:'观看数',unit:'count',value:0,change:null,points:[{date:1792252800000,value:0}]}]},thirty:null},permission:{message:'次日开通',status:0},audience:{seven:{sources:[],periods:[],sourceMessage:'观看数不足50',periodMessage:''},thirty:{sources:[],periods:[],sourceMessage:'',periodMessage:''}},notes:{total:0,empty:true,message:'无已发布笔记'},comments:{rows:[],message:'暂无评论',complete:true},issues:[]})}));
  vi.stubGlobal('fetch',request);
  render(<XiaohongshuWorkspace session={session} initialTab="dashboard">采集页面</XiaohongshuWorkspace>);
  fireEvent.click(screen.getByRole('button', { name: '立即同步账号数据' }));
  await waitFor(()=>expect(screen.getByText('账号测试')).toBeTruthy());
  expect(screen.getByText('14')).toBeTruthy();
  expect(screen.getByRole('img',{name:/观看数逐日趋势/})).toBeTruthy();
  expect(screen.getByText('平台权限提示：次日开通。已返回的首页指标仍可查看。')).toBeTruthy();
  expect(request.mock.calls.every(args=>String(args[0]).includes('/analytics/xiaohongshu'))).toBe(true);
});

it('provides the same-origin container browser desktop for login',()=>{render(<XiaohongshuWorkspace session={{...session,auth:{...session.auth,desktopUrl:'/browser-desktop/vnc.html?autoconnect=1'}}}>采集页面</XiaohongshuWorkspace>);const link=screen.getByRole('link',{name:'打开浏览器桌面'});expect(link.getAttribute('href')).toBe('/browser-desktop/vnc.html?autoconnect=1');expect(link.getAttribute('rel')).toContain('noopener');});
