import React,{useState} from 'react';
type Candidate={topic:string;confidence:number};
export function UncertainTagPicker({candidates,confirmed,onSave,busy}:{candidates:Candidate[];confirmed:string[];onSave?:(topics:string[])=>Promise<boolean>;busy:boolean}){
 const [selected,setSelected]=useState(confirmed),[saving,setSaving]=useState(false),[message,setMessage]=useState('');
 const groups=[...new Set(candidates.map(t=>t.topic.split(' / ')[0]))];
 const dirty=JSON.stringify([...selected].sort())!==JSON.stringify([...confirmed].sort());
 return <details className="rounded-xl border border-[#C9C5FF]/25 bg-[#C9C5FF]/5 p-3 text-sm">
  <summary className="cursor-pointer font-semibold text-[#E8EFFF]">待确认标签 <span className="text-xs text-[#E8EFFF]/70">{candidates.length} 项 · 已勾选 {selected.length} 项</span></summary>
  <p className="my-2 text-xs leading-5 text-[#080F35]/45">勾选符合内容的标签后保存；人工确认与模型判断分别保留。</p>
  <div className="max-h-72 space-y-3 overflow-y-auto overscroll-contain pr-1">
   {groups.map(group=><fieldset key={group} className="space-y-2"><legend className="mb-1 text-xs font-semibold text-[#080F35]/45">{group}</legend><div className="grid grid-cols-2 gap-2">{candidates.filter(t=>t.topic.split(' / ')[0]===group).map(t=><label key={t.topic} className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2 py-2 transition-colors ${selected.includes(t.topic)?'border-[#0131CD]/50 bg-[#0131CD]/10 text-[#E8EFFF]':'border-white/10 bg-[#080F35]/60 text-[#080F35]/45'}`}>
    <input type="checkbox" className="mt-1 accent-[#0131CD]" checked={selected.includes(t.topic)} disabled={busy||saving||!onSave} onChange={e=>{setMessage('');setSelected(e.target.checked?[...selected,t.topic]:selected.filter(n=>n!==t.topic));}}/>
    <span className="min-w-0"><span className="block break-words text-xs font-medium">{t.topic.includes(' / ')?t.topic.split(' / ').slice(1).join(' / '):t.topic}</span><span className="text-[10px] text-[#080F35]/58">判断置信度 {(t.confidence*100).toFixed(1)}%</span></span>
   </label>)}</div></fieldset>)}
  </div>
  <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
   <button type="button" className="text-xs text-[#080F35]/45 hover:text-white disabled:opacity-40" disabled={busy||saving||!onSave} onClick={()=>{setSelected([]);setMessage('');}}>清空选择</button>
   <button type="button" disabled={busy||saving||!onSave||!dirty} className="rounded-lg bg-[#0131CD] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0131CD] disabled:opacity-40" onClick={async()=>{if(!onSave)return;setSaving(true);try{const ok=await onSave(selected);setMessage(ok?'已保存人工确认标签':'保存失败，请重试');}catch{setMessage('保存失败，请重试');}finally{setSaving(false);}}}>{saving?'保存中…':'保存人工确认'}</button>
  </div>
  {confirmed.length>0&&<p className="mt-2 text-xs text-[#E8EFFF]">人工确认：{confirmed.join('、')}</p>}
  {message&&<p role="status" className="mt-2 text-xs text-[#080F35]/45">{message}</p>}
 </details>;
}
