import type { FullCalculationResult, RocketDesign, ThemeMode } from '../model/types.ts';
import {
  classifyComponentRole,
  escapeXml,
  getComponentColor,
  resolveComponentVisualY,
  sampleFuselageHalfProfile,
} from './helpers.ts';

export interface OrthographicSvgOptions {
  theme: ThemeMode;
  showDimensions: boolean;
  showComponents: boolean;
  showAero: boolean;
}

interface Palette {
  bg: string;
  grid: string;
  bodyStroke: string;
  bodyFill: string;
  wingStroke: string;
  wingFill: string;
  finStroke: string;
  finFill: string;
  dim: string;
  text: string;
  muted: string;
  cg: string;
  np: string;
  mac: string;
  cgZoneFill: string;
  cgZoneStroke: string;
  prop: string;
}

function getPalette(theme: ThemeMode): Palette {
  if (theme === 'light') {
    return {
      bg: '#f8fafc',
      grid: '#e2e8f0',
      bodyStroke: '#1e293b',
      bodyFill: '#e2e8f0',
      wingStroke: '#0f172a',
      wingFill: 'rgba(59, 130, 246, 0.14)',
      finStroke: '#334155',
      finFill: 'rgba(100, 116, 139, 0.25)',
      dim: '#475569',
      text: '#0f172a',
      muted: '#64748b',
      cg: '#dc2626',
      np: '#2563eb',
      mac: '#d97706',
      cgZoneFill: 'rgba(22, 163, 74, 0.25)',
      cgZoneStroke: '#16a34a',
      prop: '#0284c7',
    };
  }
  return {
    bg: '#0c121a',
    grid: '#1e293b',
    bodyStroke: '#e2e8f0',
    bodyFill: 'rgba(148, 163, 184, 0.14)',
    wingStroke: '#93c5fd',
    wingFill: 'rgba(59, 130, 246, 0.16)',
    finStroke: '#cbd5e1',
    finFill: 'rgba(148, 163, 184, 0.22)',
    dim: '#94a3b8',
    text: '#f1f5f9',
    muted: '#94a3b8',
    cg: '#ef4444',
    np: '#60a5fa',
    mac: '#fbbf24',
    cgZoneFill: 'rgba(34, 197, 94, 0.26)',
    cgZoneStroke: '#22c55e',
    prop: '#38bdf8',
  };
}

function drawHorizontalDim(
  x1: number,
  x2: number,
  y: number,
  refY1: number,
  refY2: number,
  label: string,
  color: string,
  textPos: 'above' | 'below' = 'below',
): string {
  if (Math.abs(x2 - x1) < 0.5) return '';
  const lo = Math.min(x1, x2);
  const hi = Math.max(x1, x2);
  const mid = (lo + hi) / 2;
  const labelY = textPos === 'below' ? y + 14 : y - 6;
  return [
    `<line x1="${lo.toFixed(2)}" y1="${refY1.toFixed(2)}" x2="${lo.toFixed(2)}" y2="${y.toFixed(2)}" stroke="${color}" stroke-width="0.9" stroke-dasharray="3 2" opacity="0.7" />`,
    `<line x1="${hi.toFixed(2)}" y1="${refY2.toFixed(2)}" x2="${hi.toFixed(2)}" y2="${y.toFixed(2)}" stroke="${color}" stroke-width="0.9" stroke-dasharray="3 2" opacity="0.7" />`,
    `<line x1="${lo.toFixed(2)}" y1="${y.toFixed(2)}" x2="${hi.toFixed(2)}" y2="${y.toFixed(2)}" stroke="${color}" stroke-width="1.2" marker-start="url(#arrow-start)" marker-end="url(#arrow-end)" />`,
    `<text x="${mid.toFixed(2)}" y="${labelY.toFixed(2)}" fill="${color}" font-size="11" font-weight="600" text-anchor="middle">${escapeXml(label)}</text>`,
  ].join('\n');
}

function drawVerticalDim(
  y1: number,
  y2: number,
  x: number,
  refX1: number,
  refX2: number,
  label: string,
  color: string,
  side: 'left' | 'right' = 'right',
): string {
  if (Math.abs(y2 - y1) < 0.5) return '';
  const lo = Math.min(y1, y2);
  const hi = Math.max(y1, y2);
  const mid = (lo + hi) / 2;
  const textX = side === 'right' ? x + 8 : x - 8;
  const anchor = side === 'right' ? 'start' : 'end';
  return [
    `<line x1="${refX1.toFixed(2)}" y1="${lo.toFixed(2)}" x2="${x.toFixed(2)}" y2="${lo.toFixed(2)}" stroke="${color}" stroke-width="0.9" stroke-dasharray="3 2" opacity="0.7" />`,
    `<line x1="${refX2.toFixed(2)}" y1="${hi.toFixed(2)}" x2="${x.toFixed(2)}" y2="${hi.toFixed(2)}" stroke="${color}" stroke-width="0.9" stroke-dasharray="3 2" opacity="0.7" />`,
    `<line x1="${x.toFixed(2)}" y1="${lo.toFixed(2)}" x2="${x.toFixed(2)}" y2="${hi.toFixed(2)}" stroke="${color}" stroke-width="1.2" marker-start="url(#arrow-start)" marker-end="url(#arrow-end)" />`,
    `<text x="${textX.toFixed(2)}" y="${(mid + 4).toFixed(2)}" fill="${color}" font-size="11" font-weight="600" text-anchor="${anchor}">${escapeXml(label)}</text>`,
  ].join('\n');
}

/**
 * Sinh chuỗi SVG đồng bộ gồm Hình nhìn từ trên (Top View) và Hình nhìn bên (Side View),
 * căn thẳng trục x (x=0 tại mũi, dương về đuôi) theo đúng tỉ lệ mm.
 */
export function buildOrthographicSvg(
  design: RocketDesign,
  calc: FullCalculationResult,
  options: OrthographicSvgOptions,
): string {
  const pal = getPalette(options.theme);
  const L = Math.max(50, design.fuselage.lengthMm);
  const D = Math.max(10, design.fuselage.diameterMm);
  const R = D / 2;
  const Ln = Math.max(0, Math.min(L, design.fuselage.noseLengthMm));
  const b = Math.max(10, design.wing.spanMm);
  const halfB = b / 2;
  const cr = Math.max(1, design.wing.rootChordMm);
  const ct = Math.max(0, design.wing.tipChordMm);
  const tipOffset = design.wing.tipOffsetMm;
  const xRoot = design.wing.xWingRootMm;
  const wingThick = Math.max(1, design.wing.thicknessMm);
  const propD = Math.max(0, design.propulsion.propDiameterMm);

  const finHeight = design.fin.mode !== 'none' ? Math.max(0, design.fin.heightMm) : 0;
  const finCr = design.fin.mode !== 'none' ? Math.max(0, design.fin.rootChordMm) : 0;
  const finCt = design.fin.mode !== 'none' ? Math.max(0, design.fin.tipChordMm) : 0;
  const xFinLe = calc.finLeXMm;

  // Tìm vị trí x vẽ đĩa cánh quạt (theo linh kiện prop nếu có, mặc định cuối thân)
  const propComp = design.components.find((c) => classifyComponentRole(c) === 'prop');
  const propX = propComp ? propComp.xMm : L + 6;
  const maxX = Math.max(
    L,
    propX + 10,
    xRoot + cr,
    xRoot + tipOffset + ct,
    design.fin.mode !== 'none' ? xFinLe + finCr : 0,
  );
  const minX = Math.min(0, xRoot, xRoot + tipOffset);

  const padLeft = 75;
  const padRight = 135;
  const topHalfExtent = Math.max(halfB, propD / 2, R) + 48;
  const topViewCenterY = 58 + topHalfExtent;

  const sideTopExtent =
    Math.max(R + (design.fin.mode === 'single' ? finHeight : 0), finHeight, propD / 2, R) + 54;
  const sideBottomExtent = Math.max(R, propD / 2, wingThick / 2) + 84;
  const gapBetweenViews = 46;
  const sideViewCenterY = topViewCenterY + topHalfExtent + gapBetweenViews + sideTopExtent;

  const totalWidth = padLeft + (maxX - minX) + padRight;
  const legendHeight = options.showComponents && design.components.length > 0 ? 52 : 20;
  const totalHeight = sideViewCenterY + sideBottomExtent + legendHeight;

  const mapX = (xMm: number): number => padLeft + (xMm - minX);

  const out: string[] = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalWidth.toFixed(1)} ${totalHeight.toFixed(1)}" width="100%" height="100%" data-width-mm="${totalWidth.toFixed(1)}" data-height-mm="${totalHeight.toFixed(1)}" style="font-family: system-ui, -apple-system, sans-serif;">`,
  );

  // Defs: arrow markers & grid pattern
  out.push(`<defs>
    <marker id="arrow-end" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="${pal.dim}" />
    </marker>
    <marker id="arrow-start" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="6" markerHeight="6" orient="auto">
      <path d="M 10 1 L 0 5 L 10 9 z" fill="${pal.dim}" />
    </marker>
    <pattern id="ortho-grid-50" width="50" height="50" patternUnits="userSpaceOnUse">
      <path d="M 50 0 L 0 0 0 50" fill="none" stroke="${pal.grid}" stroke-width="0.6" />
    </pattern>
  </defs>`);

  // Background + subtle 50mm grid
  out.push(`<rect x="0" y="0" width="${totalWidth}" height="${totalHeight}" fill="${pal.bg}" />`);
  out.push(
    `<rect x="0" y="0" width="${totalWidth}" height="${totalHeight}" fill="url(#ortho-grid-50)" opacity="0.6" />`,
  );

  // Tiêu đề hai hình chiếu
  out.push(
    `<text x="${padLeft}" y="26" fill="${pal.text}" font-size="13" font-weight="700">NHÌN TỪ TRÊN (TOP VIEW — Tỉ lệ 1:1 theo hệ mm)</text>`,
  );
  out.push(
    `<text x="${padLeft}" y="${(sideViewCenterY - sideTopExtent + 14).toFixed(1)}" fill="${pal.text}" font-size="13" font-weight="700">NHÌN BÊN (SIDE VIEW)</text>`,
  );

  // Đường gióng trục x=0 và trục tâm
  out.push(
    `<line x1="${mapX(0).toFixed(2)}" y1="40" x2="${mapX(0).toFixed(2)}" y2="${(sideViewCenterY + sideBottomExtent - 16).toFixed(2)}" stroke="${pal.muted}" stroke-width="0.8" stroke-dasharray="4 4" opacity="0.55" />`,
  );
  out.push(
    `<line x1="${(mapX(0) - 18).toFixed(2)}" y1="${topViewCenterY.toFixed(2)}" x2="${(mapX(maxX) + 18).toFixed(2)}" y2="${topViewCenterY.toFixed(2)}" stroke="${pal.muted}" stroke-width="0.8" stroke-dasharray="8 4" opacity="0.6" />`,
  );
  out.push(
    `<line x1="${(mapX(0) - 18).toFixed(2)}" y1="${sideViewCenterY.toFixed(2)}" x2="${(mapX(maxX) + 18).toFixed(2)}" y2="${sideViewCenterY.toFixed(2)}" stroke="${pal.muted}" stroke-width="0.8" stroke-dasharray="8 4" opacity="0.6" />`,
  );

  const halfPts = sampleFuselageHalfProfile(design.fuselage, 28);

  // =========================================================
  // 1. TOP VIEW (Nhìn từ trên)
  // =========================================================
  // Cánh delta trái + phải
  const wingTopPts = [
    `${mapX(xRoot).toFixed(2)},${topViewCenterY.toFixed(2)}`,
    `${mapX(xRoot + tipOffset).toFixed(2)},${(topViewCenterY - halfB).toFixed(2)}`,
    `${mapX(xRoot + tipOffset + ct).toFixed(2)},${(topViewCenterY - halfB).toFixed(2)}`,
    `${mapX(xRoot + cr).toFixed(2)},${topViewCenterY.toFixed(2)}`,
    `${mapX(xRoot + tipOffset + ct).toFixed(2)},${(topViewCenterY + halfB).toFixed(2)}`,
    `${mapX(xRoot + tipOffset).toFixed(2)},${(topViewCenterY + halfB).toFixed(2)}`,
  ].join(' ');
  out.push(
    `<polygon points="${wingTopPts}" fill="${pal.wingFill}" stroke="${pal.wingStroke}" stroke-width="1.6" stroke-linejoin="round" />`,
  );

  // Thân trên Top View
  const bodyTopUpper = halfPts.map(
    (p) => `${mapX(p.x).toFixed(2)},${(topViewCenterY - p.r).toFixed(2)}`,
  );
  const bodyTopLower = [...halfPts]
    .reverse()
    .map((p) => `${mapX(p.x).toFixed(2)},${(topViewCenterY + p.r).toFixed(2)}`);
  out.push(
    `<polygon points="${[...bodyTopUpper, ...bodyTopLower].join(' ')}" fill="${pal.bodyFill}" stroke="${pal.bodyStroke}" stroke-width="1.7" />`,
  );
  if (Ln > 0 && Ln < L) {
    out.push(
      `<line x1="${mapX(Ln).toFixed(2)}" y1="${(topViewCenterY - R).toFixed(2)}" x2="${mapX(Ln).toFixed(2)}" y2="${(topViewCenterY + R).toFixed(2)}" stroke="${pal.bodyStroke}" stroke-width="0.9" stroke-dasharray="3 2" opacity="0.6" />`,
    );
  }

  // Vây đứng trên Top View
  if (design.fin.mode === 'single') {
    out.push(
      `<rect x="${mapX(xFinLe).toFixed(2)}" y="${(topViewCenterY - 2).toFixed(2)}" width="${finCr.toFixed(2)}" height="4" fill="${pal.finStroke}" />`,
    );
  } else if (design.fin.mode === 'twin') {
    out.push(
      `<rect x="${mapX(xFinLe).toFixed(2)}" y="${(topViewCenterY - halfB - 2).toFixed(2)}" width="${finCr.toFixed(2)}" height="4" fill="${pal.finStroke}" />`,
      `<rect x="${mapX(xFinLe).toFixed(2)}" y="${(topViewCenterY + halfB - 2).toFixed(2)}" width="${finCr.toFixed(2)}" height="4" fill="${pal.finStroke}" />`,
    );
  }

  // Đĩa cánh quạt trên Top View
  if (propD > 0) {
    out.push(
      `<line x1="${mapX(propX).toFixed(2)}" y1="${(topViewCenterY - propD / 2).toFixed(2)}" x2="${mapX(propX).toFixed(2)}" y2="${(topViewCenterY + propD / 2).toFixed(2)}" stroke="${pal.prop}" stroke-width="3" stroke-dasharray="6 3" />`,
      `<text x="${(mapX(propX) + 6).toFixed(2)}" y="${(topViewCenterY - propD / 2 + 10).toFixed(2)}" fill="${pal.prop}" font-size="10" font-weight="600">Ø${propD}</text>`,
    );
  }

  // Linh kiện trên Top View
  if (options.showComponents) {
    design.components.forEach((comp, idx) => {
      if (classifyComponentRole(comp) === 'prop') return;
      const color = getComponentColor(comp, idx);
      const yOffset = resolveComponentVisualY(comp, D);
      const rx = mapX(comp.xMm - comp.lengthMm / 2);
      const ry = topViewCenterY + yOffset - comp.widthMm / 2;
      out.push(
        `<rect x="${rx.toFixed(2)}" y="${ry.toFixed(2)}" width="${Math.max(2, comp.lengthMm).toFixed(2)}" height="${Math.max(2, comp.widthMm).toFixed(2)}" fill="${color}" fill-opacity="0.35" stroke="${color}" stroke-width="1.3" rx="1.5">` +
          `<title>${escapeXml(comp.name)}: ${comp.massG}g @ x=${comp.xMm}mm</title></rect>`,
      );
    });
  }

  // Khí động trên Top View: MAC, vùng CG khuyến nghị, NP, CG
  if (options.showAero && calc.wing.macMm > 0) {
    const macX1 = mapX(calc.wing.xMacLeMm);
    const macX2 = mapX(calc.wing.xMacLeMm + calc.wing.macMm);
    const macY = topViewCenterY - calc.wing.yMacMm;
    const zoneX1 = mapX(calc.stability.recommendedCgMinXMm);
    const zoneX2 = mapX(calc.stability.recommendedCgMaxXMm);

    // Đường dây cung MAC tại +y_MAC và -y_MAC
    out.push(
      `<line x1="${macX1.toFixed(2)}" y1="${macY.toFixed(2)}" x2="${macX2.toFixed(2)}" y2="${macY.toFixed(2)}" stroke="${pal.mac}" stroke-width="2.6" />`,
      `<line x1="${macX1.toFixed(2)}" y1="${(topViewCenterY + calc.wing.yMacMm).toFixed(2)}" x2="${macX2.toFixed(2)}" y2="${(topViewCenterY + calc.wing.yMacMm).toFixed(2)}" stroke="${pal.mac}" stroke-width="1.4" stroke-dasharray="4 3" opacity="0.65" />`,
      `<text x="${((macX1 + macX2) / 2).toFixed(2)}" y="${(macY - 6).toFixed(2)}" fill="${pal.mac}" font-size="10" font-weight="700" text-anchor="middle">MAC (${calc.wing.macMm.toFixed(1)})</text>`,
    );

    // Dải vùng CG khuyến nghị trên MAC
    if (zoneX2 > zoneX1) {
      out.push(
        `<rect x="${zoneX1.toFixed(2)}" y="${(macY - 5).toFixed(2)}" width="${(zoneX2 - zoneX1).toFixed(2)}" height="10" fill="${pal.cgZoneFill}" stroke="${pal.cgZoneStroke}" stroke-width="1" />`,
      );
    }

    // Đường NP dọc từ Top sang Side
    const npX = mapX(calc.stability.npXMm);
    out.push(
      `<line x1="${npX.toFixed(2)}" y1="${(topViewCenterY - calc.wing.yMacMm - 10).toFixed(2)}" x2="${npX.toFixed(2)}" y2="${(sideViewCenterY + R + 16).toFixed(2)}" stroke="${pal.np}" stroke-width="1.2" stroke-dasharray="5 3" opacity="0.8" />`,
      `<circle cx="${npX.toFixed(2)}" cy="${macY.toFixed(2)}" r="3.5" fill="${pal.np}" />`,
      `<text x="${(npX + 4).toFixed(2)}" y="${(macY + 13).toFixed(2)}" fill="${pal.np}" font-size="10" font-weight="700">NP</text>`,
    );

    // Điểm CG trên Top & trục ngang qua cánh
    if (calc.massCg.isValid) {
      const cgX = mapX(calc.massCg.cgXMm);
      out.push(
        `<line x1="${cgX.toFixed(2)}" y1="${(topViewCenterY - halfB - 6).toFixed(2)}" x2="${cgX.toFixed(2)}" y2="${(sideViewCenterY + R + 28).toFixed(2)}" stroke="${pal.cg}" stroke-width="1.2" stroke-dasharray="3 3" opacity="0.8" />`,
        `<circle cx="${cgX.toFixed(2)}" cy="${topViewCenterY.toFixed(2)}" r="6" fill="none" stroke="${pal.cg}" stroke-width="1.6" />`,
        `<path d="M ${cgX.toFixed(2)} ${topViewCenterY.toFixed(2)} L ${cgX.toFixed(2)} ${(topViewCenterY - 6).toFixed(2)} A 6 6 0 0 1 ${(cgX + 6).toFixed(2)} ${topViewCenterY.toFixed(2)} Z" fill="${pal.cg}" />`,
        `<path d="M ${cgX.toFixed(2)} ${topViewCenterY.toFixed(2)} L ${cgX.toFixed(2)} ${(topViewCenterY + 6).toFixed(2)} A 6 6 0 0 1 ${(cgX - 6).toFixed(2)} ${topViewCenterY.toFixed(2)} Z" fill="${pal.cg}" />`,
        `<text x="${(cgX - 8).toFixed(2)}" y="${(topViewCenterY - 10).toFixed(2)}" fill="${pal.cg}" font-size="10.5" font-weight="700" text-anchor="end">CG</text>`,
      );
    }
  }

  // Đường kích thước trên Top View
  if (options.showDimensions) {
    // Sải cánh b bên phải
    const dimBX = mapX(maxX) + 34;
    out.push(
      drawVerticalDim(
        topViewCenterY - halfB,
        topViewCenterY + halfB,
        dimBX,
        mapX(xRoot + tipOffset + ct),
        mapX(xRoot + tipOffset + ct),
        `b = ${b} mm`,
        pal.dim,
        'right',
      ),
    );
    // Dây cung ngọn ct (nếu > 0) phía trên đầu cánh
    if (ct > 0) {
      out.push(
        drawHorizontalDim(
          mapX(xRoot + tipOffset),
          mapX(xRoot + tipOffset + ct),
          topViewCenterY - halfB - 18,
          topViewCenterY - halfB,
          topViewCenterY - halfB,
          `ct = ${ct}`,
          pal.dim,
          'above',
        ),
      );
    }
    // xWingRoot phía trên
    if (xRoot > 0) {
      out.push(
        drawHorizontalDim(
          mapX(0),
          mapX(xRoot),
          topViewCenterY - Math.max(halfB, R) - 34,
          topViewCenterY,
          topViewCenterY,
          `xWingRoot = ${xRoot}`,
          pal.dim,
          'above',
        ),
      );
    }
    // Dây cung gốc cr phía dưới cánh Top View
    out.push(
      drawHorizontalDim(
        mapX(xRoot),
        mapX(xRoot + cr),
        topViewCenterY + halfB + 18,
        topViewCenterY,
        topViewCenterY,
        `cr = ${cr} mm`,
        pal.dim,
        'below',
      ),
    );
  }

  // =========================================================
  // 2. SIDE VIEW (Nhìn bên)
  // =========================================================
  // Thân trên Side View
  const bodySideUpper = halfPts.map(
    (p) => `${mapX(p.x).toFixed(2)},${(sideViewCenterY - p.r).toFixed(2)}`,
  );
  const bodySideLower = [...halfPts]
    .reverse()
    .map((p) => `${mapX(p.x).toFixed(2)},${(sideViewCenterY + p.r).toFixed(2)}`);
  out.push(
    `<polygon points="${[...bodySideUpper, ...bodySideLower].join(' ')}" fill="${pal.bodyFill}" stroke="${pal.bodyStroke}" stroke-width="1.7" />`,
  );
  if (Ln > 0 && Ln < L) {
    out.push(
      `<line x1="${mapX(Ln).toFixed(2)}" y1="${(sideViewCenterY - R).toFixed(2)}" x2="${mapX(Ln).toFixed(2)}" y2="${(sideViewCenterY + R).toFixed(2)}" stroke="${pal.bodyStroke}" stroke-width="0.9" stroke-dasharray="3 2" opacity="0.6" />`,
    );
  }

  // Cánh (mặt cắt ngang theo độ dày tấm cánh tại trục thân)
  out.push(
    `<rect x="${mapX(xRoot).toFixed(2)}" y="${(sideViewCenterY - wingThick / 2).toFixed(2)}" width="${cr.toFixed(2)}" height="${wingThick.toFixed(2)}" fill="${pal.wingFill}" stroke="${pal.wingStroke}" stroke-width="1.4" />`,
  );

  // Vây đứng trên Side View
  if (design.fin.mode !== 'none' && finHeight > 0 && finCr > 0) {
    const finBaseY = design.fin.mode === 'single' ? sideViewCenterY - R : sideViewCenterY;
    const finTopY = finBaseY - finHeight;
    const finTipLeX = xFinLe + (finCr - finCt);
    const finPts = [
      `${mapX(xFinLe).toFixed(2)},${finBaseY.toFixed(2)}`,
      `${mapX(finTipLeX).toFixed(2)},${finTopY.toFixed(2)}`,
      `${mapX(xFinLe + finCr).toFixed(2)},${finTopY.toFixed(2)}`,
      `${mapX(xFinLe + finCr).toFixed(2)},${finBaseY.toFixed(2)}`,
    ].join(' ');
    const dashAttr = design.fin.mode === 'twin' ? ' stroke-dasharray="5 3"' : '';
    out.push(
      `<polygon points="${finPts}" fill="${pal.finFill}" stroke="${pal.finStroke}" stroke-width="1.5"${dashAttr} />`,
    );
  }

  // Đĩa cánh quạt trên Side View
  if (propD > 0) {
    out.push(
      `<line x1="${mapX(propX).toFixed(2)}" y1="${(sideViewCenterY - propD / 2).toFixed(2)}" x2="${mapX(propX).toFixed(2)}" y2="${(sideViewCenterY + propD / 2).toFixed(2)}" stroke="${pal.prop}" stroke-width="3" stroke-dasharray="6 3" />`,
    );
  }

  // Linh kiện trên Side View
  if (options.showComponents) {
    design.components.forEach((comp, idx) => {
      if (classifyComponentRole(comp) === 'prop') return;
      const color = getComponentColor(comp, idx);
      const rx = mapX(comp.xMm - comp.lengthMm / 2);
      const ry = sideViewCenterY - comp.heightMm / 2;
      out.push(
        `<rect x="${rx.toFixed(2)}" y="${ry.toFixed(2)}" width="${Math.max(2, comp.lengthMm).toFixed(2)}" height="${Math.max(2, comp.heightMm).toFixed(2)}" fill="${color}" fill-opacity="0.35" stroke="${color}" stroke-width="1.3" rx="1.5">` +
          `<title>${escapeXml(comp.name)}: ${comp.massG}g @ x=${comp.xMm}mm</title></rect>`,
      );
    });
  }

  // Vùng CG, MAC, NP, CG trên Side View
  if (options.showAero && calc.wing.macMm > 0) {
    const zoneX1 = mapX(calc.stability.recommendedCgMinXMm);
    const zoneX2 = mapX(calc.stability.recommendedCgMaxXMm);
    if (zoneX2 > zoneX1) {
      out.push(
        `<rect x="${zoneX1.toFixed(2)}" y="${(sideViewCenterY - R).toFixed(2)}" width="${(zoneX2 - zoneX1).toFixed(2)}" height="${D.toFixed(2)}" fill="${pal.cgZoneFill}" stroke="${pal.cgZoneStroke}" stroke-width="1" />`,
      );
    }
    if (calc.massCg.isValid) {
      const cgX = mapX(calc.massCg.cgXMm);
      out.push(
        `<circle cx="${cgX.toFixed(2)}" cy="${sideViewCenterY.toFixed(2)}" r="6" fill="none" stroke="${pal.cg}" stroke-width="1.6" />`,
        `<path d="M ${cgX.toFixed(2)} ${sideViewCenterY.toFixed(2)} L ${cgX.toFixed(2)} ${(sideViewCenterY - 6).toFixed(2)} A 6 6 0 0 1 ${(cgX + 6).toFixed(2)} ${sideViewCenterY.toFixed(2)} Z" fill="${pal.cg}" />`,
        `<path d="M ${cgX.toFixed(2)} ${sideViewCenterY.toFixed(2)} L ${cgX.toFixed(2)} ${(sideViewCenterY + 6).toFixed(2)} A 6 6 0 0 1 ${(cgX - 6).toFixed(2)} ${sideViewCenterY.toFixed(2)} Z" fill="${pal.cg}" />`,
      );
    }
  }

  // Đường kích thước trên Side View
  if (options.showDimensions) {
    // Đường kính D ở giữa thân
    const dimDX = mapX(Math.min(L - 25, Ln + (L - Ln) * 0.35));
    out.push(
      drawVerticalDim(
        sideViewCenterY - R,
        sideViewCenterY + R,
        mapX(L) + 28,
        dimDX,
        dimDX,
        `D = ${D} mm`,
        pal.dim,
        'right',
      ),
    );
    // Chiều dài mũi Ln phía trên
    if (Ln > 0) {
      out.push(
        drawHorizontalDim(
          mapX(0),
          mapX(Ln),
          sideViewCenterY - R - 20,
          sideViewCenterY,
          sideViewCenterY - R,
          `Ln = ${Ln}`,
          pal.dim,
          'above',
        ),
      );
    }
    // Vị trí x_CG phía dưới (tầng 1)
    if (calc.massCg.isValid) {
      out.push(
        drawHorizontalDim(
          mapX(0),
          mapX(calc.massCg.cgXMm),
          sideViewCenterY + R + 28,
          sideViewCenterY,
          sideViewCenterY,
          `x_CG = ${calc.massCg.cgXMm.toFixed(1)} mm`,
          pal.cg,
          'below',
        ),
      );
    }
    // Chiều dài tổng L phía dưới (tầng 2)
    out.push(
      drawHorizontalDim(
        mapX(0),
        mapX(L),
        sideViewCenterY + R + 56,
        sideViewCenterY,
        sideViewCenterY + R,
        `L = ${L} mm`,
        pal.dim,
        'below',
      ),
    );
  }

  // Chú giải màu linh kiện ở đáy
  if (options.showComponents && design.components.length > 0) {
    const legY = sideViewCenterY + sideBottomExtent + 14;
    let cursorX = padLeft;
    let rowOffset = 0;
    design.components.forEach((comp, idx) => {
      if (classifyComponentRole(comp) === 'prop') return;
      const label = `${comp.name} (${comp.massG}g)`;
      const approxWidth = Math.max(85, label.length * 6.2 + 24);
      if (cursorX + approxWidth > totalWidth - 20) {
        cursorX = padLeft;
        rowOffset += 18;
      }
      const color = getComponentColor(comp, idx);
      out.push(
        `<rect x="${cursorX}" y="${legY + rowOffset - 9}" width="10" height="10" fill="${color}" fill-opacity="0.5" stroke="${color}" stroke-width="1" rx="2" />`,
        `<text x="${cursorX + 14}" y="${legY + rowOffset}" fill="${pal.muted}" font-size="10.5">${escapeXml(label)}</text>`,
      );
      cursorX += approxWidth;
    });
  }

  out.push('</svg>');
  return out.join('\n');
}
