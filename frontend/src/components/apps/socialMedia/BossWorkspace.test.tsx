// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BossWorkspace } from './BossWorkspace';

afterEach(cleanup);

it('views all and saved jobs and requests analysis for the selected job', async () => {
  const jobs=[
    {id:'a',title:'收藏样本',status:'favorited',jdText:'岗位职责',tags:[]},
    {id:'b',title:'普通样本',status:'pending',jdText:'岗位职责',tags:[]},
  ];
  vi.stubGlobal('fetch',vi.fn(async (url:string, options?:RequestInit)=>{
    if(url.endsWith('/models'))return new Response(JSON.stringify({
      providers:[{id:'test',name:'Test',models:[{id:'model',name:'模型一'},{id:'second',name:'模型二'}]}],
      selected:{providerID:'test',modelID:'model'},
    }));
    if(url.endsWith('/analyze')){
      expect(JSON.parse(String(options?.body))).toEqual({id:'a',modelKey:'test::second'});
      return new Response(JSON.stringify({analysis:'模型分析样本',model:'test/model'}));
    }
    return new Response(JSON.stringify({jobs,task:{status:'idle',message:'等待采集'}}));
  }));
  try {
    render(<BossWorkspace active={true}/>);
    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab',{name:'信息抓取'})).toBeTruthy();
    expect(screen.getByRole('tab',{name:'公司研判'})).toBeTruthy();
    fireEvent.click(screen.getByRole('tab',{name:'收藏与 AI 分析'}));
    await screen.findByRole('button',{name:/普通样本/});
    fireEvent.click(screen.getByRole('button',{name:'已收藏 1'}));
    expect(screen.queryByRole('button',{name:/普通样本/})).toBeNull();
    fireEvent.click(screen.getByRole('button',{name:'打开 AI 分析侧窗'}));
    await screen.findByRole('option',{name:'模型二'});
    fireEvent.change(screen.getByLabelText('OpenCode 分析模型'),{target:{value:'test::second'}});
    fireEvent.click(screen.getByRole('button',{name:'AI 分析职位'}));
    expect(await screen.findByText('模型分析样本')).toBeTruthy();
  } finally {vi.unstubAllGlobals();}
});

it('supports job pool filtering in BOSS直聘 discover tab', () => {
  render(<BossWorkspace active={true} />);

  // 验证信息处理台基础元素
  expect(screen.getByText('岗位发现与智能采集')).toBeTruthy();
  expect(screen.getByText(/候选岗位/)).toBeTruthy();
});

it('saves the official Hefei product manager filters and restores their codes',()=>{
  localStorage.setItem('boss_talent_rules_v3',JSON.stringify({city:'合肥',mode:'home'}));
  render(<BossWorkspace active={true}/>);
  fireEvent.click(screen.getByText('采集参数配置'));
  expect((screen.getByLabelText('城市') as HTMLSelectElement).value).toBe('101220100');
  fireEvent.change(screen.getByLabelText('职位类型大类'),{target:{value:'产品'}});
  for(const [label,value] of Object.entries({'职位类型':'110101','公司行业':'100020','公司规模':'304','融资阶段':'804'})){
    fireEvent.change(screen.getByLabelText(label),{target:{value}});
  }
  fireEvent.click(screen.getByText('仅保存'));
  expect(JSON.parse(localStorage.getItem('boss_talent_rules_v3')!)).toEqual({
    city:'101220100',position:'110101',industry:'100020',scale:'304',stage:'804',keyword:''
  });
  localStorage.removeItem('boss_talent_rules_v3');
});

it('analyzes a company with web search in 公司研判 tab and lets user choose what to save', async () => {
  const companies = [
    {
      id: 'boss_comp1',
      name: '星图科技',
      fullName: '合肥星图智能科技有限公司',
      cities: ['合肥'],
      companyInfo: ['B轮', '100-499人'],
      registration: { 企业名称: '合肥星图智能科技有限公司', 注册资本: '5000万元' },
      companyProfile: { introduction: '专注于智能平台研发。' },
      status: 'pending',
      savedResearch: null,
    },
  ];
  vi.stubGlobal('fetch', vi.fn(async (url: string, options?: RequestInit) => {
    if (url.endsWith('/search-settings')) {
      return new Response(JSON.stringify({ engines: ['bing', 'baidu'], resultLimit: 10 }));
    }
    if (url.includes('/boss/models')) {
      return new Response(JSON.stringify({
        providers: [{ id: 'test', name: 'Test', models: [{ id: 'm1', name: '模型一' }] }],
        selected: { providerID: 'test', modelID: 'm1' },
      }));
    }
    if (url.endsWith('/boss/companies')) {
      return new Response(JSON.stringify({ companies }));
    }
    if (url.endsWith('/boss/companies/analyze')) {
      return new Response(JSON.stringify({
        analysis: '公司研判结论：研发实力较强。',
        model: 'test/m1',
        webSources: [
          { title: '官网新闻', url: 'https://example.com/news1', snippet: '完成新一轮融资' },
          { title: '行业报道', url: 'https://example.com/news2', snippet: '发布新产品' },
        ],
        searchWarning: '',
      }));
    }
    if (url.endsWith('/boss/companies/save')) {
      const body = JSON.parse(String(options?.body));
      expect(body.aiAnalysis).toBe('公司研判结论：研发实力较强。');
      expect(body.webSources).toHaveLength(1);
      expect(body.webSources[0].url).toBe('https://example.com/news1');
      return new Response(JSON.stringify({
        ...companies[0],
        status: 'favorited',
        savedResearch: {
          aiAnalysis: body.aiAnalysis,
          model: body.model,
          webSources: body.webSources,
          savedAt: new Date().toISOString(),
        },
      }));
    }
    return new Response(JSON.stringify({ jobs: [], task: { status: 'idle', message: '等待采集' } }));
  }));
  try {
    render(<BossWorkspace active={true} />);
    fireEvent.click(screen.getByRole('tab', { name: '公司研判' }));
    await screen.findByRole('heading', { name: '合肥星图智能科技有限公司' });
    fireEvent.click(screen.getByRole('tab', { name: 'AI 公司研判与网络情报检索' }));
    await screen.findByRole('option', { name: '模型一' });
    await screen.findByText(/批量搜索引擎 · 已选 2/);
    fireEvent.click(screen.getByRole('button', { name: /AI 深度研判/ }));
    await screen.findByText('公司研判结论：研发实力较强。');
    // 取消勾选第二条网络来源，只保存第一条
    const checkboxes = screen.getAllByRole('checkbox');
    const secondSourceCheckbox = checkboxes.find((cb) =>
      cb.closest('li')?.textContent?.includes('行业报道')
    )!;
    fireEvent.click(secondSourceCheckbox);
    fireEvent.click(screen.getByRole('button', { name: /保存勾选内容到公司库/ }));
    await screen.findByText('已存档研判');
  } finally {
    vi.unstubAllGlobals();
  }
});

it('clicks company button in left job card to jump to the matching company card in 公司研判 tab', async () => {
  const jobs = [
    {
      id: 'j1',
      title: 'AI开发工程师',
      company: '中科创达',
      companyUrl: 'https://www.zhipin.com/gongsi/c1.html',
      city: '合肥',
      salary: '15-20K',
      status: 'pending',
      jdText: '岗位职责',
      tags: [],
    },
  ];
  const companies = [
    {
      id: 'boss_other',
      name: '其他公司',
      fullName: '其他科技有限公司',
      companyUrl: 'https://www.zhipin.com/gongsi/other.html',
      status: 'pending',
    },
    {
      id: 'boss_c1',
      name: '中科创达',
      fullName: '中科创达软件股份有限公司',
      companyUrl: 'https://www.zhipin.com/gongsi/c1.html',
      status: 'pending',
    },
  ];
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url.endsWith('/boss/companies')) {
      return new Response(JSON.stringify({ companies }));
    }
    if (url.endsWith('/search-settings')) {
      return new Response(JSON.stringify({ engines: ['bing', 'baidu'], resultLimit: 10 }));
    }
    if (url.includes('/boss/models')) {
      return new Response(JSON.stringify({ providers: [], selected: null }));
    }
    return new Response(JSON.stringify({ jobs, task: { status: 'idle', message: '等待采集' } }));
  }));
  try {
    render(<BossWorkspace active={true} />);
    const companyBtn = await screen.findByRole('button', { name: '中科创达' });
    fireEvent.click(companyBtn);
    await screen.findByRole('heading', { name: '中科创达软件股份有限公司' });
    expect(screen.getByRole('tab', { name: '公司研判' }).getAttribute('aria-selected')).toBe('true');
  } finally {
    vi.unstubAllGlobals();
  }
});
