import { describe, expect, it } from 'vitest';
import {
  calculateWingMetrics,
  sweepDegFromTipOffset,
  tipOffsetFromSweepDeg,
} from '../src/calc/wing.ts';
import type { WingSpec } from '../src/model/types.ts';

function expectWithin(actual: number, expected: number, tolerance = 0.01): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tolerance);
}

describe('Wing geometry calculations (src/calc/wing.ts)', () => {
  it('matches hand-calculated benchmark: cr=300, ct=100, b=500, tipOffset=200, xWingRoot=0', () => {
    const wing: WingSpec = {
      spanMm: 500,
      rootChordMm: 300,
      tipChordMm: 100,
      tipOffsetMm: 200,
      sweepInputMode: 'offset',
      xWingRootMm: 0,
      thicknessMm: 8,
      massG: 50,
      autoWingCg: true,
      wingCgXMm: 120,
    };

    const metrics = calculateWingMetrics(wing);

    expectWithin(metrics.areaMm2, 100_000, 0.01);
    expectWithin(metrics.areaDm2, 10.0, 0.01);
    expectWithin(metrics.macMm, 216.67, 0.01);
    expectWithin(metrics.yMacMm, 104.17, 0.01);
    expectWithin(metrics.xMacLeMm, 83.33, 0.01);
    expectWithin(metrics.aspectRatio, 2.5, 0.01);
  });

  it('handles pure triangular delta wing edge case (ct = 0)', () => {
    const wing: WingSpec = {
      spanMm: 600,
      rootChordMm: 300,
      tipChordMm: 0,
      tipOffsetMm: 300,
      sweepInputMode: 'offset',
      xWingRootMm: 100,
      thicknessMm: 6,
      massG: 40,
      autoWingCg: true,
      wingCgXMm: 220,
    };

    const metrics = calculateWingMetrics(wing);

    // S = 300 * 600 / 2 = 90000 mm² = 9.0 dm²
    expectWithin(metrics.areaMm2, 90_000, 0.01);
    expectWithin(metrics.areaDm2, 9.0, 0.01);
    // MAC = (2/3) * cr = 200 mm
    expectWithin(metrics.macMm, 200, 0.01);
    // y_MAC = b / 6 = 100 mm
    expectWithin(metrics.yMacMm, 100, 0.01);
    // x_MAC_LE = 100 + 100 * (300 / 300) = 200 mm
    expectWithin(metrics.xMacLeMm, 200, 0.01);
  });

  it('handles unswept straight/tapered wing edge case (tipOffset = 0)', () => {
    const wing: WingSpec = {
      spanMm: 500,
      rootChordMm: 200,
      tipChordMm: 100,
      tipOffsetMm: 0,
      sweepInputMode: 'offset',
      xWingRootMm: 250,
      thicknessMm: 8,
      massG: 40,
      autoWingCg: true,
      wingCgXMm: 330,
    };

    const metrics = calculateWingMetrics(wing);
    expectWithin(metrics.xMacLeMm, 250, 0.01);
    expectWithin(metrics.leadingEdgeSweepDeg, 0, 0.01);
  });

  it('handles zero dimensions safely without NaN or Infinity', () => {
    const zeroWing: WingSpec = {
      spanMm: 0,
      rootChordMm: 0,
      tipChordMm: 0,
      tipOffsetMm: 0,
      sweepInputMode: 'offset',
      xWingRootMm: 0,
      thicknessMm: 0,
      massG: 0,
      autoWingCg: true,
      wingCgXMm: 0,
    };

    const metrics = calculateWingMetrics(zeroWing);
    expect(Number.isFinite(metrics.areaMm2)).toBe(true);
    expect(Number.isFinite(metrics.macMm)).toBe(true);
    expect(Number.isFinite(metrics.yMacMm)).toBe(true);
    expect(Number.isFinite(metrics.xMacLeMm)).toBe(true);
    expect(Number.isFinite(metrics.aspectRatio)).toBe(true);
    expect(metrics.macMm).toBe(0);
  });

  it('converts bidirectionally between tipOffset and leading edge sweep angle', () => {
    const span = 500;
    const tipOffset = 250; // half-span = 250 -> 45 deg
    const deg = sweepDegFromTipOffset(tipOffset, span);
    expectWithin(deg, 45, 0.01);

    const restoredOffset = tipOffsetFromSweepDeg(deg, span);
    expectWithin(restoredOffset, tipOffset, 0.01);
  });
});
