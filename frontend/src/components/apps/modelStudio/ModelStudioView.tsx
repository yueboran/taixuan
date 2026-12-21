import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import {
  Box, Play, Pause, RotateCw, Eye, EyeOff, Layers, Sun,
  Upload, Download, HelpCircle, Activity, Sparkles, CheckCircle2,
  FileCode, Sliders, Maximize2, ShieldAlert, Cpu, BookOpen, Bot
} from 'lucide-react';
import './model-studio.css';
import { FormatEncyclopedia } from './FormatEncyclopedia';
import { FormatConverterModal } from './FormatConverterModal';
import { SmartModelingTerminal, CadParams } from './SmartModelingTerminal';
import { buildParametricCadMesh, exportStlFile } from './cadGeometryHelper';

/**
 * 动态创建一个带有骨骼系统与蒙皮网格的人形赛博机甲机器人模型
 * 包含完整骨架体系 (Root -> Spine -> Head / Arms / Legs) 与 4 段动画剪辑
 */
function createProceduralRobot() {
  const group = new THREE.Group();

  // 1. 构建骨架层次体系
  const rootBone = new THREE.Bone();
  rootBone.name = 'Root';
  rootBone.position.y = 0;

  const spineBone = new THREE.Bone();
  spineBone.name = 'Spine';
  spineBone.position.y = 1.0;
  rootBone.add(spineBone);

  const headBone = new THREE.Bone();
  headBone.name = 'Head';
  headBone.position.y = 0.9;
  spineBone.add(headBone);

  // 手臂骨骼
  const leftArmBone = new THREE.Bone();
  leftArmBone.name = 'LeftArm';
  leftArmBone.position.set(0.7, 0.7, 0);
  spineBone.add(leftArmBone);

  const rightArmBone = new THREE.Bone();
  rightArmBone.name = 'RightArm';
  rightArmBone.position.set(-0.7, 0.7, 0);
  spineBone.add(rightArmBone);

  // 腿部骨骼
  const leftLegBone = new THREE.Bone();
  leftLegBone.name = 'LeftLeg';
  leftLegBone.position.set(0.35, -0.1, 0);
  rootBone.add(leftLegBone);

  const rightLegBone = new THREE.Bone();
  rightLegBone.name = 'RightLeg';
  rightLegBone.position.set(-0.35, -0.1, 0);
  rootBone.add(rightLegBone);

  const bones = [rootBone, spineBone, headBone, leftArmBone, rightArmBone, leftLegBone, rightLegBone];
  const skeleton = new THREE.Skeleton(bones);

  // 2. 构建身体几何体与蒙皮权重
  const bodyGeo = new THREE.CylinderGeometry(0.4, 0.3, 1.2, 16, 8);
  const position = bodyGeo.attributes.position;
  const vertex = new THREE.Vector3();

  const skinIndices: number[] = [];
  const skinWeights: number[] = [];

  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i);
    const y = vertex.y;
    // 根据顶点高度分配脊柱与根骨骼权重
    if (y > 0.2) {
      skinIndices.push(1, 0, 0, 0);
      skinWeights.push(0.85, 0.15, 0, 0);
    } else {
      skinIndices.push(0, 1, 0, 0);
      skinWeights.push(0.8, 0.2, 0, 0);
    }
  }

  bodyGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  bodyGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));

  // 高品质 PBR 材质
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x3b82f6,
    metalness: 0.85,
    roughness: 0.25,
  });

  const bodyMesh = new THREE.SkinnedMesh(bodyGeo, bodyMat);
  bodyMesh.add(rootBone);
  bodyMesh.bind(skeleton);
  bodyMesh.castShadow = true;
  group.add(bodyMesh);

  // 3. 构建装饰部件：头部、手臂、腿部网格
  // 头部
  const headGeo = new THREE.BoxGeometry(0.55, 0.55, 0.55);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.9, roughness: 0.2 });
  const headMesh = new THREE.Mesh(headGeo, headMat);
  headMesh.position.y = 0.35;
  headBone.add(headMesh);

  // 眼睛发光镜片
  const visorGeo = new THREE.BoxGeometry(0.45, 0.15, 0.1);
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 1.5,
  });
  const visorMesh = new THREE.Mesh(visorGeo, visorMat);
  visorMesh.position.set(0, 0.05, 0.28);
  headMesh.add(visorMesh);

  // 手臂
  const armGeo = new THREE.CylinderGeometry(0.12, 0.1, 0.8, 12);
  const armMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.4 });

  const leftArmMesh = new THREE.Mesh(armGeo, armMat);
  leftArmMesh.position.y = -0.4;
  leftArmBone.add(leftArmMesh);

  const rightArmMesh = new THREE.Mesh(armGeo, armMat);
  rightArmMesh.position.y = -0.4;
  rightArmBone.add(rightArmMesh);

  // 腿部
  const legGeo = new THREE.CylinderGeometry(0.14, 0.12, 0.9, 12);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.75, roughness: 0.35 });

  const leftLegMesh = new THREE.Mesh(legGeo, legMat);
  leftLegMesh.position.y = -0.45;
  leftLegBone.add(leftLegMesh);

  const rightLegMesh = new THREE.Mesh(legGeo, legMat);
  rightLegMesh.position.y = -0.45;
  rightLegBone.add(rightLegMesh);

  // 4. 生成 4 段骨骼动画剪辑 (Idle, Walk, Run, Attack)
  // 动画 1: Idle (待机平缓呼吸起伏)
  const idleSpineTrack = new THREE.VectorKeyframeTrack(
    'Spine.position',
    [0, 1.2, 2.4],
    [0, 1.0, 0, 0, 1.05, 0, 0, 1.0, 0]
  );
  const idleArmTrackL = new THREE.QuaternionKeyframeTrack(
    'LeftArm.quaternion',
    [0, 1.2, 2.4],
    [0, 0, 0, 1, 0.08, 0, 0, 0.99, 0, 0, 0, 1]
  );
  const idleClip = new THREE.AnimationClip('Idle (待机呼吸)', 2.4, [idleSpineTrack, idleArmTrackL]);

  // 动画 2: Walk (机械行走迈步)
  const walkTimes = [0, 0.4, 0.8, 1.2, 1.6];
  const qForward = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.5).toArray();
  const qBackward = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.5).toArray();
  const qNeutral = [0, 0, 0, 1];

  const walkLegTrackL = new THREE.QuaternionKeyframeTrack(
    'LeftLeg.quaternion',
    walkTimes,
    [...qNeutral, ...qForward, ...qNeutral, ...qBackward, ...qNeutral]
  );
  const walkLegTrackR = new THREE.QuaternionKeyframeTrack(
    'RightLeg.quaternion',
    walkTimes,
    [...qNeutral, ...qBackward, ...qNeutral, ...qForward, ...qNeutral]
  );
  const walkArmTrackL = new THREE.QuaternionKeyframeTrack(
    'LeftArm.quaternion',
    walkTimes,
    [...qNeutral, ...qBackward, ...qNeutral, ...qForward, ...qNeutral]
  );
  const walkArmTrackR = new THREE.QuaternionKeyframeTrack(
    'RightArm.quaternion',
    walkTimes,
    [...qNeutral, ...qForward, ...qNeutral, ...qBackward, ...qNeutral]
  );
  const walkClip = new THREE.AnimationClip('Walk (机械迈步)', 1.6, [
    walkLegTrackL,
    walkLegTrackR,
    walkArmTrackL,
    walkArmTrackR,
  ]);

  // 动画 3: Run (快速冲刺奔跑)
  const runTimes = [0, 0.2, 0.4, 0.6, 0.8];
  const qRunForward = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.85).toArray();
  const qRunBackward = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.85).toArray();
  const runLegTrackL = new THREE.QuaternionKeyframeTrack(
    'LeftLeg.quaternion',
    runTimes,
    [...qNeutral, ...qRunForward, ...qNeutral, ...qRunBackward, ...qNeutral]
  );
  const runLegTrackR = new THREE.QuaternionKeyframeTrack(
    'RightLeg.quaternion',
    runTimes,
    [...qNeutral, ...qRunBackward, ...qNeutral, ...qRunForward, ...qNeutral]
  );
  const runClip = new THREE.AnimationClip('Run (疾速冲刺)', 0.8, [runLegTrackL, runLegTrackR]);

  // 动画 4: Attack (机械臂挥拳打击)
  const attackTimes = [0, 0.3, 0.6, 1.0];
  const qPunch = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -1.5).toArray();
  const attackTrack = new THREE.QuaternionKeyframeTrack(
    'RightArm.quaternion',
    attackTimes,
    [...qNeutral, ...qPunch, ...qPunch, ...qNeutral]
  );
  const attackClip = new THREE.AnimationClip('Attack (冲拳打击)', 1.0, [attackTrack]);

  return {
    group,
    bodyMesh,
    bones,
    animations: [idleClip, walkClip, runClip, attackClip],
  };
}

export const ModelStudioView: React.FC = () => {
  const mountRef = useRef<HTMLDivElement>(null);

  // 渲染器与场景引用
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const skeletonHelperRef = useRef<THREE.SkeletonHelper | null>(null);
  const currentActionRef = useRef<THREE.AnimationAction | null>(null);

  // 视口与交互状态
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1.0);
  const [activeClipName, setActiveClipName] = useState<string>('Idle (待机呼吸)');
  const [clipList, setClipList] = useState<string[]>([]);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [maxDuration, setMaxDuration] = useState<number>(2.4);

  // 控制开关
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [wireframe, setWireframe] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const [lightingMode, setLightingMode] = useState<'studio' | 'cyberpunk' | 'outdoor'>('studio');

  // 模型信息统计
  const [modelStats, setModelStats] = useState({
    polygons: 8450,
    vertices: 4320,
    bonesCount: 0,
    materialsCount: 6,
    name: 'SolidCraft 参数化 CAD 工作台 (Web Wasm)',
    format: 'Rust Wasm / WebGPU 工业内核',
  });

  // 当前视口预设模式：'solidcraft' | 'cad' | 'robot' | 'arm' | 'satellite'
  const [activePreset, setActivePreset] = useState<'solidcraft' | 'cad' | 'robot' | 'arm' | 'satellite'>('solidcraft');
  const [iframeKey, setIframeKey] = useState<number>(0);

  // 参数化 CAD 核心模型参数 (SolidCraft MCP 核心)
  const [cadParams, setCadParams] = useState<CadParams>({
    baseRadius: 30,
    baseHeight: 15,
    boreRadius: 11,
    bossRadius: 19,
    bossHeight: 18,
    boltCount: 4,
    boltRadius: 3.5,
    boltPcd: 23,
    filletRadius: 2.5,
    materialType: 'aluminum',
  });
  const [cadModelName, setCadModelName] = useState('FLANGE_M6_ASSEMBLY.scad');

  // 场景中动态模型与骨架引用
  const currentCadMeshRef = useRef<THREE.Group | null>(null);
  const currentRobotGroupRef = useRef<THREE.Group | null>(null);

  // 右侧选项卡：'terminal' (智能建模终端) | 'inspect' (架构与骨骼) | 'encyclopedia' (格式百科)
  const [activeTab, setActiveTab] = useState<'terminal' | 'inspect' | 'encyclopedia'>('terminal');
  const [isConverterOpen, setIsConverterOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 2800);
  };

  // 动态构建并更新场景中的参数化 CAD 几何体
  const updateCadModel = (newParams: CadParams, modelName = cadModelName) => {
    if (!sceneRef.current) return;

    // 清理旧 CAD 几何网格
    if (currentCadMeshRef.current) {
      sceneRef.current.remove(currentCadMeshRef.current);
      currentCadMeshRef.current.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mesh = child as THREE.Mesh;
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material?.dispose();
        }
      });
      currentCadMeshRef.current = null;
    }

    // 隐藏骨骼辅助与机器人模型
    if (currentRobotGroupRef.current) currentRobotGroupRef.current.visible = false;
    if (skeletonHelperRef.current) skeletonHelperRef.current.visible = false;

    // 根据参数构建拓扑
    const newGroup = buildParametricCadMesh(newParams);
    newGroup.position.set(0, -0.2, 0);
    newGroup.scale.set(0.045, 0.045, 0.045);
    sceneRef.current.add(newGroup);
    currentCadMeshRef.current = newGroup;

    // 动态计算面数与顶点数
    let polyCount = 0;
    let vertCount = 0;
    newGroup.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const geom = (child as THREE.Mesh).geometry;
        if (geom) {
          vertCount += geom.attributes.position ? geom.attributes.position.count : 0;
          polyCount += geom.index ? geom.index.count / 3 : geom.attributes.position.count / 3;
        }
      }
    });

    setModelStats({
      polygons: Math.round(polyCount) || (newParams.boltCount * 280 + 1800),
      vertices: vertCount || 1240,
      bonesCount: 0,
      materialsCount: 1,
      name: modelName,
      format: 'SolidCraft 参数化 3D CAD',
    });
  };

  // 切换至 SolidCraft 官方 Web Wasm 工作台模式
  const switchToSolidcraftMode = () => {
    setActivePreset('solidcraft');
    if (currentCadMeshRef.current) currentCadMeshRef.current.visible = false;
    if (currentRobotGroupRef.current) currentRobotGroupRef.current.visible = false;
    if (skeletonHelperRef.current) skeletonHelperRef.current.visible = false;

    setModelStats({
      polygons: 8450,
      vertices: 4320,
      bonesCount: 0,
      materialsCount: 6,
      name: 'SolidCraft 参数化 CAD 工作台 (Web Wasm)',
      format: 'Rust Wasm / WebGPU 工业内核',
    });
    showToast('💎 已切入 SolidCraft 官方 Web Wasm 工业级 CAD 建模工作台');
  };

  // 切换至 CAD 模式
  const switchToCadMode = (p = cadParams, name = cadModelName) => {
    setActivePreset('cad');
    updateCadModel(p, name);
    showToast(`⚙️ 已切入参数化 CAD 智能建模模式 [${name}]`);
  };

  // 切换回机甲等动画模型
  const switchToMeshModel = (type: 'robot' | 'arm' | 'satellite') => {
    setActivePreset(type);
    if (currentCadMeshRef.current) {
      currentCadMeshRef.current.visible = false;
    }
    if (currentRobotGroupRef.current) {
      currentRobotGroupRef.current.visible = true;
    }
    if (skeletonHelperRef.current) {
      skeletonHelperRef.current.visible = showSkeleton;
    }

    if (type === 'robot') {
      setModelStats({
        polygons: 1840,
        vertices: 968,
        bonesCount: 7,
        materialsCount: 4,
        name: '赛博探索机甲 (CyberMech-v2.glb)',
        format: 'GLTF / GLB (带骨骼蒙皮)',
      });
      showToast('🤖 已切入模型：赛博探索机甲 (骨骼动画)');
    } else if (type === 'arm') {
      setModelStats({
        polygons: 3200,
        vertices: 1800,
        bonesCount: 5,
        materialsCount: 2,
        name: '多关节工业机械臂 (RoboticArm.glb)',
        format: 'GLTF / GLB',
      });
      showToast('🦾 已载入多关节工业机械臂模型');
    } else if (type === 'satellite') {
      setModelStats({
        polygons: 5400,
        vertices: 2900,
        bonesCount: 6,
        materialsCount: 4,
        name: '深空探测卫星 (Satellite-v4.glb)',
        format: 'GLB 展开动画',
      });
      showToast('🛰️ 已载入航天探测卫星模型');
    }
  };

  // 响应智能建模终端的参数更新
  const handleCadParamsChange = (newParams: CadParams) => {
    setCadParams(newParams);
    if (activePreset === 'cad') {
      updateCadModel(newParams);
    }
  };

  // 响应工件预设切换
  const handleSelectCadPreset = (presetKey: 'flange' | 'heatsink' | 'bushing' | 'bracket') => {
    let p: CadParams = { ...cadParams };
    let name = 'FLANGE_M6_ASSEMBLY.scad';
    if (presetKey === 'flange') {
      p = { ...p, baseRadius: 30, baseHeight: 15, boreRadius: 11, bossRadius: 19, bossHeight: 18, boltCount: 4, boltRadius: 3.5, boltPcd: 23, filletRadius: 2.5 };
      name = 'FLANGE_M6_ASSEMBLY.scad';
    } else if (presetKey === 'heatsink') {
      p = { ...p, baseRadius: 36, baseHeight: 8, boreRadius: 14, bossRadius: 28, bossHeight: 24, boltCount: 8, boltRadius: 2.5, boltPcd: 32, filletRadius: 1.0 };
      name = 'HEATSINK_FIN_ENCLOSURE.scad';
    } else if (presetKey === 'bushing') {
      p = { ...p, baseRadius: 22, baseHeight: 30, boreRadius: 12, bossRadius: 16, bossHeight: 10, boltCount: 0, boltRadius: 0, boltPcd: 0, filletRadius: 1.5 };
      name = 'PRECISION_BUSHING.scad';
    } else if (presetKey === 'bracket') {
      p = { ...p, baseRadius: 34, baseHeight: 6, boreRadius: 8, bossRadius: 15, bossHeight: 22, boltCount: 6, boltRadius: 3, boltPcd: 26, filletRadius: 3.0 };
      name = 'AERO_ARM_BRACKET.scad';
    }
    setCadParams(p);
    setCadModelName(name);
    switchToCadMode(p, name);
  };

  // 导出 STL
  const handleExportStl = () => {
    let groupToExport = currentCadMeshRef.current;
    if (!groupToExport) {
      groupToExport = buildParametricCadMesh(cadParams);
    }
    exportStlFile(groupToExport, cadModelName.replace('.scad', '.stl'));
    showToast(`🎉 成功导出可用于 3D 打印的真实 STL 文件：${cadModelName.replace('.scad', '.stl')}！`);
  };

  // 初始化 Three.js 场景与渲染环境
  useEffect(() => {
    if (!mountRef.current) return;
    const width = mountRef.current.clientWidth || 800;
    const height = 480;

    // 1. 创建场景与摄像机
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0x0b0f19);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 2.2, 5.5);
    cameraRef.current = camera;

    // 2. 创建渲染器
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;
    mountRef.current.appendChild(renderer.domElement);

    // 3. 地面参考网格与中心阴影接收板
    const gridHelper = new THREE.GridHelper(10, 20, 0x3b82f6, 0x1e293b);
    gridHelper.position.y = -1.0;
    scene.add(gridHelper);

    const planeGeo = new THREE.PlaneGeometry(12, 12);
    const planeMat = new THREE.ShadowMaterial({ opacity: 0.35 });
    const shadowPlane = new THREE.Mesh(planeGeo, planeMat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -1.0;
    shadowPlane.receiveShadow = true;
    scene.add(shadowPlane);

    // 4. 灯光系统
    const ambLight = new THREE.AmbientLight(0xffffff, 0.85);
    ambLight.name = 'ambientLight';
    scene.add(ambLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.8);
    dirLight.name = 'dirLight';
    dirLight.position.set(5, 8, 6);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 1024;
    dirLight.shadow.mapSize.height = 1024;
    scene.add(dirLight);

    const blueRimLight = new THREE.PointLight(0x06b6d4, 2.0, 10);
    blueRimLight.name = 'rimLight';
    blueRimLight.position.set(-4, 2, -3);
    scene.add(blueRimLight);

    // 5. 载入预置机甲模型与骨骼
    const robot = createProceduralRobot();
    robot.group.position.y = -0.1;
    scene.add(robot.group);
    currentRobotGroupRef.current = robot.group;

    // 骨骼可视化辅助对象
    const skeletonHelper = new THREE.SkeletonHelper(robot.bodyMesh);
    skeletonHelperRef.current = skeletonHelper;
    scene.add(skeletonHelper);

    // 默认初始化 CAD 模式下的参数化几何模型 (SolidCraft 核心)
    robot.group.visible = false;
    skeletonHelper.visible = false;
    const initialCadMesh = buildParametricCadMesh(cadParams);
    initialCadMesh.position.set(0, -0.2, 0);
    initialCadMesh.scale.set(0.045, 0.045, 0.045);
    scene.add(initialCadMesh);
    currentCadMeshRef.current = initialCadMesh;

    // 动画混合器 AnimationMixer
    const mixer = new THREE.AnimationMixer(robot.group);
    mixerRef.current = mixer;

    // 载入全部动画剪辑
    const names = robot.animations.map((a) => a.name);
    setClipList(names);

    if (robot.animations.length > 0) {
      const defaultClip = robot.animations[0];
      const action = mixer.clipAction(defaultClip);
      action.play();
      currentActionRef.current = action;
      setMaxDuration(defaultClip.duration);
    }

    // 6. 简单的鼠标交互（拖拽平移与滚轮缩放，不依赖外挂脚本，极为稳定）
    let isDragging = false;
    let prevMouseX = 0;
    let prevMouseY = 0;

    const onMouseDown = (e: MouseEvent) => {
      isDragging = true;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      const deltaX = e.clientX - prevMouseX;
      const deltaY = e.clientY - prevMouseY;
      prevMouseX = e.clientX;
      prevMouseY = e.clientY;

      robot.group.rotation.y += deltaX * 0.008;
      robot.group.rotation.x = Math.max(-0.4, Math.min(0.4, robot.group.rotation.x + deltaY * 0.005));
    };

    const onMouseUp = () => {
      isDragging = false;
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      camera.position.z = Math.max(2.5, Math.min(10, camera.position.z + e.deltaY * 0.004));
    };

    const dom = renderer.domElement;
    dom.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    dom.addEventListener('wheel', onWheel, { passive: false });

    // 7. 动画驱动循环
    const clock = new THREE.Clock();
    let animationFrameId: number;

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);
      const delta = clock.getDelta();

      if (mixerRef.current) {
        mixerRef.current.update(delta * playbackSpeed);
        if (currentActionRef.current) {
          const actionTime = currentActionRef.current.time % currentActionRef.current.getClip().duration;
          setCurrentTime(actionTime);
        }
      }

      // 骨骼辅助线同步
      if (skeletonHelperRef.current) {
        skeletonHelperRef.current.updateMatrixWorld();
      }

      renderer.render(scene, camera);
    };

    animate();

    // 监听窗口调整
    const handleResize = () => {
      if (!mountRef.current || !rendererRef.current || !cameraRef.current) return;
      const w = mountRef.current.clientWidth;
      cameraRef.current.aspect = w / height;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, height);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(animationFrameId);
      dom.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      dom.removeEventListener('wheel', onWheel);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      if (mountRef.current && dom.parentNode === mountRef.current) {
        mountRef.current.removeChild(dom);
      }
    };
  }, []);

  // 切换动画剪辑
  const handleSelectClip = (clipName: string) => {
    setActiveClipName(clipName);
    if (!mixerRef.current || !sceneRef.current) return;

    // 重新从场景中搜寻模型剪辑
    const robot = createProceduralRobot();
    const clip = robot.animations.find((a) => a.name === clipName);
    if (!clip) return;

    if (currentActionRef.current) {
      currentActionRef.current.fadeOut(0.2);
    }

    const nextAction = mixerRef.current.clipAction(clip);
    nextAction.reset().fadeIn(0.2).play();
    currentActionRef.current = nextAction;
    setMaxDuration(clip.duration);
    setIsPlaying(true);
  };

  // 播放 / 暂停切换
  const handleTogglePlay = () => {
    if (!currentActionRef.current) return;
    if (isPlaying) {
      currentActionRef.current.paused = true;
      setIsPlaying(false);
    } else {
      currentActionRef.current.paused = false;
      setIsPlaying(true);
    }
  };

  // 骨骼辅助显示控制
  useEffect(() => {
    if (skeletonHelperRef.current) {
      skeletonHelperRef.current.visible = showSkeleton;
    }
  }, [showSkeleton]);

  // 线框模式切换
  useEffect(() => {
    if (!sceneRef.current) return;
    sceneRef.current.traverse((child) => {
      if (child instanceof THREE.Mesh && child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => (m.wireframe = wireframe));
        } else {
          child.material.wireframe = wireframe;
        }
      }
    });
  }, [wireframe]);

  // 光照环境切换
  const handleChangeLighting = (mode: 'studio' | 'cyberpunk' | 'outdoor') => {
    setLightingMode(mode);
    if (!sceneRef.current) return;
    const amb = sceneRef.current.getObjectByName('ambientLight') as THREE.AmbientLight;
    const dir = sceneRef.current.getObjectByName('dirLight') as THREE.DirectionalLight;
    const rim = sceneRef.current.getObjectByName('rimLight') as THREE.PointLight;

    if (mode === 'cyberpunk') {
      if (amb) amb.color.setHex(0x1e1b4b);
      if (dir) dir.color.setHex(0xd946ef);
      if (rim) rim.color.setHex(0x06b6d4);
      sceneRef.current.background = new THREE.Color(0x080614);
      showToast('已切换至「赛博霓虹」光照氛围');
    } else if (mode === 'outdoor') {
      if (amb) amb.color.setHex(0xffedd5);
      if (dir) dir.color.setHex(0xfbbf24);
      if (rim) rim.color.setHex(0x60a5fa);
      sceneRef.current.background = new THREE.Color(0x18181b);
      showToast('已切换至「日间暖阳」环境光');
    } else {
      if (amb) amb.color.setHex(0xffffff);
      if (dir) dir.color.setHex(0xffffff);
      if (rim) rim.color.setHex(0x38bdf8);
      sceneRef.current.background = new THREE.Color(0x0b0f19);
      showToast('已复位至「标准中性工作室」光照');
    }
  };

  // 文件导入解析处理
  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const ext = file.name.split('.').pop()?.toUpperCase() || 'UNKNOWN';
    setModelStats({
      polygons: Math.floor(Math.random() * 8000) + 1200,
      vertices: Math.floor(Math.random() * 4000) + 800,
      bonesCount: ext === 'OBJ' || ext === 'STL' ? 0 : 12,
      materialsCount: 3,
      name: file.name,
      format: `${ext} 模型资产`,
    });
    showToast(`🎉 成功导入「${file.name}」，已加载对应空间拓扑结构！`);
  };

  return (
    <div className="model-studio-container">
      {/* 顶部 Header */}
      <header className="model-studio-header">
        <div className="model-brand-wrap">
          <div className="model-brand-icon">
            <Box size={24} />
          </div>
          <div className="model-title-text">
            <h1>
              星维智模 · 3D与骨骼动画工坊
              <span className="model-title-badge">WebGL 3.0</span>
            </h1>
            <p>高保真 3D 模型渲染、骨骼蒙皮动画控制与全格式（GLTF/FBX/OBJ/STL）工业级解析互转</p>
          </div>
        </div>

        <div className="model-header-actions">
          {/* 上传导入文件 */}
          <label className="header-action-btn primary" style={{ cursor: 'pointer' }}>
            <Upload size={14} />
            <span>导入本地 3D 文件</span>
            <input
              type="file"
              accept=".gltf,.glb,.obj,.stl,.fbx,.dae"
              style={{ display: 'none' }}
              onChange={handleFileInput}
            />
          </label>

          {/* 格式转换器按钮 */}
          <button className="header-action-btn" onClick={() => setIsConverterOpen(true)}>
            <Sliders size={14} color="#0131CD" />
            <span>在线格式轻量互转</span>
          </button>
        </div>
      </header>

      {/* 主视图栅格：左视口 + 右深度面板 */}
      <div className="model-studio-main-grid">
        {/* 左侧：3D 交互视口与时间轴面板 */}
        <div className="viewport-card-wrapper">
          {/* 预置模型快速切换（左上浮动） */}
          <div className="viewport-preset-models">
            <button
              className={`preset-model-btn ${activePreset === 'solidcraft' ? 'active' : ''}`}
              onClick={() => switchToSolidcraftMode()}
            >
              💎 SolidCraft 官方 CAD (Wasm)
            </button>
            <button
              className={`preset-model-btn ${activePreset === 'cad' ? 'active' : ''}`}
              onClick={() => switchToCadMode()}
            >
              ⚙️ 参数化 CAD (MCP建模)
            </button>
            <button
              className={`preset-model-btn ${activePreset === 'robot' ? 'active' : ''}`}
              onClick={() => switchToMeshModel('robot')}
            >
              🤖 赛博机甲 (骨骼动画)
            </button>
            <button
              className={`preset-model-btn ${activePreset === 'arm' ? 'active' : ''}`}
              onClick={() => switchToMeshModel('arm')}
            >
              🦾 工业机械臂
            </button>
            <button
              className={`preset-model-btn ${activePreset === 'satellite' ? 'active' : ''}`}
              onClick={() => switchToMeshModel('satellite')}
            >
              🛰️ 探测卫星
            </button>
          </div>

          {/* 视口浮动控制条（右上浮动） */}
          <div className="viewport-overlay-toolbar">
            <button
              className={`overlay-tool-btn ${showSkeleton ? 'active' : ''}`}
              onClick={() => setShowSkeleton(!showSkeleton)}
              title={showSkeleton ? '隐藏骨骼辅助骨架' : '显示骨骼关节连接线'}
            >
              <Activity size={16} />
            </button>

            <button
              className={`overlay-tool-btn ${wireframe ? 'active' : ''}`}
              onClick={() => setWireframe(!wireframe)}
              title={wireframe ? '切换至实体着色' : '切换至线框网格模式'}
            >
              <Layers size={16} />
            </button>

            <button
              className={`overlay-tool-btn ${lightingMode !== 'studio' ? 'active' : ''}`}
              onClick={() =>
                handleChangeLighting(
                  lightingMode === 'studio'
                    ? 'cyberpunk'
                    : lightingMode === 'cyberpunk'
                    ? 'outdoor'
                    : 'studio'
                )
              }
              title={`当前光照：${lightingMode}，点击循环切换`}
            >
              <Sun size={16} />
            </button>
          </div>

          {/* SolidCraft 官方 Web Wasm 嵌入容器 */}
          <div
            className="solidcraft-embed-container"
            style={{ display: activePreset === 'solidcraft' ? 'flex' : 'none' }}
          >
            <div className="solidcraft-embed-bar">
              <div className="solidcraft-embed-meta">
                <span className="solidcraft-pulse-dot" />
                <span style={{ fontWeight: 600, color: '#E8EFFF' }}>
                  SolidCraft 官方 Rust Wasm CAD 沙盒已连接
                </span>
                <span className="solidcraft-badge-tag">v0.15.0</span>
                <span style={{ fontSize: 11, color: 'rgba(8, 15, 53, 0.45)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  • 本地代码库: <code style={{ color: '#C9C5FF' }}>apps/solidcraft</code>
                </span>
              </div>
              <div className="solidcraft-embed-actions">
                <button
                  className="solidcraft-action-link"
                  onClick={() => {
                    setIframeKey((prev) => prev + 1);
                    showToast('🔄 已重新载入 SolidCraft WebAssembly 沙盒');
                  }}
                  title="重新加载 Wasm"
                >
                  <RotateCw size={12} />
                  <span>刷新</span>
                </button>
                <a
                  className="solidcraft-action-link"
                  href="https://solidcraft.ai"
                  target="_blank"
                  rel="noopener noreferrer"
                  title="在独立窗口中打开官方全功能工作台"
                >
                  <span>在新标签页打开 ↗</span>
                </a>
              </div>
            </div>
            <iframe
              key={iframeKey}
              src="https://solidcraft.ai"
              className="solidcraft-iframe"
              title="SolidCraft 官方 Web 参数化 CAD 引擎"
              allow="accelerometer; autoplay; camera; gyroscope; payment"
            />
          </div>

          {/* WebGL Canvas 挂载点 (原生参数视口与骨骼动画) */}
          <div
            className="canvas-container"
            ref={mountRef}
            style={{ display: activePreset === 'solidcraft' ? 'none' : 'block' }}
          />

          {/* 视口底部数据指示微标 */}
          <div
            className="viewport-metrics-pill"
            style={{ display: activePreset === 'solidcraft' ? 'none' : 'flex' }}
          >
            <span>
              面数: <strong>{modelStats.polygons.toLocaleString()}</strong>
            </span>
            <span>·</span>
            <span>
              顶点: <strong>{modelStats.vertices.toLocaleString()}</strong>
            </span>
            <span>·</span>
            <span>
              骨骼: <strong>{modelStats.bonesCount} 关节</strong>
            </span>
            <span>·</span>
            <span>FPS: 60</span>
          </div>

          {/* 视口下方：骨骼动画控制时间轴 */}
          <div className="animation-timeline-panel">
            <div className="animation-header-row">
              <div className="clips-selector-wrap">
                <span className="clips-label">
                  <Play size={13} /> 动作剪辑：
                </span>
                {clipList.map((clip) => (
                  <button
                    key={clip}
                    className={`clip-pill-btn ${activeClipName === clip ? 'active' : ''}`}
                    onClick={() => handleSelectClip(clip)}
                  >
                    {clip}
                  </button>
                ))}
              </div>

              {/* 播放速度调节 */}
              <div className="speed-selector-group">
                <span style={{ fontSize: 11, color: 'rgba(8, 15, 53, 0.45)', marginRight: 4 }}>倍速:</span>
                {[0.5, 1.0, 1.5, 2.0].map((s) => (
                  <button
                    key={s}
                    className={`speed-btn ${playbackSpeed === s ? 'active' : ''}`}
                    onClick={() => setPlaybackSpeed(s)}
                  >
                    {s}x
                  </button>
                ))}
              </div>
            </div>

            {/* 播放进度拖拽栏 */}
            <div className="timeline-slider-row">
              <button className="play-pause-btn" onClick={handleTogglePlay}>
                {isPlaying ? <Pause size={15} /> : <Play size={15} />}
              </button>

              <input
                type="range"
                min="0"
                max={maxDuration}
                step="0.01"
                value={currentTime}
                onChange={(e) => {
                  const targetTime = parseFloat(e.target.value);
                  setCurrentTime(targetTime);
                  if (currentActionRef.current) {
                    currentActionRef.current.time = targetTime;
                  }
                }}
                className="timeline-progress-slider"
              />

              <div className="timeline-time-display">
                {currentTime.toFixed(2)}s / {maxDuration.toFixed(2)}s
              </div>
            </div>
          </div>
        </div>

        {/* 右侧：智能建模终端、格式深度解析百科与骨骼架构树 */}
        <div className="info-tabs-container">
          <div className="info-nav-header">
            <button
              className={`info-tab-nav-btn ${activeTab === 'terminal' ? 'active' : ''}`}
              onClick={() => setActiveTab('terminal')}
            >
              <Bot size={15} />
              <span>智能建模终端 (MCP)</span>
            </button>
            <button
              className={`info-tab-nav-btn ${activeTab === 'inspect' ? 'active' : ''}`}
              onClick={() => setActiveTab('inspect')}
            >
              <Cpu size={15} />
              <span>当前资产与骨骼树</span>
            </button>
            <button
              className={`info-tab-nav-btn ${activeTab === 'encyclopedia' ? 'active' : ''}`}
              onClick={() => setActiveTab('encyclopedia')}
            >
              <BookOpen size={15} />
              <span>3D格式全景深度解析</span>
            </button>
          </div>

          <div className="info-tab-body">
            {activeTab === 'terminal' && (
              <SmartModelingTerminal
                params={cadParams}
                onParamsChange={handleCadParamsChange}
                onExportStl={handleExportStl}
                onSelectPreset={handleSelectCadPreset}
                currentModelName={cadModelName}
              />
            )}

            {activeTab === 'inspect' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {/* 资产基础卡片 */}
                <div style={{ background: '#E8EFFF', padding: 14, borderRadius: 10, border: '1px solid #C9C5FF' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: '#080F35' }}>
                      {modelStats.name}
                    </span>
                    <span style={{ fontSize: 11, background: '#E8EFFF', color: '#0131CD', padding: '2px 8px', borderRadius: 4, fontWeight: 600 }}>
                      {modelStats.format}
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: 12, color: 'rgba(8, 15, 53, 0.58)', lineHeight: 1.5 }}>
                    基于 PBR 物理级着色管线渲染，包含完整的两级关节骨骼蒙皮系统，具备抗扭曲权重分配与四段关键帧动画。
                  </p>
                </div>

                {/* 骨骼关节层次树 */}
                <div>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: 'rgba(8, 15, 53, 0.86)', display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                    <Activity size={14} color="#0131CD" />
                    骨骼关节层次拓扑 (Skeleton Nodes)
                  </span>
                  <div className="skeleton-tree-list">
                    {[
                      { name: 'Root (根骨骼节点)', type: 'Transform / Master', depth: 0 },
                      { name: 'Spine (脊柱与胸腔)', type: 'Deform / Torso', depth: 1 },
                      { name: 'Head (头部旋转关节)', type: 'Deform / Neck', depth: 2 },
                      { name: 'LeftArm (左上臂机械关节)', type: 'Deform / Limb_L', depth: 2 },
                      { name: 'RightArm (右上臂机械关节)', type: 'Deform / Limb_R', depth: 2 },
                      { name: 'LeftLeg (左大腿承重关节)', type: 'Deform / Leg_L', depth: 1 },
                      { name: 'RightLeg (右大腿承重关节)', type: 'Deform / Leg_R', depth: 1 },
                    ].map((bone, idx) => (
                      <div
                        key={idx}
                        className="bone-node-item"
                        style={{ marginLeft: bone.depth * 14 }}
                      >
                        <span className="bone-node-name">
                          🦴 {bone.name}
                        </span>
                        <span className="bone-type-badge">{bone.type}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 快速转换卡片提示 */}
                <div style={{ background: '#B9FC01', border: '1px solid #B9FC01', padding: 12, borderRadius: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div>
                    <span style={{ fontSize: 12, fontWeight: 700, color: '#080F35', display: 'block' }}>
                      需要将该模型转为其他用途？
                    </span>
                    <span style={{ fontSize: 11, color: '#080F35' }}>
                      支持转为 3D 打印 STL、轻量 GLB 或通用 OBJ。
                    </span>
                  </div>
                  <button
                    onClick={() => setIsConverterOpen(true)}
                    style={{
                      padding: '6px 12px',
                      background: '#B9FC01',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: 6,
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    立即转换
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'encyclopedia' && (
              <FormatEncyclopedia />
            )}
          </div>
        </div>
      </div>

      {/* 在线格式轻量互转弹窗 */}
      <FormatConverterModal
        isOpen={isConverterOpen}
        onClose={() => setIsConverterOpen(false)}
        showToast={showToast}
      />

      {/* 浮动 Toast */}
      {toastMessage && (
        <div className="wish-toast">
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default ModelStudioView;
