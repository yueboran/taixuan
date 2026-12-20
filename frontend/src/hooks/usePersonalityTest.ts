/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 性格与心理测评状态管理 Hook (支持多测验聚合、独立 Frame 答题与转发)
 */

import { useState, useCallback, useMemo, useEffect } from 'react';
import {
  TEST_CATALOG,
  getTestQuestions,
  computeUnifiedResult,
  type TestMeta,
  type UnifiedResultProfile,
  type UnifiedQuestion,
} from '../types/personality';

const STORAGE_PREFIX = 'hk_personality_test_result_';
const STORAGE_FAVORITES_KEY = 'hk_personality_favorites_v1';

export function usePersonalityTest(initialTestId?: string | null) {
  // 当前处于大厅还是在具体某个测试中
  const [activeTestId, setActiveTestId] = useState<string | null>(initialTestId || null);

  // 收藏的测试 ID 列表
  const [favorites, setFavorites] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_FAVORITES_KEY);
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.error('Failed to parse favorites:', e);
    }
    return ['mbti', 'disc'];
  });

  // 当前测试答题进度与答案
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [testCompleted, setTestCompleted] = useState<boolean>(false);
  const [savedResult, setSavedResult] = useState<UnifiedResultProfile | null>(null);

  // 获取当前测试元数据
  const currentTestMeta = useMemo<TestMeta | null>(() => {
    if (!activeTestId) return null;
    return TEST_CATALOG.find((t) => t.id === activeTestId) || TEST_CATALOG[0];
  }, [activeTestId]);

  // 获取当前测试题库
  const questions = useMemo<UnifiedQuestion[]>(() => {
    if (!activeTestId) return [];
    return getTestQuestions(activeTestId);
  }, [activeTestId]);

  const totalQuestions = questions.length;
  const currentQuestion = questions[currentStep] || null;

  // 当切换测试时，恢复历史结果或重置答题状态
  useEffect(() => {
    if (activeTestId) {
      setCurrentStep(0);
      setAnswers({});
      try {
        const stored = localStorage.getItem(`${STORAGE_PREFIX}${activeTestId}`);
        if (stored) {
          const parsed = JSON.parse(stored);
          setSavedResult(parsed);
          setTestCompleted(true);
        } else {
          setSavedResult(null);
          setTestCompleted(false);
        }
      } catch (e) {
        console.error('Failed to parse test result:', e);
        setSavedResult(null);
        setTestCompleted(false);
      }
    }
  }, [activeTestId]);

  // 选择选项
  const selectOption = useCallback(
    (questionId: number, value: any) => {
      setAnswers((prev) => ({ ...prev, [questionId]: value }));
      if (currentStep < totalQuestions - 1) {
        setCurrentStep((prev) => prev + 1);
      } else {
        // 最后一题作答完毕
        setTestCompleted(true);
      }
    },
    [currentStep, totalQuestions]
  );

  // 上一题
  const prevQuestion = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  }, [currentStep]);

  // 计算当前测试的得分报告
  const computedResult = useMemo(() => {
    if (!activeTestId || Object.keys(answers).length === 0) {
      return savedResult;
    }
    return computeUnifiedResult(activeTestId, answers);
  }, [activeTestId, answers, savedResult]);

  // 答题完成保存
  useEffect(() => {
    if (testCompleted && activeTestId && computedResult) {
      try {
        localStorage.setItem(`${STORAGE_PREFIX}${activeTestId}`, JSON.stringify(computedResult));
        setSavedResult(computedResult);
      } catch (e) {
        console.error('Failed to save test result:', e);
      }
    }
  }, [testCompleted, activeTestId, computedResult]);

  // 重新测试当前测验
  const restartTest = useCallback(() => {
    setAnswers({});
    setCurrentStep(0);
    setTestCompleted(false);
  }, []);

  // 切换测试
  const selectTest = useCallback((testId: string) => {
    setActiveTestId(testId);
  }, []);

  // 返回大厅
  const exitToCatalog = useCallback(() => {
    setActiveTestId(null);
    setAnswers({});
    setCurrentStep(0);
  }, []);

  // 切换收藏状态
  const toggleFavorite = useCallback((testId: string) => {
    setFavorites((prev) => {
      const next = prev.includes(testId) ? prev.filter((id) => id !== testId) : [...prev, testId];
      try {
        localStorage.setItem(STORAGE_FAVORITES_KEY, JSON.stringify(next));
      } catch (e) {
        console.error('Failed to save favorites:', e);
      }
      return next;
    });
  }, []);

  return {
    activeTestId,
    currentTestMeta,
    questions,
    totalQuestions,
    currentQuestion,
    currentStep,
    answers,
    testCompleted,
    activeProfile: computedResult || savedResult,
    favorites,
    isFavorite: (testId: string) => favorites.includes(testId),
    selectTest,
    exitToCatalog,
    selectOption,
    prevQuestion,
    restartTest,
    toggleFavorite,
  };
}
