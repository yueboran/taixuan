import {expect, it, vi} from 'vitest';
import {collectGithubRankingPage} from './githubRankingPage';

it('refills 30 excluded repositories to 100 and keeps the next visible page disjoint', async () => {
  const fetchBatch = vi.fn(async (page: number) => ({items: Array.from({length: 100}, (_, i) => ({name: `owner/repo-${(page - 1) * 100 + i}`})), has_next: page < 3}));
  const accepts = (repo: {name: string}) => Number(repo.name.split('-').pop()) >= 30;
  const first = await collectGithubRankingPage(fetchBatch, accepts, 1, 100);
  expect(first.items).toHaveLength(100);
  expect(first.items[0].name).toBe('owner/repo-30');
  expect(first.items[99].name).toBe('owner/repo-129');
  expect(fetchBatch.mock.calls.map(([page]) => page)).toEqual([1, 2]);
  const second = await collectGithubRankingPage(fetchBatch, accepts, 2, 100);
  expect(second.items).toHaveLength(100);
  expect(second.items[0].name).toBe('owner/repo-130');
  expect(second.items.some(item => first.items.some(previous => previous.name === item.name))).toBe(false);
});

it('deduplicates overlapping source batches and stops at exhaustion without fabricating items', async () => {
  const fetchBatch = vi.fn(async (page: number) => ({items: [{name: 'owner/blocked'}, {name: 'owner/shared'}, {name: `owner/${page}`}], has_next: page < 2}));
  const result = await collectGithubRankingPage(fetchBatch, item => item.name !== 'owner/blocked', 1, 100);
  expect(result.items.map(item => item.name)).toEqual(['owner/shared', 'owner/1', 'owner/2']);
  expect(result.has_next).toBe(false);
  expect(fetchBatch).toHaveBeenCalledTimes(2);
});

it('continues after five excluded batches', async () => {
  const result = await collectGithubRankingPage(async page => ({
    items: [{name: 'owner/' + page}], has_next: page < 6,
  }), repo => repo.name === 'owner/6', 1, 1);
  expect(result.items).toEqual([{name: 'owner/6'}]);
});
