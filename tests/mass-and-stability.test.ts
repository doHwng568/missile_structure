import { describe, expect, it } from 'vitest';
import { calculateCgFromPoints, calculateDesignMassAndCg } from '../src/calc/mass.ts';
import { calculateStability } from '../src/calc/stability.ts';
import { calculateWingMetrics } from '../src/calc/wing.ts';
import { createSampleRocketDesign } from '../src/model/defaults.ts';

describe('Mass, CG, and stability calculations', () => {
  it('matches hand-calculated CG benchmark: 100g @ x=100 and 200g @ x=400 -> x_CG = 300', () => {
    const result = calculateCgFromPoints([
      { id: 'm1', label: 'Vật 1', massG: 100, xMm: 100, source: 'component' },
      { id: 'm2', label: 'Vật 2', massG: 200, xMm: 400, source: 'component' },
    ]);

    expect(result.isValid).toBe(true);
    expect(result.totalMassG).toBe(300);
    expect(Math.abs(result.cgXMm - 300)).toBeLessThanOrEqual(0.01);
  });

  it('handles zero total mass (M = 0) safely without NaN or Infinity', () => {
    const design = createSampleRocketDesign();
    design.fuselage.shellMassG = 0;
    design.wing.massG = 0;
    design.fin.massG = 0;
    design.ballast.enabled = false;
    design.ballast.massG = 0;
    design.components = design.components.map((c) => ({ ...c, massG: 0 }));

    const wing = calculateWingMetrics(design.wing);
    const massCg = calculateDesignMassAndCg(design);
    const stability = calculateStability(wing, massCg, design.balance);

    expect(massCg.totalMassG).toBe(0);
    expect(massCg.isValid).toBe(false);
    expect(Number.isFinite(massCg.cgXMm)).toBe(true);
    expect(stability.cgPercentMac).toBeNull();
    expect(stability.staticMargin).toBeNull();
    expect(stability.rating).toBe('unknown');
  });

  it('calculates NP with fuselage shift and static margin classification correctly', () => {
    const design = createSampleRocketDesign();
    const wing = calculateWingMetrics({
      ...design.wing,
      spanMm: 500,
      rootChordMm: 300,
      tipChordMm: 100,
      tipOffsetMm: 200,
      xWingRootMm: 0,
    });
    // x_MAC_LE = 83.3333, MAC = 216.6667
    // With fuselageNpShiftPercentMac = 5 -> NP_% = 20% MAC -> x_NP = 83.3333 + 0.2 * 216.6667 = 126.6667
    const massCgStable = calculateCgFromPoints([
      {
        id: 'test',
        label: 'Test',
        massG: 300,
        xMm: wing.xMacLeMm + 0.1 * wing.macMm, // 10% MAC -> SM = +10% = 0.10
        source: 'component',
      },
    ]);

    const stable = calculateStability(wing, massCgStable, {
      cgMinPercentMac: 15,
      cgMaxPercentMac: 25,
      cgTargetPercentMac: 20,
      fuselageNpShiftPercentMac: 5,
    });

    expect(stable.npPercentMac).toBe(20);
    expect(Math.abs((stable.cgPercentMac ?? 0) - 10)).toBeLessThanOrEqual(0.01);
    expect(Math.abs((stable.staticMargin ?? 0) - 0.1)).toBeLessThanOrEqual(0.01);
    expect(stable.rating).toBe('stable');
    expect(stable.tone).toBe('green');

    // Neutral band: CG at 17% MAC, NP at 20% MAC -> SM = 0.03 (between 0 and 0.05)
    const massCgNeutral = calculateCgFromPoints([
      {
        id: 'test',
        label: 'Test',
        massG: 300,
        xMm: wing.xMacLeMm + 0.17 * wing.macMm,
        source: 'component',
      },
    ]);
    const neutral = calculateStability(wing, massCgNeutral, {
      cgMinPercentMac: 15,
      cgMaxPercentMac: 25,
      cgTargetPercentMac: 20,
      fuselageNpShiftPercentMac: 5,
    });
    expect(neutral.rating).toBe('neutral');
    expect(neutral.tone).toBe('yellow');

    // Unstable: CG behind NP -> 23% MAC vs 20% MAC -> SM = -0.03
    const massCgUnstable = calculateCgFromPoints([
      {
        id: 'test',
        label: 'Test',
        massG: 300,
        xMm: wing.xMacLeMm + 0.23 * wing.macMm,
        source: 'component',
      },
    ]);
    const unstable = calculateStability(wing, massCgUnstable, {
      cgMinPercentMac: 15,
      cgMaxPercentMac: 25,
      cgTargetPercentMac: 20,
      fuselageNpShiftPercentMac: 5,
    });
    expect(unstable.rating).toBe('unstable');
    expect(unstable.tone).toBe('red');
  });
});
