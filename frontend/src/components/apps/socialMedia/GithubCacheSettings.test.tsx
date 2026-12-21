// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen,waitFor} from '@testing-library/react';
import {GithubCacheSettings} from './GithubCacheSettings';
import {migrateGithubCaches} from '../../../utils/githubCache';
afterEach(()=>{cleanup();vi.unstubAllGlobals();localStorage.clear();});
const snapshot={settings:{contentMB:100,translationMB:20},content:{bytes:1048576,entries:1},translation:{bytes:0,entries:0},policy:'FIFO'};
it('shows byte usage and saves independently configured caps',async()=>{
 const request=vi.fn(async(url:string,options?:RequestInit)=>({ok:true,json:async()=>options?.method==='POST'?{...snapshot,settings:JSON.parse(options.body as string)}:snapshot}));vi.stubGlobal('fetch',request);
 render(<GithubCacheSettings/>);fireEvent.click(await screen.findByRole('button',{name:/缓存设置/}));await screen.findByText(/内容 1.00 MB/);
 fireEvent.change(screen.getByLabelText('翻译缓存上限（MB）'),{target:{value:'10'}});fireEvent.click(screen.getByRole('button',{name:'保存缓存上限'}));
 await waitFor(()=>expect(request.mock.calls.some(([,o])=>o?.method==='POST')).toBe(true));expect(JSON.parse(request.mock.calls.find(([,o])=>o?.method==='POST')![1]!.body as string)).toEqual({contentMB:100,translationMB:10});
});
it('migrates disposable translation caches but leaves favorites and notes untouched',async()=>{
 localStorage.setItem('bailieluobu_translations_v2',JSON.stringify({'a/b':{title:'标题'}}));localStorage.setItem('bailieluobu_favorite_items','keep');localStorage.setItem('bailieluobu_repo_notes','notes');
 vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({value:null,stored:true})})));await migrateGithubCaches();expect(localStorage.getItem('bailieluobu_translations_v2')).toBeNull();expect(localStorage.getItem('bailieluobu_favorite_items')).toBe('keep');expect(localStorage.getItem('bailieluobu_repo_notes')).toBe('notes');
});
it('retains legacy cache when the project cache service cannot accept migration',async()=>{
 localStorage.setItem('bailieluobu_readme_translations',JSON.stringify({'a/b':'旧译文'}));vi.stubGlobal('fetch',vi.fn(async()=>({ok:false})));await migrateGithubCaches();expect(localStorage.getItem('bailieluobu_readme_translations')).not.toBeNull();
});
