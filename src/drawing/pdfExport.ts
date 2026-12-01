import { jsPDF } from 'jspdf';
import { DRAWING } from '../config.ts';
import { getPrintableTileSizeMm } from './tiling.ts';
import type { PageTile, PaperFormat, StrokeStyle } from './types.ts';

/**
 * Chuyển tiếng Việt có dấu sang không dấu ASCII để hiển thị an toàn tuyệt đối
 * trên font Helvetica chuẩn của PDF (tránh lỗi vỡ font WinAnsi).
 */
export function toPdfSafeText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/×/g, 'x')
    .replace(/°/g, ' deg')
    .replace(/π/g, 'pi')
    .replace(/•/g, '|');
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [15, 23, 42];
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return [15, 23, 42];
  return [r, g, b];
}

function applyStroke(doc: jsPDF, color: string, widthMm: number, style?: StrokeStyle): void {
  const [r, g, b] = hexToRgb(color);
  doc.setDrawColor(r, g, b);
  doc.setLineWidth(Math.max(0.2, widthMm));
  if (style === 'dashed') {
    doc.setLineDashPattern([3, 2], 0);
  } else if (style === 'dotted') {
    doc.setLineDashPattern([1, 2], 0);
  } else {
    doc.setLineDashPattern([], 0);
  }
}

function drawRegistrationCorner(doc: jsPDF, x: number, y: number, size: number): void {
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.3);
  doc.setLineDashPattern([], 0);
  doc.line(x - size / 2, y, x + size / 2, y);
  doc.line(x, y - size / 2, x, y + size / 2);
  doc.circle(x, y, 1.3, 'S');
}

function drawCalibrationBarPdf(doc: jsPDF, x: number, y: number): void {
  const len = DRAWING.CALIBRATION_RULER_MM;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.45);
  doc.setLineDashPattern([], 0);
  doc.line(x, y, x + len, y);

  for (let mm = 0; mm <= len; mm += 10) {
    const tickH = mm % 50 === 0 ? 4 : 2.5;
    doc.setLineWidth(0.3);
    doc.line(x + mm, y - tickH, x + mm, y);
  }

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(8.5);
  doc.text('0', x, y + 4);
  doc.text('100 mm', x + len, y + 4, { align: 'right' });
  doc.text('Thuoc kiem chuan 100 mm (In o 100% / Actual size)', x + len / 2, y + 4, {
    align: 'center',
  });
}

/**
 * Tạo tài liệu PDF tỉ lệ 1:1 (đơn vị mm thật) chia trang A4/Letter từ danh sách PageTile.
 * Tách khỏi bước tải file để kiểm thử được dễ dàng bằng Vitest.
 */
export function buildTemplatesPdfDoc(
  tiles: PageTile[],
  paper: PaperFormat,
  projectName: string,
): jsPDF {
  const format = paper === 'A4' ? 'a4' : 'letter';
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format,
    compress: false,
  });

  const { printableWidthMm, printableHeightMm } = getPrintableTileSizeMm(paper);
  const m = DRAWING.PAGE_MARGIN_MM;
  const rSize = DRAWING.REGISTRATION_MARK_SIZE_MM;

  tiles.forEach((tile, index) => {
    if (index > 0) {
      doc.addPage(format, 'portrait');
    }

    // Viền mảnh vùng in
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.2);
    doc.setLineDashPattern([2, 2], 0);
    doc.rect(m, m, printableWidthMm, printableHeightMm, 'S');

    // 4 dấu căn góc
    drawRegistrationCorner(doc, m, m, rSize);
    drawRegistrationCorner(doc, m + printableWidthMm, m, rSize);
    drawRegistrationCorner(doc, m, m + printableHeightMm, rSize);
    drawRegistrationCorner(doc, m + printableWidthMm, m + printableHeightMm, rSize);

    // Vùng cắt nội dung đúng trang hiện tại
    doc.saveGraphicsState();
    doc.rect(m, m, printableWidthMm, printableHeightMm, null);
    doc.clip();
    doc.discardPath();

    const ox = m - tile.offsetXMm;
    const oy = m - tile.offsetYMm;

    for (const rect of tile.sheet.rects) {
      applyStroke(doc, rect.color, rect.widthMm, rect.style);
      doc.rect(rect.x + ox, rect.y + oy, rect.width, rect.height, 'S');
    }

    for (const poly of tile.sheet.polygons) {
      if (poly.points.length < 2) continue;
      applyStroke(doc, poly.color, poly.widthMm, poly.style);
      for (let i = 0; i < poly.points.length; i++) {
        const a = poly.points[i];
        const b = poly.points[(i + 1) % poly.points.length];
        if (a && b) {
          doc.line(a.x + ox, a.y + oy, b.x + ox, b.y + oy);
        }
      }
    }

    for (const line of tile.sheet.lines) {
      applyStroke(doc, line.color, line.widthMm, line.style);
      doc.line(line.x1 + ox, line.y1 + oy, line.x2 + ox, line.y2 + oy);
    }

    for (const arc of tile.sheet.arcs) {
      applyStroke(doc, arc.color, arc.widthMm, arc.style);
      const segs = Math.max(16, Math.ceil(Math.abs(arc.endDeg - arc.startDeg) / 2));
      for (let i = 0; i < segs; i++) {
        const d1 = arc.startDeg + ((arc.endDeg - arc.startDeg) * i) / segs;
        const d2 = arc.startDeg + ((arc.endDeg - arc.startDeg) * (i + 1)) / segs;
        const r1 = (d1 * Math.PI) / 180;
        const r2 = (d2 * Math.PI) / 180;
        doc.line(
          arc.cx + ox + arc.radius * Math.cos(r1),
          arc.cy + oy + arc.radius * Math.sin(r1),
          arc.cx + ox + arc.radius * Math.cos(r2),
          arc.cy + oy + arc.radius * Math.sin(r2),
        );
      }
    }

    for (const t of tile.sheet.texts) {
      const [r, g, b] = hexToRgb(t.color);
      doc.setTextColor(r, g, b);
      // Quy đổi sizeMm sang pt (1 mm ≈ 2.8346 pt)
      doc.setFontSize(Math.max(7, t.sizeMm * 2.6));
      const align = t.anchor === 'middle' ? 'center' : t.anchor === 'end' ? 'right' : 'left';
      doc.text(toPdfSafeText(t.text), t.x + ox, t.y + oy, { align });
    }

    doc.restoreGraphicsState();

    // Tiêu đề mảnh & lưới trang ở lề trên
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(8.5);
    doc.text(toPdfSafeText(`${projectName} | ${tile.sheet.title}`), m, m - 3.5);
    doc.setTextColor(71, 85, 105);
    doc.setFontSize(8);
    doc.text(
      `Hang ${tile.row + 1}/${tile.totalRows}, Cot ${tile.col + 1}/${tile.totalCols}`,
      m + printableWidthMm,
      m - 3.5,
      { align: 'right' },
    );

    // Chân trang: thước 100 mm bên trái + số trang gọn bên phải
    const footerY = m + printableHeightMm + 9;
    drawCalibrationBarPdf(doc, m, footerY);

    doc.setTextColor(15, 23, 42);
    doc.setFontSize(10);
    doc.text(`Trang ${tile.pageNumber}/${tile.totalPages}`, m + printableWidthMm, footerY + 1, {
      align: 'right',
    });
  });

  return doc;
}

/**
 * Tải xuống file PDF cắt xốp 1:1.
 */
export function downloadTemplatesPdf(
  tiles: PageTile[],
  paper: PaperFormat,
  projectName: string,
  fileName: string,
): void {
  const doc = buildTemplatesPdfDoc(tiles, paper, projectName);
  doc.save(fileName);
}
