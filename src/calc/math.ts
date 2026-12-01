import { PHYSICS, THRESHOLDS } from '../config.ts';

/**
 * Chia an toàn: nếu mẫu số không hợp lệ hoặc gần bằng 0 thì trả về giá trị fallback (mặc định 0).
 */
export function safeDivide(numerator: number, denominator: number, fallback = 0): number {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator)) {
    return fallback;
  }
  if (Math.abs(denominator) <= THRESHOLDS.NUMERIC_EPSILON) {
    return fallback;
  }
  const result = numerator / denominator;
  return Number.isFinite(result) ? result : fallback;
}

/**
 * Chuyển đổi độ (°) sang radian.
 */
export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Chuyển đổi radian sang độ (°).
 */
export function radToDeg(rad: number): number {
  return (rad * 180) / Math.PI;
}

/**
 * Quy đổi diện tích từ mm² sang dm² (1 dm² = 10,000 mm²).
 */
export function mm2ToDm2(areaMm2: number): number {
  return areaMm2 / 10_000;
}

/**
 * Quy đổi diện tích từ mm² sang m² (1 m² = 1,000,000 mm²).
 */
export function mm2ToM2(areaMm2: number): number {
  return areaMm2 / 1_000_000;
}

/**
 * Quy đổi khối lượng (g) sang trọng lượng (N) theo g = 9.80665 m/s².
 */
export function gramsToNewtons(grams: number): number {
  return (grams / 1000) * PHYSICS.GRAVITY_MS2;
}

/**
 * Quy đổi lực (N) sang gram-lực (g).
 */
export function newtonsToGrams(newtons: number): number {
  return (newtons * 1000) / PHYSICS.GRAVITY_MS2;
}

/**
 * Giới hạn giá trị trong đoạn [min, max].
 */
export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}
