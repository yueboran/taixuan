import React, { useState } from 'react';
import {
  Copy,
  Check,
  Download,
  Eye,
  FileCode,
  FileText,
  FileJson,
  Code,
  CheckCircle2,
  Clock,
  ArrowRight,
  Sparkles,
  X,
  Maximize2
} from 'lucide-react';

interface MarkdownViewProps {
  content: string;
  className?: string;
}

interface CodeBlockData {
  language: string;
  code: string;
  filename: string;
}

/**
 * 根据语言与代码内容智能提取推荐文件名与文件类型说明
 */
function inferFileInfo(lang: string, code: string): { filename: string; label: string; mimeType: string } {
  const cleanLang = (lang || '').toLowerCase().trim();
  
  // 尝试从首部提取文件名（如 <!-- filename: report.html --> 或 // filename: script.js）
  const match = code.match(/^(?:<!--|\/\/|#|\/\*)\s*filename:\s*([a-zA-Z0-9_\-\.\u4e00-\u9fa5]+)/i);
  let customFilename = match ? match[1].trim() : '';

  // 尝试从 HTML <title> 中提取
  if (!customFilename && cleanLang === 'html') {
    const titleMatch = code.match(/<title>([^<]+)<\/title>/i);
    if (titleMatch && titleMatch[1].trim()) {
      customFilename = `${titleMatch[1].trim().replace(/[\\/:*?"<>|]/g, '_')}.html`;
    }
  }

  switch (cleanLang) {
    case 'html':
      return {
        filename: customFilename || 'index.html',
        label: 'HTML 网页文件',
        mimeType: 'text/html;charset=utf-8'
      };
    case 'python':
    case 'py':
      return {
        filename: customFilename || 'script.py',
        label: 'Python 脚本',
        mimeType: 'text/x-python;charset=utf-8'
      };
    case 'json':
      return {
        filename: customFilename || 'data.json',
        label: 'JSON 数据',
        mimeType: 'application/json;charset=utf-8'
      };
    case 'markdown':
    case 'md':
      return {
        filename: customFilename || 'document.md',
        label: 'Markdown 文档',
        mimeType: 'text/markdown;charset=utf-8'
      };
    case 'csv':
      return {
        filename: customFilename || 'export.csv',
        label: 'CSV 表格',
        mimeType: 'text/csv;charset=utf-8'
      };
    case 'javascript':
    case 'js':
      return {
        filename: customFilename || 'script.js',
        label: 'JavaScript 脚本',
        mimeType: 'application/javascript;charset=utf-8'
      };
    case 'typescript':
    case 'ts':
      return {
        filename: customFilename || 'module.ts',
        label: 'TypeScript 源码',
        mimeType: 'application/x-typescript;charset=utf-8'
      };
    case 'css':
      return {
        filename: customFilename || 'style.css',
        label: 'CSS 样式表',
        mimeType: 'text/css;charset=utf-8'
      };
    case 'sql':
      return {
        filename: customFilename || 'query.sql',
        label: 'SQL 脚本',
        mimeType: 'text/plain;charset=utf-8'
      };
    default:
      return {
        filename: customFilename || (cleanLang ? `output.${cleanLang}` : 'output.txt'),
        label: cleanLang ? `${cleanLang.toUpperCase()} 代码` : '纯文本文档',
        mimeType: 'text/plain;charset=utf-8'
      };
  }
}

/**
 * 触发文件下载
 */
function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 单个代码块与文件卡片组件
 */
const CodeFileCard: React.FC<CodeBlockData> = ({ language, code, filename: initialFilename }) => {
  const [copied, setCopied] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const info = inferFileInfo(language, code);
  const finalFilename = initialFilename || info.filename;
  const isHtml = (language || '').toLowerCase().trim() === 'html' || code.trim().startsWith('<!DOCTYPE html>') || code.includes('<html');

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // 降级复制
      const textarea = document.createElement('textarea');
      textarea.value = code;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleDownload = () => {
    downloadFile(code, finalFilename, info.mimeType);
  };

  return (
    <div className="my-3.5 rounded-xl border border-slate-200/90 bg-[#080F35] shadow-sm overflow-hidden text-slate-100">
      {/* 头部工具栏：文件名、语言、行数、复制/预览/下载按钮 */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#080F35] border-b border-slate-700/60 text-xs select-none">
        <div className="flex items-center gap-2 min-w-0">
          <span className="p-1 rounded bg-[#0131CD]/20 text-[#0131CD]">
            {isHtml ? <FileCode size={14} /> : language.includes('json') ? <FileJson size={14} /> : <Code size={14} />}
          </span>
          <span className="font-medium text-slate-200 truncate">{finalFilename}</span>
          <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-700/80 text-slate-300 font-mono">
            {info.label}
          </span>
          <span className="text-slate-400 text-[11px] hidden sm:inline">
            {code.split('\n').length} 行
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {/* HTML 网页在线预览按钮 */}
          {isHtml && (
            <button
              type="button"
              onClick={() => setShowPreview(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0131CD]/30 hover:bg-[#0131CD]/50 text-[#E8EFFF] text-xs font-medium border border-[#C9C5FF]/40 transition-colors"
              title="在弹窗中直接全屏预览此网页"
            >
              <Eye size={12} />
              <span>在线预览</span>
            </button>
          )}

          {/* 复制按钮 */}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-slate-700/60 hover:bg-slate-700 text-slate-200 text-xs transition-colors"
            title="复制全部代码内容"
          >
            {copied ? <Check size={12} className="text-[#080F35]" /> : <Copy size={12} />}
            <span>{copied ? '已复制' : '复制'}</span>
          </button>

          {/* 核心需求：直接在前端显示下载按钮点击下载 */}
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-[#0131CD] hover:bg-[#0131CD] text-white text-xs font-medium shadow-sm transition-all active:scale-95"
            title={`点击下载保存为 ${finalFilename}`}
          >
            <Download size={13} />
            <span>下载文件</span>
          </button>
        </div>
      </div>

      {/* 代码正文视图 */}
      <div className="p-3.5 overflow-x-auto max-h-[460px] text-[13px] leading-relaxed font-mono text-slate-200 selection:bg-[#0131CD]/40">
        <pre className="m-0 p-0 whitespace-pre">
          <code>{code}</code>
        </pre>
      </div>

      {/* HTML 在线沙箱预览弹窗 */}
      {showPreview && (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-4xl h-[85vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden border border-slate-200">
            <div className="flex items-center justify-between px-4 py-3 bg-slate-50 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <FileCode size={16} className="text-[#0131CD]" />
                <strong className="text-sm text-slate-800">{finalFilename} · 在线网页预览</strong>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-white text-xs font-medium"
                >
                  <Download size={12} />
                  <span>下载此网页</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowPreview(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 transition-colors"
                >
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="flex-1 bg-white">
              <iframe
                title="html-preview"
                srcDoc={code}
                sandbox="allow-scripts allow-modals"
                className="w-full h-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * 任务计划与执行步骤进度追踪卡片组件
 */
interface PlanStepTrackerProps {
  title: string;
  steps: { id: number; text: string; status: 'completed' | 'in_progress' | 'pending' }[];
}

const PlanStepTracker: React.FC<PlanStepTrackerProps> = ({ title, steps }) => {
  const currentStep = steps.find(s => s.status === 'in_progress') || steps.find(s => s.status === 'pending');
  const completedCount = steps.filter(s => s.status === 'completed').length;
  const progressPercent = Math.round((completedCount / (steps.length || 1)) * 100);

  return (
    <div className="my-3.5 p-3.5 rounded-xl border border-[#C9C5FF] bg-gradient-to-br from-[#E8EFFF]/70 via-[#C9C5FF]/40 to-white shadow-sm">
      <div className="flex items-center justify-between mb-2.5">
        <div className="flex items-center gap-2">
          <span className="p-1.5 rounded-lg bg-[#0131CD] text-white shadow-xs">
            <Sparkles size={13} />
          </span>
          <span className="text-xs font-semibold text-slate-800 tracking-tight">
            {title || '任务执行计划路线图'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <span>当前进行至：第 {currentStep ? currentStep.id : steps.length} / {steps.length} 步</span>
          <span className="px-1.5 py-0.5 rounded-full bg-[#E8EFFF] text-[#0131CD] font-medium">
            {progressPercent}%
          </span>
        </div>
      </div>

      {/* 步骤条卡片列表 */}
      <div className="space-y-1.5">
        {steps.map(step => (
          <div
            key={step.id}
            className={`flex items-start gap-2.5 px-3 py-2 rounded-lg border text-xs transition-all ${
              step.status === 'in_progress'
                ? 'bg-white border-[#C9C5FF] shadow-xs text-[#080F35] font-medium'
                : step.status === 'completed'
                ? 'bg-slate-50/80 border-slate-200/80 text-slate-500 line-through'
                : 'bg-white/60 border-slate-100 text-slate-600'
            }`}
          >
            <div className="mt-0.5 flex-shrink-0">
              {step.status === 'completed' ? (
                <CheckCircle2 size={14} className="text-[#080F35]" />
              ) : step.status === 'in_progress' ? (
                <span className="relative flex h-3.5 w-3.5 items-center justify-center">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0131CD] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0131CD]" />
                </span>
              ) : (
                <span className="inline-flex items-center justify-center h-3.5 w-3.5 rounded-full border border-slate-300 text-[9px] text-slate-400">
                  {step.id}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <span>{step.text}</span>
            </div>
            {step.status === 'in_progress' && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#E8EFFF] text-[#0131CD] border border-[#C9C5FF]">
                正在执行
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * 现代增强 Markdown 格式化渲染组件
 */
export const MarkdownView: React.FC<MarkdownViewProps> = ({ content, className = '' }) => {
  if (!content) return null;

  // 第一步：切分代码块 (```lang ... ```)
  // 支持代码块内部带有换行
  const blocks: ({ type: 'markdown'; text: string } | { type: 'code'; data: CodeBlockData })[] = [];
  const codeBlockRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      blocks.push({
        type: 'markdown',
        text: content.slice(lastIndex, match.index)
      });
    }
    blocks.push({
      type: 'code',
      data: {
        language: match[1] || '',
        code: match[2].trimEnd(),
        filename: ''
      }
    });
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < content.length) {
    blocks.push({
      type: 'markdown',
      text: content.slice(lastIndex)
    });
  }

  // 行内样式解析（链接、粗体、行内代码）
  function renderInlineMarkdown(text: string): React.ReactNode {
    const parts = text.split(/(\[[^\]]+\]\(https?:\/\/[^\s)]+\)|\*\*.*?\*\*|`.*?`)/g);
    return parts.map((part, index) => {
      const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
      if (link) {
        return (
          <a
            key={index}
            href={link[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#0131CD] hover:text-[#0131CD] underline underline-offset-2 inline-flex items-center gap-0.5 font-medium"
          >
            <span>{link[1]}</span>
          </a>
        );
      }
      if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
        return (
          <strong key={index} className="font-semibold text-slate-900">
            {renderInlineMarkdown(part.slice(2, -2))}
          </strong>
        );
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
        return (
          <code
            key={index}
            className="px-1.5 py-0.5 mx-0.5 text-xs font-mono bg-slate-100 text-[#0131CD] rounded border border-slate-200"
          >
            {part.slice(1, -1)}
          </code>
        );
      }
      return part;
    });
  }

  // 渲染普通的 Markdown 文本段落
  function renderMarkdownText(text: string, blockKey: number): React.ReactNode {
    const lines = text.split('\n');
    const elements: React.ReactNode[] = [];
    let currentList: string[] = [];
    let listKey = 0;

    const flushList = () => {
      if (currentList.length > 0) {
        elements.push(
          <ul key={`ul-${blockKey}-${listKey++}`} className="my-2 space-y-1 pl-5 list-disc marker:text-[#0131CD]">
            {currentList.map((item, idx) => (
              <li key={idx} className="text-[14px] leading-relaxed text-slate-700">
                {renderInlineMarkdown(item)}
              </li>
            ))}
          </ul>
        );
        currentList = [];
      }
    };

    // 检查是否有类似 “我需要分两步来完成这个任务：1. xxx 2. xxx 首先，让我xxx” 的计划模式
    const planMatch = text.match(/(?:我需要分\s*(\d+|两|三|四|五)\s*步[^\n]*|本轮执行计划[^\n]*)([\s\S]*?)(?=(?:首先|现在|接下来|正在执行|$))/i);
    if (planMatch && planMatch[1]) {
      const planText = planMatch[0];
      const stepLines = planText.split('\n').filter(l => /^\s*\d+[\.\、]\s*/.test(l.trim()) || /^\s*-\s*\[[ x]\]/i.test(l.trim()));
      if (stepLines.length >= 2) {
        // 发现计划清单！
        const steps = stepLines.map((l, i) => {
          const clean = l.replace(/^\s*\d+[\.\、]\s*/, '').replace(/^\s*-\s*\[[ x]\]\s*/i, '').trim();
          const isDone = /已完成|完成|PASS/i.test(l) || /^\s*-\s*\[x\]/i.test(l);
          const isFirstStep = i === 0;
          return {
            id: i + 1,
            text: clean,
            status: isDone ? ('completed' as const) : isFirstStep ? ('in_progress' as const) : ('pending' as const)
          };
        });

        // 渲染计划卡片
        elements.push(
          <PlanStepTracker
            key={`plan-tracker-${blockKey}`}
            title="任务执行计划与进度看板"
            steps={steps}
          />
        );
      }
    }

    lines.forEach((line, lineIndex) => {
      const trimmed = line.trim();

      // 无序列表
      if (trimmed.startsWith('- ') || trimmed.startsWith('• ') || trimmed.startsWith('* ')) {
        currentList.push(trimmed.slice(2));
        return;
      }

      flushList();

      if (!trimmed) {
        elements.push(<div key={`empty-${blockKey}-${lineIndex}`} className="h-1.5" />);
        return;
      }

      // 标题
      if (trimmed.startsWith('### ')) {
        elements.push(
          <h3 key={`h3-${blockKey}-${lineIndex}`} className="text-[15px] font-bold text-slate-800 mt-3 mb-1.5 tracking-tight flex items-center gap-1.5">
            <span className="w-1.5 h-3.5 bg-[#0131CD] rounded-full inline-block" />
            {renderInlineMarkdown(trimmed.slice(4))}
          </h3>
        );
        return;
      }
      if (trimmed.startsWith('## ')) {
        elements.push(
          <h2 key={`h2-${blockKey}-${lineIndex}`} className="text-[16px] font-bold text-slate-900 mt-4 mb-2 tracking-tight">
            {renderInlineMarkdown(trimmed.slice(3))}
          </h2>
        );
        return;
      }
      if (trimmed.startsWith('# ')) {
        elements.push(
          <h1 key={`h1-${blockKey}-${lineIndex}`} className="text-[18px] font-bold text-slate-900 mt-4 mb-2 tracking-tight">
            {renderInlineMarkdown(trimmed.slice(2))}
          </h1>
        );
        return;
      }

      // 引用块
      if (trimmed.startsWith('> ')) {
        elements.push(
          <blockquote
            key={`quote-${blockKey}-${lineIndex}`}
            className="pl-3 py-1.5 my-2 border-l-2 border-[#0131CD] text-[13.5px] text-slate-600 bg-slate-50/80 rounded-r-lg"
          >
            {renderInlineMarkdown(trimmed.slice(2))}
          </blockquote>
        );
        return;
      }

      // 任务列表 `- [ ]` 或 `- [x]`
      if (/^-\s*\[([ xX])\]\s*(.*)$/.test(trimmed)) {
        const checkMatch = trimmed.match(/^-\s*\[([ xX])\]\s*(.*)$/);
        if (checkMatch) {
          const isChecked = checkMatch[1].toLowerCase() === 'x';
          elements.push(
            <div key={`task-${blockKey}-${lineIndex}`} className="flex items-center gap-2 my-1 text-[13.5px]">
              <input
                type="checkbox"
                checked={isChecked}
                readOnly
                className="w-4 h-4 rounded text-[#0131CD] focus:ring-[#0131CD] pointer-events-none accent-[#0131CD]"
              />
              <span className={isChecked ? 'line-through text-slate-400' : 'text-slate-700'}>
                {renderInlineMarkdown(checkMatch[2])}
              </span>
            </div>
          );
          return;
        }
      }

      // 普通段落
      elements.push(
        <p key={`p-${blockKey}-${lineIndex}`} className="text-[14px] leading-relaxed text-slate-700 my-1 font-normal">
          {renderInlineMarkdown(line)}
        </p>
      );
    });

    flushList();
    return <div key={`mb-${blockKey}`}>{elements}</div>;
  }

  return (
    <div className={`markdown-body select-text ${className}`}>
      {blocks.map((b, idx) => {
        if (b.type === 'code') {
          return <CodeFileCard key={`code-${idx}`} {...b.data} />;
        }
        return renderMarkdownText(b.text, idx);
      })}
    </div>
  );
};

export default MarkdownView;
