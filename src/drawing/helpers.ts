import { fuselageRadiusAtX } from '../calc/geometry.ts';
import { DRAWING } from '../config.ts';
import type { ComponentItem, FuselageSpec } from '../model/types.ts';

/**
 * Escape ký tự đặc biệt trước khi đưa chuỗi vào SVG XML.
 */
export function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Nhận diện linh kiện là servo trái / servo phải / cánh quạt theo tên hoặc id.
 */
export function classifyComponentRole(
  comp: ComponentItem,
): 'servo-left' | 'servo-right' | 'prop' | 'motor' | 'battery' | 'other' {
  const key = `${comp.id} ${comp.name}`.toLowerCase();
  if (key.includes('cánh quạt') || key.includes('prop')) {
    return 'prop';
  }
  if (key.includes('motor') || key.includes('động cơ')) {
    return 'motor';
  }
  if (key.includes('pin') || key.includes('lipo') || key.includes('battery')) {
    return 'battery';
  }
  if (key.includes('servo')) {
    if (key.includes('trái') || key.includes('left') || key.endsWith('-l')) {
      return 'servo-left';
    }
    if (key.includes('phải') || key.includes('right') || key.endsWith('-r')) {
      return 'servo-right';
    }
  }
  return 'other';
}

/**
 * Chọn màu đồng bộ cho từng linh kiện trong bản vẽ 2D và mô hình 3D.
 */
export function getComponentColor(comp: ComponentItem, index: number): string {
  const role = classifyComponentRole(comp);
  switch (role) {
    case 'battery':
      return DRAWING.COMPONENT_COLORS[0];
    case 'motor':
      return DRAWING.COMPONENT_COLORS[1];
    case 'servo-left':
    case 'servo-right':
      return DRAWING.COMPONENT_COLORS[5];
    case 'prop':
      return DRAWING.COMPONENT_COLORS[6];
    default:
      return DRAWING.COMPONENT_COLORS[(index + 2) % DRAWING.COMPONENT_COLORS.length] ?? '#64748b';
  }
}

/**
 * Tính tọa độ y trực quan (mm) trên mặt phẳng sải cánh để vẽ 2D/3D:
 * - Servo trái/phải tự đặt đối xứng hai bên thân trên cánh (y = ∓(D/2 + width/2 + 12 mm)).
 * - Các linh kiện còn lại nằm dọc đường tâm thân (y = 0).
 */
export function resolveComponentVisualY(comp: ComponentItem, fuselageDiameterMm: number): number {
  const role = classifyComponentRole(comp);
  const offset = fuselageDiameterMm / 2 + comp.widthMm / 2 + 12;
  if (role === 'servo-left') {
    return -offset;
  }
  if (role === 'servo-right') {
    return offset;
  }
  return 0;
}

/**
 * Lấy danh sách tọa độ (x, r) mô tả biên dạng nửa trên thân tên lửa (x từ 0 tới L).
 */
export function sampleFuselageHalfProfile(
  fuselage: FuselageSpec,
  noseSamples = 24,
): Array<{ x: number; r: number }> {
  const L = Math.max(1, fuselage.lengthMm);
  const Ln = Math.max(0, Math.min(L, fuselage.noseLengthMm));
  const R = Math.max(0.5, fuselage.diameterMm / 2);
  const pts: Array<{ x: number; r: number }> = [];

  if (Ln > 0) {
    for (let i = 0; i <= noseSamples; i++) {
      const x = (Ln * i) / noseSamples;
      pts.push({ x, r: fuselageRadiusAtX(fuselage, x) });
    }
  } else {
    pts.push({ x: 0, r: R });
  }

  if (L > Ln) {
    pts.push({ x: L, r: R });
  }
  return pts;
}
