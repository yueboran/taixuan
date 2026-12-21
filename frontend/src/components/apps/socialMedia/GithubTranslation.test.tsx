// @vitest-environment jsdom
import React from 'react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen,fireEvent,waitFor} from '@testing-library/react';
import {GithubWorkspace} from './GithubWorkspace';
const request=vi.fn();
beforeEach(()=>{localStorage.clear();localStorage.setItem('bailieluobu_cache_newborn',JSON.stringify({items:[{name:'test/repo',url:'https://github.com/test/repo',description:'A project description',stars:10,star_velocity_per_day:2}],total:1}));request.mockReset();vi.stubGlobal('fetch',request);});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
function fixture(translation:unknown,ok=true){request.mockImplementation(async(url:string)=>({ok:url.includes('/translate/')?ok:true,status:ok?200:502,json:async()=>url.includes('/translate/')?translation:url.includes('/repo-detail')?{data:{name:'test/repo',license:'MIT',readme:''}}:{status:'logged-in'}}));}
it('translates both fields through one local-first gateway and removes the header button',async()=>{
 localStorage.setItem('bailieluobu_translations',JSON.stringify({'test/repo':{title:'repo',description:'A project description'}}));
 fixture({code:200,data:{engine:'local',items:[{translated_text:'项目标题',model:'Hy-MT2-1.8B'},{translated_text:'项目简介',model:'Hy-MT2-1.8B'}]}});
 render(<GithubWorkspace active/>);fireEvent.click(await screen.findByRole('button',{name:'翻译'}));
 await waitFor(()=>expect(screen.getAllByText('项目简介').length).toBeGreaterThan(0));
 const calls=request.mock.calls.filter(([url])=>String(url).includes('/translate/'));expect(calls).toHaveLength(1);expect(calls[0][0]).toBe('/social-app/api/translate/batch');
 expect(JSON.parse(calls[0][1].body).texts).toEqual(['repo','A project description']);expect(screen.queryByTitle('点击切回项目英文标题与简介')).toBeNull();expect(screen.queryByRole('button',{name:'快速翻译'})).toBeNull();
 fireEvent.click(screen.getByRole('button',{name:'原文'}));fireEvent.click(screen.getByRole('button',{name:'翻译'}));expect(request.mock.calls.filter(([url])=>String(url).includes('/translate/'))).toHaveLength(1);
});
it('shows an actionable error, keeps the original and does not cache failure',async()=>{
 fixture({code:502,error:'本地：模型响应超时；云端：Key 无效或无权限'},false);
 render(<GithubWorkspace active/>);fireEvent.click(await screen.findByRole('button',{name:'翻译'}));
 expect((await screen.findByRole('alert')).textContent).toContain('Key 无效');expect(screen.getAllByText('A project description').length).toBeGreaterThan(0);expect(localStorage.getItem('bailieluobu_translations_v2')).toBeNull();
});
it('shows when a cloud fallback was used',async()=>{
 fixture({code:200,data:{engine:'cloud-fallback',warnings:[{message:'本地模型响应超时'}],items:[{translated_text:'项目标题',model:'cloud'},{translated_text:'项目简介',model:'cloud'}]}});
 render(<GithubWorkspace active/>);fireEvent.click(await screen.findByRole('button',{name:'翻译'}));expect(await screen.findByText(/已使用云端兜底；本地模型响应超时/)).toBeTruthy();
});
it('retains a product name without a fake Chinese title badge or a translation error',async()=>{
 fixture({code:200,data:{engine:'local',items:[{translated_text:'repo',model:'Hy-MT2-1.8B',preserved:true},{translated_text:'项目简介',model:'Hy-MT2-1.8B'}]}});
 render(<GithubWorkspace active/>);fireEvent.click(await screen.findByRole('button',{name:'翻译'}));
 await waitFor(()=>expect(screen.getAllByText('项目简介').length).toBeGreaterThan(0));expect(screen.queryByRole('alert')).toBeNull();
 const call=request.mock.calls.find(([url])=>String(url).includes('/translate/'));expect(JSON.parse(call![1].body).fields).toEqual(['title','description']);
 expect(localStorage.getItem('bailieluobu_translations_v2')).toBeNull();expect(screen.queryByTitle('中文翻译：repo')).toBeNull();
});

it('shows the first paragraph while the next request is pending and caches only the finished document',async()=>{
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const writes: string[] = [];
  request.mockImplementation(async(url:string, options?:RequestInit)=>{
    if(url.includes('/translate/batch')){
      const [source] = JSON.parse(String(options?.body)).texts;
      if(source === 'Second paragraph.') await pending;
      return {ok:true,json:async()=>({code:200,data:{items:[{source_text:source,translated_text:source === 'First paragraph.' ? '第一段。' : '第二段。'}]}})};
    }
    if(url.endsWith('/cache/entry') && options?.method==='POST'){
      const {namespace,value}=JSON.parse(String(options.body));
      if(namespace==='readme') writes.push(value.text);
    }
    return {ok:true,json:async()=>url.includes('/repo-detail')?{data:{name:'test/repo',readme:'First paragraph.\n\nSecond paragraph.'}}:{status:'logged-in'}};
  });
  render(<GithubWorkspace active/>);
  fireEvent.click(await screen.findByRole('button',{name:'README'}));
  await screen.findByText('First paragraph.');
  fireEvent.click(screen.getByTitle('一键混元翻译 README 核心文档'));
  expect(await screen.findByText('第一段。')).toBeTruthy();
  expect(screen.getByText('Second paragraph.')).toBeTruthy();
  expect(writes).toEqual([]);
  release();
  expect(await screen.findByText('第二段。')).toBeTruthy();
  expect(writes).toEqual(['第一段。\n\n第二段。']);
  fireEvent.click(screen.getByTitle('点击切回 README 英文原文'));
  expect(screen.getByText('First paragraph.')).toBeTruthy();
});
