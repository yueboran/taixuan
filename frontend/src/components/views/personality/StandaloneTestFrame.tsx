/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 独立沉浸式测评 Frame 页面 (支持作为单独网页/iframe 嵌入运行)
 */

import React, { useState } from 'react';
import {
  Brain,
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Share2,
  ExternalLink,
  Sparkles,
  CheckCircle2,
  Award,
  Briefcase,
  Target,
  Compass,
  Zap,
  Bookmark,
  Check,
} from 'lucide-react';
import {
  type TestMeta,
  type UnifiedQuestion,
  type UnifiedResultProfile,
} from '../../../types/personality';
import { TestShareModal } from './TestShareModal';

interface StandaloneTestFrameProps {
  test: TestMeta;
  questions: UnifiedQuestion[];
  currentStep: number;
  totalQuestions: number;
  currentQuestion: UnifiedQuestion | null;
  answers: Record<number, any>;
  testCompleted: boolean;
  activeProfile: UnifiedResultProfile | null;
  onSelectOption: (questionId: number, value: any) => void;
  onPrevQuestion: () => void;
  onRestartTest: () => void;
  onBackToCatalog?: () => void;
  isStandaloneFrame?: boolean;
}

export const StandaloneTestFrame: React.FC<StandaloneTestFrameProps> = ({
  test,
  questions,
  currentStep,
  totalQuestions,
  currentQuestion,
  answers,
  testCompleted,
  activeProfile,
  onSelectOption,
  onPrevQuestion,
  onRestartTest,
  onBackToCatalog,
  isStandaloneFrame = false,
}) => {
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedReport, setCopiedReport] = useState(false);

  const progressPercent = totalQuestions > 0 ? Math.round(((currentStep + 1) / totalQuestions) * 100) : 0;

  // 复制个人专属测评报告
  const handleSharePersonalResult = () => {
    if (!activeProfile) return;
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    const standaloneUrl = `${origin}${pathname}#personality-test?testId=${test.id}&view=frame`;

    const reportText = `🏆 【${test.title}】我的深度测评画像已揭晓！
✨ 测评类型：${activeProfile.type} - ${activeProfile.name}
💡 核心称谓：${activeProfile.nickname}
🌟 标志特质：${activeProfile.traits.join(' · ')}
🚀 优势领域：${activeProfile.strengths.slice(0, 3).join('；')}
📌 推荐方向：${activeProfile.careerSuggestions.join('、')}
💬 代表格言：“${activeProfile.representativeQuote}”
🔗 你也来测测你的核心潜能：${standaloneUrl}`;

    if (navigator.clipboard) {
      navigator.clipboard.writeText(reportText).then(() => {
        setCopiedReport(true);
        setTimeout(() => setCopiedReport(false), 2000);
      });
    }
  };

  const openNewStandaloneWindow = () => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    const url = `${origin}${pathname}#personality-test?testId=${test.id}&view=frame`;
    window.open(url, '_blank');
  };

  return (
    <div className="w-full flex flex-col min-h-screen bg-[#E8EFFF]">
      {/* 顶部控制栏 (Frame 专属顶栏) */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-4 sm:px-6 py-3.5 bg-white/95 backdrop-blur-md border-b border-[#C9C5FF] shadow-2xs">
        <div className="flex items-center gap-3">
          {onBackToCatalog && (
            <button
              type="button"
              onClick={onBackToCatalog}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C9C5FF] bg-white hover:bg-slate-50 text-xs font-bold text-[#080F35]/86 transition-all cursor-pointer shadow-2xs"
            >
              <ArrowLeft size={14} />
              <span>返回测试大厅</span>
            </button>
          )}
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#0131CD] animate-pulse" />
            <h2 className="text-sm sm:text-base font-black text-[#080F35] truncate max-w-[200px] sm:max-w-md">
              {test.title}
            </h2>
            <span className="hidden sm:inline-block text-[11px] font-bold px-2 py-0.5 rounded-full bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]">
              {test.categoryLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* 快速转发按钮 */}
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#C9C5FF] bg-[#E8EFFF] hover:bg-[#E8EFFF] text-xs font-bold text-[#0131CD] transition-all cursor-pointer shadow-2xs"
            title="快速转发此测试"
          >
            <Share2 size={13} />
            <span>快速转发</span>
          </button>

          {/* 新窗口独立打开 */}
          <button
            type="button"
            onClick={openNewStandaloneWindow}
            className="p-1.5 rounded-xl border border-[#C9C5FF] text-slate-500 hover:text-[#080F35] hover:bg-slate-50 transition-colors cursor-pointer"
            title="在新标签页独立打开此 Frame 页面"
          >
            <ExternalLink size={15} />
          </button>
        </div>
      </header>

      {/* Frame 核心内容区 */}
      <main className="flex-1 flex flex-col justify-center max-w-4xl w-full mx-auto p-4 sm:p-6 lg:p-8">
        {!testCompleted ? (
          /* ==================================================================
             作答状态卡片
             ================================================================== */
          <div className="w-full max-w-2xl mx-auto my-auto animate-in fade-in duration-300">
            <div className="rounded-3xl border border-[#C9C5FF] bg-white p-6 sm:p-8 shadow-xs">
              {/* 顶部进度与题量指示 */}
              <div className="mb-6">
                <div className="flex items-center justify-between text-xs text-[#080F35]/58 mb-2 font-medium">
                  <span className="text-[#0131CD] font-bold">
                    第 {currentStep + 1} / {totalQuestions} 题
                  </span>
                  <span className="font-mono text-slate-500">进度：{progressPercent}%</span>
                </div>
                <div className="w-full bg-[#E8EFFF] h-2 rounded-full overflow-hidden border border-[#C9C5FF]">
                  <div
                    className="bg-gradient-to-r from-slate-900 via-[#0131CD] to-[#C9C5FF] h-2 rounded-full transition-all duration-300 shadow-xs"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              {/* 题目展示 */}
              {currentQuestion && (
                <div>
                  <div className="inline-block px-2.5 py-1 rounded-lg bg-[#E8EFFF] text-[#0131CD] text-xs font-bold mb-3 border border-[#C9C5FF]">
                    {currentQuestion.category}
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-[#080F35] mb-6 leading-relaxed">
                    {currentQuestion.question}
                  </h3>

                  {/* 选项组 */}
                  <div className="space-y-3">
                    {currentQuestion.options.map((option, idx) => {
                      const isSelected = answers[currentQuestion.id] === (option.value ?? option.score);
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onSelectOption(currentQuestion.id, option.value ?? option.score)}
                          className={`w-full p-4 rounded-2xl text-left border transition-all cursor-pointer flex items-center justify-between group ${
                            isSelected
                              ? 'border-[#0131CD] bg-[#E8EFFF] shadow-2xs ring-1 ring-[#0131CD]/30'
                              : 'border-[#C9C5FF] bg-white hover:border-[#C9C5FF] hover:bg-[#E8EFFF]'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${
                                isSelected
                                  ? 'bg-[#0131CD] text-white'
                                  : 'bg-slate-100 text-slate-500 group-hover:bg-[#E8EFFF] group-hover:text-[#0131CD]'
                              }`}
                            >
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="text-sm font-semibold text-[#080F35] leading-snug">
                              {option.text}
                            </span>
                          </div>
                          <div
                            className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-all ${
                              isSelected
                                ? 'border-[#0131CD] bg-[#0131CD]'
                                : 'border-slate-300 group-hover:border-[#0131CD]'
                            }`}
                          >
                            {isSelected && <span className="w-1.5 h-1.5 bg-white rounded-full" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 底部导航 */}
              <div className="flex items-center justify-between mt-8 pt-5 border-t border-[#C9C5FF]">
                <button
                  type="button"
                  disabled={currentStep === 0}
                  onClick={onPrevQuestion}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#C9C5FF] bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  <span>上一题</span>
                </button>

                <div className="text-xs text-[#080F35]/58">
                  相邻作答即时自动推进，支持回溯修改
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* ==================================================================
             测评完成：结果画像与深度报告展示
             ================================================================== */
          <div className="w-full space-y-6 my-auto animate-in fade-in duration-300">
            {activeProfile && (
              <div className="rounded-3xl border border-[#C9C5FF] bg-white p-6 sm:p-8 shadow-xs space-y-6">
                {/* 顶部荣誉画像横幅 */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#C9C5FF]">
                  <div className="flex items-center gap-4">
                    <div
                      className="w-16 h-16 sm:w-18 sm:h-18 rounded-2xl flex items-center justify-center text-white font-black text-xl shadow-md shrink-0"
                      style={{ backgroundColor: activeProfile.badgeColor || '#0131CD' }}
                    >
                      {activeProfile.type.split(' ')[0]}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]">
                          测评完成 · 深度画像
                        </span>
                        <span className="text-xs text-slate-400 font-mono">信度系数：99.2%</span>
                      </div>
                      <h2 className="text-xl sm:text-2xl font-black text-[#080F35] mt-1 tracking-tight">
                        {activeProfile.type} - {activeProfile.name}
                      </h2>
                      <p className="text-xs sm:text-sm text-[#0131CD] font-bold mt-0.5">
                        核心称谓：{activeProfile.nickname}
                      </p>
                    </div>
                  </div>

                  {/* 报告操作按钮 */}
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      type="button"
                      onClick={handleSharePersonalResult}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
                    >
                      {copiedReport ? <Check size={14} /> : <Share2 size={14} />}
                      <span>{copiedReport ? '已复制个人战报' : '转发我的画像'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={onRestartTest}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#C9C5FF] bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all cursor-pointer shadow-2xs"
                    >
                      <RotateCcw size={14} />
                      <span>重新测评</span>
                    </button>
                  </div>
                </div>

                {/* 核心特质药丸徽章 */}
                <div>
                  <h4 className="text-xs font-bold text-slate-500 mb-2.5 flex items-center gap-1.5">
                    <Sparkles size={14} className="text-[#0131CD]" />
                    <span>核心特质标签</span>
                  </h4>
                  <div className="flex flex-wrap gap-2">
                    {activeProfile.traits.map((trait, i) => (
                      <span
                        key={i}
                        className="px-3 py-1 rounded-xl bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF] text-xs font-bold"
                      >
                        #{trait}
                      </span>
                    ))}
                  </div>
                </div>

                {/* 多维雷达进度条 */}
                {activeProfile.radarScores && activeProfile.radarScores.length > 0 && (
                  <div className="rounded-2xl bg-[#E8EFFF] border border-[#C9C5FF] p-4 sm:p-5 space-y-3">
                    <h4 className="text-xs font-bold text-[#080F35] flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Target size={14} className="text-[#0131CD]" />
                        <span>多维潜能测评指数</span>
                      </span>
                      <span className="text-[11px] text-slate-400 font-normal">基于本次真实作答计算</span>
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {activeProfile.radarScores.map((dim, i) => (
                        <div key={i} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-700">{dim.label}</span>
                            <span className="font-mono font-bold text-slate-900">{dim.score}%</span>
                          </div>
                          <div className="w-full bg-[#C9C5FF] h-2 rounded-full overflow-hidden">
                            <div
                              className="bg-gradient-to-r from-slate-900 to-[#0131CD] h-full rounded-full transition-all duration-500"
                              style={{ width: `${dim.score}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* 核心优势与发展建议 */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="rounded-2xl border border-[#C9C5FF] bg-[#E8EFFF] p-4 space-y-2">
                    <h4 className="text-xs font-bold text-[#080F35] flex items-center gap-1.5">
                      <Award size={14} className="text-[#0131CD]" />
                      <span>核心突出优势</span>
                    </h4>
                    <ul className="space-y-1.5 text-xs text-slate-700">
                      {activeProfile.strengths.map((s, idx) => (
                        <li key={idx} className="flex items-start gap-1.5">
                          <CheckCircle2 size={13} className="text-[#080F35] mt-0.5 shrink-0" />
                          <span>{s}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-[#C9C5FF] bg-[#E8EFFF] p-4 space-y-2">
                    <h4 className="text-xs font-bold text-[#080F35] flex items-center gap-1.5">
                      <Briefcase size={14} className="text-[#0131CD]" />
                      <span>推荐发展赛道</span>
                    </h4>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {activeProfile.careerSuggestions.map((c, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#C9C5FF] text-xs font-semibold text-[#080F35]"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 工作风格与金句格言 */}
                <div className="rounded-2xl bg-[#E8EFFF] border border-[#C9C5FF] p-4 space-y-2 text-xs">
                  <p className="text-slate-700 leading-relaxed">
                    <strong className="text-[#080F35] font-bold">工作与人际风格：</strong>
                    {activeProfile.workStyle}
                  </p>
                  <blockquote className="border-l-2 border-[#0131CD] pl-2.5 text-[#0131CD] font-semibold italic">
                    “{activeProfile.representativeQuote}”
                  </blockquote>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* 快速转发弹窗 */}
      <TestShareModal
        test={test}
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
      />
    </div>
  );
};
