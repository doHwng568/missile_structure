import * as THREE from 'three';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import type { RocketDesign } from '../model/types.ts';
import { disposeObjectTree } from './disposal.ts';
import {
  buildFinGeometries,
  buildFuselageGeometry,
  buildWingGeometry,
} from './geometryBuilders.ts';

/**
 * Tạo dữ liệu nhị phân STL của phần vỏ ngoài (thân + cánh liền + vây đứng)
 * theo đơn vị mm thật, tự xoay về trục Z hướng lên phù hợp cho phần mềm slice in 3D.
 */
export function buildAirframeStlBuffer(design: RocketDesign): ArrayBuffer {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial();

  const fuselageGeom = buildFuselageGeometry(design.fuselage);
  const fuselageMesh = new THREE.Mesh(fuselageGeom, mat);
  group.add(fuselageMesh);

  // Khi in 3D, xuất cánh liền nguyên tấm (không cắt khe elevon)
  const wingGeom = buildWingGeometry(design.wing, design.fuselage.diameterMm, false);
  const wingMesh = new THREE.Mesh(wingGeom, mat);
  group.add(wingMesh);

  const fins = buildFinGeometries(design.fin, design.wing, design.fuselage.diameterMm);
  for (const finItem of fins) {
    const finMesh = new THREE.Mesh(finItem.geometry, mat);
    finMesh.position.set(...finItem.position);
    group.add(finMesh);
  }

  // Đổi từ hệ Three.js (Y-up) sang hệ slicer in 3D (Z-up)
  group.rotation.x = Math.PI / 2;
  group.updateMatrixWorld(true);

  const exporter = new STLExporter();
  const dataView = exporter.parse(group, { binary: true });
  disposeObjectTree(group);
  mat.dispose();

  if (dataView instanceof DataView) {
    const copy = new Uint8Array(dataView.byteLength);
    copy.set(new Uint8Array(dataView.buffer, dataView.byteOffset, dataView.byteLength));
    return copy.buffer;
  }

  const encoded = new TextEncoder().encode(dataView);
  return encoded.buffer;
}

/**
 * Tải xuống file STL của vỏ ngoài mô hình.
 */
export function downloadAirframeStl(design: RocketDesign, fileName: string): void {
  const buffer = buildAirframeStlBuffer(design);
  const blob = new Blob([buffer], { type: 'model/stl' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
