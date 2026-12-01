import { PHYSICS, THRESHOLDS } from '../config.ts';
import type {
  BalanceTargetSpec,
  MassCgResult,
  StabilityRating,
  StabilityResult,
  StatusTone,
  WingMetrics,
} from '../model/types.ts';
import { safeDivide } from './math.ts';

/**
 * Chuyển đổi một tỉ lệ % MAC sang tọa độ x (mm tính từ đỉnh mũi).
 */
export function macPercentToXMm(percentMac: number, wing: WingMetrics): number {
  return wing.xMacLeMm + (percentMac / 100) * wing.macMm;
}

/**
 * Tính vị trí CG theo % MAC, điểm trung hòa NP và biên ổn định tĩnh SM.
 *
 * Công thức:
 * - CG_%MAC = (x_CG - x_MAC_LE) / MAC * 100
 * - NP_%MAC = 25 - fuselageNpShiftPercentMac
 * - x_NP = x_MAC_LE + (NP_%MAC / 100) * MAC
 * - SM = (x_NP - x_CG) / MAC
 */
export function calculateStability(
  wing: WingMetrics,
  massCg: MassCgResult,
  balance: BalanceTargetSpec,
): StabilityResult {
  const npShift = Number.isFinite(balance.fuselageNpShiftPercentMac)
    ? balance.fuselageNpShiftPercentMac
    : 0;
  const npPercentMac = PHYSICS.WING_BASE_NP_PERCENT_MAC - npShift;
  const npXMm = macPercentToXMm(npPercentMac, wing);

  const cgTargetPct = Number.isFinite(balance.cgTargetPercentMac) ? balance.cgTargetPercentMac : 20;
  const cgMinPct = Number.isFinite(balance.cgMinPercentMac) ? balance.cgMinPercentMac : 15;
  const cgMaxPct = Number.isFinite(balance.cgMaxPercentMac) ? balance.cgMaxPercentMac : 25;

  const targetCgXMm = macPercentToXMm(cgTargetPct, wing);
  const recommendedCgMinXMm = macPercentToXMm(cgMinPct, wing);
  const recommendedCgMaxXMm = macPercentToXMm(cgMaxPct, wing);

  const hasValidMacAndMass = wing.macMm > 0 && massCg.isValid;
  if (!hasValidMacAndMass) {
    return {
      cgPercentMac: null,
      npPercentMac,
      npXMm,
      targetCgXMm,
      recommendedCgMinXMm,
      recommendedCgMaxXMm,
      staticMargin: null,
      staticMarginPercent: null,
      rating: 'unknown',
      tone: 'muted',
      inRecommendedRange: false,
    };
  }

  const cgPercentMac = safeDivide(massCg.cgXMm - wing.xMacLeMm, wing.macMm, 0) * 100;
  const staticMargin = safeDivide(npXMm - massCg.cgXMm, wing.macMm, 0);
  const staticMarginPercent = staticMargin * 100;

  let rating: StabilityRating;
  let tone: StatusTone;
  if (staticMargin >= THRESHOLDS.STATIC_MARGIN.STABLE_MIN - 1e-4) {
    rating = 'stable';
    tone = 'green';
  } else if (staticMargin >= THRESHOLDS.STATIC_MARGIN.NEUTRAL_MIN) {
    rating = 'neutral';
    tone = 'yellow';
  } else {
    rating = 'unstable';
    tone = 'red';
  }

  const inRecommendedRange = cgPercentMac >= cgMinPct && cgPercentMac <= cgMaxPct;

  return {
    cgPercentMac,
    npPercentMac,
    npXMm,
    targetCgXMm,
    recommendedCgMinXMm,
    recommendedCgMaxXMm,
    staticMargin,
    staticMarginPercent,
    rating,
    tone,
    inRecommendedRange,
  };
}
