'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { BossCompanyPool, extractCompanyFromJob } = require('./boss-company.cjs');

test('extractCompanyFromJob extracts pure company fields and excludes all job fields', () => {
  const company = extractCompanyFromJob({
    id: 'job_123',
    url: 'https://www.zhipin.com/job_detail/job_123.html',
    title: 'AI开发工程师',
    salary: '25-40K',
    experience: '3-5年',
    degree: '本科',
    jdText: '负责大模型应用研发',
    tags: ['Python', 'LLM'],
    company: '星图科技',
    companyUrl: 'https://www.zhipin.com/gongsi/abc123.html',
    city: '合肥',
    address: '合肥高新区创新大道1号',
    companyAddresses: ['合肥高新区创新大道1号', '上海浦东新区'],
    companyInfo: ['已上市', '1000-9999人'],
    benefits: ['五险一金', '年终奖'],
    registration: {
      企业名称: '合肥星图科技有限公司',
      法定代表人: '张三',
      注册资本: '10000万元',
    },
    companyProfile: {
      introduction: '人工智能基础设施企业',
      products: ['星图OS'],
      benefits: ['带薪年假'],
    },
  });

  assert.equal(company.id, 'boss_abc123');
  assert.equal(company.name, '星图科技');
  assert.equal(company.fullName, '合肥星图科技有限公司');
  assert.deepEqual(company.cities, ['合肥']);
  assert.equal('title' in company, false);
  assert.equal('salary' in company, false);
  assert.equal('jdText' in company, false);
  assert.equal('tags' in company, false);
  assert.equal('url' in company, false);
});

test('BossCompanyPool deduplicates companies and persists selective research', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'boss-company-test-'));
  try {
    const pool = new BossCompanyPool(dir);
    await pool.upsertFromJob({
      title: '岗位A',
      company: '星图科技',
      companyUrl: 'https://www.zhipin.com/gongsi/abc123.html',
      city: '合肥',
      companyInfo: ['B轮'],
    });
    await pool.upsertFromJob({
      title: '岗位B',
      company: '星图科技',
      companyUrl: 'https://www.zhipin.com/gongsi/abc123.html',
      city: '上海',
      companyInfo: ['1000人以上'],
    });

    const { companies } = await pool.snapshot();
    assert.equal(companies.length, 1);
    assert.deepEqual(companies[0].cities, ['合肥', '上海']);
    assert.deepEqual(companies[0].companyInfo, ['B轮', '1000人以上']);

    await pool.saveResearch(companies[0].id, {
      aiAnalysis: '综合实力强',
      model: 'test/m1',
      webSources: [{ title: '报道', url: 'https://example.com', snippet: '融资成功' }],
      notes: '重点跟进',
      status: 'favorited',
    });

    const reloaded = new BossCompanyPool(dir);
    const snap2 = await reloaded.snapshot();
    assert.equal(snap2.companies[0].status, 'favorited');
    assert.equal(snap2.companies[0].savedResearch.aiAnalysis, '综合实力强');
    assert.equal(snap2.companies[0].savedResearch.webSources.length, 1);
    assert.equal(snap2.companies[0].savedResearch.notes, '重点跟进');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
