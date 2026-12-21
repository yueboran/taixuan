// @vitest-environment jsdom
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {BrowserNetworkSettings} from './BrowserNetworkSettings';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('loads settings, tests unsaved choices independently and saves only on explicit action',async()=>{
 const calls:any[]=[];vi.stubGlobal('fetch',vi.fn(async(url:string,options:any)=>{calls.push({url,options});return {ok:true,json:async()=>options.method==='GET'?{mode:'system',server:''}:{message:url.endsWith('/test')?'仍被跳转到国际站':'已保存'}};}));
 render(<BrowserNetworkSettings/>);fireEvent.click(screen.getByRole('button',{name:'浏览器网络设置'}));
 const select=await screen.findByLabelText('连接方式');await waitFor(()=>expect((select as HTMLSelectElement).disabled).toBe(false));
 fireEvent.change(select,{target:{value:'direct'}});fireEvent.click(screen.getByRole('button',{name:'测试国内站连接'}));
 expect(await screen.findByText('仍被跳转到国际站')).toBeTruthy();expect(calls.filter(c=>c.options.method==='POST')).toHaveLength(1);expect(JSON.parse(calls.at(-1).options.body).mode).toBe('direct');
 fireEvent.click(screen.getByRole('button',{name:'保存并关闭独立浏览器'}));expect(await screen.findByText('已保存')).toBeTruthy();expect(calls.filter(c=>c.options.method==='POST')).toHaveLength(2);
});
