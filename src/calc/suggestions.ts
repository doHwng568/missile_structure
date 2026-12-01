import { DEFAULTS, THRESHOLDS } from '../config.ts';
import { cloneDesign } from '../model/defaults.ts';
import type {
  BalanceSuggestionsResult,
  BallastSuggestion,
  MassCgResult,
  MoveComponentSuggestion,
  MoveDirection,
  RocketDesign,
  StabilityResult,
} from '../model/types.ts';
import { fuselageRadiusAtX } from './geometry.ts';
import { safeDivide } from './math.ts';

/**
 * Tính gợi ý dời từng linh kiện có `movable = true` và gợi ý thêm đối trọng
 * để đưa trọng tâm x_CG về đúng điểm CG mục tiêu.
 *
 * Công thức dời linh kiện:
 *   Δx = (x_CG_target - x_CG_current) * M / mᵢ
 *
 * Công thức khối lượng đối trọng tại x_b:
 *   m_b = M * (x_CG_target - x_CG_current) / (x_b - x_CG_target)
 */
export function calculateBalanceSuggestions(
  design: RocketDesign,
  massCg: MassCgResult,
  stability: StabilityResult,
  ballastTargetXMm: number = DEFAULTS.BALLAST_DEFAULT_X_MM,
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

      const halfLen = Number.isFinite(comp.lengthMm) && comp.lengthMm > 0 ? comp.lengthMm / 2 : 0;
      const minValidXMm = halfLen;
      const maxValidXMm = Math.max(minValidXMm, fuselageLength - halfLen);

      const fitsInFuselage =
        fuselageLength > 0 &&
        suggestedXMm >= minValidXMm - THRESHOLDS.NUMERIC_EPSILON &&
        suggestedXMm <= maxValidXMm + THRESHOLDS.NUMERIC_EPSILON;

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
        direction,
        minValidXMm,
        maxValidXMm,
        fitsInFuselage,
        narrowNoseWarning,
      });
    }
  }

  // Tính đối trọng tại vị trí ballastTargetXMm
  const ballast = computeBallastSuggestion(
    massCg,
    targetCgXMm,
    Number.isFinite(ballastTargetXMm)
      ? Math.max(0, ballastTargetXMm)
      : DEFAULTS.BALLAST_DEFAULT_X_MM,
  );

  return {
    targetCgXMm,
    currentCgXMm,
    cgDeltaMm,
    componentMoves,
    ballast,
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
    // diff < 0 nghĩa là CG hiện tại > mục tiêu (nặng đuôi), cần đối trọng ở phía trước mục tiêu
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
 */
export function applyComponentMoveSuggestion(
  design: RocketDesign,
  suggestion: MoveComponentSuggestion,
): RocketDesign {
  const next = cloneDesign(design);
  const comp = next.components.find((c) => c.id === suggestion.componentId);
  if (comp) {
    comp.xMm = Number(suggestion.suggestedXMm.toFixed(2));
  }
  return next;
}

/**
 * Áp dụng gợi ý thêm đối trọng vào bản thiết kế (trả về bản sao mới bất biến).
 * Nếu đã có đối trọng trước đó cùng vị trí hoặc khác vị trí, gộp mô-men để bảo toàn kết quả đúng mục tiêu.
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
    // Gộp đối trọng cũ và mới về vị trí mới hoặc bảo toàn mô-men tổng:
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
