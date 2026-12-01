import { describe, expect, it } from 'vitest';
import { createSampleRocketDesign } from '../src/model/defaults.ts';
import { validateDesign } from '../src/model/validate.ts';

describe('Design validation (src/model/validate.ts)', () => {
  it('validates the default 500 mm sample preset with zero blocking errors', () => {
    const sample = createSampleRocketDesign();
    const issues = validateDesign(sample);
    const errors = issues.filter((i) => i.severity === 'error');
    expect(errors).toHaveLength(0);
  });

  it('catches negative numbers, Ln > L, ct > cr, and out-of-bounds components', () => {
    const design = createSampleRocketDesign();
    design.fuselage.lengthMm = 300;
    design.fuselage.noseLengthMm = 350; // Ln > L
    design.wing.rootChordMm = 120;
    design.wing.tipChordMm = 180; // ct > cr
    design.propulsion.thrustValue = -50; // negative thrust
    design.components[0]!.xMm = 450; // > L

    const issues = validateDesign(design);
    const codes = new Set(issues.map((i) => i.code));

    expect(codes.has('NOSE_LONGER_THAN_FUSELAGE')).toBe(true);
    expect(codes.has('TIP_CHORD_GREATER_THAN_ROOT')).toBe(true);
    expect(codes.has('THRUST_NEGATIVE')).toBe(true);
    expect(codes.has('COMPONENT_OUTSIDE_FUSELAGE')).toBe(true);
  });
});
