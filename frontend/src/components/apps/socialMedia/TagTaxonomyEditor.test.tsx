// @vitest-environment jsdom
import React, {useState} from 'react';
import {it,expect,afterEach} from 'vitest';
import {render,screen,fireEvent,cleanup} from '@testing-library/react';
import {TagTaxonomyEditor} from './TagTaxonomyEditor';
import {loadTagDefinitions,expandTagSelection,saveActiveTagNames,loadActiveTagNames,matchBestTag,isTagMatchEvaluatedNone} from '../../../utils/tagMatchService';
afterEach(()=>{cleanup();localStorage.clear();});
it('migrates broad selections, preserves empty selection and shows all saved multi-label hits',()=>{
 const defs=loadTagDefinitions();expect(defs.filter(d=>d.parent==='科技')).toHaveLength(10);
 expect(expandTagSelection(['科技'],defs)).toHaveLength(10);
 saveActiveTagNames([]);expect(loadActiveTagNames()).toEqual([]);
 const match={rubricVersion:'hierarchical-label-v2',choice:'multiple',topics:[{topic:'科技 / AI',confidence:0.91},{topic:'科技 / 前端开发',confidence:0.87}]};
 expect(matchBestTag({match},['科技 / AI','科技 / 前端开发'])?.rankings).toHaveLength(2);
 expect(isTagMatchEvaluatedNone({match:{...match,choice:'uncertain',topics:[],bestTopic:null}})).toBe(false);
});
it('edits scope, creates a child and removes it with its selection',()=>{
 function Harness(){const [defs,setDefs]=useState(loadTagDefinitions),[selected,setSelected]=useState<string[]>([]);return <TagTaxonomyEditor definitions={defs} selected={selected} onChange={(d,s)=>{setDefs(d);setSelected(s);}}/>;}
 render(<Harness/>);
 fireEvent.click(screen.getByRole('button',{name:'编辑AI'}));
 fireEvent.change(screen.getByLabelText('收录范围（必填）'),{target:{value:'模型部署和推理优化'}});
 fireEvent.click(screen.getByRole('button',{name:'保存标签'}));expect(screen.getByText('模型部署和推理优化')).toBeTruthy();
 fireEvent.click(screen.getByRole('button',{name:'＋ 添加二级标签 / 新分类'}));
 fireEvent.change(screen.getByLabelText('二级标签名称'),{target:{value:'浏览器代理'}});
 fireEvent.change(screen.getByLabelText('收录范围（必填）'),{target:{value:'浏览器自动操作与任务执行'}});
 fireEvent.click(screen.getByRole('button',{name:'保存标签'}));
 expect((screen.getByRole('checkbox',{name:'浏览器代理'}) as HTMLInputElement).checked).toBe(true);
 fireEvent.click(screen.getByRole('button',{name:'删除浏览器代理'}));expect(screen.queryByRole('checkbox',{name:'浏览器代理'})).toBeNull();
});
