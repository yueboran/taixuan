import * as THREE from 'three';
import { CadParams } from './SmartModelingTerminal';

/**
 * 获取材质 PBR 参数
 */
export function getCadMaterial(type: CadParams['materialType']): THREE.Material {
  switch (type) {
    case 'aluminum':
      return new THREE.MeshStandardMaterial({
        color: 0xd1d5db,
        metalness: 0.88,
        roughness: 0.22,
      });
    case 'steel':
      return new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.92,
        roughness: 0.35,
      });
    case 'brass':
      return new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        metalness: 0.78,
        roughness: 0.28,
      });
    case 'titanium':
      return new THREE.MeshStandardMaterial({
        color: 0x475569,
        metalness: 0.95,
        roughness: 0.18,
      });
    default:
      return new THREE.MeshStandardMaterial({
        color: 0x6366f1,
        metalness: 0.85,
        roughness: 0.25,
      });
  }
}

/**
 * 依据参数实时构建 3D 参数化 CAD 几何拓扑
 * 采用 2D 草图约束与孔洞挖除 (Shape with Holes) + 拉伸成型 (ExtrudeGeometry)
 */
export function buildParametricCadMesh(p: CadParams): THREE.Group {
  const group = new THREE.Group();
  group.name = 'ParametricCadModel';

  const mat = getCadMaterial(p.materialType);

  // 1. 基体法兰盘 (带有中心大孔与螺栓孔圆周阵列)
  const flangeShape = new THREE.Shape();
  flangeShape.absarc(0, 0, p.baseRadius, 0, Math.PI * 2, false);

  // 挖除中心主孔
  const boreHole = new THREE.Path();
  boreHole.absarc(0, 0, p.boreRadius, 0, Math.PI * 2, true);
  flangeShape.holes.push(boreHole);

  // 挖除四周螺栓孔阵列 (PCD 阵列)
  if (p.boltCount > 0 && p.boltRadius > 0 && p.boltPcd > 0) {
    for (let i = 0; i < p.boltCount; i++) {
      const angle = (i * 2 * Math.PI) / p.boltCount;
      const hx = Math.cos(angle) * p.boltPcd;
      const hy = Math.sin(angle) * p.boltPcd;
      const boltHole = new THREE.Path();
      boltHole.absarc(hx, hy, p.boltRadius, 0, Math.PI * 2, true);
      flangeShape.holes.push(boltHole);
    }
  }

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    depth: p.baseHeight,
    bevelEnabled: p.filletRadius > 0,
    bevelSegments: 4,
    steps: 1,
    bevelSize: Math.min(p.filletRadius, 2),
    bevelThickness: Math.min(p.filletRadius, 2),
  };

  const baseGeom = new THREE.ExtrudeGeometry(flangeShape, extrudeSettings);
  baseGeom.center();
  baseGeom.rotateX(-Math.PI / 2); // 保持水平朝上
  baseGeom.translate(0, p.baseHeight / 2, 0);

  const baseMesh = new THREE.Mesh(baseGeom, mat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // 2. 轴套凸台 (Boss Hub)
  if (p.bossHeight > 0 && p.bossRadius > p.boreRadius) {
    const hubShape = new THREE.Shape();
    hubShape.absarc(0, 0, p.bossRadius, 0, Math.PI * 2, false);

    const hubBore = new THREE.Path();
    hubBore.absarc(0, 0, p.boreRadius, 0, Math.PI * 2, true);
    hubShape.holes.push(hubBore);

    const hubSettings: THREE.ExtrudeGeometryOptions = {
      depth: p.bossHeight,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 1,
      bevelThickness: 1,
    };

    const hubGeom = new THREE.ExtrudeGeometry(hubShape, hubSettings);
    hubGeom.center();
    hubGeom.rotateX(-Math.PI / 2);
    hubGeom.translate(0, p.baseHeight + p.bossHeight / 2, 0);

    const hubMesh = new THREE.Mesh(hubGeom, mat);
    hubMesh.castShadow = true;
    hubMesh.receiveShadow = true;
    group.add(hubMesh);
  }

  return group;
}

/**
 * 导出真实的 ASCII STL 3D 打印标准切片格式并触发浏览器下载
 */
export function exportStlFile(modelGroup: THREE.Group, filename = 'SolidCraft_Model.stl') {
  let stlString = 'solid SolidCraft_Model\n';

  modelGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      const geom = mesh.geometry.clone();
      geom.applyMatrix4(mesh.matrixWorld);

      const pos = geom.attributes.position;
      if (!pos) return;

      for (let i = 0; i < pos.count; i += 3) {
        const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
        const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1);
        const cx = pos.getX(i + 2), cy = pos.getY(i + 2), cz = pos.getZ(i + 2);

        stlString += `  facet normal 0 0 0\n    outer loop\n`;
        stlString += `      vertex ${ax.toFixed(4)} ${ay.toFixed(4)} ${az.toFixed(4)}\n`;
        stlString += `      vertex ${bx.toFixed(4)} ${by.toFixed(4)} ${bz.toFixed(4)}\n`;
        stlString += `      vertex ${cx.toFixed(4)} ${cy.toFixed(4)} ${cz.toFixed(4)}\n`;
        stlString += `    endloop\n  endfacet\n`;
      }
    }
  });

  stlString += 'endsolid SolidCraft_Model\n';

  const blob = new Blob([stlString], { type: 'text/plain' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename.endsWith('.stl') ? filename : `${filename}.stl`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}
