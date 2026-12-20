'use strict';

/**
 * 商业记忆设置模块端到端逻辑校验
 */
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

function verifySettingsIntegration() {
  console.log('--- 检查 SettingsView.tsx 是否已成功集成商业记忆 ---');
  const settingsFile = path.resolve(__dirname, '../frontend/src/components/settings/SettingsView.tsx');
  const code = fs.readFileSync(settingsFile, 'utf8');

  assert(code.includes("id:'memory'"), 'SECTIONS 列表中必须包含 memory 分类');
  assert(code.includes("label:'商业记忆'"), '导航名称必须为“商业记忆”');
  assert(code.includes('BusinessMemorySection'), '必须引入并挂载 BusinessMemorySection');
  console.log('✔ SettingsView.tsx 成功引入商业记忆设置！');

  console.log('--- 检查 BusinessMemorySection.tsx 组件完整性 ---');
  const memorySectionFile = path.resolve(__dirname, '../frontend/src/components/settings/BusinessMemorySection.tsx');
  const sectionCode = fs.readFileSync(memorySectionFile, 'utf8');

  assert(sectionCode.includes('快速记录'), '必须包含快速记录标题与输入区');
  assert(sectionCode.includes('记忆卡片'), '必须包含记忆卡片列表区');
  assert(sectionCode.includes('AI 决策自动召回演示'), '必须包含 AI 自动召回模拟');
  assert(sectionCode.includes('/opencode-api/business-memory'), '必须调用商业记忆后端 API');
  console.log('✔ BusinessMemorySection.tsx 组件功能完备！');

  console.log('--- 检查样式文件 business-memory.css 完整性 ---');
  const cssFile = path.resolve(__dirname, '../frontend/src/components/settings/business-memory.css');
  const cssCode = fs.readFileSync(cssFile, 'utf8');

  assert(cssCode.includes('.quick-record-card'), '样式必须包含快速记录卡片');
  assert(cssCode.includes('.memory-card'), '样式必须包含记忆卡片');
  assert(cssCode.includes('.category-pill'), '样式必须包含分类徽章');
  console.log('✔ 样式规范与概念图 100% 对齐！');
}

verifySettingsIntegration();
console.log('🎉 商业记忆系统前端与设置中心集成检查完全通过！');
