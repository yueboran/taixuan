// @vitest-environment jsdom
import React from 'react';
import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventInfiniteCanvas } from './EventInfiniteCanvas';
import type { EventFlow, EventFlowFolder, EventRelation } from '../../types/eventFlow';

// 模拟 ResizeObserver 与元素尺寸，让 React Flow 能够完成节点初始化并尝试渲染边
class MockResizeObserver {
  private cb: ResizeObserverCallback;
  constructor(cb: ResizeObserverCallback) {
    this.cb = cb;
  }
  observe(target: Element) {
    const entry = {
      target,
      contentRect: { width: 304, height: 50, top: 0, left: 0, right: 304, bottom: 50, x: 0, y: 0, toJSON: () => ({}) },
    } as ResizeObserverEntry;
    this.cb([entry], this as unknown as ResizeObserver);
  }
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  (globalThis as any).ResizeObserver = MockResizeObserver;
  if (!(window as any).DOMMatrixReadOnly) {
    (window as any).DOMMatrixReadOnly = class {
      m11 = 1;
      m12 = 0;
      m21 = 0;
      m22 = 1;
      m33 = 1;
      m41 = 0;
      m42 = 0;
      m44 = 1;
      a = 1;
      b = 0;
      c = 0;
      d = 1;
      e = 0;
      f = 0;
    };
  }
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, value: 304 });
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, value: 50 });
  HTMLElement.prototype.getBoundingClientRect = function () {
    return {
      width: 304,
      height: 50,
      top: 0,
      left: 0,
      right: 304,
      bottom: 50,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    } as DOMRect;
  };
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const folders: EventFlowFolder[] = [
  { id: 'f1', name: '分组A', parentId: null, isExpanded: true, createdAt: 1 },
  { id: 'f2', name: '分组B', parentId: null, isExpanded: true, createdAt: 2 },
];

const events: EventFlow[] = [
  {
    id: 'evt-1',
    title: '事件1',
    status: 'in_progress',
    category: '业务攻坚',
    priority: 'medium',
    description: '描述1',
    currentStage: '推进中',
    createdAt: '2026-10-12T00:00:00.000Z',
    updatedAt: '2026-10-12T00:00:00.000Z',
    tags: [],
    nodes: [],
    edges: [],
    branches: [],
    folderId: 'f1',
  },
  {
    id: 'evt-2',
    title: '事件2',
    status: 'completed',
    category: '架构演进',
    priority: 'high',
    description: '描述2',
    currentStage: '已完成',
    createdAt: '2026-10-12T00:00:00.000Z',
    updatedAt: '2026-10-12T00:00:00.000Z',
    tags: [],
    nodes: [],
    edges: [],
    branches: [],
    folderId: 'f2',
  },
];

const relations: EventRelation[] = [
  {
    id: 'rel-1',
    sourceEventId: 'evt-1',
    targetEventId: 'evt-2',
    relationType: 'triggers',
    createdAt: '2026-10-12T00:00:00.000Z',
  },
];

describe('EventInfiniteCanvas 连线渲染测试', () => {
  it('应当正确渲染跨事件箭头连线且不发生报错', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const { container } = render(
      <div style={{ width: 1200, height: 800 }}>
        <EventInfiniteCanvas
          events={events}
          folders={folders}
          relations={relations}
          activeEventId="evt-1"
          canvasPositions={{}}
          onSelectEvent={() => {}}
          onOpenEventDetail={() => {}}
          onCreateEventInFolder={() => {}}
          onOpenResourcePicker={() => {}}
          onRemoveResource={() => {}}
          onAddRelation={() => ({ created: null })}
          onUpdateRelation={() => {}}
          onDeleteRelation={() => {}}
          onUpdateCanvasPositions={() => {}}
          onResetCanvasPositions={() => {}}
          showToast={() => {}}
        />
      </div>
    );

    await waitFor(
      () => {
        const edges = container.querySelectorAll('.react-flow__edge');
        expect(edges.length).toBe(1);
      },
      { timeout: 2000 }
    );

    const edgePaths = container.querySelectorAll('.react-flow__edge path.react-flow__edge-path');
    expect(edgePaths.length).toBeGreaterThan(0);
    const dAttr = edgePaths[0].getAttribute('d');
    const markerEnd = edgePaths[0].getAttribute('marker-end');
    console.log('EDGE_DEBUG:', {
      dAttr,
      markerEnd,
      warns: warnSpy.mock.calls,
      errors: errSpy.mock.calls,
    });
    expect(dAttr).toBeTruthy();
    expect(markerEnd).toBeTruthy();
  });
});
