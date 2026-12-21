import React from 'react';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import {cleanup, fireEvent, render, renderHook, screen, waitFor, act} from '@testing-library/react';
import {GithubWorkspace} from './GithubWorkspace';
import {useGithubSearch} from './GithubSearchPanel';

const request = vi.fn();
const result = (name = 'search/older-repo') => ({items: [{name, url: `https://github.com/${name}`, description: '搜索测试结果', stars: 1200, star_velocity_per_day: 0, days_active: 200, source_tool: 'octokit'}], total: 61, totalPages: 3, page: 1, perPage: 30, query: 'agent', incomplete: false});
const searchCalls = () => request.mock.calls.filter(([url]) => String(url).endsWith('/github/search'));
beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('bailieluobu_cache_newborn', JSON.stringify({items: [{name: 'rank/new', url: 'https://github.com/rank/new', stars: 1, description: '', star_velocity_per_day: 1}], total: 1}));
  request.mockReset();
  request.mockImplementation(async (url: string) => ({ok: true, status: 200, json: async () => url.endsWith('/github/search') ? result() : url.includes('/repo-detail') ? {data: {name: 'search/older-repo', readme: '# Search README'}} : url.includes('/translate') ? {data: []} : {status: 'logged-in'}}));
  vi.stubGlobal('fetch', request);
});
afterEach(() => {cleanup(); vi.unstubAllGlobals();});

it('search tab submits filters and reuses the detail pane for repositories outside ranking windows', async () => {
  localStorage.setItem('bailieluobu_dismissed_repos', JSON.stringify({'search/older-repo': result().items[0]}));
  render(<GithubWorkspace active/>);
  fireEvent.click(screen.getByRole('tab', {name: 'GitHub 快速搜索'}));
  expect(searchCalls()).toHaveLength(0);
  fireEvent.change(screen.getByLabelText('GitHub 搜索关键词'), {target: {value: 'agent'}});
  fireEvent.click(screen.getByRole('button', {name: '搜索参数'}));
  fireEvent.change(screen.getByLabelText('编程语言'), {target: {value: 'TypeScript'}});
  fireEvent.change(screen.getByLabelText('最低星数'), {target: {value: '100'}});
  fireEvent.submit(screen.getByRole('form', {name: 'GitHub 仓库搜索'}));
  await screen.findByTitle('search/older-repo');
  expect(JSON.parse(searchCalls()[0][1].body)).toMatchObject({keyword: 'agent', language: 'TypeScript', minStars: '100', sort: 'relevance', page: 1});
  await waitFor(() => expect(request.mock.calls.some(([url]) => String(url).includes('repo=search%2Folder-repo'))).toBe(true));
  fireEvent.click(screen.getByRole('button', {name: 'README'}));
  expect(await screen.findByRole('heading', {name: 'Search README'})).toBeTruthy();
  fireEvent.click(screen.getByRole('tab', {name: /项目快速搜索/}));
  expect(screen.getByTitle('rank/new')).toBeTruthy();
});

it('sorting and paging use submitted filters and sorting resets to page one', async () => {
  render(<GithubWorkspace active/>);
  fireEvent.click(screen.getByRole('tab', {name: 'GitHub 快速搜索'}));
  fireEvent.change(screen.getByLabelText('GitHub 搜索关键词'), {target: {value: 'agent'}});
  fireEvent.submit(screen.getByRole('form', {name: 'GitHub 仓库搜索'}));
  await screen.findByTitle('search/older-repo');
  fireEvent.change(screen.getByLabelText('GitHub 搜索关键词'), {target: {value: 'unsent draft'}});
  fireEvent.click(screen.getByRole('button', {name: '下一页'}));
  await waitFor(() => expect(searchCalls()).toHaveLength(2));
  await screen.findByTitle('search/older-repo');
  expect(JSON.parse(searchCalls()[1][1].body)).toMatchObject({keyword: 'agent', page: 2});
  fireEvent.change(screen.getByLabelText('搜索结果排序'), {target: {value: 'stars'}});
  await waitFor(() => expect(searchCalls()).toHaveLength(3));
  expect(JSON.parse(searchCalls()[2][1].body)).toMatchObject({keyword: 'agent', sort: 'stars', page: 1});
});

it('failed search exposes retry and never substitutes ranking results', async () => {
  let failed = true;
  request.mockImplementation(async (url: string) => ({ok: !url.endsWith('/github/search') || !failed, json: async () => url.endsWith('/github/search') ? failed ? {error: 'GitHub 搜索请求过于频繁'} : result() : {status: 'logged-in'}}));
  render(<GithubWorkspace active={false}/>);
  fireEvent.click(screen.getByRole('tab', {name: 'GitHub 快速搜索'}));
  fireEvent.change(screen.getByLabelText('GitHub 搜索关键词'), {target: {value: 'agent'}});
  fireEvent.submit(screen.getByRole('form', {name: 'GitHub 仓库搜索'}));
  await screen.findByRole('alert');
  expect(screen.queryByTitle('rank/new')).toBeNull();
  failed = false;
  fireEvent.click(screen.getByRole('button', {name: '重试搜索'}));
  await screen.findByTitle('search/older-repo');
});

it('an older response cannot overwrite a newer search or reset', async () => {
  const pending: ((value: unknown) => void)[] = [];
  request.mockImplementation(() => new Promise(resolve => pending.push(resolve)));
  const {result: hook} = renderHook(() => useGithubSearch(''));
  let first: Promise<void>, second: Promise<void>;
  act(() => {first = hook.current.run({...hook.current.filters, keyword: 'first'});});
  act(() => {second = hook.current.run({...hook.current.filters, keyword: 'second'});});
  await act(async () => {pending[1]({ok: true, json: async () => result('second/repo')}); await second;});
  await act(async () => {pending[0]({ok: true, json: async () => result('first/repo')}); await first;});
  expect(hook.current.result.items[0].name).toBe('second/repo');
  act(() => {void hook.current.run({...hook.current.filters, keyword: 'third'}); hook.current.reset();});
  await act(async () => {pending[2]({ok: true, json: async () => result('third/repo')});});
  expect(hook.current.result.items).toHaveLength(0);
  expect(hook.current.error).toBe('');
});
