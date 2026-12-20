/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 自由画布单组件渲染器 (支持文本、图片、日记复盘卡片、便利贴、ECharts图表与代码块)
 */

import React, { useState } from 'react';
import ReactECharts from 'echarts-for-react';
import {
  Sparkles,
  Calendar,
  Pin,
  Image as ImageIcon,
  Code2,
  FileText,
  BarChart2,
  ExternalLink,
} from 'lucide-react';
import type { CanvasItem, CanvasItemData } from '../../types/canvas';
import { JOURNAL_CATEGORIES, MOOD_CONFIGS, WEATHER_CONFIGS } from '../../types/journal';
import { CardBlockEditor } from '../journal/CardBlockEditor';

interface CanvasItemRendererProps {
  item: CanvasItem;
  isSelected: boolean;
  onUpdateData: (id: string, newData: Partial<CanvasItemData>) => void;
}

export const CanvasItemRenderer: React.FC<CanvasItemRendererProps> = React.memo(({
  item,
  isSelected,
  onUpdateData,
}) => {
  const [isEditingText, setIsEditingText] = useState(false);

  // 1. 渲染文本区组件 (Text Block)
  if (item.type === 'text') {
    const {
      text = '点击双击编辑文本内容...',
      fontSize = 14,
      fontColor = '#080F35',
      bgColor = 'transparent',
      textAlign = 'left',
      isBold = false,
    } = item.data;

    if (isEditingText) {
      return (
        <div className="w-full h-full p-2 flex flex-col select-text" data-canvas-text-area="true">
          <textarea
            autoFocus
            value={text}
            onChange={(e) => onUpdateData(item.id, { text: e.target.value })}
            onBlur={() => setIsEditingText(false)}
            onMouseDown={(e) => e.stopPropagation()}
            className="w-full h-full p-2 bg-white/90 border border-[#0131CD] rounded-lg outline-none resize-none leading-relaxed font-sans shadow-inner select-text cursor-text"
            style={{ fontSize: `${fontSize}px`, color: fontColor }}
          />
        </div>
      );
    }

    return (
      <div
        onDoubleClick={() => setIsEditingText(true)}
        className="w-full h-full p-3 select-text flex flex-col justify-start overflow-hidden rounded-xl cursor-text"
        data-canvas-text-area="true"
        style={{
          backgroundColor: bgColor,
          textAlign,
        }}
        title="双击进入文本编辑"
      >
        <p
          className="whitespace-pre-line leading-relaxed m-0 break-words select-text"
          style={{
            fontSize: `${fontSize}px`,
            color: fontColor,
            fontWeight: isBold ? 700 : 400,
          }}
        >
          {text || '双击输入文本...'}
        </p>
      </div>
    );
  }

  // 2. 渲染图片组件 (Image Block)
  if (item.type === 'image') {
    const {
      imageUrl,
      imageAlt = '画布图片',
      objectFit = 'cover',
      borderRadius = 12,
    } = item.data;

    if (!imageUrl) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#E8EFFF]/80 border-2 border-dashed border-[#C9C5FF] rounded-xl p-4 text-[#080F35]/45">
          <ImageIcon size={28} className="mb-1 text-[#080F35]/45" />
          <span className="text-xs font-medium">暂无图片</span>
          <span className="text-[10px] text-[#080F35]/45 mt-0.5">请在工具栏上传或输入图片链接</span>
        </div>
      );
    }

    return (
      <div
        className="w-full h-full overflow-hidden relative group"
        style={{ borderRadius: `${borderRadius}px` }}
      >
        <img
          src={imageUrl}
          alt={imageAlt}
          className="w-full h-full pointer-events-none select-none"
          style={{ objectFit }}
          draggable={false}
        />
      </div>
    );
  }

  // 3. 渲染日记卡片组件 (Journal Card - 完美复刻参考图)
  if (item.type === 'journal') {
    const entry = item.data.journalEntry;
    if (!entry) {
      return (
        <div className="w-full h-full p-4 bg-white/80 rounded-2xl border border-[#C9C5FF] flex items-center justify-center text-xs text-[#080F35]/45">
          未关联有效日记卡片
        </div>
      );
    }

    const catConfig =
      JOURNAL_CATEGORIES.find((c) => c.id === entry.category) || JOURNAL_CATEGORIES[0];
    const moodObj = MOOD_CONFIGS.find((m) => m.id === entry.mood);
    const weatherObj = WEATHER_CONFIGS.find((w) => w.id === entry.weather);

    return (
      <div className="w-full h-full bg-white/95 backdrop-blur-md rounded-2xl border border-[#C9C5FF]/90 shadow-sm flex flex-col justify-between overflow-hidden select-none">
        {/* 卡片顶端色彩指示条 */}
        <div
          className="h-1.5 w-full shrink-0"
          style={{ backgroundColor: entry.isPinned ? '#C9C5FF' : catConfig.color }}
        />

        {/* 头部元信息 */}
        <div className="p-3.5 pb-2 flex items-center justify-between gap-2 border-b border-[#E8EFFF] shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span
              className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${catConfig.badgeClass}`}
            >
              {catConfig.label}
            </span>

            <span className="text-[10px] font-medium text-[#080F35]/58 bg-[#E8EFFF] border border-[#C9C5FF]/70 px-1.5 py-0.2 rounded-full flex items-center gap-0.5">
              <Calendar size={10} className="text-[#080F35]/45" />
              {entry.date}
            </span>

            {moodObj && (
              <span className="text-xs" title={`心情：${moodObj.label}`}>
                {moodObj.emoji}
              </span>
            )}

            {weatherObj && (
              <span className="text-xs" title={`天气：${weatherObj.label}`}>
                {weatherObj.emoji}
              </span>
            )}
          </div>

          {entry.isPinned && (
            <span className="text-[10px] font-bold text-[#080F35] bg-[#C9C5FF] border border-[#C9C5FF] px-1.5 py-0.2 rounded-full flex items-center gap-0.5">
              <Pin size={9} className="fill-[#0131CD]" />
              置顶
            </span>
          )}
        </div>

        {/* 日记标题与块编辑器内容 (阻止滚轮穿透，确保优先滚动卡片内部且不泄漏至外部) */}
        <div
          onWheel={(e) => {
            e.stopPropagation();
            const target = e.currentTarget;
            const isAtTop = target.scrollTop <= 0 && e.deltaY < 0;
            const isAtBottom =
              Math.abs(target.scrollTop + target.clientHeight - target.scrollHeight) < 2 &&
              e.deltaY > 0;
            if (isAtTop || isAtBottom) {
              e.preventDefault();
            }
          }}
          className="p-3.5 flex-1 overflow-y-auto overscroll-contain select-text"
        >
          <CardBlockEditor
            entry={entry}
            onUpdateEntry={(updated) => {
              onUpdateData(item.id, {
                journalEntry: {
                  ...entry,
                  ...updated,
                },
              });
            }}
          />
        </div>

        {/* 底部信息条 */}
        <div className="px-3.5 py-1.5 bg-[#E8EFFF]/80 border-t border-[#E8EFFF] flex items-center justify-between text-[10px] text-[#080F35]/45 shrink-0">
          <span>工作日记同步卡片</span>
          <span className="text-[#0131CD] font-medium flex items-center gap-0.5">
            太玄 <Sparkles size={10} />
          </span>
        </div>
      </div>
    );
  }

  // 4. 渲染便签贴纸 (Sticky Note - 纯净便签，移除灵感便签标题并支持字号与划词拖选)
  if (item.type === 'sticky') {
    const {
      noteText = '随手记录闪光灵感...',
      noteColor = '#C9C5FF',
      fontSize = 14,
    } = item.data;

    return (
      <div
        className="w-full h-full p-3.5 pt-4 shadow-md rounded-2xl flex flex-col justify-between select-text relative overflow-hidden"
        style={{
          backgroundColor: noteColor,
          color: '#080F35',
        }}
        data-canvas-text-area="true"
      >
        {/* 顶部便签压条质感 */}
        <div className="absolute top-0 left-0 right-0 h-3 bg-black/5 pointer-events-none" />

        <textarea
          value={noteText}
          onChange={(e) => onUpdateData(item.id, { noteText: e.target.value })}
          onWheel={(e) => e.stopPropagation()}
          className="w-full flex-1 bg-transparent border-none outline-none resize-none leading-relaxed font-sans font-medium text-[#080F35] overscroll-contain select-text cursor-text"
          style={{ fontSize: `${fontSize}px` }}
          placeholder="在此输入便签内容..."
        />
      </div>
    );
  }

  // 5. 渲染高级外部图表组件 (ECharts)
  if (item.type === 'chart') {
    const {
      chartType = 'line',
      chartTitle = '效能指标分析',
      chartData = {
        categories: ['周一', '周二', '周三', '周四', '周五', '周六', '周日'],
        series: [
          { name: '代码产出', data: [120, 180, 150, 240, 210, 310, 280] },
          { name: '攻坚复盘', data: [80, 110, 95, 170, 160, 230, 200] },
        ],
      },
    } = item.data;

    // ECharts 配置生成
    const getOption = () => {
      if (chartType === 'bar') {
        return {
          title: {
            text: chartTitle,
            textStyle: { fontSize: 13, color: '#080F35', fontWeight: 'bold' },
            left: 10,
            top: 8,
          },
          tooltip: { trigger: 'axis' },
          grid: { left: '8%', right: '8%', bottom: '15%', top: '25%' },
          xAxis: {
            type: 'category',
            data: chartData.categories,
            axisLabel: { fontSize: 10, color: 'rgba(8, 15, 53, 0.58)' },
          },
          yAxis: {
            type: 'value',
            axisLabel: { fontSize: 10, color: 'rgba(8, 15, 53, 0.58)' },
            splitLine: { lineStyle: { stroke: '#E8EFFF' } },
          },
          series: chartData.series.map((s, idx) => ({
            name: s.name,
            type: 'bar',
            data: s.data,
            itemStyle: {
              borderRadius: [4, 4, 0, 0],
              color: idx === 0 ? '#0131CD' : '#0131CD',
            },
          })),
        };
      }

      if (chartType === 'pie') {
        return {
          title: {
            text: chartTitle,
            textStyle: { fontSize: 13, color: '#080F35', fontWeight: 'bold' },
            left: 10,
            top: 8,
          },
          tooltip: { trigger: 'item' },
          series: [
            {
              type: 'pie',
              radius: ['40%', '70%'],
              center: ['50%', '55%'],
              itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 },
              data: [
                { value: 45, name: '核心功能架构' },
                { value: 25, name: '性能与渲染调优' },
                { value: 20, name: 'AI工作流衔接' },
                { value: 10, name: '缺陷修复' },
              ],
            },
          ],
        };
      }

      // 默认平滑折线图
      return {
        title: {
          text: chartTitle,
          textStyle: { fontSize: 13, color: '#080F35', fontWeight: 'bold' },
          left: 10,
          top: 8,
        },
        tooltip: { trigger: 'axis' },
        grid: { left: '8%', right: '8%', bottom: '15%', top: '25%' },
        xAxis: {
          type: 'category',
          data: chartData.categories,
          axisLabel: { fontSize: 10, color: 'rgba(8, 15, 53, 0.58)' },
        },
        yAxis: {
          type: 'value',
          axisLabel: { fontSize: 10, color: 'rgba(8, 15, 53, 0.58)' },
          splitLine: { lineStyle: { stroke: '#E8EFFF' } },
        },
        series: chartData.series.map((s, idx) => ({
          name: s.name,
          type: 'line',
          smooth: true,
          data: s.data,
          lineStyle: { width: 3, color: idx === 0 ? '#0131CD' : '#C9C5FF' },
          itemStyle: { color: idx === 0 ? '#0131CD' : '#C9C5FF' },
          areaStyle: {
            color:
              idx === 0
                ? 'rgba(1, 49, 205, 0.12)'
                : 'rgba(1, 49, 205, 0.08)',
          },
        })),
      };
    };

    return (
      <div className="w-full h-full bg-white/90 backdrop-blur-md rounded-2xl border border-[#C9C5FF]/90 shadow-sm p-2 flex flex-col justify-between overflow-hidden select-none">
        <div className="flex-1 w-full h-full min-h-0">
          <ReactECharts
            option={getOption()}
            style={{ width: '100%', height: '100%' }}
            opts={{ renderer: 'svg' }}
          />
        </div>
      </div>
    );
  }

  // 6. 渲染代码块组件 (Code Editor Block)
  if (item.type === 'code') {
    const {
      codeContent = `// 太玄 · 核心流水线初始化\nconst pipeline = new StarmapPipeline({\n  canvasMode: "freeform",\n  snapToGrid: true,\n  theme: "light-glass",\n});\nawait pipeline.start();`,
      codeLanguage = 'typescript',
    } = item.data;

    return (
      <div className="w-full h-full bg-[#080F35] text-[#E8EFFF] rounded-2xl border border-[#080F35] shadow-md flex flex-col overflow-hidden select-none font-mono text-xs">
        <div className="px-3 py-1.5 bg-[#080F35] border-b border-[#080F35] flex items-center justify-between text-[10px] text-[#0131CD]">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#080F35] inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#C9C5FF] inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#B9FC01] inline-block" />
            <span className="ml-2 font-bold uppercase">{codeLanguage}</span>
          </div>
          <Code2 size={12} />
        </div>
        <textarea
          value={codeContent}
          onChange={(e) => onUpdateData(item.id, { codeContent: e.target.value })}
          onWheel={(e) => e.stopPropagation()}
          className="w-full flex-1 p-3 bg-transparent border-none outline-none resize-none text-[11px] font-mono leading-relaxed text-[#E8EFFF] overscroll-contain"
          spellCheck={false}
        />
      </div>
    );
  }

  // 7. 渲染自由画笔轨迹 (Pen / Freehand Stroke)
  if (item.type === 'pen') {
    const { pathPoints = [], strokeColor = '#0131CD', strokeWidth = 3 } = item.data;
    if (pathPoints.length < 2) return null;

    const pathD = pathPoints.reduce(
      (acc, pt, idx) => (idx === 0 ? `M ${pt.x} ${pt.y}` : `${acc} L ${pt.x} ${pt.y}`),
      ''
    );

    return (
      <svg className="w-full h-full overflow-visible pointer-events-none">
        <path
          d={pathD}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <div className="w-full h-full p-2 bg-[#E8EFFF] rounded-xl flex items-center justify-center text-xs text-[#080F35]/58">
      未知组件类型: {item.type}
    </div>
  );
}, (prev, next) => {
  return (
    prev.isSelected === next.isSelected &&
    prev.item.id === next.item.id &&
    prev.item.type === next.item.type &&
    prev.item.width === next.item.width &&
    prev.item.height === next.item.height &&
    prev.item.zIndex === next.item.zIndex &&
    prev.item.data === next.item.data
  );
});
