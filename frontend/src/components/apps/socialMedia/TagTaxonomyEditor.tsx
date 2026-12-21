import React, {useState} from 'react';
import {PRESET_TAGS, tagPath, type TagDefinition} from '../../../utils/tagMatchService';

type Props = {definitions: TagDefinition[]; selected: string[]; onChange: (definitions: TagDefinition[], selected: string[]) => void};
export function TagTaxonomyEditor({definitions, selected, onChange}: Props) {
  const [parent,setParent]=useState('科技'),[editing,setEditing]=useState(''),[error,setError]=useState('');
  const [draft,setDraft]=useState<TagDefinition>({id:'',parent:'科技',name:'',description:'',exclude:'',examples:''});
  const parents=[...new Set([...PRESET_TAGS.map(t=>t.name),...definitions.map(t=>t.parent||'自定义')])];
  const children=definitions.filter(t=>(t.parent||'自定义')===parent);
  const inputClass='w-full rounded-lg border border-[#C9C5FF] bg-white px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-[#0131CD]';
  const button='rounded-lg border border-[#C9C5FF] px-2.5 py-1.5 text-xs hover:bg-[#E8EFFF] focus-visible:outline-2 focus-visible:outline-[#0131CD]';
  function save() {
    const next={...draft,name:draft.name.trim(),parent:draft.parent.trim()};
    if(!next.name||!next.parent||/[，,、;；\n/]/.test(next.name+next.parent)){setError('请填写分类与标签名称，不能包含逗号、斜杠或分号。');return;}
    if(definitions.some(t=>t.id!==next.id&&tagPath(t)===tagPath(next))){setError('该分类下已有同名标签。');return;}
    if(!next.description.trim()){setError('请填写收录范围，让 Laya 理解标签含义。');return;}
    if(next.minConfidence!==undefined&&(!Number.isFinite(next.minConfidence)||next.minConfidence<0||next.minConfidence>1)){setError('最低置信度须在0%到100%之间。');return;}
    if(!next.id&&definitions.length>=120){setError('最多支持120个标签。');return;}
    const old=definitions.find(t=>t.id===next.id);next.id ||= crypto.randomUUID();
    const updated=old?definitions.map(t=>t.id===next.id?next:t):[...definitions,next];
    const names=old?selected.map(n=>n===tagPath(old)?tagPath(next):n):[...selected,tagPath(next)];
    onChange(updated,names);setParent(next.parent);setEditing('');setError('');
  }
  return <fieldset className="space-y-3 border-t border-[#C9C5FF] pt-3">
    <legend className="font-bold text-[#080F35]">目标分类标签库 · 二级标签</legend>
    <p className="text-xs text-[#080F35]/58">已选 {selected.length} 个标签，可同时命中多个。按内容实质判断，描述与排除范围会发送给 Laya。配置自动保存在本机。</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={button} onClick={()=>onChange(definitions,definitions.map(tagPath))}>全选</button>
      <button type="button" className={button} onClick={()=>onChange(definitions,[])}>清空</button>
      <button type="button" className={button} onClick={()=>onChange(definitions,definitions.filter(t=>['科技','财经','体育'].includes(t.parent)).map(tagPath))}>推荐核心</button>
    </div>
    <div className="flex flex-wrap gap-1.5" aria-label="一级分类">
      {parents.map(p=><button type="button" key={p} aria-pressed={parent===p} className={`${button} ${parent===p?'bg-[#E8EFFF] border-[#0131CD] text-[#0131CD]':''}`} onClick={()=>{setParent(p);setEditing('');}}>{p} <span className="text-[#080F35]/58">{definitions.filter(t=>(t.parent||'自定义')===p&&selected.includes(tagPath(t))).length}/{definitions.filter(t=>(t.parent||'自定义')===p).length}</span></button>)}
    </div>
    <div className="flex items-center justify-between"><strong className="text-sm">{parent} · {children.length} 个二级标签</strong><button type="button" className={button} onClick={()=>onChange(definitions,[...new Set([...selected,...children.map(tagPath)])])}>选择本分类全部</button></div>
    <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
      {children.map(t=><div key={t.id} className={`rounded-xl border p-3 ${selected.includes(tagPath(t))?'border-[#C9C5FF] bg-[#E8EFFF]/60':'border-[#C9C5FF] bg-white'}`}>
        <div className="flex items-center gap-2">
          <label className="flex flex-1 items-center gap-2 text-sm font-semibold"><input type="checkbox" checked={selected.includes(tagPath(t))} onChange={e=>onChange(definitions,e.target.checked?[...selected,tagPath(t)]:selected.filter(n=>n!==tagPath(t)))}/>{t.name}</label>
          <button type="button" className={button} aria-label={`编辑${t.name}`} onClick={()=>{setDraft({...t});setEditing(t.id);setError('');}}>编辑</button>
          <button type="button" className={button} aria-label={`删除${t.name}`} onClick={()=>onChange(definitions.filter(d=>d.id!==t.id),selected.filter(n=>n!==tagPath(t)))}>删除</button>
        </div>
        <p className="mt-1 text-xs leading-5 text-[#080F35]/58">{t.description}</p>
      </div>)}
    </div>
    <button type="button" className={`${button} text-[#0131CD]`} onClick={()=>{setDraft({id:'',parent:parent==='自定义'?'':parent,name:'',description:'',exclude:'',examples:''});setEditing('new');setError('');}}>＋ 添加二级标签 / 新分类</button>
    {editing&&<div className="space-y-2 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF]/50 p-3">
      <label className="block text-xs font-semibold">所属一级分类<input className={inputClass} maxLength={40} value={draft.parent} onChange={e=>setDraft({...draft,parent:e.target.value})}/></label>
      <label className="block text-xs font-semibold">二级标签名称<input className={inputClass} maxLength={40} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
      <label className="block text-xs font-semibold">收录范围（必填）<textarea className={inputClass} rows={3} maxLength={600} value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})} placeholder="描述核心主题、适用场景，以及什么内容应归入此标签"/></label>
      <label className="block text-xs font-semibold">排除范围<textarea className={inputClass} rows={2} maxLength={400} value={draft.exclude} onChange={e=>setDraft({...draft,exclude:e.target.value})} placeholder="哪些相近内容不属于此标签"/></label>
      <label className="block text-xs font-semibold">典型示例<textarea className={inputClass} rows={2} maxLength={400} value={draft.examples} onChange={e=>setDraft({...draft,examples:e.target.value})}/></label>
      <label className="block text-xs font-semibold">最低命中置信度（%）<input className={inputClass} type="number" min={0} max={100} step={1} value={Math.round((draft.minConfidence??0.6)*100)} onChange={e=>setDraft({...draft,minConfidence:Number(e.target.value)/100})}/></label>
      <p className="text-xs text-[#080F35]/58">低于阈值保留为待确认；置信度是模型原生值，不代表经过校准的准确率。</p>
      {error&&<p role="alert" className="text-xs text-[#080F35]">{error}</p>}
      <div className="flex gap-2"><button type="button" className={`${button} bg-[#0131CD] text-white`} onClick={save}>保存标签</button><button type="button" className={button} onClick={()=>{setEditing('');setError('');}}>取消</button></div>
    </div>}
    <p className="text-xs text-[#080F35]/58">描述变更后需重新研判；模型结果可能出错，请结合原文复核。</p>
  </fieldset>;
}
