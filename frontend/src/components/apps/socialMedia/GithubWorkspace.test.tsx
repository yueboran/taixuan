// @vitest-environment jsdom
import React from 'react';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {cleanup,render,screen,waitFor,fireEvent} from '@testing-library/react';
import {GithubWorkspace} from './GithubWorkspace';
const request=vi.fn();
HTMLElement.prototype.scrollIntoView = vi.fn();
beforeEach(()=>{localStorage.clear();localStorage.setItem('bailieluobu_cache_newborn',JSON.stringify({items:[{name:'test/repo',url:'https://github.com/test/repo',description:'回归仓库',stars:10,star_velocity_per_day:2}],total:1}));request.mockReset();vi.stubGlobal('fetch',request);});
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
const detailCalls=()=>request.mock.calls.filter(([url])=>String(url).includes('/repo-detail'));
it('persists dismissed repositories, skips them after refetch and restores them when cancelled',async()=>{
 const items=[{name:'test/first',url:'https://github.com/test/first',description:'first description',days_active:1,stars:10,star_velocity_per_day:2},{name:'test/second',url:'https://github.com/test/second',description:'second description',days_active:1,stars:5,star_velocity_per_day:1}];
 localStorage.setItem('bailieluobu_cache_newborn',JSON.stringify({items,total:2}));
 request.mockImplementation(async(url:string)=>({ok:true,json:async()=>url.includes('/rankings?')?{items,total:2,total_pages:1,has_next:false}:{status:'logged-in'}}));
 const view=render(<GithubWorkspace active/>);
 fireEvent.click(screen.getAllByRole('button',{name:'不感兴趣'})[0]);
 expect(screen.queryByText('first description')).toBeNull();
 expect(screen.getAllByText('second description').length).toBeGreaterThan(0);
 expect(JSON.parse(localStorage.getItem('bailieluobu_dismissed_repos')!)['test/first'].name).toBe('test/first');
 fireEvent.click(screen.getByRole('button',{name:/立即搜索涨星榜/}));
 await waitFor(()=>expect(request.mock.calls.some(([url])=>String(url).includes('/rankings?'))).toBe(true));
 expect(screen.queryByText('first description')).toBeNull();
 view.unmount();
 render(<GithubWorkspace active/>);
 expect(screen.queryByText('first description')).toBeNull();
 fireEvent.click(screen.getByRole('tab',{name:/不感兴趣/}));
 expect(screen.getAllByText('first description').length).toBeGreaterThan(0);
 fireEvent.click(screen.getAllByRole('button',{name:'取消不感兴趣'})[0]);
 expect(screen.queryByText('first description')).toBeNull();
 fireEvent.click(screen.getByRole('tab',{name:/项目快速搜索/}));
 await waitFor(()=>expect(screen.getAllByText('first description').length).toBeGreaterThan(0));
});
it('searches favorite titles, descriptions, tags and local research notes and clears empty results',async()=>{
 const items=[{name:'test/Alpha',description:'Offline converter',topics:['design-tools'],stars:10,star_velocity_per_day:2},{name:'test/Beta',description:'其他项目',topics:['rust'],stars:5,star_velocity_per_day:1}];
 localStorage.setItem('bailieluobu_favorite_items',JSON.stringify(Object.fromEntries(items.map(item=>[item.name,item]))));
 localStorage.setItem('bailieluobu_repo_notes',JSON.stringify({'test/Alpha':'本地试用：适合财务报表转换'}));
 request.mockImplementation(async()=>({ok:true,json:async()=>({status:'logged-in'})}));
 render(<GithubWorkspace active/>);
 fireEvent.click(screen.getByRole('tab',{name:/我的收藏页/}));
 const input=screen.getByRole('searchbox',{name:'收藏搜索关键词'});
 for(const keyword of ['ALPHA','offline','design-tools','财务报表']){
   fireEvent.change(input,{target:{value:keyword}});
   fireEvent.submit(screen.getByRole('search',{name:'搜索收藏项目'}));
   expect(screen.getByText('找到 1 / 2 个收藏项目')).toBeTruthy();
 }
 fireEvent.change(input,{target:{value:'不存在的关键词'}});
 fireEvent.click(screen.getByRole('button',{name:'搜索'}));
 expect(screen.getByText(/没有找到匹配的收藏项目/)).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'清空'}));
 expect(screen.queryByText(/没有找到匹配的收藏项目/)).toBeNull();
 expect((input as HTMLInputElement).value).toBe('');
});
it('keeps deep-search pagination for a full batch and requests the second batch',async()=>{
 request.mockImplementation(async(url:string)=>({ok:true,json:async()=>url.includes('/rankings?')?{items:Array.from({length:100},(_,i)=>({name:`test/repo-${i}`,url:`https://github.com/test/repo-${i}`,days_active:1,stars:10,star_velocity_per_day:2})),total:100,total_pages:2,has_next:true,has_prev:false}:url.includes('/repo-detail')?{data:{name:'test/repo',readme:''}}:{status:'logged-in'}}));
 render(<GithubWorkspace active/>);
 fireEvent.click(screen.getByRole('button',{name:/立即搜索涨星榜/}));
 const next=await screen.findByRole('button',{name:/下一批/});
 fireEvent.click(next);
 await waitFor(()=>expect(request.mock.calls.some(([url])=>String(url).includes('/rankings?')&&new URLSearchParams(String(url).split('?')[1]).get('page')==='2')).toBe(true));
});
it('restores pagination from an older cache with an inconsistent page count',async()=>{
 const cached=JSON.parse(localStorage.getItem('bailieluobu_cache_newborn')!);
 localStorage.setItem('bailieluobu_cache_newborn',JSON.stringify({...cached,page:1,totalPages:1,hasNext:true}));
 request.mockImplementation(async()=>({ok:true,json:async()=>({status:'logged-in'})}));
 render(<GithubWorkspace active/>);
 expect(screen.getByRole('button',{name:/下一批/}).hasAttribute('disabled')).toBe(false);
});
it('favorite persistence is confirmed before updating the list and unfavorite deletes the saved project',async()=>{
 request.mockImplementation(async(url:string,options?:RequestInit)=>({ok:true,json:async()=>url.endsWith('/github/favorite')?(options?.method==='POST'?{saved:true}:{items:[]}):url.includes('/repo-detail')?{data:{name:'test/repo',readme:'saved document'}}:{status:'logged-in'}}));
 render(<GithubWorkspace active/>);
 await waitFor(()=>expect(detailCalls()).toHaveLength(1));
 fireEvent.click(await screen.findByTitle('收藏该项目'));
 await screen.findByTitle('已收藏，点击取消收藏');
 const saved=request.mock.calls.find(([url,options])=>String(url).endsWith('/github/favorite')&&options?.method==='POST');
 expect(JSON.parse(saved![1].body)).toMatchObject({repo:'test/repo',enabled:true,item:{name:'test/repo'}});
 fireEvent.click(screen.getByTitle('已收藏，点击取消收藏'));
 await screen.findByTitle('收藏该项目');
 expect(JSON.parse(request.mock.calls.filter(([url,options])=>String(url).endsWith('/github/favorite')&&options?.method==='POST').at(-1)![1].body).enabled).toBe(false);
 expect(JSON.parse(localStorage.getItem('bailieluobu_favorite_items')||'{}')).toEqual({});
});
it('repository without README stops loading and is fetched once until manually refreshed',async()=>{
 request.mockImplementation(async(url:string)=>({ok:true,json:async()=>url.includes('/repo-detail')?{data:{name:'test/repo',license:'Apache-2.0',readme:''}}:{status:'logged-in'}}));
 render(<GithubWorkspace active />);
 await waitFor(()=>expect(screen.getAllByText('Apache-2.0').length).toBeGreaterThan(0));
 await new Promise(resolve=>setTimeout(resolve,100));
 expect(detailCalls()).toHaveLength(1);
 fireEvent.click(screen.getByRole('button',{name:'README'}));
 fireEvent.click(screen.getByRole('button',{name:/立即读取 README/}));
 await waitFor(()=>expect(detailCalls()).toHaveLength(2));
});
it('failed detail request is not automatically retried on rerender',async()=>{
 request.mockImplementation(async(url:string)=>({ok:!url.includes('/repo-detail'),json:async()=>url.includes('/repo-detail')?{status:'error',message:'测试网络失败'}:{status:'logged-in'}}));
 const view=render(<GithubWorkspace active />);
 await waitFor(()=>expect(detailCalls().length).toBeGreaterThan(0));
 await new Promise(resolve=>setTimeout(resolve,100));
 view.rerender(<GithubWorkspace active />);
 await new Promise(resolve=>setTimeout(resolve,100));
 expect(detailCalls()).toHaveLength(1);
});
it('inactive platform does not request repository details',async()=>{
 request.mockImplementation(async()=>({ok:true,json:async()=>({})}));
 render(<GithubWorkspace active={false} />);
 await new Promise(resolve=>setTimeout(resolve,50));
 expect(detailCalls()).toHaveLength(0);
});

