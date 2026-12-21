// @vitest-environment jsdom
import React from 'react';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup,waitFor} from '@testing-library/react';
import {WorkflowPanel} from './WorkflowPanel';
vi.mock('./AutoReviewSettings',()=>({AutoReviewSettings:()=>null}));
afterEach(()=>{cleanup();vi.unstubAllGlobals();localStorage.clear();});
it('switches cards during a brief without carrying busy state and shows the background target with stop',async()=>{
 vi.stubGlobal('matchMedia',()=>({matches:false}));
 const notes=[{id:'a',title:'卡片甲',status:'pending',preview:'甲的详细正文',url:'https://example.com/a'},{id:'b',title:'卡片乙',status:'pending',preview:'乙的详细正文',url:'https://example.com/b'}];
 let tasks:any[]=[];const calls:string[]=[];
 vi.stubGlobal('fetch',vi.fn(async(url:string,options?:RequestInit)=>{
  calls.push(url);let data:any={};
  if(url.endsWith('/workflow'))data={notes,briefTasks:tasks,rules:{mode:'home',topics:'',limit:10},task:{status:'idle',logs:[]}};
  if(url.endsWith('/settings'))data={status:{running:false}};
  if(url.endsWith('/brief-start')){expect(JSON.parse(options?.body as string).id).toBe('a');tasks=[{noteId:'a',title:'卡片甲',status:'running',startedAt:new Date(Date.now()-2000).toISOString()}];data=tasks[0];}
  if(url.endsWith('/brief-stop')){tasks=[{...tasks[0],status:'cancelled',finishedAt:new Date().toISOString()}];data=tasks[0];}
  return {ok:true,json:async()=>data};
 }));
 render(<WorkflowPanel/>);await screen.findByRole('button',{name:/卡片甲/});fireEvent.click(screen.getByRole('button',{name:'⚡ 快速生成简报'}));
 await screen.findByRole('button',{name:'停止研判'});
 fireEvent.click(screen.getByRole('button',{name:/卡片乙/}));
 expect((screen.getByRole('button',{name:'⚡ 快速生成简报'}) as HTMLButtonElement).disabled).toBe(false);
 expect(screen.getByRole('button',{name:'后台正在研判：卡片甲'})).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'停止研判'}));
 await waitFor(()=>expect(calls.some(url=>url.endsWith('/brief-stop'))).toBe(true));
});
