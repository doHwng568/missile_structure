import { DEFAULTS, THRESHOLDS } from '../config.ts';
import { cloneDesign } from '../model/defaults.ts';
import type {
  BalanceSuggestionsResult,
  BallastSuggestion,
  CombinedBalancePlan,
  CombinedMoveStep,
  ComponentItem,
  FuselageSpec,
  MassCgResult,
  MoveComponentSuggestion,
  MoveDirection,
  RocketDesign,
  StabilityResult,
  WingMetrics,
} from '../model/types.ts';
import { fuselageRadiusAtX } from './geometry.ts';
import { clamp, safeDivide } from './math.ts';

export interface ComponentBounds {
  minValidXMm: number;
  maxValidXMm: number;
  safeMinXMm: number;
  safeMaxXMm: number;
}

/**
 * Xác định khoảng tọa độ x hợp lệ và an toàn cho tâm khối lượng linh kiện bên trong thân:
 * - [minValidXMm, maxValidXMm]: bảo đảm chiều dài linh kiện không thò ra ngoài mũi/đuôi [0, L].
 * - [safeMinXMm, safeMaxXMm]: cộng thêm kiểm tra phần mũi thuôn không hẹp hơn bề rộng/cao linh kiện.
 */
export function computeComponentSafeBounds(
  fuselage: FuselageSpec,
  comp: ComponentItem,
): ComponentBounds {
  const fuselageLength = Number.isFinite(fuselage.lengthMm) ? Math.max(0, fuselage.lengthMm) : 0;
  const halfLen = Number.isFinite(comp.lengthMm) && comp.lengthMm > 0 ? comp.lengthMm / 2 : 0;
  const minValidXMm = halfLen;
  const maxValidXMm = Math.max(minValidXMm, fuselageLength - halfLen);

  let safeMinXMm = minValidXMm;
  const requiredCross = Math.max(comp.widthMm, comp.heightMm);
  const noseLen = Math.max(0, fuselage.noseLengthMm);

  if (
    fuselageLength > 0 &&
    noseLen > 0 &&
    requiredCross > 0 &&
    fuselage.diameterMm >= requiredCross
  ) {
    // Tìm vị trí nhỏ nhất từ mũi vào sao cho đường kính thân tại vùng mép trước linh kiện đủ rộng
    const checkMin = minValidXMm;
    const checkMax = Math.min(maxValidXMm, noseLen + halfLen);
    if (checkMax > checkMin) {
      const fitsAt = (cx: number): boolean => {
        const probeX = Math.max(0, cx - halfLen * 0.7);
        return 2 * fuselageRadiusAtX(fuselage, probeX) >= requiredCross;
      };
      if (!fitsAt(checkMin) && fitsAt(checkMax)) {
        let lo = checkMin;
        let hi = checkMax;
        for (let iter = 0; iter < 18; iter++) {
          const mid = (lo + hi) / 2;
          if (fitsAt(mid)) {
            hi = mid;
          } else {
            lo = mid;
          }
        }
        safeMinXMm = Math.min(maxValidXMm, Math.ceil(hi * 10) / 10);
      }
    }
  }

  return {
    minValidXMm,
    maxValidXMm,
    safeMinXMm,
    safeMaxXMm: maxValidXMm,
  };
}

/**
 * Tính gợi ý dời từng linh kiện có `movable = true`, kế hoạch phối hợp nhiều linh kiện trong thân,
 * và gợi ý thêm đối trọng để đưa trọng tâm x_CG về đúng điểm CG mục tiêu.
 */
export function calculateBalanceSuggestions(
  design: RocketDesign,
  massCg: MassCgResult,
  stability: StabilityResult,
  ballastTargetXMm: number = DEFAULTS.BALLAST_DEFAULT_X_MM,
  wing?: WingMetrics,
): BalanceSuggestionsResult {
  const targetCgXMm = stability.targetCgXMm;
  const currentCgXMm = massCg.isValid ? massCg.cgXMm : null;
  const cgDeltaMm = currentCgXMm !== null ? targetCgXMm - currentCgXMm : null;

  const fuselageLength = Number.isFinite(design.fuselage.lengthMm)
    ? Math.max(0, design.fuselage.lengthMm)
    : 0;

  const componentMoves: MoveComponentSuggestion[] = [];

  if (massCg.isValid && cgDeltaMm !== null) {
    for (const comp of design.components) {
      if (!comp.movable || !Number.isFinite(comp.massG) || comp.massG <= 0) {
        continue;
      }

      const deltaXMm = safeDivide(cgDeltaMm * massCg.totalMassG, comp.massG, 0);
      const suggestedXMm = comp.xMm + deltaXMm;

      let direction: MoveDirection = 'aligned';
      if (deltaXMm < -DEFAULTS.SUGGESTION_EPSILON_MM) {
        direction = 'forward';
      } else if (deltaXMm > DEFAULTS.SUGGESTION_EPSILON_MM) {
        direction = 'aft';
      }

      const bounds = computeComponentSafeBounds(design.fuselage, comp);
      const clampedXMm = clamp(suggestedXMm, bounds.safeMinXMm, bounds.safeMaxXMm);

      const fitsInFuselage =
        fuselageLength > 0 &&
        suggestedXMm >= bounds.minValidXMm - THRESHOLDS.NUMERIC_EPSILON &&
        suggestedXMm <= bounds.maxValidXMm + THRESHOLDS.NUMERIC_EPSILON;

      const fitsSafeBounds =
        fuselageLength > 0 &&
        suggestedXMm >= bounds.safeMinXMm - THRESHOLDS.NUMERIC_EPSILON &&
        suggestedXMm <= bounds.safeMaxXMm + THRESHOLDS.NUMERIC_EPSILON;

      // Kiểm tra bề ngang ở phần mũi thuôn
      const localDiameter = 2 * fuselageRadiusAtX(design.fuselage, suggestedXMm);
      const requiredClearance = Math.max(comp.widthMm, comp.heightMm);
      const narrowNoseWarning =
        fitsInFuselage &&
        suggestedXMm < design.fuselage.noseLengthMm &&
        requiredClearance > 0 &&
        localDiameter < requiredClearance;

      componentMoves.push({
        componentId: comp.id,
        componentName: comp.name || 'Linh kiện',
        massG: comp.massG,
        currentXMm: comp.xMm,
        deltaXMm,
        suggestedXMm,
        clampedXMm,
        direction,
        minValidXMm: bounds.minValidXMm,
        maxValidXMm: bounds.maxValidXMm,
        safeMinXMm: bounds.safeMinXMm,
        safeMaxXMm: bounds.safeMaxXMm,
        fitsInFuselage,
        fitsSafeBounds,
        narrowNoseWarning,
      });
    }
  }

  const safeBallastX = Number.isFinite(ballastTargetXMm)
    ? Math.max(0, ballastTargetXMm)
    : DEFAULTS.BALLAST_DEFAULT_X_MM;

  const ballast = computeBallastSuggestion(massCg, targetCgXMm, safeBallastX);
  const combinedPlan = calculateCombinedBalancePlan(
    design,
    massCg,
    targetCgXMm,
    safeBallastX,
    wing,
  );

  return {
    targetCgXMm,
    currentCgXMm,
    cgDeltaMm,
    componentMoves,
    ballast,
    combinedPlan,
  };
}

function calculateCombinedBalancePlan(
  design: RocketDesign,
  massCg: MassCgResult,
  targetCgXMm: number,
  ballastTargetXMm: number,
  wing?: WingMetrics,
): CombinedBalancePlan {
  if (!massCg.isValid || design.fuselage.lengthMm <= 0) {
    return {
      steps: [],
      achievedCgXMm: null,
      achievedCgPercentMac: null,
      reachesTargetWithoutBallast: false,
      remainingBallast: null,
    };
  }

  let virtualCg = massCg.cgXMm;
  const totalM = massCg.totalMassG;
  const steps: CombinedMoveStep[] = [];

  if (Math.abs(targetCgXMm - virtualCg) > DEFAULTS.SUGGESTION_EPSILON_MM) {
    const needAft = targetCgXMm > virtualCg;

    const candidates = design.components
      .filter((c) => c.movable && Number.isFinite(c.massG) && c.massG > 0)
      .map((comp) => {
        const bounds = computeComponentSafeBounds(design.fuselage, comp);
        const maxShift = needAft
          ? Math.max(0, bounds.safeMaxXMm - comp.xMm)
          : Math.max(0, comp.xMm - bounds.safeMinXMm);
        return {
          comp,
          bounds,
          momentAuthority: comp.massG * maxShift,
        };
      })
      .filter((entry) => entry.momentAuthority > 0)
      .sort((a, b) => b.momentAuthority - a.momentAuthority);

    for (const item of candidates) {
      const remainingDeltaCg = targetCgXMm - virtualCg;
      if (Math.abs(remainingDeltaCg) <= DEFAULTS.SUGGESTION_EPSILON_MM) {
        break;
      }

      const rawShift = safeDivide(remainingDeltaCg * totalM, item.comp.massG, 0);
      const nextX = clamp(item.comp.xMm + rawShift, item.bounds.safeMinXMm, item.bounds.safeMaxXMm);
      const actualDelta = nextX - item.comp.xMm;

      if (Math.abs(actualDelta) > DEFAULTS.SUGGESTION_EPSILON_MM) {
        steps.push({
          componentId: item.comp.id,
          componentName: item.comp.name || 'Linh kiện',
          massG: item.comp.massG,
          fromXMm: item.comp.xMm,
          toXMm: Number(nextX.toFixed(2)),
          deltaXMm: Number(actualDelta.toFixed(2)),
        });
        virtualCg += safeDivide(item.comp.massG * actualDelta, totalM, 0);
      }
    }
  }

  const remainingGap = Math.abs(targetCgXMm - virtualCg);
  const reachesTargetWithoutBallast = remainingGap <= 0.25;
  const achievedCgPercentMac =
    wing && wing.macMm > 0 ? safeDivide(virtualCg - wing.xMacLeMm, wing.macMm, 0) * 100 : null;

  let remainingBallast: BallastSuggestion | null = null;
  if (!reachesTargetWithoutBallast) {
    const virtualMassCg: MassCgResult = {
      ...massCg,
      cgXMm: virtualCg,
      totalMomentGmm: totalM * virtualCg,
    };
    // Nếu người dùng đang chọn x_b ở mũi nhưng cần kéo CG về đuôi (hoặc ngược lại), tự chọn điểm đuôi/mũi hợp lệ trong thân
    const needAftBallast = targetCgXMm > virtualCg;
    let effectiveBallastX = ballastTargetXMm;
    if (needAftBallast && effectiveBallastX <= targetCgXMm) {
      effectiveBallastX = Math.max(targetCgXMm + 20, design.fuselage.lengthMm - 20);
    } else if (!needAftBallast && effectiveBallastX >= targetCgXMm) {
      effectiveBallastX = Math.min(targetCgXMm - 20, DEFAULTS.BALLAST_DEFAULT_X_MM);
    }
    remainingBallast = computeBallastSuggestion(virtualMassCg, targetCgXMm, effectiveBallastX);
  }

  return {
    steps,
    achievedCgXMm: Number(virtualCg.toFixed(2)),
    achievedCgPercentMac,
    reachesTargetWithoutBallast,
    remainingBallast,
  };
}

function computeBallastSuggestion(
  massCg: MassCgResult,
  targetCgXMm: number,
  targetXMm: number,
): BallastSuggestion {
  if (!massCg.isValid) {
    return {
      targetXMm,
      requiredMassG: null,
      feasible: false,
      reasonCode: 'invalid_mass',
    };
  }

  const diff = targetCgXMm - massCg.cgXMm;
  if (Math.abs(diff) <= DEFAULTS.SUGGESTION_EPSILON_MM) {
    return {
      targetXMm,
      requiredMassG: 0,
      feasible: true,
      reasonCode: 'already_balanced',
    };
  }

  const denom = targetXMm - targetCgXMm;
  if (Math.abs(denom) <= THRESHOLDS.NUMERIC_EPSILON) {
    return {
      targetXMm,
      requiredMassG: null,
      feasible: false,
      reasonCode: 'invalid_target_at_cg',
    };
  }

  const requiredMassG = safeDivide(massCg.totalMassG * diff, denom, 0);
  if (requiredMassG < 0) {
    return {
      targetXMm,
      requiredMassG: null,
      feasible: false,
      reasonCode: diff < 0 ? 'need_nose_ballast' : 'need_tail_ballast',
    };
  }

  return {
    targetXMm,
    requiredMassG,
    feasible: true,
    reasonCode: 'ok',
  };
}

/**
 * Áp dụng gợi ý dời một linh kiện cụ thể vào bản thiết kế (trả về bản sao mới bất biến).
 * Khi `clampToSafeBounds = true`, luôn giữ vị trí nằm gọn trong [safeMinXMm, safeMaxXMm].
 */
export function applyComponentMoveSuggestion(
  design: RocketDesign,
  suggestion: MoveComponentSuggestion,
  clampToSafeBounds = false,
): RocketDesign {
  const next = cloneDesign(design);
  const comp = next.components.find((c) => c.id === suggestion.componentId);
  if (comp) {
    const targetX = clampToSafeBounds ? suggestion.clampedXMm : suggestion.suggestedXMm;
    comp.xMm = Number(targetX.toFixed(2));
  }
  return next;
}

/**
 * Áp dụng kế hoạch phối hợp nhiều linh kiện (và tùy chọn đối trọng còn lại nếu cần).
 */
export function applyCombinedBalancePlan(
  design: RocketDesign,
  plan: CombinedBalancePlan,
  includeBallast = false,
): RocketDesign {
  let next = cloneDesign(design);
  for (const step of plan.steps) {
    const comp = next.components.find((c) => c.id === step.componentId);
    if (comp) {
      comp.xMm = Number(step.toXMm.toFixed(2));
    }
  }
  if (includeBallast && plan.remainingBallast?.feasible) {
    next = applyBallastSuggestion(next, plan.remainingBallast);
  }
  return next;
}

/**
 * Áp dụng gợi ý thêm đối trọng vào bản thiết kế (trả về bản sao mới bất biến).
 */
export function applyBallastSuggestion(
  design: RocketDesign,
  ballastSuggestion: BallastSuggestion,
): RocketDesign {
  if (!ballastSuggestion.feasible || ballastSuggestion.requiredMassG === null) {
    return cloneDesign(design);
  }
  const next = cloneDesign(design);
  const addedMass = ballastSuggestion.requiredMassG;

  if (next.ballast.enabled && next.ballast.massG > 0) {
    const totalBallastMass = next.ballast.massG + addedMass;
    const combinedX =
      totalBallastMass > 0
        ? (next.ballast.massG * next.ballast.xMm + addedMass * ballastSuggestion.targetXMm) /
          totalBallastMass
        : ballastSuggestion.targetXMm;
    next.ballast.massG = Number(totalBallastMass.toFixed(2));
    next.ballast.xMm = Number(combinedX.toFixed(2));
  } else {
    next.ballast = {
      enabled: addedMass > 0,
      massG: Number(addedMass.toFixed(2)),
      xMm: Number(ballastSuggestion.targetXMm.toFixed(2)),
    };
  }
  return next;
}
