'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {buildSearch, searchGithubRepositories} = require('./github-search-service.cjs');
const repository = {full_name: 'test/old-project', html_url: 'https://github.com/test/old-project', description: null, stargazers_count: 1234, language: 'TypeScript', topics: ['search'], created_at: '2010-01-01T00:00:00Z'};
function respond(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {status, headers: {'Content-Type': 'application/json', ...headers}});
}
test('qualifiers support parameter-only searches and reject invalid ranges, dates and pagination', () => {
  assert.deepEqual(buildSearch({keyword: 'agent', scope: 'name,description', language: 'C++', owner: 'microsoft', minStars: '10', maxStars: '500', createdAfter: '2020-01-01', pushedAfter: '2026-01-01', archived: 'false', fork: 'true'}), {
    q: 'agent in:name,description language:"C++" user:microsoft stars:10..500 created:>=2020-01-01 pushed:>=2026-01-01 archived:false fork:true', page: 1, per_page: 30,
  });
  assert.equal(buildSearch({minStars: '0'}).q, 'stars:>=0');
  for (const input of [{}, {minStars: 10, maxStars: 5}, {keyword: 'a', page: 35}, {keyword: 'a', perPage: 101}, {keyword: 'a', sort: 'velocity'}, {createdAfter: '2026-02-30'}]) assert.throws(() => buildSearch(input), {status: 400});
});
test('Octokit sends stars to GitHub and omits sort for relevance, retaining server order', async () => {
  const requests = [];
  const fetch = async (url, init) => {requests.push({url: new URL(url), init}); return respond({total_count: 101, incomplete_results: false, items: [repository]});};
  const result = await searchGithubRepositories({keyword: 'octokit', sort: 'stars', page: 2, perPage: 10}, {fetch, token: 'test-secret'});
  assert.equal(requests[0].url.searchParams.get('sort'), 'stars');
  assert.equal(requests[0].url.searchParams.get('order'), 'desc');
  assert.equal(requests[0].url.searchParams.get('page'), '2');
  assert.equal(requests[0].init.headers.authorization, 'token test-secret');
  assert.equal(result.totalPages, 11);
  assert.equal(result.items[0].name, repository.full_name);
  assert.equal(result.items[0].stars, 1234);
  assert.ok(result.items[0].days_active > 30);
  await searchGithubRepositories({keyword: 'octokit', sort: 'relevance'}, {fetch});
  assert.equal(requests[1].url.searchParams.has('sort'), false);
});
test('search caps accessible results at 1000 and exposes incomplete searches', async () => {
  const result = await searchGithubRepositories({keyword: 'a', page: 34}, {fetch: async () => respond({total_count: 5000, incomplete_results: true, items: Array(30).fill(repository)})});
  assert.equal(result.total, 5000); assert.equal(result.totalPages, 34); assert.equal(result.items.length, 10); assert.equal(result.incomplete, true);
});
test('rate limits, invalid tokens and network errors return actionable messages', async () => {
  await assert.rejects(searchGithubRepositories({keyword: 'a'}, {fetch: async () => respond({message: 'rate limit'}, 403, {'x-ratelimit-remaining': '0'})}), {status: 429});
  await assert.rejects(searchGithubRepositories({keyword: 'a'}, {fetch: async () => respond({message: 'Bad credentials'}, 401)}), {status: 401});
  await assert.rejects(searchGithubRepositories({keyword: 'a'}, {fetch: async () => {throw Error('network');}}), {status: 502});
});
