import React, { useState } from 'react';
import {
  BookOpen, Layers, AlertTriangle, CheckCircle2,
  FileCode, Cpu, Lightbulb, ExternalLink, ShieldAlert
} from 'lucide-react';

export interface FormatKnowledge {
  ext: string;
  fullName: string;
  standardOrg: string;
  architecture: string;
  bestScenarios: string[];
  devPitfalls: string[];
  features: {
    hasMesh: boolean;
    hasSkeleton: boolean;
    hasAnimation: boolean;
    hasPBR: boolean;
    binaryFormat: boolean;
  };
}

export const FORMATS_DATABASE: FormatKnowledge[] = [
  {
    ext: 'GLTF / GLB',
    fullName: 'GL Transmission Format (Graphics Language Transmission Format)',
    standardOrg: 'Khronos Group 行业开放标准',
    architecture: 'JSON 元数据描述层 + 二进制 Buffer（顶点/法线/UV/骨骼权重）+ 嵌入/外置图像纹理。GLB 为单文件二进制打包。',
    bestScenarios: [
      'Web 3D 与元宇宙应用（Three.js / Babylon.js 最佳原生格式）',
      '移动端 App、微信小程序、H5 互动与电商 3D 展示',
      '支持 PBR 物理级材质、变形目标（Morph Targets）与复杂骨骼骨架动画',
      '配合 Draco 或 Meshopt 几何体压缩，体积可缩小 70%~90%',
    ],
    devPitfalls: [
      '【骨骼限制】大部分 Web 引擎的 SkinnedMesh 着色器默认每个顶点最多受 4 根骨骼权重影响，建模软件若导出 8 骨骼需提前在 Blender/Maya 中进行 Normalize 剪裁。',
      '【PBR 纹理通道】GLTF 标准规定金属度（Metalness）存在于蓝通道（B），粗糙度（Roughness）存在于绿通道（G），遮蔽（AO）常在红通道（R）。如导入自 Unity 或 Unreal 需注意通道对齐。',
      '【坐标系规范】GLTF 严格遵循右手坐标系且 Y 轴朝上（Y-Up）。若从 3ds Max（Z-Up）导出，务必勾选坐标系矫正，避免模型出现 90 度倒卧。',
    ],
    features: {
      hasMesh: true,
      hasSkeleton: true,
      hasAnimation: true,
      hasPBR: true,
      binaryFormat: true,
    },
  },
  {
    ext: 'FBX',
    fullName: 'Filmbox Format (Autodesk 工业标准资产交换格式)',
    standardOrg: 'Autodesk 专有格式',
    architecture: '节点树（Node Hierarchy）层级架构，支持 ASCII 纯文本与复杂二进制两种编码，封装了摄像机、灯光、网格、复杂蒙皮骨骼（Skinning）与完整动画曲线。',
    bestScenarios: [
      '游戏引擎资产生产（Unity / Unreal Engine 工业管线首选导出格式）',
      '影视与游戏制作中的动作捕捉（Mocap）、复杂角色骨骼绑定与动效传递',
      'DCC 软件之间无损流转（Maya、3ds Max、Blender 互导资产）',
    ],
    devPitfalls: [
      '【Web 加载极重】FBX 包含大量动画贝塞尔曲线与冗余节点，解析开销大且缺少官方开源的纯轻量 JS 解析器（Three.js 的 FBXLoader 体积极大），Web 生产环境强烈建议转为 GLTF/GLB。',
      '【动画采样与烘焙】复杂约束（IK 控制器、约束驱动）直接导出常丢失，导出 FBX 时必须执行「Bake Animation（烘焙动画）」，将计算帧转换为线性关键帧。',
      '【单位尺度缩放】不同软件单位差异极大（Maya 默认厘米 cm，Blender 默认米 m，Unreal 默认厘米）。导出未做 Scale 统一会导致导入场景要么如同尘埃要么大如星体。',
    ],
    features: {
      hasMesh: true,
      hasSkeleton: true,
      hasAnimation: true,
      hasPBR: false,
      binaryFormat: true,
    },
  },
  {
    ext: 'OBJ / MTL',
    fullName: 'Wavefront OBJ (经典多边形几何文件)',
    standardOrg: 'Wavefront Technologies',
    architecture: '明文 ASCII 文本，由 "v" 顶点坐标、"vt" UV纹理坐标、"vn" 顶点法线和 "f" 三角面/四边面构成；配套 .mtl 记录基本颜色和传统 Blinn-Phong 贴图路径。',
    bestScenarios: [
      '纯静态三维模型、建筑构件、静物扫描件的通用中转',
      '无需动画或骨骼绑定的简单多边形几何体',
      '任何 3D 软件和 CAD 工具 100% 能够打开的“万金油”格式',
    ],
    devPitfalls: [
      '【不支持骨骼动画】OBJ 格式本身完全不具备骨骼节点、蒙皮权重和时间轴动画体系，任何角色动作导入 OBJ 都会丢失为静态单帧。',
      '【材质落后】MTL 仅支持传统的高光/漫反射材质（Phong），无法原生表述 PBR（金属粗糙度/透明涂层）现代渲染特性。',
      '【体积冗余】纯文本无压缩存储，复杂高模文件动辄几百兆，加载速度极慢。',
    ],
    features: {
      hasMesh: true,
      hasSkeleton: false,
      hasAnimation: false,
      hasPBR: false,
      binaryFormat: false,
    },
  },
  {
    ext: 'STL',
    fullName: 'Stereolithography (立体光刻 / 3D 打印标准格式)',
    standardOrg: '3D Systems',
    architecture: '纯粹的无序三角面列表。每个三角形由外法向量和三个顶点的 X, Y, Z 坐标组成。支持 ASCII 文本和高密度二进制。',
    bestScenarios: [
      '3D 打印切片软件（Cura、PrusaSlicer、Bambu Studio）的绝对工业标准',
      '工业制造、数控机床加工、义齿医疗与逆向工程',
    ],
    devPitfalls: [
      '【无颜色、材质与纹理】STL 仅描述几何体的空间形状，完全不保留任何颜色、贴图或材质信息。',
      '【无骨骼体系】用于实体制造，绝不支持任何关节骨架或运动。',
      '【法线易翻转】如果网格非封闭（Non-manifold 破面），导入切片软件会发生穿透报错，导出前需使用三维软件做“合并重叠顶点”和“重算外法线”。',
    ],
    features: {
      hasMesh: true,
      hasSkeleton: false,
      hasAnimation: false,
      hasPBR: false,
      binaryFormat: true,
    },
  },
  {
    ext: 'BVH',
    fullName: 'Biovision Hierarchy (动捕纯骨骼动作数据)',
    standardOrg: 'Biovision 动作捕捉系统',
    architecture: '纯文本文件，分为 HIERARCHY（定义骨骼关节父子从属与偏移动态）与 MOTION（各关节在每一帧下的旋转角度与位移）。',
    bestScenarios: [
      '动作捕捉设备（Xsens、Noitom）采集的原生骨骼动画序列存储',
      '虚拟人、数字人或游戏角色的纯动画数据传递',
    ],
    devPitfalls: [
      '【无任何外观网格】BVH 只有看不见的火柴人骨头旋转数据，必须重定向（Retargeting）到一个带有皮肤网格的角色骨架上才能渲染可见人物。',
      '【骨骼命名与 T-Pose 差异】各厂商关节命名（Hips, Spine, LeftUpLeg 等）或初始朝向不同，重定向容易导致四肢扭曲扭麻花。',
    ],
    features: {
      hasMesh: false,
      hasSkeleton: true,
      hasAnimation: true,
      hasPBR: false,
      binaryFormat: false,
    },
  },
  {
    ext: 'USD / USDZ',
    fullName: 'Universal Scene Description (通用场景描述)',
    standardOrg: 'Pixar 皮克斯研发 / 苹果联合标准',
    architecture: '分层场景图架构，将几何体、着色器、骨骼物理模拟以高内聚模块打包。USDZ 为面向 iOS/visionOS 的无损压缩单文件归档包。',
    bestScenarios: [
      '苹果设备 AR 快速预览（Quick Look）与 Apple Vision Pro 空间计算应用',
      '好莱坞高精度影视特效流水线（工业光魔、皮克斯超级复杂场景协作）',
    ],
    devPitfalls: [
      '【Windows/Web 解析受限】开源 Web 解析器相对较少，目前在苹果生态以外的浏览器中需转换为 GLTF 使用。',
    ],
    features: {
      hasMesh: true,
      hasSkeleton: true,
      hasAnimation: true,
      hasPBR: true,
      binaryFormat: true,
    },
  },
];

export const FormatEncyclopedia: React.FC = () => {
  const [selectedExt, setSelectedExt] = useState<string>('GLTF / GLB');

  const currentKnowledge =
    FORMATS_DATABASE.find((item) => item.ext === selectedExt) || FORMATS_DATABASE[0];

  return (
    <div className="format-detail-card">
      <div className="format-pills-row">
        {FORMATS_DATABASE.map((fmt) => (
          <button
            key={fmt.ext}
            className={`format-choice-pill ${selectedExt === fmt.ext ? 'active' : ''}`}
            onClick={() => setSelectedExt(fmt.ext)}
          >
            {fmt.ext}
          </button>
        ))}
      </div>

      <div className="format-title-section">
        <div>
          <span className="format-badge-large">{currentKnowledge.ext}</span>
          <p style={{ margin: '3px 0 0', fontSize: 12, color: 'rgba(8, 15, 53, 0.58)' }}>
            {currentKnowledge.fullName}
          </p>
        </div>
        <span className="format-type-tag">{currentKnowledge.standardOrg}</span>
      </div>

      {/* 特性支持矩阵徽章 */}
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <span
          style={{
            fontSize: 11,
            padding: '2px 8px',
            borderRadius: 4,
            background: currentKnowledge.features.hasMesh ? '#B9FC01' : '#E8EFFF',
            color: currentKnowledge.features.hasMesh ? '#080F35' : 'rgba(8, 15, 53, 0.45)',
            fontWeight: 600,
          }}
        >
          {currentKnowledge.features.hasMesh ? '✓ 包含三维网格' : '✕ 无几何网格'}
        </span>
        <span
          style={{
            fontSize: 11,
            padding: '2px 8px',
            borderRadius: 4,
            background: currentKnowledge.features.hasSkeleton ? '#E8EFFF' : '#E8EFFF',
            color: currentKnowledge.features.hasSkeleton ? '#0131CD' : 'rgba(8, 15, 53, 0.45)',
            fontWeight: 600,
          }}
        >
          {currentKnowledge.features.hasSkeleton ? '✓ 支持骨骼绑定' : '✕ 无骨骼'}
        </span>
        <span
          style={{
            fontSize: 11,
            padding: '2px 8px',
            borderRadius: 4,
            background: currentKnowledge.features.hasAnimation ? '#C9C5FF' : '#E8EFFF',
            color: currentKnowledge.features.hasAnimation ? '#0131CD' : 'rgba(8, 15, 53, 0.45)',
            fontWeight: 600,
          }}
        >
          {currentKnowledge.features.hasAnimation ? '✓ 支持动画时间轴' : '✕ 无动画'}
        </span>
        <span
          style={{
            fontSize: 11,
            padding: '2px 8px',
            borderRadius: 4,
            background: currentKnowledge.features.hasPBR ? '#E8EFFF' : '#E8EFFF',
            color: currentKnowledge.features.hasPBR ? '#0131CD' : 'rgba(8, 15, 53, 0.45)',
            fontWeight: 600,
          }}
        >
          {currentKnowledge.features.hasPBR ? '✓ 现代 PBR 材质' : '✕ 传统材质'}
        </span>
      </div>

      {/* 底层架构原理解析 */}
      <div className="format-section-block">
        <span className="format-block-title">
          <FileCode size={14} color="#0131CD" />
          底层架构与数据组织原理
        </span>
        <p className="format-block-text">{currentKnowledge.architecture}</p>
      </div>

      {/* 最佳适用场景 */}
      <div className="format-section-block">
        <span className="format-block-title">
          <CheckCircle2 size={14} color="#B9FC01" />
          推荐工业与业务场景
        </span>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {currentKnowledge.bestScenarios.map((item, idx) => (
            <li
              key={idx}
              style={{
                fontSize: 12,
                lineHeight: 1.5,
                color: 'rgba(8, 15, 53, 0.86)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: 6,
              }}
            >
              <span style={{ color: '#B9FC01', fontWeight: 'bold' }}>•</span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* 核心避坑指南与工业细节 */}
      <div className="format-section-block">
        <span className="format-block-title">
          <ShieldAlert size={14} color="#080F35" />
          开发必须避开的“暗坑”与工业规范
        </span>
        <ul className="pitfalls-list">
          {currentKnowledge.devPitfalls.map((pitfall, idx) => (
            <li key={idx} className="pitfall-item">
              <AlertTriangle size={14} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{pitfall}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};
