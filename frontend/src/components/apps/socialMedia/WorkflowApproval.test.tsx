// @vitest-environment jsdom
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {WorkflowPanel} from './WorkflowPanel';
vi.mock('./AutoReviewSettings',()=>({AutoReviewSettings:()=>null}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('starts and stops approval in candidate toolbar without collection tags',async()=>{
 localStorage.setItem('social_active_tags_v1',JSON.stringify(['科技','财经']));
 let running=false;const calls:any[]=[];
 vi.stubGlobal('fetch',vi.fn(async(url:string,o?:RequestInit)=>{
 calls.push([url,o]);let data:any={};
 if(url.endsWith('/workflow'))data={notes:[],rules:{mode:'home',topics:'',limit:10},task:{status:'idle',logs:[]}};
 if(url.endsWith('/settings'))data={status:{running}};
 if(url.endsWith('/run')){running=true;data={running:true};}
 if(url.endsWith('/stop')){data={running:true,stopping:true};}
 return {ok:true,json:async()=>data};
 }));
 render(<WorkflowPanel/>);fireEvent.click(await screen.findByRole('button',{name:'开始审批'}));
 fireEvent.click(await screen.findByRole('button',{name:'停止审批'}));
 expect(await screen.findByRole('button',{name:'正在停止…'})).toHaveProperty('disabled',true);
 const start=calls.find(([u])=>u.endsWith('/run'));const payload=JSON.parse(start[1].body);
 expect(payload).toEqual({});
 expect(calls.some(([u])=>u.endsWith('/stop'))).toBe(true);expect(screen.queryByText('刷新审核池')).toBeNull();
});

it('collection settings and start do not require a taxonomy',async()=>{
 const calls:any[]=[];vi.stubGlobal('fetch',vi.fn(async(url:string,o?:RequestInit)=>{calls.push([url,o]);return {ok:true,json:async()=>url.endsWith('/workflow')?{notes:[],rules:{mode:'home',keyword:'',topics:'',minLikes:0,minCollects:0,minComments:0,maxDays:0,limit:5},task:{status:'idle',logs:[]}}:url.endsWith('/settings')?{status:{running:false}}:{}};}));
 render(<WorkflowPanel/>);fireEvent.click(await screen.findByRole('button',{name:/采集参数配置/}));expect(screen.queryByText(/目标分类标签库/)).toBeNull();expect(screen.queryByText(/Laya/)).toBeNull();fireEvent.click(screen.getByRole('button',{name:'保存并开始采集'}));await waitFor(()=>expect(calls.some(([url])=>url.endsWith('/start'))).toBe(true));const payload=JSON.parse(calls.find(([url])=>url.endsWith('/start'))[1].body);expect(payload.rules.tagDefinitions).toBeUndefined();
});

