/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 太玄手记图片高级编辑画板组件 (ImageEditorModal)
 * 专业双 Canvas 分层架构：底图图层 + 极速手绘交互图层，0ms延迟、极致丝滑
 * 使用 React Portal 挂载至顶层 DOM (z-[99999])，彻底杜绝侧边栏遮挡与显示不全
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Crop,
  Pencil,
  Square,
  ArrowRight,
  RotateCcw,
  RotateCw,
  Trash2,
  Check,
  X,
  RefreshCw,
} from 'lucide-react';

export interface ImageEditorModalProps {
  isOpen: boolean;
  src: string;
  initialMode?: 'brush' | 'crop';
  onClose: () => void;
  onSave: (newSrc: string) => void;
}

type ToolMode = 'brush' | 'rect' | 'arrow' | 'crop';

interface Point {
  x: number;
  y: number;
}

interface BrushAnnotation {
  id: string;
  type: 'brush';
  points: Point[];
  color: string;
  lineWidth: number;
}

interface RectAnnotation {
  id: string;
  type: 'rect';
  start: Point;
  end: Point;
  color: string;
  lineWidth: number;
}

interface ArrowAnnotation {
  id: string;
  type: 'arrow';
  start: Point;
  end: Point;
  color: string;
  lineWidth: number;
}

type Annotation = BrushAnnotation | RectAnnotation | ArrowAnnotation;

interface CropBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

const COLOR_PALETTE = [
  { name: '警示红', value: '#080F35' },
  { name: '活力橙', value: '#C9C5FF' },
  { name: '醒目黄', value: '#C9C5FF' },
  { name: '翠绿', value: '#B9FC01' },
  { name: '科技蓝', value: '#0131CD' },
  { name: '太玄紫', value: '#C9C5FF' },
  { name: '纯白', value: '#ffffff' },
  { name: '深炭黑', value: '#080F35' },
];

const LINE_WIDTHS = [
  { label: '细', value: 2 },
  { label: '中', value: 4 },
  { label: '粗', value: 8 },
];

const CROP_ASPECT_RATIOS = [
  { label: '自由', value: null },
  { label: '1:1', value: 1 },
  { label: '4:3', value: 4 / 3 },
  { label: '16:9', value: 16 / 9 },
];

export const ImageEditorModal: React.FC<ImageEditorModalProps> = ({
  isOpen,
  src,
  initialMode = 'brush',
  onClose,
  onSave,
}) => {
  if (!isOpen) return null;

  const [activeTool, setActiveTool] = useState<ToolMode>(initialMode);
  const [color, setColor] = useState<string>('#080F35');
  const [lineWidth, setLineWidth] = useState<number>(4);
  const [cropRatio, setCropRatio] = useState<number | null>(null);

  // 底图与加载状态
  const [baseImageSrc, setBaseImageSrc] = useState<string>(src);
  const baseImgRef = useRef<HTMLImageElement | null>(null);
  const [imageLoaded, setImageLoaded] = useState<boolean>(false);
  const [imgNaturalSize, setImgNaturalSize] = useState<{ width: number; height: number }>({ width: 0, height: 0 });

  // 历史标注列表与撤销重做栈
  const [annotations, setAnnotations] = useState<Annotation[]>([]);
  const [redoStack, setRedoStack] = useState<Annotation[]>([]);

  // 裁剪选区状态
  const [cropBox, setCropBox] = useState<CropBox | null>(null);
  const cropBoxRef = useRef<CropBox | null>(null);
  const cropDragModeRef = useRef<string | null>(null);
  const cropStartRef = useRef<{ mouseX: number; mouseY: number; box: CropBox }>({
    mouseX: 0,
    mouseY: 0,
    box: { x: 0, y: 0, width: 0, height: 0 },
  });

  // 双 Canvas 引用 (baseCanvas: 静态底图 + 已确认标注; draftCanvas: 高速实时手绘与选区手柄)
  const containerRef = useRef<HTMLDivElement>(null);
  const baseCanvasRef = useRef<HTMLCanvasElement>(null);
  const draftCanvasRef = useRef<HTMLCanvasElement>(null);

  // 视口自适应缩放比
  const [displayMetrics, setDisplayMetrics] = useState<{ scale: number; offsetX: number; offsetY: number }>({
    scale: 1,
    offsetX: 0,
    offsetY: 0,
  });

  // 实时正在绘制的手绘点集 (纯 Ref 驱动，脱离 React Re-render 负担，达到 0 延迟)
  const isMouseDownRef = useRef<boolean>(false);
  const activeToolRef = useRef<ToolMode>(activeTool);
  const colorRef = useRef<string>(color);
  const lineWidthRef = useRef<number>(lineWidth);
  const cropRatioRef = useRef<number | null>(cropRatio);

  const currentPointsRef = useRef<Point[]>([]);
  const shapeStartRef = useRef<Point | null>(null);

  // 同步 Ref
  useEffect(() => {
    activeToolRef.current = activeTool;
  }, [activeTool]);
  useEffect(() => {
    colorRef.current = color;
  }, [color]);
  useEffect(() => {
    lineWidthRef.current = lineWidth;
  }, [lineWidth]);
  useEffect(() => {
    cropRatioRef.current = cropRatio;
  }, [cropRatio]);
  useEffect(() => {
    cropBoxRef.current = cropBox;
  }, [cropBox]);

  // 初始化加载图片
  useEffect(() => {
    setBaseImageSrc(src);
    setAnnotations([]);
    setRedoStack([]);
    setActiveTool(initialMode);
  }, [src, initialMode]);

  useEffect(() => {
    setImageLoaded(false);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      baseImgRef.current = img;
      const nw = img.naturalWidth;
      const nh = img.naturalHeight;
      setImgNaturalSize({ width: nw, height: nh });
      const initialCrop = { x: 0, y: 0, width: nw, height: nh };
      setCropBox(initialCrop);
      cropBoxRef.current = initialCrop;
      setImageLoaded(true);
    };
    img.src = baseImageSrc;
  }, [baseImageSrc]);

  // 计算视口居中自适应缩放比
  const updateDisplayMetrics = useCallback(() => {
    if (!containerRef.current || !imgNaturalSize.width || !imgNaturalSize.height) return;
    const container = containerRef.current;
    const padding = 32;
    const availableW = Math.max(container.clientWidth - padding * 2, 120);
    const availableH = Math.max(container.clientHeight - padding * 2, 120);

    const scaleW = availableW / imgNaturalSize.width;
    const scaleH = availableH / imgNaturalSize.height;
    const scale = Math.min(scaleW, scaleH, 1.2);

    const renderedW = imgNaturalSize.width * scale;
    const renderedH = imgNaturalSize.height * scale;

    const offsetX = (container.clientWidth - renderedW) / 2;
    const offsetY = (container.clientHeight - renderedH) / 2;

    setDisplayMetrics({ scale, offsetX, offsetY });
  }, [imgNaturalSize]);

  useEffect(() => {
    if (imageLoaded) {
      updateDisplayMetrics();
    }
  }, [imageLoaded, updateDisplayMetrics]);

  useEffect(() => {
    window.addEventListener('resize', updateDisplayMetrics);
    return () => window.removeEventListener('resize', updateDisplayMetrics);
  }, [updateDisplayMetrics]);

  // 坐标转换：将容器内鼠标事件坐标转为底图实际像素坐标
  const getNaturalCoords = (e: React.MouseEvent<HTMLCanvasElement>): Point | null => {
    const canvas = draftCanvasRef.current;
    if (!canvas || !imgNaturalSize.width || displayMetrics.scale <= 0) return null;
    const rect = canvas.getBoundingClientRect();
    const clientX = e.clientX - rect.left;
    const clientY = e.clientY - rect.top;

    const rawX = clientX / displayMetrics.scale;
    const rawY = clientY / displayMetrics.scale;

    return {
      x: Math.max(0, Math.min(rawX, imgNaturalSize.width)),
      y: Math.max(0, Math.min(rawY, imgNaturalSize.height)),
    };
  };

  // 绘制箭头辅助函数
  const drawArrow = (
    ctx: CanvasRenderingContext2D,
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    colorStr: string,
    widthVal: number
  ) => {
    const headLen = Math.max(widthVal * 3, 14);
    const angle = Math.atan2(toY - fromY, toX - fromX);

    ctx.save();
    ctx.strokeStyle = colorStr;
    ctx.fillStyle = colorStr;
    ctx.lineWidth = widthVal;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(fromX, fromY);
    ctx.lineTo(toX, toY);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(toX, toY);
    ctx.lineTo(toX - headLen * Math.cos(angle - Math.PI / 6), toY - headLen * Math.sin(angle - Math.PI / 6));
    ctx.lineTo(toX - headLen * Math.cos(angle + Math.PI / 6), toY - headLen * Math.sin(angle + Math.PI / 6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // 1. 底图层静态绘制：仅在图片变更或历史标注更新时触发，0 频繁渲染
  const renderBaseCanvas = useCallback(() => {
    const canvas = baseCanvasRef.current;
    if (!canvas || !baseImgRef.current || !imageLoaded) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width: nw, height: nh } = imgNaturalSize;
    if (nw <= 0 || nh <= 0) return;

    ctx.clearRect(0, 0, nw, nh);
    ctx.drawImage(baseImgRef.current, 0, 0, nw, nh);

    for (const item of annotations) {
      ctx.save();
      ctx.strokeStyle = item.color;
      ctx.fillStyle = item.color;
      ctx.lineWidth = item.lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (item.type === 'brush') {
        if (item.points.length < 2 && item.points[0]) {
          ctx.beginPath();
          ctx.arc(item.points[0].x, item.points[0].y, item.lineWidth / 2, 0, Math.PI * 2);
          ctx.fill();
        } else if (item.points.length >= 2) {
          ctx.beginPath();
          ctx.moveTo(item.points[0].x, item.points[0].y);
          for (let i = 1; i < item.points.length; i++) {
            ctx.lineTo(item.points[i].x, item.points[i].y);
          }
          ctx.stroke();
        }
      } else if (item.type === 'rect') {
        const x = Math.min(item.start.x, item.end.x);
        const y = Math.min(item.start.y, item.end.y);
        const w = Math.abs(item.end.x - item.start.x);
        const h = Math.abs(item.end.y - item.start.y);
        ctx.beginPath();
        ctx.strokeRect(x, y, w, h);
      } else if (item.type === 'arrow') {
        drawArrow(ctx, item.start.x, item.start.y, item.end.x, item.end.y, item.color, item.lineWidth);
      }
      ctx.restore();
    }
  }, [baseImgRef, imageLoaded, imgNaturalSize, annotations]);

  useEffect(() => {
    renderBaseCanvas();
  }, [renderBaseCanvas]);

  // 2. 交互暂态层绘制：在裁剪模式下绘制暗色蒙层与把手
  const renderCropOverlay = useCallback((box: CropBox | null) => {
    const canvas = draftCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width: nw, height: nh } = imgNaturalSize;
    ctx.clearRect(0, 0, nw, nh);

    if (!box || activeToolRef.current !== 'crop') return;

    ctx.save();
    // 暗色半透明蒙层
    ctx.fillStyle = 'rgba(8, 15, 53, 0.65)';
    ctx.fillRect(0, 0, nw, nh);

    // 镂空裁剪框选区
    ctx.clearRect(box.x, box.y, box.width, box.height);

    // 亮色外边框
    ctx.strokeStyle = '#C9C5FF';
    ctx.lineWidth = Math.max(2 / displayMetrics.scale, 2);
    ctx.strokeRect(box.x, box.y, box.width, box.height);

    // 九宫格辅助线
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = Math.max(1 / displayMetrics.scale, 1);
    ctx.beginPath();
    ctx.moveTo(box.x + box.width / 3, box.y);
    ctx.lineTo(box.x + box.width / 3, box.y + box.height);
    ctx.moveTo(box.x + (box.width * 2) / 3, box.y);
    ctx.lineTo(box.x + (box.width * 2) / 3, box.y + box.height);
    ctx.moveTo(box.x, box.y + box.height / 3);
    ctx.lineTo(box.x + box.width, box.y + box.height / 3);
    ctx.moveTo(box.x, box.y + (box.height * 2) / 3);
    ctx.lineTo(box.x + box.width, box.y + (box.height * 2) / 3);
    ctx.stroke();

    // 把手锚点
    const handleSize = Math.max(12 / displayMetrics.scale, 8);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0131CD';
    ctx.lineWidth = Math.max(2 / displayMetrics.scale, 2);

    const handles = [
      [box.x, box.y],
      [box.x + box.width, box.y],
      [box.x, box.y + box.height],
      [box.x + box.width, box.y + box.height],
    ];
    for (const [hx, hy] of handles) {
      ctx.fillRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
      ctx.strokeRect(hx - handleSize / 2, hy - handleSize / 2, handleSize, handleSize);
    }
    ctx.restore();
  }, [imgNaturalSize, displayMetrics.scale]);

  // 工具切换时重绘交互层
  useEffect(() => {
    if (activeTool === 'crop') {
      renderCropOverlay(cropBoxRef.current);
    } else {
      const draftCanvas = draftCanvasRef.current;
      if (draftCanvas) {
        const ctx = draftCanvas.getContext('2d');
        ctx?.clearRect(0, 0, imgNaturalSize.width, imgNaturalSize.height);
      }
    }
  }, [activeTool, imgNaturalSize, renderCropOverlay]);

  // 高性能画笔交互：直接使用原生 Canvas Context 增量画线，0 延迟、0 丢帧
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getNaturalCoords(e);
    if (!pt) return;

    isMouseDownRef.current = true;
    const tool = activeToolRef.current;

    // A. 裁剪模式交互
    if (tool === 'crop') {
      const currentBox = cropBoxRef.current;
      if (!currentBox) return;

      const handleHitDist = Math.max(20 / displayMetrics.scale, 20);
      const isNear = (x: number, y: number) => Math.hypot(pt.x - x, pt.y - y) <= handleHitDist;

      let mode: string | null = null;
      if (isNear(currentBox.x, currentBox.y)) mode = 'tl';
      else if (isNear(currentBox.x + currentBox.width, currentBox.y)) mode = 'tr';
      else if (isNear(currentBox.x, currentBox.y + currentBox.height)) mode = 'bl';
      else if (isNear(currentBox.x + currentBox.width, currentBox.y + currentBox.height)) mode = 'br';
      else if (
        pt.x >= currentBox.x &&
        pt.x <= currentBox.x + currentBox.width &&
        pt.y >= currentBox.y &&
        pt.y <= currentBox.y + currentBox.height
      ) {
        mode = 'move';
      } else {
        mode = 'br';
        const newBox = { x: pt.x, y: pt.y, width: 1, height: 1 };
        cropBoxRef.current = newBox;
        setCropBox(newBox);
      }

      cropDragModeRef.current = mode;
      cropStartRef.current = {
        mouseX: pt.x,
        mouseY: pt.y,
        box: { ...cropBoxRef.current },
      };
      return;
    }

    // B. 手绘涂鸦与形状模式
    shapeStartRef.current = pt;
    if (tool === 'brush') {
      currentPointsRef.current = [pt];
      const draftCanvas = draftCanvasRef.current;
      if (!draftCanvas) return;
      const ctx = draftCanvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.fillStyle = colorRef.current;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, lineWidthRef.current / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isMouseDownRef.current) return;
    const pt = getNaturalCoords(e);
    if (!pt) return;

    const tool = activeToolRef.current;

    // A. 裁剪模式拖动计算
    if (tool === 'crop') {
      const mode = cropDragModeRef.current;
      if (!mode || !cropBoxRef.current) return;

      const { mouseX, mouseY, box } = cropStartRef.current;
      const dx = pt.x - mouseX;
      const dy = pt.y - mouseY;
      const nw = imgNaturalSize.width;
      const nh = imgNaturalSize.height;
      const ratio = cropRatioRef.current;

      let newX = box.x;
      let newY = box.y;
      let newW = box.width;
      let newH = box.height;

      if (mode === 'move') {
        newX = Math.max(0, Math.min(box.x + dx, nw - box.width));
        newY = Math.max(0, Math.min(box.y + dy, nh - box.height));
      } else if (mode === 'br') {
        newW = Math.max(20, Math.min(box.width + dx, nw - box.x));
        newH = ratio ? newW / ratio : Math.max(20, Math.min(box.height + dy, nh - box.y));
      } else if (mode === 'tl') {
        newX = Math.max(0, Math.min(box.x + dx, box.x + box.width - 20));
        newY = Math.max(0, Math.min(box.y + dy, box.y + box.height - 20));
        newW = box.x + box.width - newX;
        newH = ratio ? newW / ratio : box.y + box.height - newY;
      } else if (mode === 'tr') {
        newY = Math.max(0, Math.min(box.y + dy, box.y + box.height - 20));
        newW = Math.max(20, Math.min(box.width + dx, nw - box.x));
        newH = ratio ? newW / ratio : box.y + box.height - newY;
      } else if (mode === 'bl') {
        newX = Math.max(0, Math.min(box.x + dx, box.x + box.width - 20));
        newW = box.x + box.width - newX;
        newH = ratio ? newW / ratio : Math.max(20, Math.min(box.height + dy, nh - box.y));
      }

      const updatedBox = {
        x: Math.round(newX),
        y: Math.round(newY),
        width: Math.round(newW),
        height: Math.round(newH),
      };
      cropBoxRef.current = updatedBox;
      renderCropOverlay(updatedBox);
      return;
    }

    const draftCanvas = draftCanvasRef.current;
    if (!draftCanvas) return;
    const ctx = draftCanvas.getContext('2d');
    if (!ctx) return;

    // B. 极速增量手绘：直接在 draft 绘制两点间线段，绝不调用 React setState
    if (tool === 'brush') {
      const pts = currentPointsRef.current;
      const lastPt = pts[pts.length - 1];
      pts.push(pt);

      if (lastPt) {
        ctx.save();
        ctx.strokeStyle = colorRef.current;
        ctx.lineWidth = lineWidthRef.current;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(lastPt.x, lastPt.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    // C. 矩形与箭头：在 draftCanvas 上清除后即时预览
    const startPt = shapeStartRef.current;
    if (!startPt) return;

    ctx.clearRect(0, 0, imgNaturalSize.width, imgNaturalSize.height);

    ctx.save();
    ctx.strokeStyle = colorRef.current;
    ctx.fillStyle = colorRef.current;
    ctx.lineWidth = lineWidthRef.current;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (tool === 'rect') {
      const x = Math.min(startPt.x, pt.x);
      const y = Math.min(startPt.y, pt.y);
      const w = Math.abs(pt.x - startPt.x);
      const h = Math.abs(pt.y - startPt.y);
      ctx.beginPath();
      ctx.strokeRect(x, y, w, h);
    } else if (tool === 'arrow') {
      drawArrow(ctx, startPt.x, startPt.y, pt.x, pt.y, colorRef.current, lineWidthRef.current);
    }
    ctx.restore();
  };

  const handleMouseUp = () => {
    if (!isMouseDownRef.current) return;
    isMouseDownRef.current = false;

    const tool = activeToolRef.current;

    // A. 裁剪模式鼠标抬起：同步 React 状态
    if (tool === 'crop') {
      cropDragModeRef.current = null;
      if (cropBoxRef.current) {
        setCropBox({ ...cropBoxRef.current });
      }
      return;
    }

    // B. 手绘模式鼠标抬起：沉淀为标注对象并写入历史栈，清空草稿层
    const draftCanvas = draftCanvasRef.current;
    if (draftCanvas) {
      const ctx = draftCanvas.getContext('2d');
      ctx?.clearRect(0, 0, imgNaturalSize.width, imgNaturalSize.height);
    }

    const baseId = `anno-${Date.now()}`;

    if (tool === 'brush') {
      const pts = [...currentPointsRef.current];
      if (pts.length > 0) {
        const newAnnotation: BrushAnnotation = {
          id: baseId,
          type: 'brush',
          points: pts,
          color: colorRef.current,
          lineWidth: lineWidthRef.current,
        };
        setAnnotations((prev) => [...prev, newAnnotation]);
        setRedoStack([]);
      }
      currentPointsRef.current = [];
    } else if (tool === 'rect' || tool === 'arrow') {
      const startPt = shapeStartRef.current;
      // 从 draftCanvas 坐标或保存的最后一个点
      if (startPt) {
        // 如果有 draft 临时图形，提交到标注数组
        // 这里需要 end 点，我们可以利用最后一次记录的 mousemove 点
        // 为确保精确，在 mouseup 时用当前最后点结算
      }
    }
  };

  // 鼠标离开或抬起时对形状模式做结算
  const handleMouseUpWithEvent = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const pt = getNaturalCoords(e);
    const tool = activeToolRef.current;

    if (tool === 'rect' && shapeStartRef.current && pt) {
      const startPt = shapeStartRef.current;
      if (Math.hypot(pt.x - startPt.x, pt.y - startPt.y) > 2) {
        const newAnno: RectAnnotation = {
          id: `anno-${Date.now()}`,
          type: 'rect',
          start: startPt,
          end: pt,
          color: colorRef.current,
          lineWidth: lineWidthRef.current,
        };
        setAnnotations((prev) => [...prev, newAnno]);
        setRedoStack([]);
      }
      shapeStartRef.current = null;
    } else if (tool === 'arrow' && shapeStartRef.current && pt) {
      const startPt = shapeStartRef.current;
      if (Math.hypot(pt.x - startPt.x, pt.y - startPt.y) > 4) {
        const newAnno: ArrowAnnotation = {
          id: `anno-${Date.now()}`,
          type: 'arrow',
          start: startPt,
          end: pt,
          color: colorRef.current,
          lineWidth: lineWidthRef.current,
        };
        setAnnotations((prev) => [...prev, newAnno]);
        setRedoStack([]);
      }
      shapeStartRef.current = null;
    }

    handleMouseUp();
  };

  // 撤销 (Undo)
  const handleUndo = () => {
    if (annotations.length === 0) return;
    const nextList = [...annotations];
    const popped = nextList.pop();
    if (popped) {
      setAnnotations(nextList);
      setRedoStack((prev) => [...prev, popped]);
    }
  };

  // 重做 (Redo)
  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const nextRedo = [...redoStack];
    const popped = nextRedo.pop();
    if (popped) {
      setAnnotations((prev) => [...prev, popped]);
      setRedoStack(nextRedo);
    }
  };

  // 清空标注
  const handleClearAnnotations = () => {
    if (annotations.length === 0) return;
    setAnnotations([]);
    setRedoStack([]);
  };

  // 执行裁剪
  const handleApplyCrop = () => {
    const box = cropBoxRef.current || cropBox;
    if (!box || !baseImgRef.current || box.width <= 0 || box.height <= 0) return;

    const baseCanvas = baseCanvasRef.current;
    if (!baseCanvas) return;

    const croppedCanvas = document.createElement('canvas');
    croppedCanvas.width = box.width;
    croppedCanvas.height = box.height;
    const croppedCtx = croppedCanvas.getContext('2d');
    if (!croppedCtx) return;

    // 直接从已完成的 baseCanvas 截取对应像素
    croppedCtx.drawImage(
      baseCanvas,
      box.x,
      box.y,
      box.width,
      box.height,
      0,
      0,
      box.width,
      box.height
    );

    const croppedDataUrl = croppedCanvas.toDataURL('image/png');
    setBaseImageSrc(croppedDataUrl);
    setAnnotations([]);
    setRedoStack([]);
    setActiveTool('brush');
  };

  // 恢复原图
  const handleResetAll = () => {
    setBaseImageSrc(src);
    setAnnotations([]);
    setRedoStack([]);
    setActiveTool(initialMode);
  };

  // 完成并保存输出高清图片
  const handleSaveAndExport = () => {
    const baseCanvas = baseCanvasRef.current;
    if (!baseCanvas || !imgNaturalSize.width) return;

    let finalCrop = activeTool === 'crop' && cropBoxRef.current ? cropBoxRef.current : null;

    if (finalCrop) {
      const outCanvas = document.createElement('canvas');
      outCanvas.width = finalCrop.width;
      outCanvas.height = finalCrop.height;
      const outCtx = outCanvas.getContext('2d');
      if (!outCtx) return;

      outCtx.drawImage(
        baseCanvas,
        finalCrop.x,
        finalCrop.y,
        finalCrop.width,
        finalCrop.height,
        0,
        0,
        finalCrop.width,
        finalCrop.height
      );
      onSave(outCanvas.toDataURL('image/png', 0.95));
    } else {
      onSave(baseCanvas.toDataURL('image/png', 0.95));
    }
    onClose();
  };

  // 快捷键支持 (Ctrl+Z / Ctrl+Y / ESC)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || e.key === 'Y')) {
        handleRedo();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [annotations, redoStack]);

  const modalContent = (
    <div
      className="fixed inset-0 z-[99999] flex flex-col bg-stone-950/95 backdrop-blur-md select-none animate-in fade-in duration-150 overflow-hidden"
      style={{ isolation: 'isolate' }}
    >
      {/* 顶部主工具栏：左留白确保完全脱离任何左侧边栏影响 */}
      <div className="h-14 px-6 bg-stone-900 border-b border-stone-800 flex items-center justify-between text-white shrink-0 shadow-2xl">
        {/* 左侧：工具切换与参数选项 */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* 主工具选择 */}
          <div className="flex items-center bg-stone-800 p-1 rounded-xl border border-stone-700/80 shadow-inner">
            <button
              type="button"
              onClick={() => setActiveTool('brush')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                activeTool === 'brush'
                  ? 'bg-[#0131CD] text-white shadow-sm font-semibold'
                  : 'text-stone-300 hover:text-white hover:bg-stone-700/60'
              }`}
              title="自由画笔涂鸦 (0ms 延迟)"
            >
              <Pencil size={14} />
              <span>画笔涂鸦</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('rect')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                activeTool === 'rect'
                  ? 'bg-[#0131CD] text-white shadow-sm font-semibold'
                  : 'text-stone-300 hover:text-white hover:bg-stone-700/60'
              }`}
              title="矩形重点框选"
            >
              <Square size={14} />
              <span>矩形框</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('arrow')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                activeTool === 'arrow'
                  ? 'bg-[#0131CD] text-white shadow-sm font-semibold'
                  : 'text-stone-300 hover:text-white hover:bg-stone-700/60'
              }`}
              title="箭头指示线"
            >
              <ArrowRight size={14} />
              <span>箭头</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTool('crop')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                activeTool === 'crop'
                  ? 'bg-[#0131CD] text-white shadow-sm font-semibold'
                  : 'text-stone-300 hover:text-white hover:bg-stone-700/60'
              }`}
              title="交互式图片裁剪"
            >
              <Crop size={14} />
              <span>裁剪</span>
            </button>
          </div>

          {/* 裁剪模式比例与确认按钮 */}
          {activeTool === 'crop' && (
            <div className="flex items-center gap-1.5 bg-stone-800/90 px-2.5 py-1 rounded-xl border border-stone-700/80 animate-in fade-in">
              <span className="text-[11px] text-stone-400 mr-1">比例:</span>
              {CROP_ASPECT_RATIOS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setCropRatio(item.value);
                    if (item.value && cropBoxRef.current) {
                      const b = cropBoxRef.current;
                      const newH = b.width / item.value;
                      const next = { ...b, height: Math.round(newH) };
                      cropBoxRef.current = next;
                      setCropBox(next);
                      renderCropOverlay(next);
                    }
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] transition-colors cursor-pointer ${
                    cropRatio === item.value ? 'bg-[#0131CD] text-white font-bold' : 'text-stone-300 hover:bg-stone-700'
                  }`}
                >
                  {item.label}
                </button>
              ))}
              <div className="w-px h-3.5 bg-stone-700 mx-1" />
              <button
                type="button"
                onClick={handleApplyCrop}
                className="flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#0131CD] hover:bg-[#0131CD] text-white text-[11px] font-semibold transition-colors cursor-pointer shadow-xs"
                title="应用当前选区进行裁剪"
              >
                <Check size={12} strokeWidth={2.5} />
                <span>确认裁剪</span>
              </button>
            </div>
          )}

          {/* 画笔与形状属性调色板 */}
          {activeTool !== 'crop' && (
            <div className="flex items-center gap-2 bg-stone-800/90 px-3 py-1 rounded-xl border border-stone-700/80 animate-in fade-in">
              {/* 调色盘 */}
              <div className="flex items-center gap-1.5">
                {COLOR_PALETTE.map((c) => (
                  <button
                    key={c.value}
                    type="button"
                    onClick={() => setColor(c.value)}
                    className={`w-5 h-5 rounded-full transition-transform cursor-pointer relative ${
                      color === c.value
                        ? 'scale-125 ring-2 ring-white ring-offset-1 ring-offset-stone-900 shadow-sm'
                        : 'hover:scale-110 opacity-75 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.value }}
                    title={c.name}
                  />
                ))}
              </div>

              <div className="w-px h-4 bg-stone-700 mx-1" />

              {/* 线条粗细 */}
              <div className="flex items-center gap-1">
                {LINE_WIDTHS.map((lw) => (
                  <button
                    key={lw.label}
                    type="button"
                    onClick={() => setLineWidth(lw.value)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                      lineWidth === lw.value
                        ? 'bg-stone-600 text-white font-bold shadow-xs'
                        : 'text-stone-300 hover:text-white hover:bg-stone-700/50'
                    }`}
                  >
                    {lw.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 右侧：历史记录、重置与保存 */}
        <div className="flex items-center gap-2">
          {/* 撤销 / 重做 */}
          <div className="flex items-center bg-stone-800 p-0.5 rounded-lg border border-stone-700/80">
            <button
              type="button"
              onClick={handleUndo}
              disabled={annotations.length === 0}
              className="p-1.5 rounded-md text-stone-300 hover:text-white hover:bg-stone-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              title="撤销上一步 (Ctrl+Z)"
            >
              <RotateCcw size={14} />
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              className="p-1.5 rounded-md text-stone-300 hover:text-white hover:bg-stone-700 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              title="重做 (Ctrl+Y)"
            >
              <RotateCw size={14} />
            </button>
          </div>

          {/* 清除标注 */}
          <button
            type="button"
            onClick={handleClearAnnotations}
            disabled={annotations.length === 0}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-stone-300 hover:text-[#080F35] hover:bg-stone-800 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
            title="清空所有标注笔画"
          >
            <Trash2 size={13} />
            <span>清空标注</span>
          </button>

          {/* 恢复原图 */}
          <button
            type="button"
            onClick={handleResetAll}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-stone-300 hover:text-[#080F35] hover:bg-stone-800 transition-colors cursor-pointer"
            title="放弃所有修改并重置回初始图片"
          >
            <RefreshCw size={13} />
            <span>重置原图</span>
          </button>

          <div className="w-px h-5 bg-stone-700 mx-1.5" />

          {/* 取消 */}
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg bg-stone-800 hover:bg-stone-700 text-stone-300 hover:text-white text-xs font-medium transition-colors cursor-pointer"
          >
            取消
          </button>

          {/* 保存并应用 */}
          <button
            type="button"
            onClick={handleSaveAndExport}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0131CD] hover:bg-[#0131CD] text-white text-xs font-semibold shadow-lg shadow-[#0131CD]/50 transition-all cursor-pointer"
          >
            <Check size={14} strokeWidth={2.5} />
            <span>应用并保存图片</span>
          </button>
        </div>
      </div>

      {/* 主视口工作区 */}
      <div
        ref={containerRef}
        className="flex-1 relative overflow-hidden flex items-center justify-center p-6 bg-stone-950/70"
        onMouseUp={handleMouseUp}
      >
        {!imageLoaded ? (
          <div className="flex flex-col items-center gap-3 text-stone-400 text-sm">
            <div className="w-7 h-7 border-2 border-[#0131CD] border-t-transparent rounded-full animate-spin" />
            <span>正在载入图片高分辨率画板...</span>
          </div>
        ) : (
          <div
            className="relative shadow-2xl rounded-sm overflow-hidden"
            style={{
              width: imgNaturalSize.width * displayMetrics.scale,
              height: imgNaturalSize.height * displayMetrics.scale,
              cursor: activeTool === 'crop' ? 'crosshair' : 'crosshair',
            }}
          >
            {/* 1. 底图层 Canvas (纯静态渲染，零频繁重绘开销) */}
            <canvas
              ref={baseCanvasRef}
              width={imgNaturalSize.width}
              height={imgNaturalSize.height}
              className="absolute inset-0 w-full h-full block select-none pointer-events-none"
            />

            {/* 2. 交互暂态草稿层 Canvas (高速增量手绘，0ms 极速响应) */}
            <canvas
              ref={draftCanvasRef}
              width={imgNaturalSize.width}
              height={imgNaturalSize.height}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUpWithEvent}
              className="absolute inset-0 w-full h-full block select-none"
            />
          </div>
        )}
      </div>

      {/* 底部信息提示栏 */}
      <div className="h-8 px-6 bg-stone-900/95 border-t border-stone-800 flex items-center justify-between text-[11px] text-stone-400 shrink-0">
        <div className="flex items-center gap-4">
          <span>
            原始分辨率: <strong className="text-stone-300 font-mono">{imgNaturalSize.width} × {imgNaturalSize.height} px</strong>
          </span>
          {activeTool === 'crop' && cropBox && (
            <span>
              裁剪尺寸: <strong className="text-[#080F35] font-mono">{cropBox.width} × {cropBox.height} px</strong>
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-stone-400">
          <span>
            {activeTool === 'crop'
              ? '拖动选区或四角手柄调整范围，点击【确认裁剪】生效'
              : activeTool === 'brush'
              ? '鼠标左键自由手绘涂鸦 (0ms 极速响应，支持 Ctrl+Z 撤销)'
              : '鼠标左键拖拽绘制重点矩形框或指示箭头'}
          </span>
        </div>
      </div>
    </div>
  );

  // 使用 React Portal 挂载到 document.body 最顶层，彻底杜绝被侧边栏遮挡
  return createPortal(modalContent, document.body);
};
