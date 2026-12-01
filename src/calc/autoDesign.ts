import { AUTO_DESIGN } from '../config.ts';
import { classifyComponentRole } from '../drawing/helpers.ts';
import { cloneDesign } from '../model/defaults.ts';
import type { RocketDesign } from '../model/types.ts';
import { resolveFinLeX } from './geometry.ts';
import { calculateDesignMassAndCg } from './mass.ts';
import { clamp } from './math.ts';
import { calculateStability } from './stability.ts';
import { applyCombinedBalancePlan, calculateBalanceSuggestions } from './suggestions.ts';
import { calculateWingMetrics, resolveWingCgX } from './wing.ts';

function roundToStep(value: number, step = 5): number {
  return Math.round(value / step) * step;
}

/**
 * Tự động đề xuất các thông số hình học (mũi, cánh delta, vây đứng) theo L và D,
 * đồng thời giữ nguyên 100% các giá trị khối lượng do người dùng nhập
 * (vỏ thân, cánh, vây, đồ điện, lực đẩy) rồi tính lại bố trí linh kiện để đạt CG mục tiêu.
 */
export function generateAutoSizedDesign(
  current: RocketDesign,
  options: { repositionComponents?: boolean } = {},
): RocketDesign {
  const repositionComponents = options.repositionComponents ?? true;
  const next = cloneDesign(current);
  next.isSamplePreset = false;

  const L = Math.max(200, Number.isFinite(next.fuselage.lengthMm) ? next.fuselage.lengthMm : 650);
  const D = Math.max(25, Number.isFinite(next.fuselage.diameterMm) ? next.fuselage.diameterMm : 70);

  // 1. Hình học mũi & cập nhật tâm vỏ nếu đang để chế độ tự đặt L/2
  // (KHÔNG thay đổi shellMassG do người dùng tự nhập theo vật liệu)
  const Ln = roundToStep(
    clamp(
      D * AUTO_DESIGN.NOSE_TO_DIAMETER_RATIO,
      L * AUTO_DESIGN.NOSE_MIN_L_RATIO,
      L * AUTO_DESIGN.NOSE_MAX_L_RATIO,
    ),
    5,
  );
  next.fuselage.noseLengthMm = Ln;
  if (next.fuselage.autoShellCg) {
    next.fuselage.shellCgXMm = L / 2;
  } else {
    next.fuselage.shellCgXMm = clamp(next.fuselage.shellCgXMm, 0, L);
  }

  // 2. Hình học cánh delta hình thang cân đối theo L và D
  // (KHÔNG thay đổi wing.massG và thicknessMm do người dùng chọn vật liệu)
  const spanMm = roundToStep(
    clamp(L * AUTO_DESIGN.WING_SPAN_TO_L_RATIO, Math.max(D * 4.5, 250), L * 0.95),
    5,
  );
  const rootChordMm = roundToStep(
    clamp(L * AUTO_DESIGN.WING_ROOT_CHORD_TO_L_RATIO, 120, L - Ln),
    5,
  );
  const tipChordMm = roundToStep(Math.max(30, rootChordMm * AUTO_DESIGN.WING_TAPER_RATIO), 5);
  const tipOffsetMm = Math.max(0, rootChordMm - tipChordMm);
  const tailMarginMm = clamp(roundToStep(L * AUTO_DESIGN.TAIL_CLEARANCE_TO_L_RATIO, 5), 10, 30);
  const xWingRootMm = roundToStep(Math.max(Ln + 10, L - rootChordMm - tailMarginMm), 5);

  next.wing.spanMm = spanMm;
  next.wing.rootChordMm = rootChordMm;
  next.wing.tipChordMm = tipChordMm;
  next.wing.tipOffsetMm = tipOffsetMm;
  next.wing.xWingRootMm = xWingRootMm;
  if (next.wing.autoWingCg) {
    next.wing.wingCgXMm = resolveWingCgX(next.wing);
  }

  // 3. Hình học vây đứng (KHÔNG thay đổi fin.massG do người dùng nhập)
  if (next.fin.mode !== 'none') {
    const finH = roundToStep(
      clamp(spanMm * AUTO_DESIGN.FIN_HEIGHT_TO_SPAN_RATIO, D * 0.85, 160),
      5,
    );
    const finCr = roundToStep(
      Math.max(50, rootChordMm * AUTO_DESIGN.FIN_ROOT_TO_WING_ROOT_RATIO),
      5,
    );
    const finCt = roundToStep(Math.max(20, finCr * AUTO_DESIGN.FIN_TAPER_RATIO), 5);
    next.fin.heightMm = finH;
    next.fin.rootChordMm = finCr;
    next.fin.tipChordMm = finCt;
    if (next.fin.autoPosition) {
      next.fin.xFinLeMm = resolveFinLeX(next.fin, next.wing);
    }
  }

  // 4. Sắp xếp lại vị trí linh kiện dọc thân mới & cân bằng CG dựa trên ĐÚNG khối lượng người dùng nhập
  if (repositionComponents) {
    next.ballast.enabled = false;
    next.ballast.massG = 0;

    for (const comp of next.components) {
      const role = classifyComponentRole(comp);
      const idOrName = `${comp.id} ${comp.name}`.toLowerCase();
      if (role === 'prop') {
        comp.xMm = L;
      } else if (role === 'motor') {
        comp.xMm = Math.max(Ln, L - Math.max(10, comp.lengthMm / 2 + 2));
      } else if (role === 'servo-left' || role === 'servo-right') {
        comp.xMm = Math.round(xWingRootMm + rootChordMm * 0.76);
      } else if (idOrName.includes('esc')) {
        comp.xMm = Math.round(xWingRootMm + rootChordMm * 0.65);
      } else if (idOrName.includes('gyro') || idOrName.includes('cân bằng')) {
        comp.xMm = Math.round(Math.max(Ln + 25, xWingRootMm + rootChordMm * 0.16));
      } else if (idOrName.includes('rx') || idOrName.includes('thu')) {
        comp.xMm = Math.round(Math.max(Ln + 35, xWingRootMm + rootChordMm * 0.28));
      } else if (role === 'battery') {
        comp.xMm = Math.round((Ln + xWingRootMm + rootChordMm * 0.35) / 2);
      } else {
        comp.xMm = Math.round(xWingRootMm + rootChordMm * 0.35);
      }
      if (role !== 'prop') {
        const halfLen = comp.lengthMm / 2;
        comp.xMm = Number(clamp(comp.xMm, halfLen, Math.max(halfLen, L - halfLen)).toFixed(1));
      }
    }

    const wingMetrics = calculateWingMetrics(next.wing);
    const massCg = calculateDesignMassAndCg(next);
    const stability = calculateStability(wingMetrics, massCg, next.balance);
    const suggestions = calculateBalanceSuggestions(next, massCg, stability, 25, wingMetrics);
    const balanced = applyCombinedBalancePlan(next, suggestions.combinedPlan, false);
    next.components = balanced.components;
  }

  return next;
}
