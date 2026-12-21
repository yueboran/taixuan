// @vitest-environment jsdom
import React from 'react';
import {afterEach,expect,it,vi} from 'vitest';
import {act,cleanup,render,screen,fireEvent} from '@testing-library/react';
import {AIDecisionHub,type Note} from './AIDecisionHub';
afterEach(cleanup);
const note:Note={id:'n1',url:'https://www.xiaohongshu.com/explore/abcdefabcdefabcdefabcdef',title:'浏览器自动化',preview:'具体的安装、操作步骤和使用局限',status:'pending'};
it('ties progress to its own card, hides old errors, ticks elapsed time and supports stop',()=>{
 vi.useFakeTimers();vi.setSystemTime(new Date('2026-10-27T17:00:00+08:00'));
 try{
  const stop=vi.fn(),generate=vi.fn(),task={noteId:'n1',title:note.title,status:'running',startedAt:new Date().toISOString()};
  const {rerender}=render(<AIDecisionHub note={{...note,decisionBrief:{source:'opencode',status:'failed',error:'最多支持20个候选标签'}}} busy={false} onApprove={()=>{}} onBrief={generate} onStopBrief={stop} briefTask={task}/>);
  expect(screen.queryByText(/最多支持20个候选标签/)).toBeNull();expect(screen.getByText('已用时 00:00')).toBeTruthy();
  act(()=>vi.advanceTimersByTime(2100));expect(screen.getByText('已用时 00:02')).toBeTruthy();
  fireEvent.click(screen.getByRole('button',{name:'停止研判'}));expect(stop).toHaveBeenCalledOnce();
  rerender(<AIDecisionHub note={{...note,id:'n2',title:'另一张卡片'}} busy={false} onApprove={()=>{}} onBrief={generate} briefTask={task}/>);
  expect(screen.queryByRole('button',{name:'正在快速研判…'})).toBeNull();expect((screen.getByRole('button',{name:'⚡ 快速生成简报'}) as HTMLButtonElement).disabled).toBe(false);
 }finally{vi.useRealTimers();}
});
it('labels the old 20-candidate error as historical instead of showing it as a current failure',()=>{
 render(<AIDecisionHub note={{...note,decisionBrief:{source:'opencode',status:'failed',error:'最多支持20个候选标签'}}} busy={false} onApprove={()=>{}} onBrief={()=>{}}/>);
 expect(screen.queryByText(/简报生成失败：最多支持20个候选标签/)).toBeNull();expect(screen.getByText(/旧版标签限制失败/)).toBeTruthy();
});
it('allows content brief generation without selected or matched Laya tags',()=>{
 const generate=vi.fn();render(<AIDecisionHub note={note} busy={false} onApprove={()=>{}} onBrief={generate}/>);
 const button=screen.getByRole('button',{name:'⚡ 快速生成简报'});expect((button as HTMLButtonElement).disabled).toBe(false);fireEvent.click(button);expect(generate).toHaveBeenCalledOnce();expect(screen.queryByText(/OpenCode 基于正文与互动数据分析/)).toBeNull();
});
it('renders exact publication age without a center badge or time buckets',()=>{
 vi.useFakeTimers();vi.setSystemTime(new Date('2026-10-27T12:00:00+08:00'));
 try {render(<AIDecisionHub note={{...note,publishedAt:'2026-10-09T12:00:00+08:00'}} busy={false} onApprove={()=>{}}/>);
 expect(screen.getByText(/已发布 18 天/)).toBeTruthy();expect(screen.queryByText('DATA')).toBeNull();expect(screen.queryByText(/30天内/)).toBeNull();}finally{vi.useRealTimers();}
});
it('unknown publication dates are explicit rather than made up',()=>{render(<AIDecisionHub note={{...note,publishedAt:'invalid'}} busy={false} onApprove={()=>{}}/>);expect(screen.getByText(/发布时间未知/)).toBeTruthy();});
it('renders OpenCode summary, analysis and decision and preserves manual actions',()=>{const approve=vi.fn(),generate=vi.fn();render(<AIDecisionHub note={{...note,decisionBrief:{source:'opencode',status:'ready',topic:'浏览器代理',summary:'介绍安装扩展及导出步骤',analysis:'有具体方法，但缺少实测数据',scoreReview:'信息量评分偏高，应保守看待',reviewVerdict:'disagree',decision:'rejected',effectiveDecision:'ignored',reason:'缺少工具名称，不符合复用要求',confidence:0.9,modelID:'model',providerID:'provider',auditId:'log-test'}}} busy={false} onApprove={approve} onBrief={generate}/>);for(const text of ['介绍安装扩展及导出步骤','有具体方法，但缺少实测数据','缺少工具名称，不符合复用要求'])expect(screen.getByText(text)).toBeTruthy();fireEvent.click(screen.getByRole('button',{name:'审批通过'}));expect(approve).toHaveBeenCalledOnce();fireEvent.click(screen.getByRole('button',{name:'重新生成简报'}));expect(generate).toHaveBeenCalledOnce();expect(screen.queryByRole('checkbox')).toBeNull();});
it('model failure remains visible and never becomes a successful summary',()=>{render(<AIDecisionHub note={{...note,decisionBrief:{source:'opencode',status:'failed',error:'模型离线'}}} busy={false} onApprove={()=>{}}/>);expect(screen.getByRole('alert').textContent).toContain('模型离线');expect(screen.queryByText('主题与内容')).toBeNull();});

it('hides saved matching results and tag controls',()=>{render(<AIDecisionHub note={{...note,match:{bestTopic:'财经 / 商业与创业',confidence:0.99,topics:[{topic:'财经 / 商业与创业',confidence:0.99}],uncertain:[{topic:'科技 / AI',confidence:0.5}]}}} busy={false} onApprove={()=>{}}/>);expect(screen.queryByLabelText('Laya标签与置信度')).toBeNull();expect(screen.queryByText(/商业与创业/)).toBeNull();expect(screen.queryByText(/待确认标签/)).toBeNull();expect(screen.queryByRole('button',{name:'重新匹配'})).toBeNull();});

it('renders audit logs title as trace link, invokes onSelectNote, marks current selection and keeps approval actions', async () => {
  const onSelect = vi.fn();
  const onApprove = vi.fn();
  const mockLogs = [
    { id: 'log-1', noteId: 'n1', title: '浏览器自动化实战笔记', decision: 'approved', confidence: 0.95, at: '2026-10-27T10:00:00Z', type: 'review' },
    { id: 'log-2', noteId: 'n-target', title: '独立开发者月入十万方法论', decision: 'ignored', confidence: 0.88, at: '2026-10-27T09:00:00Z', type: 'review' },
  ];
  vi.stubGlobal('fetch', vi.fn(async () => ({
    ok: true,
    json: async () => ({ items: mockLogs, total: 2, offset: 0, limit: 10 }),
  })));

  render(
    <AIDecisionHub
      note={note}
      busy={false}
      onApprove={onApprove}
      onSelectNote={onSelect}
    />
  );

  // 切换到审批日志视图
  fireEvent.click(screen.getByRole('tab', { name: /审批日志/ }));
  expect(await screen.findByText('独立开发者月入十万方法论')).toBeTruthy();

  // 当前选中笔记的标题带当前选中标记
  expect(screen.getByText('当前选中')).toBeTruthy();

  // 点击另一条日志的标题进行溯源
  const traceLink = screen.getByRole('button', { name: /独立开发者月入十万方法论/ });
  fireEvent.click(traceLink);
  expect(onSelect).toHaveBeenCalledWith('n-target');

  // 在审批日志页面，底部审批通过按钮依然存在且可点击，能够继续审批
  const approveBtn = screen.getByRole('button', { name: '审批通过' });
  fireEvent.click(approveBtn);
  expect(onApprove).toHaveBeenCalledOnce();
});
