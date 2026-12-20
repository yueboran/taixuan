/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 通用导出操作按钮组：一键导出为 PDF 与 导出为 MD
 */

import React, { useState } from 'react';
import { Download, Check } from 'lucide-react';
import { exportToMarkdown, exportToPdf, type ExportCardOptions } from '../../utils/exportHelpers';

interface ExportActionButtonsProps {
  options: ExportCardOptions;
  showToast?: (msg: string) => void;
  className?: string;
}

export const ExportActionButtons: React.FC<ExportActionButtonsProps> = ({
  options,
  showToast,
  className = '',
}) => {
  const [exportedType, setExportedType] = useState<'pdf' | 'md' | null>(null);

  const handleExportPdf = () => {
    exportToPdf(options);
    setExportedType('pdf');
    showToast?.('已调起 PDF 导出与打印窗口');
    setTimeout(() => setExportedType(null), 2000);
  };

  const handleExportMd = async () => {
    await exportToMarkdown(options);
    setExportedType('md');
    showToast?.(`已导出 Markdown 资源压缩包《${options.title || '文档'}.zip》`);
    setTimeout(() => setExportedType(null), 2000);
  };

  return (
    <div className={`flex items-center gap-2 ${className}`}>
      {/* 导出为 PDF */}
      <button
        type="button"
        onClick={handleExportPdf}
        className="px-2.5 py-1.5 rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 hover:text-[#080F35] hover:border-[#C9C5FF] transition-all shadow-2xs cursor-pointer flex items-center gap-1.5 text-xs font-semibold active:scale-[0.98]"
        title="导出为 PDF 文档"
      >
        {exportedType === 'pdf' ? (
          <Check size={13.5} className="text-[#080F35] stroke-[2.5]" />
        ) : (
          <Download size={13.5} className="text-[#080F35]/58 shrink-0" />
        )}
        <span>PDF</span>
      </button>

      {/* 导出为 MD */}
      <button
        type="button"
        onClick={handleExportMd}
        className="px-2.5 py-1.5 rounded-xl border border-[#C9C5FF] bg-white hover:bg-[#E8EFFF] text-[#080F35]/72 hover:text-[#080F35] hover:border-[#C9C5FF] transition-all shadow-2xs cursor-pointer flex items-center gap-1.5 text-xs font-semibold active:scale-[0.98]"
        title="导出为 Markdown (.md) 文件"
      >
        {exportedType === 'md' ? (
          <Check size={13.5} className="text-[#080F35] stroke-[2.5]" />
        ) : (
          <Download size={13.5} className="text-[#080F35]/58 shrink-0" />
        )}
        <span>MD</span>
      </button>
    </div>
  );
};
