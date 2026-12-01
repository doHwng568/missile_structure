import { DEFAULTS } from '../config.ts';
import type { FullCalculationResult, RocketDesign } from '../model/types.ts';
import { resolveFinCgX, resolveFinLeX } from './geometry.ts';
import { calculateDesignMassAndCg } from './mass.ts';
import { calculatePerformance } from './performance.ts';
import { calculateStability } from './stability.ts';
import { calculateBalanceSuggestions } from './suggestions.ts';
import { calculateWingMetrics } from './wing.ts';

/**
 * Chạy toàn bộ chuỗi tính toán thuần cho một bản thiết kế RocketDesign.
 * Không phụ thuộc DOM hay trình duyệt.
 */
export function calculateRocketDesign(
  design: RocketDesign,
  ballastTargetXMm: number = DEFAULTS.BALLAST_DEFAULT_X_MM,
): FullCalculationResult {
  const wing = calculateWingMetrics(design.wing);
  const massCg = calculateDesignMassAndCg(design);
  const stability = calculateStability(wing, massCg, design.balance);
  const performance = calculatePerformance(design.fuselage, wing, massCg, design.propulsion);
  const suggestions = calculateBalanceSuggestions(
    design,
    massCg,
    stability,
    ballastTargetXMm,
    wing,
  );
  const finLeXMm = resolveFinLeX(design.fin, design.wing);
  const finCgXMm = resolveFinCgX(design.fin, design.wing);

  return {
    wing,
    massCg,
    stability,
    performance,
    suggestions,
    finLeXMm,
    finCgXMm,
  };
}

export * from './autoDesign.ts';
export * from './geometry.ts';
export * from './mass.ts';
export * from './math.ts';
export * from './performance.ts';
export * from './stability.ts';
export * from './suggestions.ts';
export * from './wing.ts';
