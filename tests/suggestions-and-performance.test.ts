import { describe, expect, it } from 'vitest';
import { calculateRocketDesign } from '../src/calc/index.ts';
import { applyBallastSuggestion, applyComponentMoveSuggestion } from '../src/calc/suggestions.ts';
import { createSampleRocketDesign } from '../src/model/defaults.ts';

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

    // Tính tay:
    // Tổng M = 300g, x_CG_current = (100*300 + 100*500 + 100*450) / 300 = 125000 / 300 = 416.6667 mm
    // Wing: x_MAC_LE = 300 + 83.3333 = 383.3333 mm, MAC = 216.6667 mm
    // Target CG @ 20% MAC = 383.3333 + 0.2 * 216.6667 = 426.6667 mm
    // Δx = (426.6667 - 416.6667) * 300 / 100 = +30.00 mm (về đuôi)
    // Vị trí mới = 450 + 30 = 480 mm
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

  it('flags "không đủ chỗ" when suggested move goes outside fuselage bounds', () => {
    const design = createSampleRocketDesign();
    design.fuselage.lengthMm = 650;
    // Pin quá nhẹ đặt ở giữa đòi hỏi dời ra ngoài thân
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
    // Mặc định preset mẫu có pin đặt hơi lùi -> nặng đuôi so với 20% MAC
    const before = calculateRocketDesign(design, 25);
    expect(before.suggestions.ballast.feasible).toBe(true);
    expect((before.suggestions.ballast.requiredMassG ?? 0) > 0).toBe(true);

    const withBallast = applyBallastSuggestion(design, before.suggestions.ballast);
    const after = calculateRocketDesign(withBallast, 25);

    expect(Math.abs(after.massCg.cgXMm - after.stability.targetCgXMm)).toBeLessThanOrEqual(0.05);
  });

  it('detects impossible nose ballast when aircraft is already nose-heavy', () => {
    const design = createSampleRocketDesign();
    // Kéo pin về sát mũi cho nặng mũi hẳn
    const lipo = design.components.find((c) => c.id === 'comp-lipo');
    if (lipo) lipo.xMm = 100;

    const calc = calculateRocketDesign(design, 25);
    expect(calc.suggestions.ballast.feasible).toBe(false);
    expect(calc.suggestions.ballast.reasonCode).toBe('need_tail_ballast');
  });

  it('calculates wing loading, T/M in N and g, stall speed, and fuselage index', () => {
    const design = createSampleRocketDesign();
    const calcG = calculateRocketDesign(design);

    // Sample preset: M = 348 g, S = 8.5 dm² -> WL = 40.94 g/dm²
    expect(Math.abs(calcG.massCg.totalMassG - 348)).toBeLessThanOrEqual(0.01);
    expect(Math.abs((calcG.performance.wingLoadingGPerDm2 ?? 0) - 40.94)).toBeLessThanOrEqual(0.02);
    expect(calcG.performance.wingLoadingLevel).toBe('normal');
    // T = 450g -> T/M = 1.293
    expect(Math.abs((calcG.performance.thrustToWeight ?? 0) - 1.293)).toBeLessThanOrEqual(0.01);
    expect(calcG.performance.thrustToWeightLevel).toBe('good');
    // Stall speed ~ 9.05 m/s
    expect(Math.abs((calcG.performance.stallSpeedMs ?? 0) - 9.05)).toBeLessThanOrEqual(0.05);

    // Test Newton conversion: 4.41299 N == 450 g
    const designN = createSampleRocketDesign();
    designN.propulsion.thrustUnit = 'N';
    designN.propulsion.thrustValue = 4.4129925;
    const calcN = calculateRocketDesign(designN);
    expect(Math.abs(calcN.performance.thrustG - 450)).toBeLessThanOrEqual(0.05);
  });
});
