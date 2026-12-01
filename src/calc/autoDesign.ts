import { AUTO_DESIGN } from '../config.ts';
import { classifyComponentRole } from '../drawing/helpers.ts';
import { cloneDesign } from '../model/defaults.ts';
import type { RocketDesign } from '../model/types.ts';
import { calculateDesignMassAndCg } from './mass.ts';
import { clamp, gramsToNewtons } from './math.ts';
import { calculateStability } from './stability.ts';
import { applyCombinedBalancePlan, calculateBalanceSuggestions } from './suggestions.ts';
import { calculateWingMetrics, resolveWingCgX } from './wing.ts';

function roundToStep(value: number, step = 5): number {
  return Math.round(value / step) * step;
}

/**
 * Tự động đề xuất toàn bộ thông số hình học (mũi, cánh delta, vây đứng, cánh quạt),
 * ước lượng khối lượng kết cấu theo tỉ lệ diện tích và (tùy chọn) tự sắp xếp lại linh kiện
 * bên trong thân để đạt CG mục tiêu dựa từ chiều dài L và đường kính D hiện tại.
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

  // 1. Mũi & vỏ thân
  const Ln = roundToStep(
    clamp(
      D * AUTO_DESIGN.NOSE_TO_DIAMETER_RATIO,
      L * AUTO_DESIGN.NOSE_MIN_L_RATIO,
      L * AUTO_DESIGN.NOSE_MAX_L_RATIO,
    ),
    5,
  );
  next.fuselage.noseLengthMm = Ln;

  const refBodyArea = AUTO_DESIGN.REF_FUSELAGE_L_MM * AUTO_DESIGN.REF_FUSELAGE_D_MM;
  const bodyScale = (L * D) / refBodyArea;
  next.fuselage.shellMassG = Math.max(15, Math.round(AUTO_DESIGN.REF_SHELL_MASS_G * bodyScale));
  if (next.fuselage.autoShellCg) {
    next.fuselage.shellCgXMm = L / 2;
  } else {
    next.fuselage.shellCgXMm = clamp(next.fuselage.shellCgXMm, 0, L);
  }

  // 2. Cánh delta hình thang cân đối theo L và D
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
  next.wing.thicknessMm = L <= 550 ? 6 : L <= 950 ? 8 : 10;

  const wingAreaDm2 = (((rootChordMm + tipChordMm) / 2) * spanMm) / 10_000;
  next.wing.massG = Math.max(
    10,
    Math.round(AUTO_DESIGN.REF_WING_MASS_G * (wingAreaDm2 / AUTO_DESIGN.REF_WING_AREA_DM2)),
  );
  next.wing.wingCgXMm = resolveWingCgX({ ...next.wing, autoWingCg: true });

  // 3. Cánh đứng / Vây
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
    const finArea = ((finCr + finCt) / 2) * finH;
    next.fin.heightMm = finH;
    next.fin.rootChordMm = finCr;
    next.fin.tipChordMm = finCt;
    next.fin.massG = Math.max(
      4,
      Math.round(AUTO_DESIGN.REF_FIN_MASS_G * (finArea / AUTO_DESIGN.REF_FIN_AREA_MM2)),
    );
  }

  // 4. Cánh quạt tỷ lệ theo đường kính thân
  next.propulsion.propDiameterMm = Math.round(
    clamp(D * AUTO_DESIGN.PROP_TO_DIAMETER_RATIO, 102, 280),
  );

  // 5. Tự sắp xếp lại linh kiện hợp lý dọc theo thân mới & tự chỉnh về CG mục tiêu
  if (repositionComponents) {
    next.ballast.enabled = false;
    next.ballast.massG = 0;

    for (const comp of next.components) {
      const role = classifyComponentRole(comp);
      const idOrName = `${comp.id} ${comp.name}`.toLowerCase();
      if (role === 'prop') {
        comp.xMm = L;
        comp.widthMm = next.propulsion.propDiameterMm;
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
      // Bảo đảm không linh kiện nào (trừ cánh quạt ở đuôi) vượt quá chiều dài thân
      if (role !== 'prop') {
        const halfLen = comp.lengthMm / 2;
        comp.xMm = Number(clamp(comp.xMm, halfLen, Math.max(halfLen, L - halfLen)).toFixed(1));
      }
    }

    // Dùng bộ giải cân bằng phối hợp trong thân để tự kéo Pin & các đồ movable về đúng CG mục tiêu
    const wingMetrics = calculateWingMetrics(next.wing);
    const massCg = calculateDesignMassAndCg(next);
    const stability = calculateStability(wingMetrics, massCg, next.balance);
    const suggestions = calculateBalanceSuggestions(next, massCg, stability, 25, wingMetrics);
    const balanced = applyCombinedBalancePlan(next, suggestions.combinedPlan, false);
    next.components = balanced.components;
  }

  // 6. Gợi ý lực đẩy khuyến nghị tối thiểu để đạt T/M ~ 1.25 nếu lực đẩy hiện tại đang yếu
  const updatedMassCg = calculateDesignMassAndCg(next);
  const recommendedThrustG = Math.round(
    updatedMassCg.totalMassG * AUTO_DESIGN.RECOMMENDED_T_OVER_W,
  );
  const currentThrustG =
    next.propulsion.thrustUnit === 'N'
      ? (next.propulsion.thrustValue * 1000) / 9.80665
      : next.propulsion.thrustValue;

  if (currentThrustG < updatedMassCg.totalMassG * 1.1) {
    next.propulsion.thrustValue =
      next.propulsion.thrustUnit === 'N'
        ? Number(gramsToNewtons(recommendedThrustG).toFixed(2))
        : recommendedThrustG;
  }

  return next;
}
