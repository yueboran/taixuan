// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import {
  extractMixedBlocksWithTables,
  detectTableRowCells,
} from './cardBlock';

describe('大段文字与表格混合智能识别与提取引擎', () => {
  it('正确检测单行表格特征（TSV制表符、Markdown、规整多空格）', () => {
    // 制表符
    expect(detectTableRowCells('层级\t产业环节\t核心内容')).toEqual(['层级', '产业环节', '核心内容']);
    // Markdown
    expect(detectTableRowCells('| 层级 | 产业环节 | 核心内容 |')).toEqual(['层级', '产业环节', '核心内容']);
    // Markdown 分隔线带对齐信息
    expect(detectTableRowCells('|---|:---:|---:|')).toEqual(['__MARKDOWN_DIVIDER__', '---', ':---:', '---:']);
    // 连续多空格
    expect(detectTableRowCells('第一层    半导体    制造')).toEqual(['第一层', '半导体', '制造']);
    // 普通文本（不构成表格行）
    expect(detectTableRowCells('从产业链角度，AI 服务器可以划分为六个层次。')).toBeNull();
  });

  it('成功从用户真实大段文本中提取标题前言、7行3列表格和后续总结段落', () => {
    const rawUserText = `1.2 AI 服务器产业的六层结构

从产业链角度，AI 服务器可以划分为六个层次。

层级	产业环节	核心内容

第六层	AI 应用与行业场景	知识库问答、智能体、视觉识别、模型训练、科学计算

第五层	AI 软件与服务平台	模型推理、模型微调、算力调度、MLOps、AI 开发平台

第四层	算力集群与数据中心	GPU/NPU 集群、高速网络、分布式存储、液冷、供配电

第三层	AI 服务器整机	主板、CPU、GPU/NPU、内存、SSD、网卡、电源、散热系统

第二层	关键芯片和核心部件	AI 加速芯片、CPU、HBM、NIC/DPU、PCB、电源模块

第一层	半导体与基础制造	芯片设计、晶圆制造、先进封装、存储制造、材料和设备



产业链中的上下游关系并不意味着每家企业只参与一个环节。一些芯片厂商同时提供计算平台、网络设备和系统解决方案；部分整机厂商也会向上参与硬件设计，向下提供模型部署、算力管理和行业 AI 平台。



因此，分析 AI 服务器市场时，需要区分芯片厂商、整机厂商、系统集成商、云服务商和软件平台厂商，避免将不同产业层级的企业直接进行排名。`;

    const blocks = extractMixedBlocksWithTables(rawUserText);

    // 检查是否提取到了表格
    const tableBlock = blocks.find((b) => b.type === 'table');
    expect(tableBlock).toBeDefined();
    expect(tableBlock?.tableData?.hasHeader).toBe(true);

    const rows = tableBlock?.tableData?.rows || [];
    expect(rows.length).toBe(7);
    expect(rows[0]).toEqual(['层级', '产业环节', '核心内容']);
    expect(rows[1]).toEqual(['第六层', 'AI 应用与行业场景', '知识库问答、智能体、视觉识别、模型训练、科学计算']);
    expect(rows[6]).toEqual(['第一层', '半导体与基础制造', '芯片设计、晶圆制造、先进封装、存储制造、材料和设备']);

    // 检查段落文本完整性
    const allParagraphsText = blocks
      .filter((b) => b.type === 'paragraph')
      .map((b) => b.text)
      .join('\n\n');
    expect(allParagraphsText).toContain('1.2 AI 服务器产业的六层结构');
    expect(allParagraphsText).toContain('从产业链角度，AI 服务器可以划分为六个层次。');
    expect(allParagraphsText).toContain('产业链中的上下游关系并不意味着每家企业只参与一个环节');
    expect(allParagraphsText).toContain('避免将不同产业层级的企业直接进行排名');

    // 检查表格前后顺序：表格出现在前置段落之后，后置段落之前
    const tableIndex = blocks.findIndex((b) => b.type === 'table');
    expect(tableIndex).toBeGreaterThan(0);
    expect(tableIndex).toBeLessThan(blocks.length - 1);
  });

  it('Markdown 格式混合大文本也能准确提取表格与正文', () => {
    const mdText = `
### 市场分析

以下是核心竞品对比：

| 厂商 | 市场份额 | 优势 |
| :--- | :---: | ---: |
| 厂商A | 45% | 生态完善 |
| 厂商B | 30% | 成本领先 |

总结：建议优先关注厂商A。
    `.trim();

    const blocks = extractMixedBlocksWithTables(mdText);
    expect(blocks.length).toBe(4);
    expect(blocks[0].type).toBe('paragraph');
    expect(blocks[0].text).toContain('### 市场分析');
    expect(blocks[1].type).toBe('paragraph');
    expect(blocks[1].text).toContain('以下是核心竞品对比：');

    expect(blocks[2].type).toBe('table');
    expect(blocks[2].tableData?.rows).toEqual([
      ['厂商', '市场份额', '优势'],
      ['厂商A', '45%', '生态完善'],
      ['厂商B', '30%', '成本领先'],
    ]);

    expect(blocks[3].type).toBe('paragraph');
    expect(blocks[3].text).toContain('总结：建议优先关注厂商A。');
  });

  it('纯文本没有表格时不误识别', () => {
    const plain = '这是一段普通的文本内容。\n第二行依然是普通的文本内容，没有任何制表符。';
    const blocks = extractMixedBlocksWithTables(plain);
    expect(blocks.length).toBe(1);
    expect(blocks[0].type).toBe('paragraph');
    expect(blocks[0].text).toBe(plain);
  });
});
