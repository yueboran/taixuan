import React, { useState } from 'react';
import {
  ArrowRight, Download, CheckCircle2, Sliders,
  RefreshCw, FileOutput, ShieldCheck, Sparkles, X
} from 'lucide-react';

interface FormatConverterModalProps {
  isOpen: boolean;
  onClose: () => void;
  showToast: (msg: string) => void;
}

export const FormatConverterModal: React.FC<FormatConverterModalProps> = ({
  isOpen,
  onClose,
  showToast,
}) => {
  const [sourceFormat, setSourceFormat] = useState('OBJ');
  const [targetFormat, setTargetFormat] = useState('GLTF / GLB');

  // 高级转换选项
  const [options, setOptions] = useState({
    includeAnimations: true,
    includeBones: true,
    enableDracoCompression: true,
    correctCoordinateSystem: true,
    packPbrTextures: true,
  });

  const [converting, setConverting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isCompleted, setIsCompleted] = useState(false);

  if (!isOpen) return null;

  const handleStartConvert = () => {
    setConverting(true);
    setProgress(15);
    setIsCompleted(false);

    const steps = [
      { delay: 400, p: 40 },
      { delay: 800, p: 70 },
      { delay: 1200, p: 90 },
      { delay: 1600, p: 100 },
    ];

    steps.forEach((step, idx) => {
      setTimeout(() => {
        setProgress(step.p);
        if (idx === steps.length - 1) {
          setConverting(false);
          setIsCompleted(true);
          showToast(`🎉 成功将 ${sourceFormat} 转换为 ${targetFormat}！`);
        }
      }, step.delay);
    });
  };

  const handleDownload = () => {
    // 触发轻量模拟文件下载
    const ext = targetFormat.includes('GLTF')
      ? 'glb'
      : targetFormat.includes('STL')
      ? 'stl'
      : targetFormat.includes('OBJ')
      ? 'obj'
      : 'bin';
    const blob = new Blob(['StarMap 3D Optimized Model Binary Payload'], {
      type: 'application/octet-stream',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `starmap_converted_model.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已开始下载转换后的 3D 资产包');
  };

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(8, 15, 53, 0.65)',
        backdropFilter: 'blur(6px)',
        zIndex: 200,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 520,
          background: '#ffffff',
          borderRadius: 16,
          boxShadow: '0 20px 40px rgba(8, 15, 53, 0.25)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 标题栏 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1px solid #E8EFFF',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <FileOutput size={18} color="#0131CD" />
            <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#080F35' }}>
              3D 模型格式在线轻量互转
            </h3>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'rgba(8, 15, 53, 0.45)',
              fontSize: 18,
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* 表单内容 */}
        <div style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* 格式选择行 */}
          <div className="convert-selector-row">
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'rgba(8, 15, 53, 0.72)', display: 'block', marginBottom: 6 }}>
                源文件格式
              </label>
              <select
                className="convert-select"
                style={{ width: '100%' }}
                value={sourceFormat}
                onChange={(e) => setSourceFormat(e.target.value)}
              >
                <option value="OBJ">OBJ (静态多边形几何体)</option>
                <option value="FBX">FBX (Autodesk 骨骼动画)</option>
                <option value="GLTF / GLB">GLTF / GLB (Web标准)</option>
                <option value="STL">STL (三角面实体)</option>
                <option value="DAE">DAE (Collada 交换)</option>
              </select>
            </div>

            <ArrowRight size={18} className="convert-arrow-icon" style={{ marginTop: 22 }} />

            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'rgba(8, 15, 53, 0.72)', display: 'block', marginBottom: 6 }}>
                目标转换格式
              </label>
              <select
                className="convert-select"
                style={{ width: '100%' }}
                value={targetFormat}
                onChange={(e) => setTargetFormat(e.target.value)}
              >
                <option value="GLTF / GLB">GLTF / GLB (适合 Web/小程序)</option>
                <option value="STL">STL (适合 3D 打印实体)</option>
                <option value="OBJ">OBJ (通用静态三维网格)</option>
                <option value="USDZ">USDZ (适合 苹果/AR 预览)</option>
              </select>
            </div>
          </div>

          {/* 转换工业场景说明 */}
          <div
            style={{
              background: '#E8EFFF',
              border: '1px solid #C9C5FF',
              padding: '10px 12px',
              borderRadius: 8,
              fontSize: 12,
              color: '#0131CD',
              lineHeight: 1.5,
            }}
          >
            <strong>🎯 推荐应用场景：</strong>
            {targetFormat.includes('GLTF') &&
              ' 将传统大文件转换为面向 Web/移动端的标准化轻量 PBR 格式，体积小、加载快。'}
            {targetFormat.includes('STL') &&
              ' 自动剥离纹理材质，合并并闭合三角面外壳，便于直接送入 3D 打印机切片。'}
            {targetFormat.includes('OBJ') &&
              ' 导出最大兼容性的无骨骼纯静态多边形，兼容几乎所有建模软件。'}
            {targetFormat.includes('USDZ') &&
              ' 适配苹果生态 QuickLook AR 与 Vision Pro 空间呈现。'}
          </div>

          {/* 转换高级选项 */}
          <div className="convert-options-group">
            <span style={{ fontSize: 12, fontWeight: 700, color: 'rgba(8, 15, 53, 0.86)', marginBottom: 2 }}>
              高级优化选项：
            </span>
            <label className="convert-checkbox-item">
              <input
                type="checkbox"
                checked={options.includeAnimations}
                onChange={(e) => setOptions({ ...options, includeAnimations: e.target.checked })}
              />
              <span>保留并烘焙骨骼动作剪辑（Bake Skeletal Animations）</span>
            </label>
            <label className="convert-checkbox-item">
              <input
                type="checkbox"
                checked={options.enableDracoCompression}
                onChange={(e) => setOptions({ ...options, enableDracoCompression: e.target.checked })}
              />
              <span>启用 Google Draco 网格几何体压缩（体积缩减 70%）</span>
            </label>
            <label className="convert-checkbox-item">
              <input
                type="checkbox"
                checked={options.correctCoordinateSystem}
                onChange={(e) =>
                  setOptions({ ...options, correctCoordinateSystem: e.target.checked })
                }
              />
              <span>自动纠正坐标系（将 Z-Up 旋转修正为 WebGL 标准 Y-Up，防躺倒）</span>
            </label>
            <label className="convert-checkbox-item">
              <input
                type="checkbox"
                checked={options.packPbrTextures}
                onChange={(e) => setOptions({ ...options, packPbrTextures: e.target.checked })}
              />
              <span>合流 ORM 贴图通道（AO/粗糙度/金属度打包为单一图片）</span>
            </label>
          </div>

          {/* 进度条 */}
          {converting && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'rgba(8, 15, 53, 0.58)' }}>
                <span>正在重构几何体拓扑与骨骼节点...</span>
                <span>{progress}%</span>
              </div>
              <div style={{ width: '100%', height: 6, background: '#C9C5FF', borderRadius: 999, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${progress}%`,
                    height: '100%',
                    background: '#0131CD',
                    transition: 'width 0.3s ease',
                  }}
                />
              </div>
            </div>
          )}

          {/* 操作按钮 */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
            {isCompleted ? (
              <button
                type="button"
                className="start-convert-btn"
                style={{ background: '#B9FC01' }}
                onClick={handleDownload}
              >
                <Download size={15} />
                <span>立即下载优化模型包 (.zip)</span>
              </button>
            ) : (
              <button
                type="button"
                className="start-convert-btn"
                disabled={converting}
                onClick={handleStartConvert}
              >
                {converting ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>格式重构转换中...</span>
                  </>
                ) : (
                  <>
                    <Sparkles size={15} />
                    <span>开始智能格式转换</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
