import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { VIEW3D } from '../config.ts';
import {
  classifyComponentRole,
  getComponentColor,
  resolveComponentVisualY,
} from '../drawing/helpers.ts';
import type { FullCalculationResult, RocketDesign, ThemeMode } from '../model/types.ts';
import { disposeObjectTree } from './disposal.ts';
import {
  buildElevonSpecs,
  buildFinGeometries,
  buildFuselageGeometry,
  buildWingGeometry,
  computeCameraPreset,
  type ElevonSpec3D,
} from './geometryBuilders.ts';
import { createLabelSprite } from './spriteLabels.ts';
import type { CameraPreset, View3DOptions } from './types.ts';

export interface RocketSceneController {
  rebuild: (
    design: RocketDesign,
    calc: FullCalculationResult,
    options: View3DOptions,
    theme: ThemeMode,
  ) => void;
  updateDisplayOptions: (options: View3DOptions, theme: ThemeMode) => void;
  updateElevons: (pitchDeg: number, rollDeg: number) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setVisible: (visible: boolean) => void;
  capturePngDataUrl: () => string;
  dispose: () => void;
}

interface ElevonRuntimeMesh {
  mesh: THREE.Mesh;
  spec: ElevonSpec3D;
}

export function createRocketSceneController(
  container: HTMLElement,
  onWebglError: () => void,
): RocketSceneController | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    onWebglError();
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#111824');

  const camera = new THREE.PerspectiveCamera(42, 16 / 10, 2, 12000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 80;
  controls.maxDistance = 5000;

  // Ánh sáng dịu trung tính (3 nguồn nhẹ)
  const hemiLight = new THREE.HemisphereLight('#f8fafc', '#334155', 1.1);
  const keyLight = new THREE.DirectionalLight('#ffffff', 1.25);
  keyLight.position.set(-400, 750, 600);
  const rimLight = new THREE.DirectionalLight('#cbd5e1', 0.55);
  rimLight.position.set(600, -350, -500);
  scene.add(hemiLight, keyLight, rimLight);

  const modelRoot = new THREE.Group();
  const gridGroup = new THREE.Group();
  scene.add(gridGroup, modelRoot);

  let fuselageMesh: THREE.Mesh | null = null;
  let fuselageMat: THREE.MeshStandardMaterial | null = null;
  let componentsGroup: THREE.Group | null = null;
  let labelsGroup: THREE.Group | null = null;
  let aeroGroup: THREE.Group | null = null;
  let elevonRuntimes: ElevonRuntimeMesh[] = [];

  let latestDesign: RocketDesign | null = null;
  let hasSetInitialCamera = false;
  let isVisible = false;
  let rafId: number | null = null;

  function applyThemeBackground(theme: ThemeMode): void {
    scene.background = new THREE.Color(theme === 'light' ? '#e2e8f0' : '#111824');
  }

  function rebuildFloorGrid(design: RocketDesign, visible: boolean): void {
    disposeObjectTree(gridGroup);
    const L = Math.max(200, design.fuselage.lengthMm);
    const b = Math.max(200, design.wing.spanMm);
    const maxDim = Math.max(L, b);
    const step = VIEW3D.FLOOR_GRID_STEP_MM;
    const gridSize = Math.ceil((maxDim * 1.8) / step) * step;
    const divisions = Math.max(4, Math.round(gridSize / step));

    const grid = new THREE.GridHelper(gridSize, divisions, '#475569', '#334155');
    const floorOffset = Math.max(
      design.fuselage.diameterMm / 2 + 30,
      design.propulsion.propDiameterMm / 2 + 20,
      60,
    );
    grid.position.set(L / 2, -floorOffset, 0);
    gridGroup.add(grid);
    gridGroup.visible = visible;
  }

  function applyCameraPose(preset: CameraPreset, design: RocketDesign): void {
    const pose = computeCameraPreset(preset, design, camera.aspect);
    camera.up.set(...pose.up);
    camera.position.set(...pose.position);
    controls.target.set(...pose.target);
    controls.update();
  }

  function updateElevons(pitchDeg: number, rollDeg: number): void {
    const maxDeg = VIEW3D.ELEVON_MAX_DEFLECTION_DEG;
    for (const item of elevonRuntimes) {
      const signRoll = item.spec.side === 'left' ? 1 : -1;
      const totalDeg = Math.max(-maxDeg, Math.min(maxDeg, pitchDeg + signRoll * rollDeg));
      const rad = (totalDeg * Math.PI) / 180;
      item.mesh.quaternion.setFromAxisAngle(item.spec.hingeAxis, rad);
    }
    if (isVisible) {
      renderer.render(scene, camera);
    }
  }

  function applyVisibilityAndMaterial(options: View3DOptions, theme: ThemeMode): void {
    applyThemeBackground(theme);
    if (fuselageMat) {
      fuselageMat.transparent = options.translucentShell;
      fuselageMat.opacity = options.translucentShell ? VIEW3D.TRANSLUCENT_SHELL_OPACITY : 1;
      fuselageMat.depthWrite = !options.translucentShell;
      fuselageMat.needsUpdate = true;
    }
    if (fuselageMesh) {
      fuselageMesh.renderOrder = options.translucentShell ? 4 : 0;
    }
    if (componentsGroup) {
      componentsGroup.visible = options.showComponents;
    }
    if (labelsGroup) {
      labelsGroup.visible = options.showLabels && options.showComponents;
    }
    if (aeroGroup) {
      aeroGroup.visible = options.showAero;
    }
    gridGroup.visible = options.showGrid;
  }

  function rebuild(
    design: RocketDesign,
    calc: FullCalculationResult,
    options: View3DOptions,
    theme: ThemeMode,
  ): void {
    latestDesign = design;
    disposeObjectTree(modelRoot);
    elevonRuntimes = [];
    fuselageMesh = null;
    fuselageMat = null;

    const D = Math.max(10, design.fuselage.diameterMm);
    const L = Math.max(20, design.fuselage.lengthMm);

    // 1. Thân tên lửa (LatheGeometry)
    const fGeom = buildFuselageGeometry(design.fuselage);
    fuselageMat = new THREE.MeshStandardMaterial({
      color: VIEW3D.COLORS.FUSELAGE,
      roughness: 0.45,
      metalness: 0.12,
      transparent: options.translucentShell,
      opacity: options.translucentShell ? VIEW3D.TRANSLUCENT_SHELL_OPACITY : 1,
      depthWrite: !options.translucentShell,
      side: options.translucentShell ? THREE.DoubleSide : THREE.FrontSide,
    });
    fuselageMesh = new THREE.Mesh(fGeom, fuselageMat);
    modelRoot.add(fuselageMesh);

    // 2. Cánh delta chính (ExtrudeGeometry)
    const wGeom = buildWingGeometry(design.wing, D, true);
    const wingMat = new THREE.MeshStandardMaterial({
      color: VIEW3D.COLORS.WING,
      roughness: 0.55,
      metalness: 0.08,
    });
    const wingMesh = new THREE.Mesh(wGeom, wingMat);
    modelRoot.add(wingMesh);

    // 3. Cặp cánh lái Elevon
    const elevonSpecs = buildElevonSpecs(design.wing, D);
    const elevonMat = new THREE.MeshStandardMaterial({
      color: VIEW3D.COLORS.ELEVON,
      roughness: 0.45,
      metalness: 0.1,
    });
    for (const spec of elevonSpecs) {
      const eMesh = new THREE.Mesh(spec.geometry, elevonMat.clone());
      eMesh.position.copy(spec.hingeOrigin);
      modelRoot.add(eMesh);
      elevonRuntimes.push({ mesh: eMesh, spec });
    }
    elevonMat.dispose();

    // 4. Vây đứng (0 / 1 / 2)
    const fins = buildFinGeometries(design.fin, design.wing, D);
    if (fins.length > 0) {
      const finMat = new THREE.MeshStandardMaterial({
        color: VIEW3D.COLORS.FIN,
        roughness: 0.5,
        metalness: 0.1,
      });
      for (const f of fins) {
        const finMesh = new THREE.Mesh(f.geometry, finMat.clone());
        finMesh.position.set(...f.position);
        modelRoot.add(finMesh);
      }
      finMat.dispose();
    }

    // 5. Đĩa cánh quạt (vòng tròn mờ + 2 cánh quạt đơn giản)
    const propD = Math.max(0, design.propulsion.propDiameterMm);
    if (propD > 0) {
      const propComp = design.components.find((c) => classifyComponentRole(c) === 'prop');
      const propX = propComp ? propComp.xMm : L + 6;
      const propGroup = new THREE.Group();
      propGroup.position.set(propX, 0, 0);

      const discGeom = new THREE.CircleGeometry(propD / 2, 36);
      discGeom.rotateY(Math.PI / 2);
      const discMat = new THREE.MeshBasicMaterial({
        color: VIEW3D.COLORS.PROP_DISC,
        transparent: true,
        opacity: 0.22,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const discMesh = new THREE.Mesh(discGeom, discMat);

      const ringGeom = new THREE.RingGeometry(propD / 2 - 2, propD / 2, 48);
      ringGeom.rotateY(Math.PI / 2);
      const ringMat = new THREE.MeshBasicMaterial({
        color: VIEW3D.COLORS.PROP_DISC,
        transparent: true,
        opacity: 0.7,
        side: THREE.DoubleSide,
      });
      const ringMesh = new THREE.Mesh(ringGeom, ringMat);

      // Thanh cánh quạt tượng trưng + chụp mũi motor
      const bladeGeom = new THREE.BoxGeometry(2.5, propD * 0.94, 12);
      const bladeMat = new THREE.MeshStandardMaterial({
        color: '#38bdf8',
        roughness: 0.4,
      });
      const bladeMesh = new THREE.Mesh(bladeGeom, bladeMat);
      bladeMesh.rotation.x = Math.PI / 6;

      propGroup.add(discMesh, ringMesh, bladeMesh);
      modelRoot.add(propGroup);
    }

    // 6. Linh kiện bên trong & nhãn Sprite
    componentsGroup = new THREE.Group();
    labelsGroup = new THREE.Group();
    design.components.forEach((comp, idx) => {
      if (classifyComponentRole(comp) === 'prop') return;
      const color = getComponentColor(comp, idx);
      const visY = resolveComponentVisualY(comp, D);
      const boxGeom = new THREE.BoxGeometry(
        Math.max(4, comp.lengthMm),
        Math.max(4, comp.heightMm),
        Math.max(4, comp.widthMm),
      );
      const boxMat = new THREE.MeshStandardMaterial({
        color,
        roughness: 0.4,
        metalness: 0.1,
      });
      const boxMesh = new THREE.Mesh(boxGeom, boxMat);
      boxMesh.position.set(comp.xMm, 0, -visY);
      componentsGroup?.add(boxMesh);

      // Thanh truyền động (pushrod) đơn giản từ servo tới mép elevon
      const role = classifyComponentRole(comp);
      if (role === 'servo-left' || role === 'servo-right') {
        const teX = design.wing.xWingRootMm + design.wing.rootChordMm * 0.85;
        const rodPts = [
          new THREE.Vector3(comp.xMm + comp.lengthMm / 2, comp.heightMm / 2, -visY),
          new THREE.Vector3(teX, design.wing.thicknessMm / 2 + 2, -visY),
        ];
        const rodGeom = new THREE.BufferGeometry().setFromPoints(rodPts);
        const rodMat = new THREE.LineBasicMaterial({ color: VIEW3D.COLORS.PUSHROD });
        componentsGroup?.add(new THREE.Line(rodGeom, rodMat));
      }

      const sprite = createLabelSprite(comp.name, color, 54);
      if (sprite) {
        const yStagger = visY === 0 ? (idx % 3) * 14 : 0;
        sprite.position.set(comp.xMm, comp.heightMm / 2 + 18 + yStagger, -visY);
        labelsGroup?.add(sprite);
      }
    });
    modelRoot.add(componentsGroup, labelsGroup);

    // 7. Chỉ báo khí động: CG (quả cầu đỏ), NP (xanh), MAC (vàng), vùng CG khuyến nghị (xanh lá)
    aeroGroup = new THREE.Group();
    const markerRadius = Math.max(7, D * 0.13);

    if (calc.massCg.isValid) {
      const cgGeom = new THREE.SphereGeometry(markerRadius, 24, 18);
      const cgMat = new THREE.MeshStandardMaterial({
        color: VIEW3D.COLORS.CG_MARKER,
        emissive: '#7f1d1d',
        roughness: 0.3,
      });
      const cgSphere = new THREE.Mesh(cgGeom, cgMat);
      cgSphere.position.set(calc.massCg.cgXMm, 0, 0);
      aeroGroup.add(cgSphere);

      const cgSprite = createLabelSprite(
        `CG ${calc.massCg.cgXMm.toFixed(1)}mm`,
        VIEW3D.COLORS.CG_MARKER,
        58,
      );
      if (cgSprite) {
        cgSprite.position.set(calc.massCg.cgXMm, D / 2 + 28, 0);
        aeroGroup.add(cgSprite);
      }
    }

    if (calc.wing.macMm > 0) {
      const yMac = calc.wing.yMacMm;
      const macStart = calc.wing.xMacLeMm;
      const macEnd = macStart + calc.wing.macMm;

      // Thanh MAC trên cánh phải (-Z_three)
      const macGeom = new THREE.BoxGeometry(calc.wing.macMm, design.wing.thicknessMm + 4, 5);
      const macMat = new THREE.MeshStandardMaterial({
        color: VIEW3D.COLORS.MAC_MARKER,
        emissive: '#78350f',
      });
      const macMesh = new THREE.Mesh(macGeom, macMat);
      macMesh.position.set(macStart + calc.wing.macMm / 2, 0, -yMac);
      aeroGroup.add(macMesh);

      // Vùng CG khuyến nghị (dải xanh lá trên MAC & trục thân)
      const zoneMin = calc.stability.recommendedCgMinXMm;
      const zoneMax = calc.stability.recommendedCgMaxXMm;
      const zoneWidth = Math.max(2, zoneMax - zoneMin);
      const zoneGeom = new THREE.BoxGeometry(zoneWidth, D + 14, yMac * 2 + 12);
      const zoneMat = new THREE.MeshBasicMaterial({
        color: VIEW3D.COLORS.CG_ZONE,
        transparent: true,
        opacity: 0.18,
        depthWrite: false,
      });
      const zoneMesh = new THREE.Mesh(zoneGeom, zoneMat);
      zoneMesh.position.set(zoneMin + zoneWidth / 2, 0, 0);
      aeroGroup.add(zoneMesh);

      // Điểm NP (quả cầu xanh dương tại tâm & trên MAC)
      const npGeom = new THREE.SphereGeometry(markerRadius * 0.85, 20, 16);
      const npMat = new THREE.MeshStandardMaterial({
        color: VIEW3D.COLORS.NP_MARKER,
        emissive: '#1e3a8a',
      });
      const npCenterSphere = new THREE.Mesh(npGeom, npMat);
      npCenterSphere.position.set(calc.stability.npXMm, 0, 0);
      const npMacSphere = new THREE.Mesh(npGeom.clone(), npMat.clone());
      npMacSphere.position.set(calc.stability.npXMm, 0, -yMac);
      aeroGroup.add(npCenterSphere, npMacSphere);

      const npSprite = createLabelSprite(
        `NP ${calc.stability.npXMm.toFixed(1)}mm`,
        VIEW3D.COLORS.NP_MARKER,
        58,
      );
      if (npSprite) {
        npSprite.position.set(calc.stability.npXMm, -(D / 2 + 28), 0);
        aeroGroup.add(npSprite);
      }
      // Tránh biến unused warning
      void macEnd;
    }

    modelRoot.add(aeroGroup);

    rebuildFloorGrid(design, options.showGrid);
    applyVisibilityAndMaterial(options, theme);
    updateElevons(options.elevonPitchDeg, options.elevonRollDeg);

    if (!hasSetInitialCamera) {
      applyCameraPose('iso', design);
      hasSetInitialCamera = true;
    }
  }

  function updateDisplayOptions(options: View3DOptions, theme: ThemeMode): void {
    applyVisibilityAndMaterial(options, theme);
    updateElevons(options.elevonPitchDeg, options.elevonRollDeg);
  }

  function setCameraPreset(preset: CameraPreset): void {
    if (!latestDesign) return;
    applyCameraPose(preset, latestDesign);
    if (isVisible) {
      renderer.render(scene, camera);
    }
  }

  function handleResize(): void {
    const rect = container.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    if (!hasSetInitialCamera && latestDesign && w > 10 && h > 10) {
      applyCameraPose('iso', latestDesign);
      hasSetInitialCamera = true;
    }
    if (isVisible) {
      renderer.render(scene, camera);
    }
  }

  const resizeObserver = new ResizeObserver(() => {
    handleResize();
  });
  resizeObserver.observe(container);

  function loop(): void {
    if (!isVisible) {
      rafId = null;
      return;
    }
    controls.update();
    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(loop);
  }

  function setVisible(visible: boolean): void {
    isVisible = visible;
    if (visible) {
      handleResize();
      if (rafId === null) {
        rafId = window.requestAnimationFrame(loop);
      }
    } else if (rafId !== null) {
      window.cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function capturePngDataUrl(): string {
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  }

  function dispose(): void {
    setVisible(false);
    resizeObserver.disconnect();
    controls.dispose();
    disposeObjectTree(modelRoot);
    disposeObjectTree(gridGroup);
    renderer.dispose();
    if (renderer.domElement.parentElement === container) {
      container.removeChild(renderer.domElement);
    }
  }

  return {
    rebuild,
    updateDisplayOptions,
    updateElevons,
    setCameraPreset,
    setVisible,
    capturePngDataUrl,
    dispose,
  };
}
