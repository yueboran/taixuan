/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 附件解析与多模态模型校验工具
 * 支持常见 Word (.docx/.doc)、Excel (.xlsx/.xls)、PDF (.pdf)、TXT/MD/JSON/代码文件，以及图片格式的多模态能力校验与解析
 */

import * as XLSX from 'xlsx';
import * as mammoth from 'mammoth';

export interface ParsedAttachment {
  id: string;
  name: string;
  size: number;
  sizeStr: string;
  extension: string;
  text: string;
  isImage?: boolean;
  previewUrl?: string;
}

/**
 * 格式化文件字节大小
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * 判断当前大模型是否具备多模态能力 (Vision / Multimodal)
 */
export function isMultimodalModel(modelKeyOrName: string): boolean {
  if (!modelKeyOrName) return false;
  const lower = modelKeyOrName.toLowerCase();
  const visionKeywords = [
    'vision',
    'vl',
    'multimodal',
    'omni',
    'gpt-4o',
    'gpt-4-turbo',
    'claude-3-5',
    'claude-3-opus',
    'claude-3-sonnet',
    'claude-3-haiku',
    'gemini',
    'qwen-vl',
    'glm-4v',
    'internvl',
    'llava',
    'minicpm-v',
    'cogvlm',
  ];
  return visionKeywords.some((kw) => lower.includes(kw));
}

/**
 * 支持的文本与代码格式后缀
 */
const TEXT_EXTENSIONS = new Set([
  'txt', 'md', 'markdown', 'json', 'csv', 'log',
  'js', 'jsx', 'ts', 'tsx', 'py', 'java', 'c', 'cpp', 'h',
  'html', 'htm', 'css', 'scss', 'less', 'sql', 'yaml', 'yml', 'xml',
  'sh', 'bash', 'bat', 'cmd', 'ps1', 'env', 'ini', 'conf', 'toml'
]);

/**
 * 图片格式后缀
 */
const IMAGE_EXTENSIONS = new Set(['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg']);

/**
 * 解析上传的附件文件为纯文本内容或多模态数据
 */
export async function parseAttachmentFile(
  file: File,
  currentModelLabel: string
): Promise<ParsedAttachment> {
  const fileName = file.name;
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const sizeStr = formatFileSize(file.size);
  const id = `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  // 1. 图片格式处理：校验模型是否支持多模态
  if (IMAGE_EXTENSIONS.has(ext) || file.type.startsWith('image/')) {
    if (!isMultimodalModel(currentModelLabel)) {
      throw new Error(
        `当前选择的模型【${currentModelLabel}】为纯文本模型，不具备多模态识图功能，无法上传图片。请切换至支持多模态视觉的模型（如 Claude 3.5 Sonnet、GPT-4o、Gemini 等）后再试。`
      );
    }

    // 支持多模态模型时读取为 Data URL
    const previewUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => reject(new Error('图片文件读取失败'));
      reader.readAsDataURL(file);
    });

    return {
      id,
      name: fileName,
      size: file.size,
      sizeStr,
      extension: ext,
      text: `[图片附件: ${fileName} (${sizeStr})]`,
      isImage: true,
      previewUrl,
    };
  }

  // 2. 纯文本及代码文件处理
  if (TEXT_EXTENSIONS.has(ext) || file.type.startsWith('text/')) {
    const rawText = await file.text();
    return {
      id,
      name: fileName,
      size: file.size,
      sizeStr,
      extension: ext,
      text: rawText,
    };
  }

  // 3. Word 文档处理 (.docx / .doc)
  if (ext === 'docx') {
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    const text = result.value.trim() || '（Word文档内容为空）';
    return {
      id,
      name: fileName,
      size: file.size,
      sizeStr,
      extension: ext,
      text,
    };
  }

  if (ext === 'doc') {
    // .doc 旧格式给出提示
    throw new Error('旧版 .doc 格式暂不支持直接解析，请另存为 .docx 或 .txt 格式后上传。');
  }

  // 4. Excel 表格处理 (.xlsx / .xls)
  if (ext === 'xlsx' || ext === 'xls') {
    const arrayBuffer = await file.arrayBuffer();
    const workbook = XLSX.read(arrayBuffer, { type: 'array' });
    const sheetTexts: string[] = [];

    workbook.SheetNames.forEach((sheetName) => {
      const worksheet = workbook.Sheets[sheetName];
      if (worksheet) {
        const csv = XLSX.utils.sheet_to_csv(worksheet);
        if (csv.trim()) {
          sheetTexts.push(`### 工作表: ${sheetName}\n\`\`\`csv\n${csv.trim()}\n\`\`\``);
        }
      }
    });

    const text = sheetTexts.length > 0 ? sheetTexts.join('\n\n') : '（Excel表格内容为空）';
    return {
      id,
      name: fileName,
      size: file.size,
      sizeStr,
      extension: ext,
      text,
    };
  }

  // 5. PDF 文档处理 (.pdf)
  if (ext === 'pdf') {
    try {
      // 动态导入 pdfjs-dist 避免环境差异
      const pdfjs = await import('pdfjs-dist');
      // 配置本地或内置 worker
      if (!pdfjs.GlobalWorkerOptions.workerSrc) {
        pdfjs.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.min.mjs`;
      }

      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
      const pdfDoc = await loadingTask.promise;
      const pageTexts: string[] = [];

      for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
        const page = await pdfDoc.getPage(pageNum);
        const textContent = await page.getTextContent();
        const pageItems = textContent.items
          .map((item: any) => ('str' in item ? item.str : ''))
          .join(' ');
        if (pageItems.trim()) {
          pageTexts.push(`--- 第 ${pageNum} 页 ---\n${pageItems.trim()}`);
        }
      }

      const text = pageTexts.length > 0 ? pageTexts.join('\n\n') : '（PDF文件未能提取到可读文本）';
      return {
        id,
        name: fileName,
        size: file.size,
        sizeStr,
        extension: ext,
        text,
      };
    } catch (err: any) {
      throw new Error(`PDF 解析失败: ${err.message || '未知错误'}`);
    }
  }

  // 6. 其他未知格式尝试以文本方式读取兜底
  try {
    const fallbackText = await file.text();
    if (fallbackText && !fallbackText.includes('\u0000')) {
      return {
        id,
        name: fileName,
        size: file.size,
        sizeStr,
        extension: ext,
        text: fallbackText,
      };
    }
  } catch {
    // 忽略
  }

  throw new Error(`暂不支持解析 .${ext} 格式文件，支持格式包括 Word (.docx)、Excel (.xlsx/.xls)、PDF (.pdf)、纯文本及代码文件。`);
}
