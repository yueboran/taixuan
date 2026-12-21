// @vitest-environment jsdom
import React from 'react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {AutoReviewSettings,AutoReviewResult} from './AutoReviewSettings';
const config={topicLimit:40,summaryLimit:120,reviewLimit:160,providerID:'',modelID:'',enabled:false,topics:'AI工具',criteria:'提供实际案例',approveScore:80,rejectScore:35,minConfidence:0.8,minContent:40,batchSize:10,analysisLimit:400,reasonLimit:160,evidenceLimit:160,inputLimit:4000,weights:{relevance:40,focus:20,information:25,criteria:15}};
beforeEach(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','');};HTMLDialogElement.prototype.close=function(){this.removeAttribute('open');};});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('opens native settings dialog and saves configured output limits through authenticated request',async()=>{
 const request=vi.fn(async(url:string,options?:RequestInit)=>({ok:true,json:async()=>url.includes('/logs')?{items:[],total:0}:url.endsWith('/settings')?{settings:options?.body?JSON.parse(String(options.body)):config,status:{running:false}}:{running:true}}));vi.stubGlobal('fetch',request);render(<AutoReviewSettings onChanged={()=>{}}/>);
 fireEvent.click(screen.getByRole('button',{name:/^审批设置$/}));await screen.findByDisplayValue('提供实际案例');
 fireEvent.change(screen.getByLabelText('分析上限（字）'),{target:{value:'200'}});
 fireEvent.click(screen.getByRole('button',{name:'保存设置'}));await screen.findByText(/审批参数已保存/);
 const saved=request.mock.calls.find(([,options])=>options?.method==='POST');expect(saved?.[1]?.headers).toMatchObject({'x-social-request':'1'});expect(JSON.parse(String(saved?.[1]?.body)).analysisLimit).toBe(200);
});
it('shows server validation errors without dismissing settings',async()=>{
 vi.stubGlobal('fetch',vi.fn(async(url:string,options?:RequestInit)=>({ok:options?.method!=='POST',json:async()=>options?.method==='POST'?{error:'模型配置无效'}:url.includes('/logs')?{items:[],total:0}:{settings:config,status:{running:false}}})));render(<AutoReviewSettings onChanged={()=>{}}/>);fireEvent.click(screen.getByRole('button',{name:/^审批设置$/}));await screen.findByDisplayValue('提供实际案例');fireEvent.click(screen.getByRole('button',{name:'保存设置'}));expect(await screen.findByRole('alert')).toHaveProperty('textContent','模型配置无效');expect(screen.getByRole('dialog')).toBeTruthy();
});
it('history displays analysis and stored parameter snapshots',async()=>{
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>({ok:true,json:async()=>url.includes('/logs')?{items:[{id:'audit-1',at:'2026-10-27T04:00:00Z',type:'review',actor:'ai-auto-review',title:'测试笔记',decision:'approved',analysis:'有具体方法与验证步骤',reason:'分数达到通过阈值',evidence:'原文中的方法',from:'pending',to:'approved',settings:config}],total:1}:{settings:config,status:{running:false}}})));render(<AutoReviewSettings noteId="abcdefabcdefabcdefabcdef" onChanged={()=>{}}/>);fireEvent.click(screen.getByRole('button',{name:/^审批设置$/}));await screen.findByDisplayValue('提供实际案例');fireEvent.click(screen.getByRole('button',{name:'历史日志'}));expect(await screen.findByText('分数达到通过阈值')).toBeTruthy();expect(screen.getByText('有具体方法与验证步骤')).toBeTruthy();expect(screen.getByText(/"日志编号": "audit-1"/)).toBeTruthy();
});
it('renders last AI decision with bounded analysis and original evidence',()=>{render(<AutoReviewResult review={{id:'audit-1',at:'2026-10-27',decision:'manual',analysis:'信息不足',reason:'置信度低于阈值',score:45,confidence:0.4,evidence:'原文片段'}}/>);expect(screen.getByText('置信度低于阈值')).toBeTruthy();expect(screen.getByText('原文片段')).toBeTruthy();});

it('settings contains no duplicate start, stop, enable switch or candidate tags',async()=>{
 vi.stubGlobal('fetch',vi.fn(async(url:string)=>({ok:true,json:async()=>url.includes('/logs')?{items:[],total:0}:{settings:config,status:{running:false},providers:[]}})));
 render(<AutoReviewSettings onChanged={()=>{}}/>);fireEvent.click(screen.getByRole('button',{name:'审批设置'}));await screen.findByDisplayValue('提供实际案例');
 expect(screen.queryByLabelText(/Laya 候选标签/)).toBeNull();expect(screen.queryByText('开启 AI 自动审批')).toBeNull();expect(screen.queryByRole('button',{name:'停止自动审批'})).toBeNull();expect(screen.queryByRole('button',{name:'立即审批一批'})).toBeNull();
});
