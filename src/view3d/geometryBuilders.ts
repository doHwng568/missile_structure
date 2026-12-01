import * as THREE from 'three';
import { fuselageRadiusAtX, resolveFinLeX } from '../calc/geometry.ts';
import { VIEW3D } from '../config.ts';
import type { FinSpec, FuselageSpec, RocketDesign, WingSpec } from '../model/types.ts';
import type { CameraPose, CameraPreset } from './types.ts';

export interface ElevonSpec3D {
  side: 'left' | 'right';
  geometry: THREE.BufferGeometry;
  hingeOrigin: THREE.Vector3;
  hingeAxis: THREE.Vector3;
}

/**
 * Lấy danh sách điểm biên dạng (r, x) của thân tên lửa dùng cho LatheGeometry.
 * Đảm bảo đóng kín ở mũi (0, 0) và đáy đuôi (0, L) để tạo khối kín.
 */
export function buildFuselageLathePoints(fuselage: FuselageSpec): THREE.Vector2[] {
  const L = Math.max(10, fuselage.lengthMm);
  const Ln = Math.max(0, Math.min(L, fuselage.noseLengthMm));
  const R = Math.max(1, fuselage.diameterMm / 2);
  const steps = VIEW3D.NOSE_PROFILE_SEGMENTS;

  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0)];

  if (Ln > 0) {
    for (let i = 1; i <= steps; i++) {
      const x = (Ln * i) / steps;
      pts.push(new THREE.Vector2(fuselageRadiusAtX(fuselage, x), x));
    }
  } else {
    pts.push(new THREE.Vector2(R, 0));
  }

  if (L > Ln) {
    pts.push(new THREE.Vector2(R, L));
  }
  // Đóng kín vách đuôi
  pts.push(new THREE.Vector2(0, L));
  return pts;
}

/**
 * Dựng LatheGeometry cho vỏ thân theo hệ Three.js:
 * mũi tại X = 0, đuôi tại X = +L, trục đối xứng dọc trục X.
 */
export function buildFuselageGeometry(fuselage: FuselageSpec): THREE.LatheGeometry {
  const points = buildFuselageLathePoints(fuselage);
  const geom = new THREE.LatheGeometry(points, VIEW3D.FUSELAGE_RADIAL_SEGMENTS);
  // LatheGeometry quay quanh trục Y; xoay -90° quanh Z để biến trục Y thành trục +X
  geom.rotateZ(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Tính tọa độ x mép trước và mép sau tại nửa sải y >= 0.
 */
function wingEdgeAtSpanY(
  wing: WingSpec,
  absY: number,
): { leX: number; teX: number; chord: number } {
  const halfB = Math.max(1, wing.spanMm / 2);
  const t = Math.min(1, Math.max(0, absY / halfB));
  const leX = wing.xWingRootMm + t * wing.tipOffsetMm;
  const chord = wing.rootChordMm + t * (wing.tipChordMm - wing.rootChordMm);
  return { leX, teX: leX + chord, chord };
}

/**
 * Tính vùng khuyết elevon trên cánh (nếu sải cánh đủ rộng ngoài thân).
 */
function resolveElevonSpanBounds(
  wing: WingSpec,
  fuselageDiameterMm: number,
): { enabled: boolean; yIn: number; yOut: number; elevonChord: number } {
  const halfB = wing.spanMm / 2;
  const yIn = fuselageDiameterMm / 2 + 8;
  const yOut = halfB - 8;
  const minChord = Math.min(wing.rootChordMm, wing.tipChordMm);
  const elevonChord = Math.min(
    VIEW3D.ELEVON_MAX_CHORD_MM,
    Math.max(12, wing.rootChordMm * VIEW3D.ELEVON_CHORD_RATIO),
  );
  const enabled = yOut - yIn >= 20 && minChord > elevonChord + 15;
  return { enabled, yIn, yOut, elevonChord };
}

/**
 * Dựng ExtrudeGeometry cho cánh delta nằm ngang trên mặt phẳng XZ (Y_three = 0),
 * có vát mép nhẹ và chừa khoang gắn elevon (nếu `withElevonCutout = true`).
 */
export function buildWingGeometry(
  wing: WingSpec,
  fuselageDiameterMm: number,
  withElevonCutout = true,
): THREE.ExtrudeGeometry {
  const halfB = Math.max(2, wing.spanMm / 2);
  const cr = Math.max(2, wing.rootChordMm);
  const ct = Math.max(0, wing.tipChordMm);
  const tipOffset = wing.tipOffsetMm;
  const xRoot = wing.xWingRootMm;
  const thickness = Math.max(1, wing.thicknessMm);

  const shape = new THREE.Shape();
  // Tạo hình trong hệ 2D (xShape = x_rocket, yShape = y_rocket)
  shape.moveTo(xRoot, 0);
  shape.lineTo(xRoot + tipOffset, halfB);
  shape.lineTo(xRoot + tipOffset + ct, halfB);

  const elevon = resolveElevonSpanBounds(wing, fuselageDiameterMm);
  if (withElevonCutout && elevon.enabled) {
    const outEdge = wingEdgeAtSpanY(wing, elevon.yOut);
    const inEdge = wingEdgeAtSpanY(wing, elevon.yIn);
    shape.lineTo(outEdge.teX, elevon.yOut);
    shape.lineTo(outEdge.teX - elevon.elevonChord, elevon.yOut);
    shape.lineTo(inEdge.teX - elevon.elevonChord, elevon.yIn);
    shape.lineTo(inEdge.teX, elevon.yIn);
    shape.lineTo(xRoot + cr, 0);
    shape.lineTo(inEdge.teX, -elevon.yIn);
    shape.lineTo(inEdge.teX - elevon.elevonChord, -elevon.yIn);
    shape.lineTo(outEdge.teX - elevon.elevonChord, -elevon.yOut);
    shape.lineTo(outEdge.teX, -elevon.yOut);
  } else {
    shape.lineTo(xRoot + cr, 0);
  }

  shape.lineTo(xRoot + tipOffset + ct, -halfB);
  shape.lineTo(xRoot + tipOffset, -halfB);
  shape.closePath();

  const bevelSize = Math.min(2.5, thickness * 0.3);
  const bevelThickness = Math.min(2, thickness * 0.28);
  const extrudeDepth = Math.max(0.5, thickness - bevelThickness * 2);

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeDepth,
    bevelEnabled: thickness >= 3,
    bevelThickness,
    bevelSize,
    bevelSegments: 2,
  });

  // Đưa tâm độ dày (Z_extrude) về 0 rồi xoay -90° quanh X:
  // (xShape, yShape, zExtrude) -> (xShape, zExtrude, -yShape) = (x_rocket, z_rocket, -y_rocket)
  geom.translate(0, 0, -extrudeDepth / 2);
  geom.rotateX(-Math.PI / 2);
  geom.computeVertexNormals();
  return geom;
}

/**
 * Dựng cặp hình học Elevon trái & phải cùng trục bản lề 3D để minh họa góc lái ±.
 */
export function buildElevonSpecs(wing: WingSpec, fuselageDiameterMm: number): ElevonSpec3D[] {
  const elevon = resolveElevonSpanBounds(wing, fuselageDiameterMm);
  if (!elevon.enabled) {
    return [];
  }

  const inEdge = wingEdgeAtSpanY(wing, elevon.yIn);
  const outEdge = wingEdgeAtSpanY(wing, elevon.yOut);
  const thickness = Math.max(1, wing.thicknessMm * 0.85);

  const specs: ElevonSpec3D[] = [];
  for (const side of ['left', 'right'] as const) {
    const sign = side === 'right' ? 1 : -1;
    // Bản lề nằm dọc đoạn từ (inHinge, yIn) tới (outHinge, yOut)
    const inHingeX = inEdge.teX - elevon.elevonChord;
    const outHingeX = outEdge.teX - elevon.elevonChord;

    const pIn = new THREE.Vector3(inHingeX, 0, -sign * elevon.yIn);
    const pOut = new THREE.Vector3(outHingeX, 0, -sign * elevon.yOut);

    // Tạo shape trong tọa độ cục bộ tính từ pIn để xoay quanh trục bản lề mượt mà
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.lineTo(elevon.elevonChord - 1, 0);
    shape.lineTo(outEdge.teX - inHingeX, sign * (elevon.yOut - elevon.yIn));
    shape.lineTo(outHingeX - inHingeX, sign * (elevon.yOut - elevon.yIn));
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: false,
    });
    geom.translate(0, 0, -thickness / 2);
    geom.rotateX(-Math.PI / 2);
    geom.computeVertexNormals();

    // Trục bản lề luôn hướng theo chiều từ cánh trái -> cánh phải (+y_rocket = -Z_three)
    // sao cho góc dương (+pitch) bẻ mép sau đi LÊN (trailing edge up).
    const axis =
      side === 'right'
        ? new THREE.Vector3().subVectors(pOut, pIn).normalize()
        : new THREE.Vector3().subVectors(pIn, pOut).normalize();

    specs.push({
      side,
      geometry: geom,
      hingeOrigin: pIn,
      hingeAxis: axis,
    });
  }

  return specs;
}

/**
 * Dựng danh sách mesh geometry và vị trí đặt cho 0 / 1 / 2 vây đứng.
 */
export function buildFinGeometries(
  fin: FinSpec,
  wing: WingSpec,
  fuselageDiameterMm: number,
): Array<{ geometry: THREE.ExtrudeGeometry; position: [number, number, number] }> {
  if (fin.mode === 'none' || fin.heightMm <= 0 || fin.rootChordMm <= 0) {
    return [];
  }

  const leX = resolveFinLeX(fin, wing);
  const h = fin.heightMm;
  const cr = fin.rootChordMm;
  const ct = Math.max(0, fin.tipChordMm);
  const thickness = Math.min(6, Math.max(2, wing.thicknessMm * 0.8));

  const makeFinGeom = (): THREE.ExtrudeGeometry => {
    const shape = new THREE.Shape();
    shape.moveTo(leX, 0);
    shape.lineTo(leX + cr, 0);
    shape.lineTo(leX + cr, h);
    shape.lineTo(leX + (cr - ct), h);
    shape.closePath();

    const geom = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: thickness >= 3,
      bevelThickness: 0.8,
      bevelSize: 0.8,
      bevelSegments: 1,
    });
    geom.translate(0, 0, -thickness / 2);
    geom.computeVertexNormals();
    return geom;
  };

  if (fin.mode === 'single') {
    return [
      {
        geometry: makeFinGeom(),
        position: [0, Math.max(0, fuselageDiameterMm / 2 - 2), 0],
      },
    ];
  }

  const halfB = wing.spanMm / 2;
  return [
    { geometry: makeFinGeom(), position: [0, 0, -halfB] },
    { geometry: makeFinGeom(), position: [0, 0, halfB] },
  ];
}

/**
 * Tính vị trí camera chuẩn tự động căn vừa khung cho 5 góc nhìn (Trước, Sau, Bên, Trên, 3/4)
 * dựa theo tỉ lệ khung hình `aspect` và kích thước mô hình.
 */
export function computeCameraPreset(
  preset: CameraPreset,
  design: RocketDesign,
  aspect = 1.6,
): CameraPose {
  const L = Math.max(50, design.fuselage.lengthMm);
  const b = Math.max(50, design.wing.spanMm);
  const D = Math.max(20, design.fuselage.diameterMm);
  const finH = design.fin.mode !== 'none' ? design.fin.heightMm : 0;
  const propD = design.propulsion.propDiameterMm;

  const halfL = L * 0.5;
  const halfB = b * 0.5;
  const halfVert = Math.max(D * 0.5 + finH, propD * 0.5, 30);

  const safeAspect = Math.max(0.5, Number.isFinite(aspect) ? aspect : 1.6);
  const halfTanV = Math.tan((42 * Math.PI) / 360);
  const halfTanH = halfTanV * safeAspect;
  const minHalfTan = Math.min(halfTanV, halfTanH);

  const centerX = halfL;
  const target: [number, number, number] = [centerX, 0, 0];

  switch (preset) {
    case 'front': {
      const dist = Math.max(halfB / halfTanH, halfVert / halfTanV) * 1.25 + halfL;
      return {
        position: [centerX - dist, D * 0.28, 0],
        target,
        up: [0, 1, 0],
      };
    }
    case 'back': {
      const dist = Math.max(halfB / halfTanH, halfVert / halfTanV) * 1.25 + halfL;
      return {
        position: [centerX + dist, D * 0.28, 0],
        target,
        up: [0, 1, 0],
      };
    }
    case 'side': {
      const dist = Math.max(halfL / halfTanH, halfVert / halfTanV) * 1.22 + halfB;
      return {
        position: [centerX, 0, dist],
        target,
        up: [0, 1, 0],
      };
    }
    case 'top': {
      const dist = Math.max(halfL / halfTanH, halfB / halfTanV) * 1.24;
      return {
        position: [centerX, dist, 0],
        target,
        up: [0, 0, 1],
      };
    }
    case 'iso':
    default: {
      const sphereR = Math.hypot(halfL, halfB, halfVert * 0.6);
      const dist = (sphereR / minHalfTan) * 1.05;
      const dir = new THREE.Vector3(-0.72, 0.56, 0.78).normalize();
      return {
        position: [centerX + dir.x * dist, dir.y * dist, dir.z * dist],
        target,
        up: [0, 1, 0],
      };
    }
  }
}
