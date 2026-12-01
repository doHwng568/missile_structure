import { PHYSICS } from '../config.ts';
import type { WingMetrics, WingSpec } from '../model/types.ts';
import { degToRad, mm2ToDm2, mm2ToM2, radToDeg, safeDivide } from './math.ts';

/**
 * Tính góc quét mép trước cánh (độ) từ độ lệch tipOffset (mm) và sải cánh b (mm).
 * Công thức: Λ_LE = atan(tipOffset / (b / 2)) * 180 / π
 */
export function sweepDegFromTipOffset(tipOffsetMm: number, spanMm: number): number {
  if (!Number.isFinite(tipOffsetMm) || !Number.isFinite(spanMm) || spanMm <= 0) {
    return 0;
  }
  return radToDeg(Math.atan2(tipOffsetMm, spanMm / 2));
}

/**
 * Tính độ lệch mép trước tipOffset (mm) từ góc quét mép trước (độ) và sải cánh b (mm).
 * Công thức: tipOffset = (b / 2) * tan(Λ_LE * π / 180)
 * Giới hạn góc trong (-89°, 89°) để tránh tan(90°) -> Infinity.
 */
export function tipOffsetFromSweepDeg(sweepDeg: number, spanMm: number): number {
  if (!Number.isFinite(sweepDeg) || !Number.isFinite(spanMm) || spanMm <= 0) {
    return 0;
  }
  const safeDeg = Math.max(-89, Math.min(89, sweepDeg));
  return (spanMm / 2) * Math.tan(degToRad(safeDeg));
}

/**
 * Tính vị trí tâm khối lượng cánh (mm từ đỉnh mũi).
 * Mặc định tự ước lượng ở 40% dây cung gốc: xWingRoot + 0.4 * cr.
 */
export function resolveWingCgX(wing: WingSpec): number {
  if (wing.autoWingCg) {
    return (
      Math.max(0, wing.xWingRootMm) +
      PHYSICS.DEFAULT_WING_CG_CHORD_RATIO * Math.max(0, wing.rootChordMm)
    );
  }
  return Number.isFinite(wing.wingCgXMm) ? Math.max(0, wing.wingCgXMm) : 0;
}

/**
 * Tính toàn bộ thông số hình học & khí động cơ bản của cánh hình thang / delta.
 * Đầu vào: WingSpec (đơn vị mm, g).
 * Đầu ra: WingMetrics (mm², dm², m², mm, độ, tỉ lệ không thứ nguyên).
 */
export function calculateWingMetrics(wing: WingSpec): WingMetrics {
  const b = Number.isFinite(wing.spanMm) ? Math.max(0, wing.spanMm) : 0;
  const cr = Number.isFinite(wing.rootChordMm) ? Math.max(0, wing.rootChordMm) : 0;
  const ct = Number.isFinite(wing.tipChordMm) ? Math.max(0, wing.tipChordMm) : 0;
  const tipOffset = Number.isFinite(wing.tipOffsetMm) ? wing.tipOffsetMm : 0;
  const xWingRoot = Number.isFinite(wing.xWingRootMm) ? wing.xWingRootMm : 0;

  // S = (cr + ct) / 2 * b
  const areaMm2 = ((cr + ct) / 2) * b;
  const areaDm2 = mm2ToDm2(areaMm2);
  const areaM2 = mm2ToM2(areaMm2);

  // MAC = (2/3) * (cr + ct - (cr * ct) / (cr + ct))
  const chordSum = cr + ct;
  const macMm = chordSum > 0 ? (2 / 3) * (chordSum - safeDivide(cr * ct, chordSum, 0)) : 0;

  // y_MAC = (b / 6) * (cr + 2 * ct) / (cr + ct)
  const yMacMm = chordSum > 0 ? (b / 6) * safeDivide(cr + 2 * ct, chordSum, 0) : 0;

  // x_MAC_LE = xWingRoot + y_MAC * (tipOffset / (b / 2))
  const halfSpan = b / 2;
  const slope = halfSpan > 0 ? safeDivide(tipOffset, halfSpan, 0) : 0;
  const xMacLeMm = xWingRoot + yMacMm * slope;

  const leadingEdgeSweepDeg = sweepDegFromTipOffset(tipOffset, b);
  const aspectRatio = areaMm2 > 0 ? safeDivide(b * b, areaMm2, 0) : 0;
  const wingCgXMm = resolveWingCgX(wing);

  return {
    areaMm2,
    areaDm2,
    areaM2,
    macMm,
    yMacMm,
    xMacLeMm,
    leadingEdgeSweepDeg,
    aspectRatio,
    wingCgXMm,
  };
}
