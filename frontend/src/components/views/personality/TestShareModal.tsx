/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 测评快速转发与独立 Frame 分享弹窗
 */

import React, { useState } from 'react';
import {
  X,
  Share2,
  Copy,
  Check,
  ExternalLink,
  QrCode,
  Sparkles,
  Link2,
  MessageCircle,
} from 'lucide-react';
import { type TestMeta } from '../../../types/personality';

interface TestShareModalProps {
  test: TestMeta;
  isOpen: boolean;
  onClose: () => void;
}

export const TestShareModal: React.FC<TestShareModalProps> = ({ test, isOpen, onClose }) => {
  const [copiedType, setCopiedType] = useState<'link' | 'text' | null>(null);

  if (!isOpen) return null;

  // 生成当前测试的独立 Frame URL
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
  const standaloneUrl = `${origin}${pathname}#personality-test?testId=${test.id}&view=frame`;

  // 精编社群转发推荐文案
  const shareText = `🎯 推荐一个超准的深度心理测评：《${test.title}》
✨ 评分：⭐ ${test.rating} 分 · ${test.categoryLabel}
⏱️ 题量：${test.questionsCount} 题（约需 ${test.durationMinutes} 分钟）
💡 测评亮点：${test.subtitle}
🔗 独立测试入口：${standaloneUrl}
快来测测你的核心潜能与心智特质！`;

  const copyToClipboard = (content: string, type: 'link' | 'text') => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(content).then(() => {
        setCopiedType(type);
        setTimeout(() => setCopiedType(null), 2000);
      });
    }
  };

  const openInNewTab = () => {
    window.open(standaloneUrl, '_blank');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-[#C9C5FF] overflow-hidden">
        {/* 顶部标题栏 */}
        <div className="flex items-center justify-between border-b border-[#C9C5FF] px-6 py-4 bg-[#E8EFFF]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] flex items-center justify-center text-[#0131CD] shadow-2xs">
              <Share2 size={18} />
            </div>
            <div>
              <h3 className="text-base font-black text-[#080F35]">快速转发与独立打开</h3>
              <p className="text-xs text-[#080F35]/58">支持复制直达链接或以独立 Frame 页面打开</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-800 hover:bg-slate-200/60 transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* 弹窗内容 */}
        <div className="p-6 space-y-5">
          {/* 测试预览微卡 */}
          <div className="rounded-2xl border border-[#C9C5FF] bg-[#E8EFFF] p-4 flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] flex items-center justify-center text-slate-900 shrink-0 font-black text-sm">
              {test.rating}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]">
                  {test.categoryLabel}
                </span>
                <span className="text-xs text-[#080F35] font-bold">⭐ {test.rating} 分</span>
              </div>
              <h4 className="text-sm font-black text-[#080F35] mt-1 truncate">{test.title}</h4>
              <p className="text-xs text-[#080F35]/58 mt-0.5 line-clamp-1">{test.subtitle}</p>
            </div>
          </div>

          {/* 选项 1：独立测试直达链接 */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#080F35] flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Link2 size={14} className="text-[#0131CD]" />
                独立 Frame 页面链接 (可直接嵌入或分享)
              </span>
              <button
                type="button"
                onClick={openInNewTab}
                className="text-[11px] text-[#0131CD] hover:underline flex items-center gap-0.5 cursor-pointer font-semibold"
              >
                新窗口独立打开 <ExternalLink size={11} />
              </button>
            </label>
            <div className="flex items-center gap-2">
              <input
                readOnly
                value={standaloneUrl}
                className="flex-1 min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[#C9C5FF] bg-white text-xs font-mono text-[#080F35]/86 select-all outline-none focus:border-[#C9C5FF]"
              />
              <button
                type="button"
                onClick={() => copyToClipboard(standaloneUrl, 'link')}
                className={`min-h-[40px] px-4 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                  copiedType === 'link'
                    ? 'bg-[#B9FC01] text-[#080F35]'
                    : 'bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white shadow-xs'
                }`}
              >
                {copiedType === 'link' ? <Check size={14} /> : <Copy size={14} />}
                <span>{copiedType === 'link' ? '已复制链接' : '复制链接'}</span>
              </button>
            </div>
          </div>

          {/* 选项 2：社群推荐文案 */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-[#080F35] flex items-center gap-1.5">
              <MessageCircle size={14} className="text-[#0131CD]" />
              一键复制社群推荐转发语
            </label>
            <div className="relative">
              <textarea
                readOnly
                value={shareText}
                rows={4}
                className="w-full p-3.5 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] text-xs text-[#080F35]/86 leading-relaxed resize-none outline-none select-all"
              />
              <button
                type="button"
                onClick={() => copyToClipboard(shareText, 'text')}
                className={`absolute bottom-3 right-3 px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1 cursor-pointer shadow-xs ${
                  copiedType === 'text'
                    ? 'bg-[#B9FC01] text-[#080F35]'
                    : 'bg-white hover:bg-slate-50 text-[#080F35] border border-[#C9C5FF]'
                }`}
              >
                {copiedType === 'text' ? <Check size={13} /> : <Copy size={13} />}
                <span>{copiedType === 'text' ? '已复制文案' : '复制全文'}</span>
              </button>
            </div>
          </div>

          {/* 提示信息 */}
          <div className="rounded-xl bg-[#E8EFFF] border border-[#C9C5FF] p-3 text-xs text-[#0131CD] flex items-center gap-2">
            <Sparkles size={16} className="shrink-0" />
            <span>该链接包含独立 Frame 模式，在任意浏览器或作为 `&lt;iframe&gt;` 嵌入时均支持完整独立答题与生成诊断报告！</span>
          </div>
        </div>

        {/* 底部按钮 */}
        <div className="flex items-center justify-end gap-3 border-t border-[#C9C5FF] px-6 py-3.5 bg-[#E8EFFF]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#C9C5FF] bg-white text-xs font-bold text-[#080F35]/86 hover:bg-slate-50 cursor-pointer"
          >
            完成
          </button>
          <button
            type="button"
            onClick={openInNewTab}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-xs font-bold text-white shadow-xs flex items-center gap-1.5 cursor-pointer"
          >
            <ExternalLink size={13} />
            <span>作为单独 Frame 页面打开</span>
          </button>
        </div>
      </div>
    </div>
  );
};
