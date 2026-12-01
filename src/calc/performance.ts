import { THRESHOLDS } from '../config.ts';
import type {
  FuselageSpec,
  MassCgResult,
  PerformanceResult,
  PropulsionSpec,
  StatusTone,
  ThrustToWeightLevel,
  WingLoadingLevel,
  WingMetrics,
} from '../model/types.ts';
import { fuselageSideAreaMm2, fuselageToWingAreaRatio } from './geometry.ts';
import { gramsToNewtons, newtonsToGrams, safeDivide } from './math.ts';

function classifyWingLoading(wl: number): { level: WingLoadingLevel; tone: StatusTone } {
  const { VERY_EASY_MAX, NORMAL_MAX, FAST_MAX } = THRESHOLDS.WING_LOADING_G_DM2;
  if (wl < VERY_EASY_MAX) {
    return { level: 'very_easy', tone: 'green' };
  }
  if (wl <= NORMAL_MAX) {
    return { level: 'normal', tone: 'green' };
  }
  if (wl <= FAST_MAX) {
    return { level: 'fast', tone: 'yellow' };
  }
  return { level: 'very_hard', tone: 'red' };
}

function classifyThrustToWeight(tw: number): { level: ThrustToWeightLevel; tone: StatusTone } {
  const { CANNOT_HAND_LAUNCH_MAX, WEAK_MAX, HAND_LAUNCH_OK_MAX } = THRESHOLDS.THRUST_TO_WEIGHT;
  if (tw < CANNOT_HAND_LAUNCH_MAX) {
    return { level: 'cannot_launch', tone: 'red' };
  }
  if (tw < WEAK_MAX) {
    return { level: 'weak', tone: 'yellow' };
  }
  if (tw <= HAND_LAUNCH_OK_MAX) {
    return { level: 'launch_ok', tone: 'yellow' };
  }
  return { level: 'good', tone: 'green' };
}

/**
 * Tính các chỉ số bay & động lực ước lượng:
 * - Tải cánh (g/dm²) = M / S(dm²)
 * - Tỉ số lực đẩy / trọng lượng T/M
 * - Vận tốc chúi ước lượng V_stall = sqrt(2 * W / (ρ * S * CLmax)) (m/s)
 * - Chỉ số thân (L * D) / S và cảnh báo đường kính cánh quạt
 */
export function calculatePerformance(
  fuselage: FuselageSpec,
  wing: WingMetrics,
  massCg: MassCgResult,
  propulsion: PropulsionSpec,
): PerformanceResult {
  const rawThrust = Number.isFinite(propulsion.thrustValue)
    ? Math.max(0, propulsion.thrustValue)
    : 0;
  const thrustG = propulsion.thrustUnit === 'N' ? newtonsToGrams(rawThrust) : rawThrust;

  // Tải cánh (g/dm²)
  let wingLoadingGPerDm2: number | null = null;
  let wingLoadingLevel: WingLoadingLevel = 'unknown';
  let wingLoadingTone: StatusTone = 'muted';

  if (massCg.isValid && wing.areaDm2 > 0) {
    wingLoadingGPerDm2 = safeDivide(massCg.totalMassG, wing.areaDm2, 0);
    const classified = classifyWingLoading(wingLoadingGPerDm2);
    wingLoadingLevel = classified.level;
    wingLoadingTone = classified.tone;
  }

  // Tỉ số lực đẩy / trọng lượng T/M
  let thrustToWeight: number | null = null;
  let thrustToWeightLevel: ThrustToWeightLevel = 'unknown';
  let thrustToWeightTone: StatusTone = 'muted';

  if (massCg.isValid) {
    thrustToWeight = safeDivide(thrustG, massCg.totalMassG, 0);
    const classified = classifyThrustToWeight(thrustToWeight);
    thrustToWeightLevel = classified.level;
    thrustToWeightTone = classified.tone;
  }

  // Tốc độ chúi ước lượng: V = sqrt(2 * W / (rho * S_m2 * CLmax))
  let stallSpeedMs: number | null = null;
  const rho = propulsion.airDensityKgM3;
  const clMax = propulsion.clMax;
  if (
    massCg.isValid &&
    wing.areaM2 > 0 &&
    Number.isFinite(rho) &&
    rho > 0 &&
    Number.isFinite(clMax) &&
    clMax > 0
  ) {
    const weightN = gramsToNewtons(massCg.totalMassG);
    const denom = rho * wing.areaM2 * clMax;
    const vSq = safeDivide(2 * weightN, denom, 0);
    stallSpeedMs = vSq > 0 ? Math.sqrt(vSq) : 0;
  }

  const sideAreaMm2 = fuselageSideAreaMm2(fuselage);
  const fuselageToWingRatio = fuselageToWingAreaRatio(fuselage, wing.areaMm2);
  const fuselageLargeWarning =
    fuselageToWingRatio !== null && fuselageToWingRatio > THRESHOLDS.FUSELAGE_INDEX_WARN;

  const propRadiusMm =
    Number.isFinite(propulsion.propDiameterMm) && propulsion.propDiameterMm > 0
      ? propulsion.propDiameterMm / 2
      : 0;
  const bodyRadiusMm =
    Number.isFinite(fuselage.diameterMm) && fuselage.diameterMm > 0 ? fuselage.diameterMm / 2 : 0;
  const propClearanceWarning =
    propRadiusMm > 0 &&
    bodyRadiusMm > 0 &&
    propRadiusMm > bodyRadiusMm * THRESHOLDS.PROP_RADIUS_OVER_BODY_WARN_RATIO;

  return {
    thrustG,
    wingLoadingGPerDm2,
    wingLoadingLevel,
    wingLoadingTone,
    thrustToWeight,
    thrustToWeightLevel,
    thrustToWeightTone,
    stallSpeedMs,
    fuselageSideAreaMm2: sideAreaMm2,
    fuselageToWingRatio,
    fuselageLargeWarning,
    propClearanceWarning,
  };
}
