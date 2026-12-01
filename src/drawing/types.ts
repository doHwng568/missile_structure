/**
 * Kiểu dữ liệu trung gian độc lập DOM cho bản vẽ kỹ thuật 2D và mẫu cắt xốp 1:1.
 * Mọi tọa độ trong TemplateSheet tính bằng mm thật.
 */

export type PaperFormat = 'A4' | 'LETTER';

export type WingTemplateMode = 'half' | 'full';

export type CylinderWrapMode = 'body_only' | 'full_length';

export interface TemplateOptions {
  paper: PaperFormat;
  wingMode: WingTemplateMode;
  cylinderMode: CylinderWrapMode;
  seamAllowanceMm: number;
  includeFin: boolean;
}

export interface VectorPoint {
  x: number;
  y: number;
}

export type StrokeStyle = 'solid' | 'dashed' | 'dotted';

export interface VectorLine {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  widthMm: number;
  style?: StrokeStyle;
}

export interface VectorRect {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  fill?: string;
  widthMm: number;
  style?: StrokeStyle;
}

export interface VectorPolygon {
  points: VectorPoint[];
  color: string;
  fill?: string;
  widthMm: number;
  style?: StrokeStyle;
}

export interface VectorArc {
  cx: number;
  cy: number;
  radius: number;
  startDeg: number;
  endDeg: number;
  color: string;
  widthMm: number;
  style?: StrokeStyle;
}

export interface VectorText {
  x: number;
  y: number;
  text: string;
  sizeMm: number;
  color: string;
  anchor?: 'start' | 'middle' | 'end';
  rotateDeg?: number;
}

export interface TemplateSheet {
  id: string;
  title: string;
  subtitle?: string;
  widthMm: number;
  heightMm: number;
  lines: VectorLine[];
  rects: VectorRect[];
  polygons: VectorPolygon[];
  arcs: VectorArc[];
  texts: VectorText[];
  notes: string[];
}

export interface PageTile {
  pageNumber: number;
  totalPages: number;
  col: number;
  row: number;
  totalCols: number;
  totalRows: number;
  offsetXMm: number;
  offsetYMm: number;
  printableWidthMm: number;
  printableHeightMm: number;
  sheet: TemplateSheet;
}
