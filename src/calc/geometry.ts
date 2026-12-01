import { PHYSICS } from '../config.ts';
import type { FinSpec, FuselageSpec, WingSpec } from '../model/types.ts';
import { clamp, safeDivide } from './math.ts';

/**
 * Tính bán kính ngoài của thân tên lửa tại tọa độ x (mm, tính từ đỉnh mũi).
 * - x <= 0: trả về 0
 * - 0 < x <= Ln: nội suy theo biên dạng mũi (`cone`, `ogive`, `parabolic`)
 * - Ln < x <= L: trả về bán kính thân trụ R = D / 2
 */
export function fuselageRadiusAtX(fuselage: FuselageSpec, xMm: number): number {
  if (!Number.isFinite(xMm) || !Number.isFinite(fuselage.diameterMm) || fuselage.diameterMm <= 0) {
    return 0;
  }
  const radius = fuselage.diameterMm / 2;
  if (xMm <= 0) {
    return 0;
  }

  const noseLen = Math.max(0, fuselage.noseLengthMm);
  if (noseLen <= 0 || xMm >= noseLen) {
    return radius;
  }

  const u = clamp(xMm / noseLen, 0, 1);

  switch (fuselage.noseProfile) {
    case 'cone':
      // r(x) = R * (x / Ln)
      return radius * u;

    case 'ogive': {
      // Tangent ogive: ρ = (R² + Ln²) / (2R); r(x) = sqrt(ρ² - (Ln - x)²) + R - ρ
      const rho = (radius * radius + noseLen * noseLen) / (2 * radius);
      const dx = noseLen - xMm;
      const underRoot = Math.max(0, rho * rho - dx * dx);
      return Math.max(0, Math.sqrt(underRoot) + radius - rho);
    }

    case 'parabolic':
      // Parabol nối mượt tiếp tuyến vào thân trụ tại x = Ln: r(x) = R * (2u - u²)
      return radius * (2 * u - u * u);
  }
}

/**
 * Độ dài đường sinh hình nón (mm): s = sqrt(Ln² + R²).
 * Dùng cho mẫu trải phẳng mũi nón và kiểm tra kích thước.
 */
export function coneSlantLengthMm(noseLengthMm: number, diameterMm: number): number {
  if (!Number.isFinite(noseLengthMm) || !Number.isFinite(diameterMm)) return 0;
  const radius = Math.max(0, diameterMm) / 2;
  const len = Math.max(0, noseLengthMm);
  return Math.hypot(len, radius);
}

/**
 * Xác định tọa độ x tâm khối lượng vỏ thân (mm từ đỉnh mũi).
 * Nếu `autoShellCg = true`, mặc định đặt tại chính giữa chiều dài thân (L / 2).
 */
export function resolveShellCgX(fuselage: FuselageSpec): number {
  if (fuselage.autoShellCg) {
    return Math.max(0, fuselage.lengthMm) / 2;
  }
  return Number.isFinite(fuselage.shellCgXMm) ? Math.max(0, fuselage.shellCgXMm) : 0;
}

/**
 * Xác định tọa độ x mép trước gốc vây đứng (mm từ đỉnh mũi).
 * Khi `autoPosition = true`:
 * - `single`: căn mép sau vây trùng mép sau gốc cánh chính (`xWingRoot + cr - fin.rootChord`).
 * - `twin`: căn mép sau vây trùng mép sau đầu cánh chính (`xWingRoot + tipOffset + ct - fin.rootChord`).
 */
export function resolveFinLeX(fin: FinSpec, wing: WingSpec): number {
  if (fin.mode === 'none') {
    return 0;
  }
  if (!fin.autoPosition) {
    return Number.isFinite(fin.xFinLeMm) ? Math.max(0, fin.xFinLeMm) : 0;
  }
  const finChord = Math.max(0, fin.rootChordMm);
  if (fin.mode === 'single') {
    return Math.max(0, wing.xWingRootMm + wing.rootChordMm - finChord);
  }
  // Twin fins ở hai đầu cánh
  return Math.max(0, wing.xWingRootMm + wing.tipOffsetMm + wing.tipChordMm - finChord);
}

/**
 * Xác định tọa độ x tâm khối lượng bộ vây đứng (mm từ đỉnh mũi).
 * Ước lượng tại ~40% dây cung gốc vây tính từ mép trước gốc vây.
 */
export function resolveFinCgX(fin: FinSpec, wing: WingSpec): number {
  if (fin.mode === 'none') {
    return 0;
  }
  const leX = resolveFinLeX(fin, wing);
  const finChord = Math.max(0, fin.rootChordMm);
  return leX + PHYSICS.DEFAULT_FIN_CG_CHORD_RATIO * finChord;
}

/**
 * Diện tích hình chiếu bên của thân chữ nhật tương đương L · D (mm²).
 */
export function fuselageSideAreaMm2(fuselage: FuselageSpec): number {
  if (!Number.isFinite(fuselage.lengthMm) || !Number.isFinite(fuselage.diameterMm)) {
    return 0;
  }
  return Math.max(0, fuselage.lengthMm) * Math.max(0, fuselage.diameterMm);
}

/**
 * Tỉ lệ diện tích thân / diện tích cánh: (L · D) / S.
 */
export function fuselageToWingAreaRatio(
  fuselage: FuselageSpec,
  wingAreaMm2: number,
): number | null {
  if (!Number.isFinite(wingAreaMm2) || wingAreaMm2 <= 0) {
    return null;
  }
  return safeDivide(fuselageSideAreaMm2(fuselage), wingAreaMm2, 0);
}
