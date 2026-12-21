// @vitest-environment jsdom
import React from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {MediaPublisherView} from './MediaPublisherView';
const request = vi.fn();
beforeEach(() => {
  localStorage.clear(); request.mockReset();
  request.mockImplementation(async (url: string) => ({ok:true,json:async()=>url.endsWith('/fill')?
    {status:'prepared',token:'fixture',title:'测试',content:'草稿',imageCount:1,message:'等待核对'}:
    {status:'closed',message:'浏览器未打开'}}));
  vi.stubGlobal('fetch',request);
});
afterEach(() => {cleanup();vi.unstubAllGlobals();});
describe('真实发布前置流程', () => {
  it('初始标题符合小红书限制，超长标题明确报错', () => {
    render(<MediaPublisherView />);
    expect(Array.from((screen.getByLabelText('小红书标题') as HTMLInputElement).value).length).toBeLessThanOrEqual(20);
    fireEvent.change(screen.getByLabelText('小红书标题'), {target:{value:'深度分享：高效工作者的自用数字工具箱与自动化分发指南'}});
    fireEvent.click(screen.getByRole('button', {name:'上传并校验草稿（不发布）'}));
    expect(screen.getByRole('alert').textContent).toContain('标题当前 26 字');
    expect(request.mock.calls.some(([url])=>String(url).includes('/publish/'))).toBe(false);
  });
  it('缺少图片不会请求准备或发布，定时发布不可用', () => {
    render(<MediaPublisherView />);
    expect((screen.getByRole('button',{name:/核对后确认真实发布/}) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button',{name:/定时发布（未接入）/}) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('button',{name:'上传并校验草稿（不发布）'}));
    expect(screen.getByRole('alert').textContent).toContain('1–9 张图片');
    expect(request.mock.calls.some(([url])=>String(url).includes('/publish/'))).toBe(false);
    expect(screen.queryByText('96.2%')).toBeNull();
  });
  it('准备成功只解锁确认，修改内容立即使确认失效', async () => {
    render(<MediaPublisherView />);
    fireEvent.change(screen.getByLabelText('选择笔记图片'),{target:{files:[new File(['fixture'],'test.png',{type:'image/png'})]}});
    await screen.findByAltText('配图 1');
    await waitFor(()=>expect((screen.getByRole('button',{name:'上传并校验草稿（不发布）'}) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole('button',{name:'上传并校验草稿（不发布）'}));
    await waitFor(()=>expect((screen.getByRole('button',{name:/核对后确认真实发布/}) as HTMLButtonElement).disabled).toBe(false));
    expect(request.mock.calls.some(([url])=>String(url).includes('click-publish'))).toBe(false);
    fireEvent.change(screen.getByPlaceholderText('请输入吸引人的标题...'),{target:{value:'修改标题'}});
    expect((screen.getByRole('button',{name:/核对后确认真实发布/}) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByText(/原发布确认已失效/)).toBeTruthy();
  });
  it('后端失败不会产生成功记录', async () => {
    request.mockImplementation(async (url: string) => ({ok:!url.endsWith('/fill'),json:async()=>url.endsWith('/fill')?{error:'登录已失效'}:{status:'closed',message:'浏览器未打开'}}));
    render(<MediaPublisherView />);
    fireEvent.change(screen.getByLabelText('选择笔记图片'),{target:{files:[new File(['x'],'test.png',{type:'image/png'})]}});
    await screen.findByAltText('配图 1');
    await waitFor(()=>expect((screen.getByRole('button',{name:'上传并校验草稿（不发布）'}) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole('button',{name:'上传并校验草稿（不发布）'}));
    expect((await screen.findByRole('alert')).textContent).toBe('登录已失效');
    expect(screen.queryByText('✓ 发布完成')).toBeNull();
  });
});
