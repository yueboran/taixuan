import React, { useState } from 'react';
import type { DecisionBrief } from './AIDecisionHub';
import { BookmarkPlus, Check, Sparkles } from 'lucide-react';

function BriefText({ text }: { text?: string }) {
  if (!text) return null;
  const paragraphs = text.split(/\n\s*\n|\n(?=\s*(?:[-•]|\d+[.、]))/).map(p => p.trim()).filter(Boolean);
  return <div className="space-y-2 text-[13px] leading-7 text-[#080F35]/45 break-words">{paragraphs.map((p, i) => <p key={i} className="whitespace-pre-wrap">{p}</p>)}</div>;
}

export function BriefResult({ brief, noteTitle }: { brief: DecisionBrief; noteTitle?: string }) {
  const [savingMemory, setSavingMemory] = useState(false);
  const [savedMemory, setSavedMemory] = useState(false);

  const handleSaveToMemory = async () => {
    if (savingMemory || savedMemory) return;
    setSavingMemory(true);
    try {
      const rawTitle = (brief.topic || noteTitle || '小红书文案拆解经验').replace(/^#+/, '').trim();
      const contentParts: string[] = [];
      if (brief.summary) contentParts.push(`【核心摘要】${brief.summary}`);
      if (brief.analysis) contentParts.push(`【爆款亮点与分析】${brief.analysis}`);
      if (brief.applicationReason || brief.reason) contentParts.push(`【研判结论】${brief.applicationReason || brief.reason}`);

      const payload = {
        title: rawTitle.length > 25 ? rawTitle.slice(0, 24) + '...' : rawTitle,
        content: contentParts.join('\n\n') || '小红书拆解实战经验',
        domain: 'xiaohongshu',
        category: 'experience',
        sourceType: 'real_experience',
        tags: ['爆款拆解', '文案经验', '小红书'],
        isVerified: 1,
      };

      const res = await fetch('/opencode-api/business-memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!res.ok) throw new Error('保存记忆失败');
      setSavedMemory(true);
    } catch (e: any) {
      alert(e.message || '存入小红书记忆库失败');
    } finally {
      setSavingMemory(false);
    }
  };

  const decision = brief.effectiveDecision || brief.decision || 'manual';
  const approved = decision === 'approved', rejected = ['ignored', 'rejected'].includes(decision);
  const color = approved
    ? 'border-[#B9FC01]/45 bg-white/5'
    : rejected
    ? 'border-white/25 bg-white/5'
    : 'border-[#C9C5FF]/40 bg-white/5';
  const label = approved ? '审批通过' : rejected ? '审批不通过' : '待人工复核';
  const topics = brief.topic?.match(/#[^\s#]+/g);

  return (
    <div className="space-y-4" aria-label="简报分析结果">
      <div className={`rounded-xl border px-3.5 py-3 ${color}`}>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
              approved
                ? 'bg-[#B9FC01] text-[#080F35]'
                : rejected
                ? 'bg-white/15 text-white border border-white/25'
                : 'bg-[#C9C5FF] text-[#080F35]'
            }`}
          >
            {label}
          </span>
          {typeof brief.confidence === 'number' && (
            <span className="rounded-md bg-white/10 px-2 py-1 text-[11px] text-white/75">
              结论置信度 <span className="font-mono text-white font-semibold">{(brief.confidence * 100).toFixed(1)}%</span>
            </span>
          )}
        </div>
        <BriefText text={brief.applicationReason || brief.reason} />
      </div>

      <section className="space-y-2" aria-label="主题与摘要">
        <h5 className="text-[11px] font-semibold tracking-wider text-[#C9C5FF]">主题与摘要</h5>
        {topics?.length ? (
          <div className="flex flex-wrap gap-1.5">
            {topics.map((t, i) => (
              <span key={i} className="rounded-md border border-[#C9C5FF]/35 bg-white/10 px-2 py-1 text-xs font-medium text-white">
                {t.replace(/^#/, '')}
              </span>
            ))}
          </div>
        ) : (
          <p className="text-sm font-semibold leading-6 text-[#E8EFFF]">{brief.topic}</p>
        )}
        <BriefText text={brief.summary} />
      </section>

      <section className="space-y-2 border-t border-white/10 pt-3" aria-label="价值与不足">
        <h5 className="text-xs font-semibold text-[#E8EFFF]">价值与不足</h5>
        <BriefText text={brief.analysis} />
      </section>

      {brief.scoreReview && (
        <details className="group rounded-xl border border-white/15 bg-white/5 px-3 py-2.5">
          <summary className="cursor-pointer text-xs font-medium text-[#C9C5FF] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-[#C9C5FF]">
            审核依据详情
          </summary>
          <div className="mt-3 border-t border-white/10 pt-2">
            <BriefText text={brief.scoreReview} />
          </div>
        </details>
      )}

      {/* 一键沉淀至小红书记忆库 */}
      <div className="pt-2 border-t border-white/15 flex items-center justify-between gap-2">
        <div className="text-[11px] text-white/65 flex items-center gap-1">
          <Sparkles size={12} className="text-[#B9FC01] shrink-0" />
          <span>沉淀拆解经验，发布时可勾选参考</span>
        </div>
        <button
          type="button"
          onClick={handleSaveToMemory}
          disabled={savingMemory || savedMemory}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm shrink-0 ${
            savedMemory
              ? 'bg-[#B9FC01] text-[#080F35]'
              : 'bg-[#0131CD] hover:bg-[#0131CD]/90 text-white'
          }`}
          title="将本篇笔记的拆解经验存入小红书记忆库"
        >
          {savedMemory ? <Check size={13} className="text-[#080F35]" /> : <BookmarkPlus size={13} className="text-[#B9FC01]" />}
          <span>{savedMemory ? '已存入小红书记忆' : savingMemory ? '正在保存…' : '存入小红书记忆'}</span>
        </button>
      </div>
    </div>
  );
}
