// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { TableBlockComponent } from './TableBlockComponent';
import { CardBlockEditor } from './CardBlockEditor';
import {
  parseUniversalTable,
  tableToMarkdown,
  tableToTsv,
  tableToCsv,
  tableToJsonObjects,
  tableToJsonMatrix,
  tableToHtml,
  tableToAscii,
  detectSmartSplitForTable,
  transposeTableData,
  stringifyTableContent,
} from '../../types/cardBlock';

afterEach(() => {
  cleanup();
});

describe('全格式表格智能解析与序列化引擎 (cardBlock table engine)', () => {
  it('段落编辑模式提供字体选择、首行缩进和自动编号入口', async () => {
    render(<CardBlockEditor card={{
      id: 'format-card', title: '排版测试',
      blocks: [{ id: 'format-p', type: 'paragraph', content: '<p>需要排版的正文</p>' }],
    }} onUpdateCard={vi.fn()} />);
    fireEvent.click(screen.getByText('需要排版的正文'));
    expect(await screen.findByLabelText('正文字体')).toBeDefined();
    expect(screen.getByRole('button', { name: '首行缩进' }).getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByRole('button', { name: '编号' }).getAttribute('aria-pressed')).toBe('false');
  });

  it('1. 正确解析与导出 Markdown 表格（忽略分隔线并识别对齐）', () => {
    const md = `
| 角色层级 | 色彩名称 | HEX 代码 |
| :--- | :---: | ---: |
| 主基底色 | 极夜玄墨 | #080F35 |
| 点睛主色 | 灵动天青 | #0131CD |
    `.trim();

    const res = parseUniversalTable(md);
    expect(res.detectedFormat).toBe('markdown');
    expect(res.data.rows).toEqual([
      ['角色层级', '色彩名称', 'HEX 代码'],
      ['主基底色', '极夜玄墨', '#080F35'],
      ['点睛主色', '灵动天青', '#0131CD'],
    ]);
    expect(res.data.colAligns).toEqual(['left', 'center', 'right']);

    const exportedMd = tableToMarkdown(res.data);
    expect(exportedMd).toContain('| 角色层级 | 色彩名称 | HEX 代码 |');
    expect(exportedMd).toContain('| --- | :---: | ---: |');
  });

  it('2. 正确解析与导出 JSON 对象数组与二维矩阵', () => {
    const jsonObjects = JSON.stringify([
      { 角色层级: '主基底色', 色彩名称: '极夜玄墨', HEX: '#080F35' },
      { 角色层级: '点睛主色', 色彩名称: '灵动天青', HEX: '#0131CD' },
    ]);

    const resObj = parseUniversalTable(jsonObjects);
    expect(resObj.detectedFormat).toBe('json-objects');
    expect(resObj.data.rows).toEqual([
      ['角色层级', '色彩名称', 'HEX'],
      ['主基底色', '极夜玄墨', '#080F35'],
      ['点睛主色', '灵动天青', '#0131CD'],
    ]);

    // 导出回 JSON 对象数组与二维矩阵
    const reExportedObj = JSON.parse(tableToJsonObjects(resObj.data));
    expect(reExportedObj).toEqual([
      { 角色层级: '主基底色', 色彩名称: '极夜玄墨', HEX: '#080F35' },
      { 角色层级: '点睛主色', 色彩名称: '灵动天青', HEX: '#0131CD' },
    ]);

    const reExportedMatrix = JSON.parse(tableToJsonMatrix(resObj.data));
    expect(reExportedMatrix.length).toBe(3);
    expect(reExportedMatrix[0]).toEqual(['角色层级', '色彩名称', 'HEX']);
  });

  it('3. 正确解析与导出 Excel/TSV 和 RFC 4180 CSV（含带逗号引号字段）', () => {
    const csvText = [
      '角色层级,色彩名称,HEX 代码,"RGB (0-255)"',
      '主基底色,极夜玄墨,#080F35,"15, 23, 42"',
      '点睛主色,灵动天青,#0131CD,"2, 132, 199"',
    ].join('\n');

    const resCsv = parseUniversalTable(csvText);
    expect(resCsv.detectedFormat).toBe('csv');
    expect(resCsv.data.rows).toEqual([
      ['角色层级', '色彩名称', 'HEX 代码', 'RGB (0-255)'],
      ['主基底色', '极夜玄墨', '#080F35', '15, 23, 42'],
      ['点睛主色', '灵动天青', '#0131CD', '2, 132, 199'],
    ]);

    const exportedCsv = tableToCsv(resCsv.data);
    expect(exportedCsv).toContain('"15, 23, 42"');

    const exportedTsv = tableToTsv(resCsv.data);
    expect(exportedTsv).toContain('主基底色\t极夜玄墨\t#080F35\t15, 23, 42');
  });

  it('4. 正确解析 HTML <table> 网页/富文本表格与 LaTeX 表格', () => {
    const html = `
      <table>
        <thead><tr><th>角色层级</th><th>色彩名称</th><th>HEX 代码</th></tr></thead>
        <tbody>
          <tr><td>主基底色</td><td>极夜玄墨</td><td>#080F35</td></tr>
          <tr><td>点睛主色</td><td>灵动天青</td><td>#0131CD</td></tr>
        </tbody>
      </table>
    `;
    const resHtml = parseUniversalTable('', html);
    expect(resHtml.detectedFormat).toBe('html');
    expect(resHtml.data.rows).toEqual([
      ['角色层级', '色彩名称', 'HEX 代码'],
      ['主基底色', '极夜玄墨', '#080F35'],
      ['点睛主色', '灵动天青', '#0131CD'],
    ]);
    expect(tableToHtml(resHtml.data)).toContain('<table');

    const latex = `
      \\begin{tabular}{lll}
      \\toprule
      角色层级 & 色彩名称 & HEX \\\\
      \\midrule
      主基底色 & 极夜玄墨 & #080F35 \\\\
      \\bottomrule
      \\end{tabular}
    `;
    const resLatex = parseUniversalTable(latex);
    expect(resLatex.detectedFormat).toBe('latex');
    expect(resLatex.data.rows).toEqual([
      ['角色层级', '色彩名称', 'HEX'],
      ['主基底色', '极夜玄墨', '#080F35'],
    ]);
  });

  it('5. 精准复现并解决用户截图场景：多空格对齐 + 横线分隔的色彩规范表自动拆分为 7 列并剔除分隔线', () => {
    const spaceTable = [
      '角色层级    色彩名称    HEX 代码    RGB (0-255)    HSL (色相/饱和/明度)    CMYK (印刷四色)    视觉载体',
      '------------------------------------------------------------------------------------------------------',
      '主基底色    极夜玄墨    #080F35     15, 23, 42     222°, 47%, 11%         C:64 M:45 Y:0 K:84  “太/玄”字样',
      '点睛主色    灵动天青    #0131CD     2, 132, 199    200°, 98%, 39%         C:99 M:34 Y:0 K:22  “太”字主笔',
      '晶芒高光    天青晶芒    #C9C5FF     56, 189, 248   199°, 95%, 60%         C:77 M:24 Y:0 K:3   徽标核心',
    ].join('\n');

    const res = parseUniversalTable(spaceTable);
    expect(res.detectedFormat).toBe('space-aligned');
    // 第2行分隔线被自动剔除，因此共 4 行 × 7 列
    expect(res.data.rows.length).toBe(4);
    expect(res.data.rows[0].length).toBe(7);
    expect(res.data.rows[1]).toEqual([
      '主基底色',
      '极夜玄墨',
      '#080F35',
      '15, 23, 42',
      '222°, 47%, 11%',
      'C:64 M:45 Y:0 K:84',
      '“太/玄”字样',
    ]);

    const asciiOut = tableToAscii(res.data);
    expect(asciiOut).toContain('----');
  });

  it('6. 支持行列转置 (transposeTableData)', () => {
    const data = {
      rows: [
        ['A1', 'B1', 'C1'],
        ['A2', 'B2', 'C2'],
      ],
      hasHeader: true,
    };
    const transposed = transposeTableData(data);
    expect(transposed.rows).toEqual([
      ['A1', 'A2'],
      ['B1', 'B2'],
      ['C1', 'C2'],
    ]);
  });
});

describe('TableBlockComponent 组件交互与一键智能分列测试', () => {
  it('当表格处于 10 行 × 1 列未拆列状态时，自动展示「一键智能分列」提示并支持点击修复为多列', () => {
    const unsplitRows = [
      ['角色层级    色彩名称    HEX 代码    RGB (0-255)'],
      ['---------------------------------------------------'],
      ['主基底色    极夜玄墨    #080F35     15, 23, 42'],
      ['点睛主色    灵动天青    #0131CD     2, 132, 199'],
    ];
    const onUpdateContent = vi.fn();

    render(
      <TableBlockComponent
        content={stringifyTableContent({ rows: unsplitRows, hasHeader: true })}
        isEditing={true}
        onUpdateContent={onUpdateContent}
      />
    );

    // 验证智能检测提示横幅出现
    const splitBtn = screen.getByRole('button', { name: /一键智能分列/ });
    expect(splitBtn).toBeDefined();

    // 点击「一键智能分列」
    fireEvent.click(splitBtn);
    expect(onUpdateContent).toHaveBeenCalledTimes(1);

    const updatedJson = JSON.parse(onUpdateContent.mock.calls[0][0]);
    expect(updatedJson.rows.length).toBe(3); // 剔除了 ----- 分隔行
    expect(updatedJson.rows[0]).toEqual(['角色层级', '色彩名称', 'HEX 代码', 'RGB (0-255)']);
    expect(updatedJson.rows[1]).toEqual(['主基底色', '极夜玄墨', '#080F35', '15, 23, 42']);
  });

  it('在单元格内直接粘贴 JSON 或 Markdown 表格时自动扩展填充整表', () => {
    const onUpdateContent = vi.fn();
    render(
      <TableBlockComponent
        content=""
        isEditing={true}
        onUpdateContent={onUpdateContent}
      />
    );

    const firstCellInput = screen.getByPlaceholderText('表头 1');
    const jsonPayload = JSON.stringify([
      { 名称: '太玄', 色号: '#080F35' },
      { 名称: '万象归枢', 色号: '#0131CD' },
    ]);

    fireEvent.paste(firstCellInput, {
      clipboardData: {
        getData: (type: string) => (type === 'text/plain' || type === 'text' ? jsonPayload : ''),
      },
    });

    expect(onUpdateContent).toHaveBeenCalledTimes(1);
    const updated = JSON.parse(onUpdateContent.mock.calls[0][0]);
    expect(updated.rows).toEqual([
      ['名称', '色号'],
      ['太玄', '#080F35'],
      ['万象归枢', '#0131CD'],
    ]);
  });

  it('CardBlockEditor 中默认不开启块级 draggable 以保证自由拖动划选文字，仅按住六点手柄时才开启', () => {
    render(
      <CardBlockEditor
        card={{
          id: 'test-card-1',
          title: '测试卡片',
          blocks: [
            { id: 'b-heading-1', type: 'heading', content: '二级标题', meta: { level: 2 } },
          ],
        }}
      />
    );

    // 点击卡片进入就地编辑模式
    fireEvent.click(screen.getByText('二级标题'));

    const headingInput = screen.getByDisplayValue('二级标题');
    const blockWrapper = headingInput.closest('.group\\/block') as HTMLElement;
    expect(blockWrapper).toBeDefined();

    // 默认状态下 draggable 必须为 false，确保用户在输入框内拖动鼠标选取文字不会触发块拖拽残影
    expect(blockWrapper.getAttribute('draggable')).toBe('false');

    // 当按住左侧六点抓手时，draggable 激活为 true
    const gripHandle = screen.getByTitle('按住此六点手柄拖拽以重新排序此块');
    fireEvent.mouseDown(gripHandle);
    expect(blockWrapper.getAttribute('draggable')).toBe('true');

    // 松开鼠标后立即恢复为 false
    fireEvent.mouseUp(gripHandle);
    expect(blockWrapper.getAttribute('draggable')).toBe('false');
  });
});
