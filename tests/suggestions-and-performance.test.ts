import { describe, expect, it } from 'vitest';
import {
  applyBallastSuggestion,
  applyCombinedBalancePlan,
  applyComponentMoveSuggestion,
  calculateRocketDesign,
  generateAutoSizedDesign,
} from '../src/calc/index.ts';
import { createSampleRocketDesign } from '../src/model/defaults.ts';
import { validateDesign } from '../src/model/validate.ts';

describe('Balance suggestions and performance calculations', () => {
  it('computes Δx for movable component and reaches exact target CG after applying', () => {
    const design = createSampleRocketDesign();
    // Đơn giản hóa cấu hình để kiểm tra tay chính xác:
    // Vỏ 100g @ 300mm, Cánh 100g @ 500mm, Pin 100g @ 450mm, không vây, không linh kiện khác
    design.fuselage.lengthMm = 700;
    design.fuselage.shellMassG = 100;
    design.fuselage.autoShellCg = false;
    design.fuselage.shellCgXMm = 300;
    design.wing.spanMm = 500;
    design.wing.rootChordMm = 300;
    design.wing.tipChordMm = 100;
    design.wing.tipOffsetMm = 200;
    design.wing.xWingRootMm = 300;
    design.wing.massG = 100;
    design.wing.autoWingCg = false;
    design.wing.wingCgXMm = 500;
    design.fin.mode = 'none';
    design.components = [
      {
        id: 'battery',
        name: 'Pin LiPo',
        massG: 100,
        xMm: 450,
        movable: true,
        lengthMm: 60,
        widthMm: 30,
        heightMm: 20,
      },
    ];
    design.balance.cgTargetPercentMac = 20;

    const initial = calculateRocketDesign(design);
    expect(Math.abs(initial.massCg.cgXMm - 416.67)).toBeLessThanOrEqual(0.01);
    expect(Math.abs(initial.stability.targetCgXMm - 426.67)).toBeLessThanOrEqual(0.01);

    const battSuggestion = initial.suggestions.componentMoves.find(
      (s) => s.componentId === 'battery',
    );
    expect(battSuggestion).toBeDefined();
    expect(battSuggestion?.direction).toBe('aft');
    expect(Math.abs((battSuggestion?.deltaXMm ?? 0) - 30)).toBeLessThanOrEqual(0.01);
    expect(Math.abs((battSuggestion?.suggestedXMm ?? 0) - 480)).toBeLessThanOrEqual(0.01);
    expect(battSuggestion?.fitsInFuselage).toBe(true);

    // Áp dụng gợi ý và kiểm tra CG mới khớp mục tiêu
    const updatedDesign = applyComponentMoveSuggestion(design, battSuggestion!);
    const afterApply = calculateRocketDesign(updatedDesign);
    expect(
      Math.abs(afterApply.massCg.cgXMm - afterApply.stability.targetCgXMm),
    ).toBeLessThanOrEqual(0.02);
    expect(Math.abs((afterApply.stability.cgPercentMac ?? 0) - 20)).toBeLessThanOrEqual(0.01);
  });

  it('flags out-of-bounds moves, clamps safely inside L=830, and solves combined multi-component plan', () => {
    const design = createSampleRocketDesign();
    // Tình huống thực tế của người dùng: nâng L = 830, dời cánh gần đuôi (xWingRoot = 555)
    // trong khi Pin vẫn còn ở 540 mm -> một mình Pin cần vượt quá 830 mm.
    design.fuselage.lengthMm = 830;
    design.wing.xWingRootMm = 555;
    const calc = calculateRocketDesign(design);

    const lipoMove = calc.suggestions.componentMoves.find((m) => m.componentId === 'comp-lipo');
    expect(lipoMove).toBeDefined();
    expect(lipoMove!.suggestedXMm).toBeGreaterThan(830);
    expect(lipoMove!.fitsInFuselage).toBe(false);
    expect(lipoMove!.clampedXMm).toBeLessThanOrEqual(830 - 72 / 2);

    // Khi áp dụng chế độ kẹp giới hạn, Pin không bao giờ vượt ra ngoài thân
    const clampedDesign = applyComponentMoveSuggestion(design, lipoMove!, true);
    const clampedLipo = clampedDesign.components.find((c) => c.id === 'comp-lipo');
    expect(clampedLipo!.xMm).toBeLessThanOrEqual(794);

    // Phương án phối hợp giữ toàn bộ bước trong thân và tiến sát/đạt mục tiêu
    const plan = calc.suggestions.combinedPlan;
    expect(plan.steps.length).toBeGreaterThan(0);
    for (const step of plan.steps) {
      const comp = design.components.find((c) => c.id === step.componentId)!;
      expect(step.toXMm).toBeGreaterThanOrEqual(comp.lengthMm / 2);
      expect(step.toXMm).toBeLessThanOrEqual(830 - comp.lengthMm / 2);
    }

    const appliedPlan = applyCombinedBalancePlan(design, plan, true);
    const afterPlan = calculateRocketDesign(appliedPlan);
    expect(Math.abs(afterPlan.massCg.cgXMm - afterPlan.stability.targetCgXMm)).toBeLessThanOrEqual(
      0.25,
    );
  });

  it('auto-designs delta wing/nose/fin geometry from L=830 & D=85 without altering user-entered masses or thrust', () => {
    const base = createSampleRocketDesign();
    base.fuselage.lengthMm = 830;
    base.fuselage.diameterMm = 85;
    // Người dùng tự nhập khối lượng theo vật liệu riêng (ví dụ xốp cứng / ống giấy dày hơn)
    base.fuselage.shellMassG = 145;
    base.wing.massG = 68;
    base.fin.massG = 22;
    base.propulsion.thrustValue = 720;
    base.propulsion.propDiameterMm = 178;

    const autoDesign = generateAutoSizedDesign(base, { repositionComponents: true });
    const issues = validateDesign(autoDesign);
    const errors = issues.filter((i) => i.severity === 'error');
    expect(errors).toHaveLength(0);

    // Khối lượng & động lực do người dùng nhập phải được giữ nguyên 100%
    expect(autoDesign.fuselage.shellMassG).toBe(145);
    expect(autoDesign.wing.massG).toBe(68);
    expect(autoDesign.fin.massG).toBe(22);
    expect(autoDesign.propulsion.thrustValue).toBe(720);
    expect(autoDesign.propulsion.propDiameterMm).toBe(178);
    autoDesign.components.forEach((c, idx) => {
      expect(c.massG).toBe(base.components[idx]!.massG);
    });

    expect(autoDesign.wing.spanMm).toBeGreaterThan(550);
    expect(autoDesign.wing.rootChordMm).toBeGreaterThan(280);
    expect(autoDesign.wing.xWingRootMm + autoDesign.wing.rootChordMm).toBeLessThan(
      autoDesign.fuselage.lengthMm,
    );

    // Kiểm tra tổng khối lượng và cân bằng CG tính theo đúng khối lượng đã nhập
    const calc = calculateRocketDesign(autoDesign);
    const expectedTotalMass =
      145 + 68 + 22 + base.components.reduce((sum, item) => sum + item.massG, 0);
    expect(calc.massCg.totalMassG).toBe(expectedTotalMass);
    expect(calc.stability.rating).toBe('stable');
    expect(calc.stability.inRecommendedRange).toBe(true);
  });

  it('flags "không đủ chỗ" when suggested move goes outside fuselage bounds', () => {
    const design = createSampleRocketDesign();
    design.fuselage.lengthMm = 650;
    design.components = [
      {
        id: 'tiny-rx',
        name: 'RX nhẹ',
        massG: 2,
        xMm: 300,
        movable: true,
        lengthMm: 40,
        widthMm: 20,
        heightMm: 10,
      },
      {
        id: 'heavy-tail',
        name: 'Motor nặng',
        massG: 200,
        xMm: 620,
        movable: false,
        lengthMm: 30,
        widthMm: 30,
        heightMm: 30,
      },
    ];

    const calc = calculateRocketDesign(design);
    const rxSuggestion = calc.suggestions.componentMoves.find((s) => s.componentId === 'tiny-rx');
    expect(rxSuggestion).toBeDefined();
    expect(rxSuggestion?.fitsInFuselage).toBe(false);
  });

  it('computes counterweight mass at nose and hits exact target CG after applying ballast', () => {
    const design = createSampleRocketDesign();
    const before = calculateRocketDesign(design, 25);
    expect(before.suggestions.ballast.feasible).toBe(true);
    expect((before.suggestions.ballast.requiredMassG ?? 0) > 0).toBe(true);

    const withBallast = applyBallastSuggestion(design, before.suggestions.ballast);
    const after = calculateRocketDesign(withBallast, 25);

    expect(Math.abs(after.massCg.cgXMm - after.stability.targetCgXMm)).toBeLessThanOrEqual(0.05);
  });

  it('detects impossible nose ballast when aircraft is already nose-heavy', () => {
    const design = createSampleRocketDesign();
    const lipo = design.components.find((c) => c.id === 'comp-lipo');
    if (lipo) lipo.xMm = 100;

    const calc = calculateRocketDesign(design, 25);
    expect(calc.suggestions.ballast.feasible).toBe(false);
    expect(calc.suggestions.ballast.reasonCode).toBe('need_tail_ballast');
  });

  it('calculates wing loading, T/M in N and g, stall speed, and fuselage index', () => {
    const design = createSampleRocketDesign();
    const calcG = calculateRocketDesign(design);

    expect(Math.abs(calcG.massCg.totalMassG - 348)).toBeLessThanOrEqual(0.01);
    expect(Math.abs((calcG.performance.wingLoadingGPerDm2 ?? 0) - 40.94)).toBeLessThanOrEqual(0.02);
    expect(calcG.performance.wingLoadingLevel).toBe('normal');
    expect(Math.abs((calcG.performance.thrustToWeight ?? 0) - 1.293)).toBeLessThanOrEqual(0.01);
    expect(calcG.performance.thrustToWeightLevel).toBe('good');
    expect(Math.abs((calcG.performance.stallSpeedMs ?? 0) - 9.05)).toBeLessThanOrEqual(0.05);

    const designN = createSampleRocketDesign();
    designN.propulsion.thrustUnit = 'N';
    designN.propulsion.thrustValue = 4.4129925;
    const calcN = calculateRocketDesign(designN);
    expect(Math.abs(calcN.performance.thrustG - 450)).toBeLessThanOrEqual(0.05);
  });
});
