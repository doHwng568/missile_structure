import { coneSlantLengthMm } from '../calc/geometry.ts';
import type { FullCalculationResult, RocketDesign } from '../model/types.ts';
import { classifyComponentRole } from './helpers.ts';
import type {
  TemplateOptions,
  TemplateSheet,
  VectorArc,
  VectorLine,
  VectorPolygon,
  VectorRect,
  VectorText,
} from './types.ts';

const CUT_COLOR = '#0f172a';
const REF_COLOR = '#2563eb';
const CG_COLOR = '#dc2626';
const SEAM_COLOR = '#d97706';
const DIM_COLOR = '#475569';

/**
 * Sinh bản vẽ cắt xốp 1:1 (mm thật) cho cánh delta (nửa cánh hoặc cả cánh),
 * kèm dây cung gốc/ngọn, MAC, trục CG và vị trí servo tham khảo.
 */
export function buildWingTemplateSheet(
  design: RocketDesign,
  calc: FullCalculationResult,
  options: TemplateOptions,
): TemplateSheet {
  const b = Math.max(10, design.wing.spanMm);
  const halfB = b / 2;
  const cr = Math.max(1, design.wing.rootChordMm);
  const ct = Math.max(0, design.wing.tipChordMm);
  const tipOffset = design.wing.tipOffsetMm;
  const xRoot = design.wing.xWingRootMm;
  const D = Math.max(0, design.fuselage.diameterMm);

  const minLocalX = Math.min(0, tipOffset);
  const maxLocalX = Math.max(cr, tipOffset + ct);
  const spanHeight = options.wingMode === 'half' ? halfB : b;

  const padX = 16;
  const padTop = 22;
  const padBot = 20;

  const ox = padX - minLocalX;
  // Đặt gốc dây cung ở yRoot (dưới cùng với nửa cánh, ở giữa với cả cánh)
  const yRoot = options.wingMode === 'half' ? padTop + halfB : padTop + halfB;

  const lines: VectorLine[] = [];
  const rects: VectorRect[] = [];
  const polygons: VectorPolygon[] = [];
  const arcs: VectorArc[] = [];
  const texts: VectorText[] = [];

  if (options.wingMode === 'half') {
    polygons.push({
      points: [
        { x: ox + 0, y: yRoot },
        { x: ox + tipOffset, y: yRoot - halfB },
        { x: ox + tipOffset + ct, y: yRoot - halfB },
        { x: ox + cr, y: yRoot },
      ],
      color: CUT_COLOR,
      widthMm: 0.5,
      style: 'solid',
    });

    // Vạch bán kính thân D/2 trên nửa cánh
    if (D > 0 && D / 2 < halfB) {
      lines.push({
        x1: ox,
        y1: yRoot - D / 2,
        x2: ox + cr,
        y2: yRoot - D / 2,
        color: DIM_COLOR,
        widthMm: 0.3,
        style: 'dashed',
      });
      texts.push({
        x: ox + cr * 0.5,
        y: yRoot - D / 2 - 3.5,
        text: `Mép thân (y=${(D / 2).toFixed(1)} mm)`,
        sizeMm: 3.2,
        color: DIM_COLOR,
        anchor: 'middle',
      });
    }
  } else {
    polygons.push({
      points: [
        { x: ox + 0, y: yRoot },
        { x: ox + tipOffset, y: yRoot - halfB },
        { x: ox + tipOffset + ct, y: yRoot - halfB },
        { x: ox + cr, y: yRoot },
        { x: ox + tipOffset + ct, y: yRoot + halfB },
        { x: ox + tipOffset, y: yRoot + halfB },
      ],
      color: CUT_COLOR,
      widthMm: 0.5,
      style: 'solid',
    });

    // Đường tim thân và hai mép thân ±D/2
    lines.push({
      x1: ox - 4,
      y1: yRoot,
      x2: ox + cr + 4,
      y2: yRoot,
      color: DIM_COLOR,
      widthMm: 0.3,
      style: 'dotted',
    });
    if (D > 0 && D / 2 < halfB) {
      lines.push(
        {
          x1: ox,
          y1: yRoot - D / 2,
          x2: ox + cr,
          y2: yRoot - D / 2,
          color: DIM_COLOR,
          widthMm: 0.3,
          style: 'dashed',
        },
        {
          x1: ox,
          y1: yRoot + D / 2,
          x2: ox + cr,
          y2: yRoot + D / 2,
          color: DIM_COLOR,
          widthMm: 0.3,
          style: 'dashed',
        },
      );
    }
  }

  // Đường MAC
  if (calc.wing.macMm > 0) {
    const macLocalX = calc.wing.xMacLeMm - xRoot;
    const yMac = yRoot - calc.wing.yMacMm;
    lines.push({
      x1: ox + macLocalX,
      y1: yMac,
      x2: ox + macLocalX + calc.wing.macMm,
      y2: yMac,
      color: SEAM_COLOR,
      widthMm: 0.45,
      style: 'dashed',
    });
    texts.push({
      x: ox + macLocalX + 3,
      y: yMac - 3,
      text: `MAC=${calc.wing.macMm.toFixed(1)}mm`,
      sizeMm: 3.2,
      color: SEAM_COLOR,
      anchor: 'start',
    });
  }

  // Đường trục CG trên cánh (giúp đánh dấu điểm thăng bằng lên xốp)
  if (calc.massCg.isValid) {
    const cgLocalX = calc.massCg.cgXMm - xRoot;
    const cgTopY = yRoot - halfB;
    const cgBotY = options.wingMode === 'half' ? yRoot : yRoot + halfB;
    lines.push({
      x1: ox + cgLocalX,
      y1: cgTopY - 4,
      x2: ox + cgLocalX,
      y2: cgBotY + 4,
      color: CG_COLOR,
      widthMm: 0.5,
      style: 'dashed',
    });
    texts.push({
      x: ox + cgLocalX + 2,
      y: cgTopY + 6,
      text: `Trục CG (${calc.massCg.cgXMm.toFixed(1)}mm từ mũi)`,
      sizeMm: 3.5,
      color: CG_COLOR,
      anchor: 'start',
    });
  }

  // Vị trí servo trên cánh
  const servos = design.components.filter((c) => {
    const role = classifyComponentRole(c);
    return (
      role === 'servo-left' || role === 'servo-right' || c.name.toLowerCase().includes('servo')
    );
  });

  servos.forEach((servo, idx) => {
    const role = classifyComponentRole(servo);
    const localX = servo.xMm - xRoot - servo.lengthMm / 2;
    const spanOffset = D / 2 + servo.widthMm / 2 + 12;

    if (options.wingMode === 'half') {
      // Trên mẫu nửa cánh, chỉ vẽ một đại diện (tránh trùng lặp chồng hình giữa servo trái & phải)
      if (role === 'servo-left' && servos.some((s) => classifyComponentRole(s) === 'servo-right')) {
        return;
      }
      const cy = yRoot - Math.min(halfB - servo.widthMm / 2 - 4, spanOffset);
      rects.push({
        x: ox + localX,
        y: cy - servo.widthMm / 2,
        width: servo.lengthMm,
        height: servo.widthMm,
        color: REF_COLOR,
        widthMm: 0.4,
        style: 'solid',
      });
      texts.push({
        x: ox + localX + servo.lengthMm / 2,
        y: cy - servo.widthMm / 2 - 2,
        text: `Servo (${servo.lengthMm}×${servo.widthMm})`,
        sizeMm: 3.1,
        color: REF_COLOR,
        anchor: 'middle',
      });
    } else {
      const sign = role === 'servo-left' ? -1 : role === 'servo-right' ? 1 : idx % 2 === 0 ? -1 : 1;
      const cy = yRoot + sign * Math.min(halfB - servo.widthMm / 2 - 4, spanOffset);
      rects.push({
        x: ox + localX,
        y: cy - servo.widthMm / 2,
        width: servo.lengthMm,
        height: servo.widthMm,
        color: REF_COLOR,
        widthMm: 0.4,
        style: 'solid',
      });
      texts.push({
        x: ox + localX + servo.lengthMm / 2,
        y: cy - servo.widthMm / 2 - 2,
        text: servo.name,
        sizeMm: 3,
        color: REF_COLOR,
        anchor: 'middle',
      });
    }
  });

  // Ghi kích thước chính trên mẫu cánh
  texts.push(
    {
      x: ox + cr / 2,
      y: yRoot + 7,
      text: `Dây cung gốc cr = ${cr} mm`,
      sizeMm: 3.5,
      color: CUT_COLOR,
      anchor: 'middle',
    },
    {
      x: ox + tipOffset + ct / 2,
      y: yRoot - halfB - 3,
      text: `Dây cung ngọn ct = ${ct} mm • tipOffset = ${tipOffset} mm`,
      sizeMm: 3.3,
      color: CUT_COLOR,
      anchor: 'middle',
    },
  );

  const widthMm = maxLocalX - minLocalX + padX * 2;
  const heightMm = spanHeight + padTop + padBot;

  return {
    id: 'sheet-wing',
    title:
      options.wingMode === 'half'
        ? 'Mẫu cắt cánh chính (Nửa cánh × 2 đối xứng)'
        : 'Mẫu cắt cánh chính (Cả cánh liền)',
    subtitle: `b=${b}mm, cr=${cr}mm, ct=${ct}mm`,
    widthMm,
    heightMm,
    lines,
    rects,
    polygons,
    arcs,
    texts,
    notes: [
      options.wingMode === 'half'
        ? 'Cắt 2 mảnh đối xứng theo đường tim thân rồi ghép tại trục y=0.'
        : 'Cắt 1 mảnh liền cả sải cánh.',
    ],
  };
}

/**
 * Sinh mẫu cắt 1:1 cho vây đứng (Fin).
 */
export function buildFinTemplateSheet(design: RocketDesign): TemplateSheet | null {
  if (design.fin.mode === 'none') {
    return null;
  }
  const h = Math.max(5, design.fin.heightMm);
  const cr = Math.max(5, design.fin.rootChordMm);
  const ct = Math.max(0, design.fin.tipChordMm);
  const padX = 16;
  const padTop = 20;
  const padBot = 16;

  const minX = Math.min(0, cr - ct);
  const maxX = Math.max(cr, cr - ct);
  const ox = padX - minX;

  const polygons: VectorPolygon[] = [
    {
      points: [
        { x: ox, y: padTop + h },
        { x: ox + (cr - ct), y: padTop },
        { x: ox + cr, y: padTop },
        { x: ox + cr, y: padTop + h },
      ],
      color: CUT_COLOR,
      widthMm: 0.5,
      style: 'solid',
    },
  ];

  const texts: VectorText[] = [
    {
      x: ox + cr / 2,
      y: padTop + h + 7,
      text: `Gốc vây = ${cr} mm • Ngọn = ${ct} mm • Cao = ${h} mm (${
        design.fin.mode === 'twin' ? 'Cắt × 2 mảnh' : 'Cắt × 1 mảnh'
      })`,
      sizeMm: 3.4,
      color: CUT_COLOR,
      anchor: 'middle',
    },
  ];

  return {
    id: 'sheet-fin',
    title:
      design.fin.mode === 'twin' ? 'Mẫu cắt vây đứng đầu cánh (× 2)' : 'Mẫu cắt vây đứng (× 1)',
    widthMm: maxX - minX + padX * 2,
    heightMm: h + padTop + padBot,
    lines: [],
    rects: [],
    polygons,
    arcs: [],
    texts,
    notes: [],
  };
}

/**
 * Sinh mẫu trải phẳng 1:1 của phần thân trụ cuốn tròn:
 * chiều dài L_cyl × chu vi π·D, kèm mép dán 8–10 mm tùy chọn và vạch đánh dấu góc 0°/90°/180°/270°, CG.
 */
export function buildCylinderWrapSheet(
  design: RocketDesign,
  calc: FullCalculationResult,
  options: TemplateOptions,
): TemplateSheet {
  const L = Math.max(20, design.fuselage.lengthMm);
  const Ln = Math.max(0, Math.min(L, design.fuselage.noseLengthMm));
  const D = Math.max(10, design.fuselage.diameterMm);

  const cylStartX = options.cylinderMode === 'body_only' ? Ln : 0;
  const cylLen = options.cylinderMode === 'body_only' ? Math.max(10, L - Ln) : L;
  const circ = Math.PI * D;
  const seam = Math.max(0, options.seamAllowanceMm);

  const padX = 16;
  const padTop = 20;
  const padBot = 16;

  const lines: VectorLine[] = [];
  const rects: VectorRect[] = [];
  const texts: VectorText[] = [];

  // Thân trụ chính
  rects.push({
    x: padX,
    y: padTop,
    width: cylLen,
    height: circ,
    color: CUT_COLOR,
    widthMm: 0.5,
    style: 'solid',
  });

  // Mép dán thêm dọc theo cạnh chu vi
  if (seam > 0) {
    rects.push({
      x: padX,
      y: padTop + circ,
      width: cylLen,
      height: seam,
      color: SEAM_COLOR,
      widthMm: 0.4,
      style: 'dashed',
    });
    texts.push({
      x: padX + cylLen / 2,
      y: padTop + circ + seam * 0.65,
      text: `Mép dán keo (+${seam} mm)`,
      sizeMm: 3.3,
      color: SEAM_COLOR,
      anchor: 'middle',
    });
  }

  // Vạch chia 4 góc phần tư (0°, 90°, 180°, 270°)
  const quadLabels = [
    { frac: 0.25, label: '90° (Cánh phải)' },
    { frac: 0.5, label: '180° (Bụng)' },
    { frac: 0.75, label: '270° (Cánh trái)' },
  ];
  for (const q of quadLabels) {
    const qy = padTop + circ * q.frac;
    lines.push({
      x1: padX,
      y1: qy,
      x2: padX + cylLen,
      y2: qy,
      color: DIM_COLOR,
      widthMm: 0.25,
      style: 'dotted',
    });
    texts.push({
      x: padX + 4,
      y: qy - 1.5,
      text: q.label,
      sizeMm: 3,
      color: DIM_COLOR,
      anchor: 'start',
    });
  }

  // Đánh dấu khe gắn cánh tại 90° và 270°
  const wingStartLocal = Math.max(0, design.wing.xWingRootMm - cylStartX);
  const wingEndLocal = Math.min(
    cylLen,
    design.wing.xWingRootMm + design.wing.rootChordMm - cylStartX,
  );
  if (wingEndLocal > wingStartLocal) {
    for (const frac of [0.25, 0.75]) {
      const wy = padTop + circ * frac;
      lines.push({
        x1: padX + wingStartLocal,
        y1: wy,
        x2: padX + wingEndLocal,
        y2: wy,
        color: REF_COLOR,
        widthMm: 0.7,
        style: 'solid',
      });
    }
  }

  // Vòng đánh dấu CG trên vỏ thân
  if (calc.massCg.isValid) {
    const cgLocal = calc.massCg.cgXMm - cylStartX;
    if (cgLocal >= 0 && cgLocal <= cylLen) {
      lines.push({
        x1: padX + cgLocal,
        y1: padTop,
        x2: padX + cgLocal,
        y2: padTop + circ,
        color: CG_COLOR,
        widthMm: 0.45,
        style: 'dashed',
      });
      texts.push({
        x: padX + cgLocal + 2,
        y: padTop + 5,
        text: `Vòng CG (${calc.massCg.cgXMm.toFixed(1)}mm)`,
        sizeMm: 3.2,
        color: CG_COLOR,
        anchor: 'start',
      });
    }
  }

  texts.push({
    x: padX + cylLen / 2,
    y: padTop - 4,
    text: `Ống thân: Dài ${cylLen.toFixed(1)} mm × Chu vi π·D = ${circ.toFixed(1)} mm`,
    sizeMm: 3.5,
    color: CUT_COLOR,
    anchor: 'middle',
  });

  return {
    id: 'sheet-cylinder',
    title: 'Mẫu trải phẳng thân trụ (Cuốn tròn)',
    subtitle: `${cylLen.toFixed(1)} × ${circ.toFixed(1)} mm (+mép dán ${seam} mm)`,
    widthMm: cylLen + padX * 2,
    heightMm: circ + seam + padTop + padBot,
    lines,
    rects,
    polygons: [],
    arcs: [],
    texts,
    notes: [
      options.cylinderMode === 'body_only'
        ? `Chiều dài ống thân = L − Ln = ${cylLen.toFixed(1)} mm (ghép nối tiếp sau mũi).`
        : `Chiều dài ống thân lấy toàn bộ L = ${cylLen.toFixed(1)} mm.`,
    ],
  };
}

/**
 * Sinh mẫu trải phẳng 1:1 cho mũi nón:
 * bán kính s = sqrt(Ln² + (D/2)²), góc ở tâm θ = 360° · D / (2 · s), kèm mép dán tùy chọn.
 */
export function buildNoseConeTemplateSheet(
  design: RocketDesign,
  options: TemplateOptions,
): TemplateSheet | null {
  const Ln = design.fuselage.noseLengthMm;
  const D = design.fuselage.diameterMm;
  if (Ln <= 0 || D <= 0) {
    return null;
  }

  const slant = coneSlantLengthMm(Ln, D);
  if (slant <= 0) {
    return null;
  }

  const thetaDeg = Math.min(359.5, (360 * D) / (2 * slant));
  const startDeg = -thetaDeg / 2;
  const endDeg = thetaDeg / 2;
  const seam = Math.max(0, options.seamAllowanceMm);

  // Tính bounding box chính xác của hình quạt + mép dán dọc cạnh endDeg
  const samplePts: Array<{ x: number; y: number }> = [{ x: 0, y: 0 }];
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const deg = startDeg + ((endDeg - startDeg) * i) / steps;
    const rad = (deg * Math.PI) / 180;
    samplePts.push({ x: slant * Math.cos(rad), y: slant * Math.sin(rad) });
  }

  const endRad = (endDeg * Math.PI) / 180;
  // Pháp tuyến hướng ra ngoài theo chiều tăng góc
  const nx = -Math.sin(endRad);
  const ny = Math.cos(endRad);
  const seamTabOuterStart = {
    x: 12 * Math.cos(endRad) + seam * nx,
    y: 12 * Math.sin(endRad) + seam * ny,
  };
  const seamTabOuterEnd = {
    x: (slant - 4) * Math.cos(endRad) + seam * nx,
    y: (slant - 4) * Math.sin(endRad) + seam * ny,
  };

  if (seam > 0) {
    samplePts.push(seamTabOuterStart, seamTabOuterEnd);
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of samplePts) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  const padX = 16;
  const padTop = 20;
  const padBot = 18;
  const cx = padX - minX;
  const cy = padTop - minY;

  const startRad = (startDeg * Math.PI) / 180;
  const pStart = { x: cx + slant * Math.cos(startRad), y: cy + slant * Math.sin(startRad) };
  const pEnd = { x: cx + slant * Math.cos(endRad), y: cy + slant * Math.sin(endRad) };

  const lines: VectorLine[] = [
    { x1: cx, y1: cy, x2: pStart.x, y2: pStart.y, color: CUT_COLOR, widthMm: 0.5, style: 'solid' },
    { x1: cx, y1: cy, x2: pEnd.x, y2: pEnd.y, color: CUT_COLOR, widthMm: 0.5, style: 'solid' },
  ];

  const polygons: VectorPolygon[] = [];
  if (seam > 0) {
    polygons.push({
      points: [
        { x: cx + 12 * Math.cos(endRad), y: cy + 12 * Math.sin(endRad) },
        { x: cx + seamTabOuterStart.x, y: cy + seamTabOuterStart.y },
        { x: cx + seamTabOuterEnd.x, y: cy + seamTabOuterEnd.y },
        { x: cx + (slant - 4) * Math.cos(endRad), y: cy + (slant - 4) * Math.sin(endRad) },
      ],
      color: SEAM_COLOR,
      widthMm: 0.4,
      style: 'dashed',
    });
  }

  const arcs: VectorArc[] = [
    {
      cx,
      cy,
      radius: slant,
      startDeg,
      endDeg,
      color: CUT_COLOR,
      widthMm: 0.5,
      style: 'solid',
    },
  ];

  const texts: VectorText[] = [
    {
      x: cx + slant * 0.55,
      y: cy - 3,
      text: `R = ${slant.toFixed(1)} mm • Góc = ${thetaDeg.toFixed(1)}°`,
      sizeMm: 3.4,
      color: CUT_COLOR,
      anchor: 'middle',
    },
  ];

  const notes: string[] = [];
  if (design.fuselage.noseProfile !== 'cone') {
    notes.push(
      'Lưu ý: Chỉ mũi nón thẳng (Cone) trải phẳng chính xác tuyệt đối; mũi Ogive/Parabolic chỉ dùng hình quạt này để tham khảo hoặc ghép đốt.',
    );
  }

  return {
    id: 'sheet-nose',
    title: 'Mẫu trải phẳng mũi nón (Hình quạt)',
    subtitle: `Đường sinh R=${slant.toFixed(1)} mm, góc ${thetaDeg.toFixed(1)}°`,
    widthMm: maxX - minX + padX * 2,
    heightMm: maxY - minY + padTop + padBot,
    lines,
    rects: [],
    polygons,
    arcs,
    texts,
    notes,
  };
}

/**
 * Tạo danh sách đầy đủ các bản vẽ mẫu cắt xốp 1:1 theo tùy chọn hiện tại.
 */
export function buildAllTemplateSheets(
  design: RocketDesign,
  calc: FullCalculationResult,
  options: TemplateOptions,
): TemplateSheet[] {
  const sheets: TemplateSheet[] = [
    buildWingTemplateSheet(design, calc, options),
    buildCylinderWrapSheet(design, calc, options),
  ];

  const nose = buildNoseConeTemplateSheet(design, options);
  if (nose) {
    sheets.push(nose);
  }

  if (options.includeFin) {
    const fin = buildFinTemplateSheet(design);
    if (fin) {
      sheets.push(fin);
    }
  }

  return sheets;
}
