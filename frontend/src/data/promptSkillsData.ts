/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 提示词与 Skill 技能库核心数据模型与内置资产
 */

export interface PromptItem {
  id: string;
  title: string;
  category: '工作复盘' | '事件推进' | '知识加工' | '代码架构' | '商业洞察' | '自定义';
  role: string;
  description: string;
  promptTemplate: string;
  tags: string[];
  isBuiltIn?: boolean;
  usageCount?: number;
  // 自定义游戏卡牌封面插画（支持图片URL或Base64）
  customImage?: string;
}

export interface SkillItem {
  id: string;
  name: string;
  identifier: string;
  category: '界面交互' | '自动化' | '设计创意' | '工程规范' | '数据智能';
  description: string;
  triggerCondition: string;
  tools: string[];
  version: string;
  source: '内置核心技能' | '系统配置技能' | '扩展插件';
  parameters?: string[];
  exampleInstruction: string;
}

// 系统提示词资产库（支持用户自定义创建与沉淀，已移除所有硬编码 mock 假数据）
export const DEFAULT_PROMPTS: PromptItem[] = [];

// 系统核心技能库（支持真实系统扩展装载，已移除硬编码 mock 假数据）
export const DEFAULT_SKILLS: SkillItem[] = [];

// 大模型可调用的独立工具模型 (支持在线二次开发)
export interface ToolItem {
  id: string;
  name: string;
  identifier: string; // 函数调用名称，供 LLM Function Calling 识别
  category: '数据处理' | '网络检索' | '脚本运算' | '结构校验' | '图表生成';
  language: 'python' | 'typescript' | 'javascript';
  description: string; // 工具的 docstring 提示词，决定大模型如何理解和选择该工具
  parametersSchema: string; // JSON Schema 规范参数
  sourceCode: string; // 可二次开发的真实代码实现
  author: string;
  version: string;
  isCustom?: boolean;
  updatedAt?: string;
}

// 独立工具集（支持用户自主二次开发与调试扩展，已移除硬编码 mock 假数据）
export const DEFAULT_TOOLS: ToolItem[] = [];


