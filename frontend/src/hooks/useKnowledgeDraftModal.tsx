/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 快捷呼出藏知草稿箱弹窗 Hook (useKnowledgeDraftModal)
 * 提供声明式与极简命令式结合的草稿箱唤起能力
 */

import React, { useState, useCallback, useMemo } from 'react';
import { KnowledgeDraftModal } from '../components/knowledgeDraft/KnowledgeDraftModal';
import type { KnowledgeDraftModalProps } from '../types/knowledgeDraft';

export interface UseKnowledgeDraftModalOptions
  extends Partial<Omit<KnowledgeDraftModalProps, 'isOpen' | 'onClose'>> {
  defaultOpen?: boolean;
}

export function useKnowledgeDraftModal(options: UseKnowledgeDraftModalOptions = {}) {
  const [isOpen, setIsOpen] = useState<boolean>(options.defaultOpen || false);
  const [dynamicOptions, setDynamicOptions] = useState<Partial<KnowledgeDraftModalProps>>({});

  // 唤起草稿箱弹窗（支持临时动态传入定制选项，例如 initialDraft 或 defaultKbId）
  const openDraft = useCallback((extraProps?: Partial<KnowledgeDraftModalProps>) => {
    if (extraProps) {
      setDynamicOptions(extraProps);
    }
    setIsOpen(true);
  }, []);

  // 关闭草稿箱弹窗
  const closeDraft = useCallback(() => {
    setIsOpen(false);
  }, []);

  // 切换弹窗显隐
  const toggleDraft = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  // 合并属性
  const mergedProps = useMemo(() => {
    return {
      ...options,
      ...dynamicOptions,
      isOpen,
      onClose: closeDraft,
    } as KnowledgeDraftModalProps;
  }, [options, dynamicOptions, isOpen, closeDraft]);

  // 预渲染的 Modal 组件
  const KnowledgeDraftModalComponent = useMemo(() => {
    if (!isOpen) return null;
    return <KnowledgeDraftModal {...mergedProps} />;
  }, [isOpen, mergedProps]);

  return {
    isOpen,
    openDraft,
    closeDraft,
    toggleDraft,
    KnowledgeDraftModalComponent,
  };
}
