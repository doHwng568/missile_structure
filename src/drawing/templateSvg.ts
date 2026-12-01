import { DRAWING } from '../config.ts';
import { escapeXml } from './helpers.ts';
import { getPrintableTileSizeMm } from './tiling.ts';
import type { PaperFormat, StrokeStyle, TemplateSheet, PageTile } from './types.ts';

function strokeDashAttr(style: StrokeStyle | undefined): string {
  if (style === 'dashed') return ' stroke-dasharray="3 2"';
  if (style === 'dotted') return ' stroke-dasharray="1 2"';
  return '';
}

function renderSheetPrimitives(sheet: TemplateSheet, offsetX = 0, offsetY = 0): string {
  const parts: string[] = [];

  for (const rect of sheet.rects) {
    const fillAttr = rect.fill ? escapeXml(rect.fill) : 'none';
    parts.push(
      `<rect x="${(rect.x + offsetX).toFixed(2)}" y="${(rect.y + offsetY).toFixed(2)}" width="${rect.width.toFixed(2)}" height="${rect.height.toFixed(2)}" fill="${fillAttr}" stroke="${rect.color}" stroke-width="${rect.widthMm}"${strokeDashAttr(rect.style)} />`,
    );
  }

  for (const poly of sheet.polygons) {
    const pts = poly.points
      .map((p) => `${(p.x + offsetX).toFixed(2)},${(p.y + offsetY).toFixed(2)}`)
      .join(' ');
    const fillAttr = poly.fill ? escapeXml(poly.fill) : 'none';
    parts.push(
      `<polygon points="${pts}" fill="${fillAttr}" stroke="${poly.color}" stroke-width="${poly.widthMm}"${strokeDashAttr(poly.style)} stroke-linejoin="round" />`,
    );
  }

  for (const line of sheet.lines) {
    parts.push(
      `<line x1="${(line.x1 + offsetX).toFixed(2)}" y1="${(line.y1 + offsetY).toFixed(2)}" x2="${(line.x2 + offsetX).toFixed(2)}" y2="${(line.y2 + offsetY).toFixed(2)}" stroke="${line.color}" stroke-width="${line.widthMm}"${strokeDashAttr(line.style)} />`,
    );
  }

  for (const arc of sheet.arcs) {
    const startRad = (arc.startDeg * Math.PI) / 180;
    const endRad = (arc.endDeg * Math.PI) / 180;
    const x1 = arc.cx + offsetX + arc.radius * Math.cos(startRad);
    const y1 = arc.cy + offsetY + arc.radius * Math.sin(startRad);
    const x2 = arc.cx + offsetX + arc.radius * Math.cos(endRad);
    const y2 = arc.cy + offsetY + arc.radius * Math.sin(endRad);
    const largeArc = Math.abs(arc.endDeg - arc.startDeg) > 180 ? 1 : 0;
    const sweep = arc.endDeg >= arc.startDeg ? 1 : 0;
    parts.push(
      `<path d="M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${arc.radius.toFixed(2)} ${arc.radius.toFixed(2)} 0 ${largeArc} ${sweep} ${x2.toFixed(2)} ${y2.toFixed(2)}" fill="none" stroke="${arc.color}" stroke-width="${arc.widthMm}"${strokeDashAttr(arc.style)} />`,
    );
  }

  for (const t of sheet.texts) {
    const anchor = t.anchor ?? 'start';
    const rot = t.rotateDeg
      ? ` transform="rotate(${t.rotateDeg} ${(t.x + offsetX).toFixed(2)} ${(t.y + offsetY).toFixed(2)})"`
      : '';
    parts.push(
      `<text x="${(t.x + offsetX).toFixed(2)}" y="${(t.y + offsetY).toFixed(2)}" fill="${t.color}" font-size="${t.sizeMm}" text-anchor="${anchor}"${rot}>${escapeXml(t.text)}</text>`,
    );
  }

  return parts.join('\n');
}

function renderCalibrationBarSvg(x: number, y: number): string {
  const len = DRAWING.CALIBRATION_RULER_MM;
  const parts: string[] = [
    `<line x1="${x}" y1="${y}" x2="${x + len}" y2="${y}" stroke="#0f172a" stroke-width="0.45" />`,
  ];
  for (let mm = 0; mm <= len; mm += 10) {
    const tickH = mm % 50 === 0 ? 4 : 2.5;
    parts.push(
      `<line x1="${x + mm}" y1="${y - tickH}" x2="${x + mm}" y2="${y}" stroke="#0f172a" stroke-width="0.35" />`,
    );
  }
  parts.push(
    `<text x="${x}" y="${y + 4}" fill="#0f172a" font-size="3.2">0</text>`,
    `<text x="${x + len}" y="${y + 4}" fill="#0f172a" font-size="3.2" text-anchor="end">100 mm</text>`,
    `<text x="${x + len / 2}" y="${y + 4}" fill="#334155" font-size="3.1" text-anchor="middle">Thước kiểm tỉ lệ 100 mm (In ở 100%)</text>`,
  );
  return parts.join('\n');
}

/**
 * Xuất toàn bộ các mảnh cắt xốp vào một file SVG duy nhất với đơn vị vật lý mm thật (`width="<W>mm" height="<H>mm"`).
 */
export function buildCombinedTemplateSvg(sheets: TemplateSheet[]): string {
  const margin = 12;
  const gap = DRAWING.SHEET_GAP_MM;
  const headerH = 18;
  const footerH = 18;

  const totalWidth = Math.max(140, ...sheets.map((s) => s.widthMm)) + margin * 2;
  let cursorY = margin + headerH;
  const sheetOffsets: Array<{ sheet: TemplateSheet; y: number }> = [];

  for (const sheet of sheets) {
    sheetOffsets.push({ sheet, y: cursorY });
    cursorY += sheet.heightMm + gap;
  }

  const totalHeight = cursorY + footerH;
  const out: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth.toFixed(2)}mm" height="${totalHeight.toFixed(2)}mm" viewBox="0 0 ${totalWidth.toFixed(2)} ${totalHeight.toFixed(2)}" style="font-family: system-ui, sans-serif; background: #ffffff;">`,
    `<rect x="0" y="0" width="${totalWidth.toFixed(2)}" height="${totalHeight.toFixed(2)}" fill="#ffffff" />`,
    `<text x="${margin}" y="${margin + 5}" fill="#0f172a" font-size="5" font-weight="700">RC Rocket Designer — Bản vẽ cắt xốp tỉ lệ 1:1 (đơn vị mm thật)</text>`,
  ];

  for (const item of sheetOffsets) {
    out.push(
      `<text x="${margin}" y="${(item.y + 6).toFixed(2)}" fill="#1e293b" font-size="4.2" font-weight="700">${escapeXml(item.sheet.title)}</text>`,
    );
    out.push(renderSheetPrimitives(item.sheet, margin, item.y));
    if (item.sheet.notes.length > 0) {
      out.push(
        `<text x="${margin}" y="${(item.y + item.sheet.heightMm - 3).toFixed(2)}" fill="#475569" font-size="3.1">${escapeXml(item.sheet.notes.join(' • '))}</text>`,
      );
    }
  }

  out.push(renderCalibrationBarSvg(margin, totalHeight - 10));
  out.push('</svg>');
  return out.join('\n');
}

/**
 * Dựng SVG cho từng trang A4/Letter (có dấu căn góc, thước 100 mm và số trang) để xem trước trên UI.
 */
export function buildTiledPageSvg(tile: PageTile, paper: PaperFormat): string {
  const { paperWidthMm, paperHeightMm, printableWidthMm, printableHeightMm } =
    getPrintableTileSizeMm(paper);
  const m = DRAWING.PAGE_MARGIN_MM;
  const rSize = DRAWING.REGISTRATION_MARK_SIZE_MM;
  const clipId = `tile-clip-${tile.pageNumber}`;

  const out: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${paperWidthMm}mm" height="${paperHeightMm}mm" viewBox="0 0 ${paperWidthMm} ${paperHeightMm}" style="font-family: system-ui, sans-serif; background: #ffffff;">`,
    `<defs><clipPath id="${clipId}"><rect x="${m}" y="${m}" width="${printableWidthMm}" height="${printableHeightMm}" /></clipPath></defs>`,
    `<rect x="0" y="0" width="${paperWidthMm}" height="${paperHeightMm}" fill="#ffffff" />`,
    `<rect x="${m}" y="${m}" width="${printableWidthMm}" height="${printableHeightMm}" fill="none" stroke="#cbd5e1" stroke-width="0.25" stroke-dasharray="2 2" />`,
  ];

  // Dấu căn góc (Registration marks) ở 4 góc vùng in
  const corners = [
    { x: m, y: m },
    { x: m + printableWidthMm, y: m },
    { x: m, y: m + printableHeightMm },
    { x: m + printableWidthMm, y: m + printableHeightMm },
  ];
  for (const c of corners) {
    out.push(
      `<line x1="${c.x - rSize / 2}" y1="${c.y}" x2="${c.x + rSize / 2}" y2="${c.y}" stroke="#0f172a" stroke-width="0.35" />`,
      `<line x1="${c.x}" y1="${c.y - rSize / 2}" x2="${c.x}" y2="${c.y + rSize / 2}" stroke="#0f172a" stroke-width="0.35" />`,
      `<circle cx="${c.x}" cy="${c.y}" r="1.4" fill="none" stroke="#0f172a" stroke-width="0.3" />`,
    );
  }

  // Nội dung mảnh cắt được cắt gọn theo vùng in của trang này
  out.push(
    `<g clip-path="url(#${clipId})">`,
    renderSheetPrimitives(tile.sheet, m - tile.offsetXMm, m - tile.offsetYMm),
    `</g>`,
  );

  // Tiêu đề mảnh & lưới trang ở lề trên (tránh chạm thước 100mm ở chân trang)
  out.push(
    `<text x="${m}" y="${m - 3.5}" fill="#1e293b" font-size="3.3" font-weight="700">${escapeXml(
      tile.sheet.title,
    )}</text>`,
    `<text x="${m + printableWidthMm}" y="${m - 3.5}" fill="#475569" font-size="3.1" text-anchor="end">Hàng ${
      tile.row + 1
    }/${tile.totalRows}, Cột ${tile.col + 1}/${tile.totalCols}</text>`,
  );

  // Chân trang: thước 100 mm bên trái + số trang gọn bên phải
  const footerY = m + printableHeightMm + 9;
  out.push(renderCalibrationBarSvg(m, footerY));
  out.push(
    `<text x="${m + printableWidthMm}" y="${footerY + 1}" fill="#0f172a" font-size="3.8" font-weight="700" text-anchor="end">Trang ${tile.pageNumber}/${tile.totalPages}</text>`,
  );

  out.push('</svg>');
  return out.join('\n');
}
