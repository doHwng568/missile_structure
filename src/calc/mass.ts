import type { MassCgResult, MassContribution, RocketDesign } from '../model/types.ts';
import { resolveFinCgX, resolveShellCgX } from './geometry.ts';
import { safeDivide } from './math.ts';
import { resolveWingCgX } from './wing.ts';

/**
 * Tính tổng khối lượng M (g) và tọa độ trọng tâm x_CG (mm từ đỉnh mũi)
 * từ danh sách các cặp (khối lượng, tọa độ x).
 * Hàm thuần cốt lõi dùng được trực tiếp cho unit test và các phép tính phụ thuộc.
 *
 * Công thức:
 * - M = Σ mᵢ
 * - x_CG = Σ(mᵢ · xᵢ) / M
 */
export function calculateCgFromPoints(
  items: ReadonlyArray<{
    id: string;
    label: string;
    massG: number;
    xMm: number;
    source: MassContribution['source'];
  }>,
): MassCgResult {
  const contributions: MassContribution[] = [];
  let totalMassG = 0;
  let totalMomentGmm = 0;

  for (const item of items) {
    const mass = Number.isFinite(item.massG) ? Math.max(0, item.massG) : 0;
    const x = Number.isFinite(item.xMm) ? item.xMm : 0;
    const moment = mass * x;

    totalMassG += mass;
    totalMomentGmm += moment;
    contributions.push({
      id: item.id,
      label: item.label,
      massG: mass,
      xMm: x,
      momentGmm: moment,
      source: item.source,
    });
  }

  const isValid = totalMassG > 0 && Number.isFinite(totalMomentGmm);
  const cgXMm = isValid ? safeDivide(totalMomentGmm, totalMassG, 0) : 0;

  return {
    totalMassG,
    cgXMm,
    totalMomentGmm,
    contributions,
    isValid,
  };
}

/**
 * Gom toàn bộ phần tử khối lượng của thiết kế (vỏ thân, cánh, vây, linh kiện, đối trọng)
 * để tính tổng khối lượng M (g) và vị trí trọng tâm x_CG (mm từ đỉnh mũi).
 */
export function calculateDesignMassAndCg(design: RocketDesign): MassCgResult {
  const items: Array<{
    id: string;
    label: string;
    massG: number;
    xMm: number;
    source: MassContribution['source'];
  }> = [];

  // 1. Vỏ thân
  items.push({
    id: 'fuselage-shell',
    label: 'Vỏ thân',
    massG: design.fuselage.shellMassG,
    xMm: resolveShellCgX(design.fuselage),
    source: 'fuselage',
  });

  // 2. Cánh chính
  items.push({
    id: 'main-wing',
    label: 'Cánh chính',
    massG: design.wing.massG,
    xMm: resolveWingCgX(design.wing),
    source: 'wing',
  });

  // 3. Bộ vây đứng (nếu bật)
  if (design.fin.mode !== 'none') {
    items.push({
      id: 'vertical-fin',
      label: design.fin.mode === 'twin' ? 'Vây đứng đầu cánh (×2)' : 'Vây đứng giữa',
      massG: design.fin.massG,
      xMm: resolveFinCgX(design.fin, design.wing),
      source: 'fin',
    });
  }

  // 4. Danh sách linh kiện
  for (const comp of design.components) {
    items.push({
      id: comp.id,
      label: comp.name || 'Linh kiện',
      massG: comp.massG,
      xMm: comp.xMm,
      source: 'component',
    });
  }

  // 5. Đối trọng bổ sung (nếu bật)
  if (design.ballast.enabled && design.ballast.massG > 0) {
    items.push({
      id: 'ballast',
      label: 'Vật nặng bù (đối trọng)',
      massG: design.ballast.massG,
      xMm: design.ballast.xMm,
      source: 'ballast',
    });
  }

  return calculateCgFromPoints(items);
}
