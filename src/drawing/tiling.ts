import { DRAWING } from '../config.ts';
import type { PageTile, PaperFormat, TemplateSheet } from './types.ts';

/**
 * Trả về kích thước vùng in hợp lệ trên một trang giấy (đã trừ lề an toàn và chân trang thước 100mm).
 */
export function getPrintableTileSizeMm(paper: PaperFormat): {
  paperWidthMm: number;
  paperHeightMm: number;
  printableWidthMm: number;
  printableHeightMm: number;
} {
  const spec = DRAWING.PAPER_SIZES[paper];
  return {
    paperWidthMm: spec.widthMm,
    paperHeightMm: spec.heightMm,
    printableWidthMm: spec.widthMm - 2 * DRAWING.PAGE_MARGIN_MM,
    printableHeightMm: spec.heightMm - 2 * DRAWING.PAGE_MARGIN_MM - DRAWING.PAGE_FOOTER_MM,
  };
}

/**
 * Chia danh sách bản vẽ mẫu 1:1 thành nhiều trang A4 hoặc Letter khi vượt quá khổ in.
 */
export function paginateTemplateSheets(sheets: TemplateSheet[], paper: PaperFormat): PageTile[] {
  const { printableWidthMm, printableHeightMm } = getPrintableTileSizeMm(paper);
  const rawTiles: Array<Omit<PageTile, 'pageNumber' | 'totalPages'>> = [];

  for (const sheet of sheets) {
    const totalCols = Math.max(1, Math.ceil(sheet.widthMm / printableWidthMm));
    const totalRows = Math.max(1, Math.ceil(sheet.heightMm / printableHeightMm));

    for (let row = 0; row < totalRows; row++) {
      for (let col = 0; col < totalCols; col++) {
        rawTiles.push({
          col,
          row,
          totalCols,
          totalRows,
          offsetXMm: col * printableWidthMm,
          offsetYMm: row * printableHeightMm,
          printableWidthMm,
          printableHeightMm,
          sheet,
        });
      }
    }
  }

  const totalPages = rawTiles.length;
  return rawTiles.map((tile, idx) => ({
    ...tile,
    pageNumber: idx + 1,
    totalPages,
  }));
}
