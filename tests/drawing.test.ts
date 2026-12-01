import { describe, expect, it } from 'vitest';
import { calculateRocketDesign, coneSlantLengthMm } from '../src/calc/index.ts';
import {
  buildAllTemplateSheets,
  buildCombinedTemplateSvg,
  buildCylinderWrapSheet,
  buildNoseConeTemplateSheet,
  buildOrthographicSvg,
  buildTemplatesPdfDoc,
  buildTiledPageSvg,
  paginateTemplateSheets,
} from '../src/drawing/index.ts';
import type { TemplateOptions } from '../src/drawing/types.ts';
import { createSampleRocketDesign } from '../src/model/defaults.ts';

describe('Phase 2: 2D SVG drawings and 1:1 foam cutting templates', () => {
  it('generates synchronized 2D orthographic SVG without NaN and with key dimensions', () => {
    const design = createSampleRocketDesign();
    const calc = calculateRocketDesign(design);

    const svg = buildOrthographicSvg(design, calc, {
      theme: 'dark',
      showDimensions: true,
      showComponents: true,
      showAero: true,
    });

    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg.includes('NaN')).toBe(false);
    expect(svg.includes('Infinity')).toBe(false);
    expect(svg).toContain('NHÌN TỪ TRÊN');
    expect(svg).toContain('NHÌN BÊN');
    expect(svg).toContain(`L = ${design.fuselage.lengthMm} mm`);
    expect(svg).toContain(`b = ${design.wing.spanMm} mm`);
    expect(svg).toContain(`cr = ${design.wing.rootChordMm} mm`);
    expect(svg).toContain('MAC');
    expect(svg).toContain('CG');
    expect(svg).toContain('NP');
  });

  it('builds 1:1 cylinder wrap with exact π·D circumference and optional seam allowance', () => {
    const design = createSampleRocketDesign();
    const calc = calculateRocketDesign(design);

    const optsBodyOnly: TemplateOptions = {
      paper: 'A4',
      wingMode: 'half',
      cylinderMode: 'body_only',
      seamAllowanceMm: 10,
      includeFin: true,
    };

    const sheet = buildCylinderWrapSheet(design, calc, optsBodyOnly);
    const mainRect = sheet.rects[0];
    const seamRect = sheet.rects[1];

    expect(mainRect).toBeDefined();
    expect(Math.abs((mainRect?.width ?? 0) - (650 - 140))).toBeLessThanOrEqual(0.01);
    expect(Math.abs((mainRect?.height ?? 0) - Math.PI * 70)).toBeLessThanOrEqual(0.01);
    expect(seamRect?.height).toBe(10);

    const fullLenSheet = buildCylinderWrapSheet(design, calc, {
      ...optsBodyOnly,
      cylinderMode: 'full_length',
      seamAllowanceMm: 0,
    });
    expect(fullLenSheet.rects).toHaveLength(1);
    expect(Math.abs((fullLenSheet.rects[0]?.width ?? 0) - 650)).toBeLessThanOrEqual(0.01);
  });

  it('computes exact nose cone slant radius and central sector angle', () => {
    const design = createSampleRocketDesign();
    // Ln = 140, D = 70 -> R = 35 -> slant = sqrt(140^2 + 35^2) = 144.3087 mm
    // theta = 360 * 70 / (2 * 144.3087) = 87.3128 deg
    const opts: TemplateOptions = {
      paper: 'A4',
      wingMode: 'half',
      cylinderMode: 'body_only',
      seamAllowanceMm: 8,
      includeFin: true,
    };

    const sheet = buildNoseConeTemplateSheet(design, opts);
    expect(sheet).not.toBeNull();
    const arc = sheet?.arcs[0];
    expect(arc).toBeDefined();

    const expectedSlant = coneSlantLengthMm(140, 70);
    const expectedAngle = (360 * 70) / (2 * expectedSlant);

    expect(Math.abs((arc?.radius ?? 0) - expectedSlant)).toBeLessThanOrEqual(0.01);
    const actualSweep = (arc?.endDeg ?? 0) - (arc?.startDeg ?? 0);
    expect(Math.abs(actualSweep - expectedAngle)).toBeLessThanOrEqual(0.01);
  });

  it('paginates templates into A4/Letter tiles with 100mm calibration ruler and valid PDF', () => {
    const design = createSampleRocketDesign();
    const calc = calculateRocketDesign(design);
    const opts: TemplateOptions = {
      paper: 'A4',
      wingMode: 'full',
      cylinderMode: 'body_only',
      seamAllowanceMm: 10,
      includeFin: true,
    };

    const sheets = buildAllTemplateSheets(design, calc, opts);
    expect(sheets.length).toBe(4); // wing, cylinder, nose, fin

    const tiles = paginateTemplateSheets(sheets, 'A4');
    expect(tiles.length).toBeGreaterThan(sheets.length);
    expect(tiles[0]?.pageNumber).toBe(1);
    expect(tiles[tiles.length - 1]?.pageNumber).toBe(tiles.length);

    const combinedSvg = buildCombinedTemplateSvg(sheets);
    expect(combinedSvg).toContain('mm"');
    expect(combinedSvg).toContain('100 mm');

    const tileSvg = buildTiledPageSvg(tiles[0]!, 'A4');
    expect(tileSvg).toContain(`Trang 1/${tiles.length}`);
    expect(tileSvg).toContain('100 mm');

    const pdf = buildTemplatesPdfDoc(tiles, 'A4', design.name);
    expect(pdf.getNumberOfPages()).toBe(tiles.length);
    const rawPdf = pdf.output('datauristring');
    expect(rawPdf.startsWith('data:application/pdf')).toBe(true);
  });
});
