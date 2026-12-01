import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createSampleRocketDesign } from '../src/model/defaults.ts';
import {
  buildAirframeStlBuffer,
  buildElevonSpecs,
  buildFinGeometries,
  buildFuselageGeometry,
  buildFuselageLathePoints,
  buildWingGeometry,
  computeCameraPreset,
  disposeObjectTree,
} from '../src/view3d/index.ts';

describe('Phase 3: 3D parametric geometry, camera presets, and STL export', () => {
  it('builds closed fuselage LatheGeometry without NaN vertices across nose profiles', () => {
    const sample = createSampleRocketDesign();

    for (const profile of ['cone', 'ogive', 'parabolic'] as const) {
      const fus = { ...sample.fuselage, noseProfile: profile };
      const pts = buildFuselageLathePoints(fus);
      expect(pts[0]?.x).toBe(0);
      expect(pts[0]?.y).toBe(0);
      expect(pts[pts.length - 1]?.x).toBe(0);
      expect(pts[pts.length - 1]?.y).toBe(fus.lengthMm);

      const geom = buildFuselageGeometry(fus);
      const pos = geom.getAttribute('position');
      expect(pos.count).toBeGreaterThan(50);

      for (let i = 0; i < pos.count; i++) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
      geom.dispose();
    }
  });

  it('builds delta wing ExtrudeGeometry and hinged elevon pair cleanly', () => {
    const sample = createSampleRocketDesign();
    const wingGeom = buildWingGeometry(sample.wing, sample.fuselage.diameterMm, true);
    const pos = wingGeom.getAttribute('position');
    expect(pos.count).toBeGreaterThan(20);
    wingGeom.dispose();

    const elevons = buildElevonSpecs(sample.wing, sample.fuselage.diameterMm);
    expect(elevons).toHaveLength(2);
    for (const ev of elevons) {
      expect(Math.abs(ev.hingeAxis.length() - 1)).toBeLessThan(1e-5);
      ev.geometry.dispose();
    }
  });

  it('builds correct fin count for none, single, and twin modes', () => {
    const sample = createSampleRocketDesign();

    expect(
      buildFinGeometries({ ...sample.fin, mode: 'none' }, sample.wing, sample.fuselage.diameterMm),
    ).toHaveLength(0);

    const single = buildFinGeometries(
      { ...sample.fin, mode: 'single' },
      sample.wing,
      sample.fuselage.diameterMm,
    );
    expect(single).toHaveLength(1);
    single[0]?.geometry.dispose();

    const twin = buildFinGeometries(
      { ...sample.fin, mode: 'twin' },
      sample.wing,
      sample.fuselage.diameterMm,
    );
    expect(twin).toHaveLength(2);
    twin.forEach((f) => f.geometry.dispose());
  });

  it('computes finite camera coordinates for all 5 preset angles and disposes scene trees cleanly', () => {
    const sample = createSampleRocketDesign();
    for (const preset of ['front', 'back', 'side', 'top', 'iso'] as const) {
      const pose = computeCameraPreset(preset, sample);
      [...pose.position, ...pose.target, ...pose.up].forEach((n) => {
        expect(Number.isFinite(n)).toBe(true);
      });
    }

    const group = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(10, 10, 10),
      new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    );
    group.add(mesh);
    disposeObjectTree(group);
    expect(group.children).toHaveLength(0);
  });

  it('exports valid binary STL buffer for outer airframe', () => {
    const sample = createSampleRocketDesign();
    const buf = buildAirframeStlBuffer(sample);

    // Binary STL: 80-byte header + 4-byte uint32 triangle count + 50 bytes per triangle
    expect(buf.byteLength).toBeGreaterThan(84);
    const view = new DataView(buf);
    const triangleCount = view.getUint32(80, true);
    expect(triangleCount).toBeGreaterThan(50);
    expect(buf.byteLength).toBe(84 + triangleCount * 50);
  });
});
