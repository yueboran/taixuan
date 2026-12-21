/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 快捷呼出画布白板弹窗 Hook (useCanvasModal)
 * 提供声明式与极简命令式结合的画布唤起能力
 */

import React, { useState, useCallback, useMemo } from 'react';
import { CanvasToolModal } from '../components/canvas/CanvasToolModal';
import type { CanvasModalProps, CanvasState } from '../types/canvas';

export interface UseCanvasModalOptions extends Partial<Omit<CanvasModalProps, 'isOpen' | 'onClose'>> {
  defaultOpen?: boolean;
}

export function useCanvasModal(options: UseCanvasModalOptions = {}) {
  const [isOpen, setIsOpen] = useState<boolean>(options.defaultOpen || false);
  const [dynamicOptions, setDynamicOptions] = useState<Partial<CanvasModalProps>>({});

  // 唤起白板弹窗（支持临时动态传入定制选项）
  const openCanvas = useCallback((extraProps?: Partial<CanvasModalProps>) => {
    if (extraProps) {
      setDynamicOptions(extraProps);
    }
    setIsOpen(true);
  }, []);

  // 关闭白板弹窗
  const closeCanvas = useCallback(() => {
    setIsOpen(false);
  }, []);

  // 合并后的属性
  const mergedProps = useMemo(() => {
    return {
      ...options,
      ...dynamicOptions,
      isOpen,
      onClose: closeCanvas,
    } as CanvasModalProps;
  }, [options, dynamicOptions, isOpen, closeCanvas]);

  // 预渲染的 Modal 组件
  const CanvasModalComponent = useMemo(() => {
    if (!isOpen) return null;
    return <CanvasToolModal {...mergedProps} />;
  }, [isOpen, mergedProps]);

  return {
    isOpen,
    openCanvas,
    closeCanvas,
    CanvasModalComponent,
  };
}
