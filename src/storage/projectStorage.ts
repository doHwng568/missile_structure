import { APP_META, DEFAULTS, PHYSICS, STORAGE_KEYS } from '../config.ts';
import { createSampleRocketDesign } from '../model/defaults.ts';
import type {
  ComponentItem,
  FinMode,
  NoseProfile,
  RocketDesign,
  ThemeMode,
  ThrustUnit,
  WingSweepInputMode,
} from '../model/types.ts';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function toBoolean(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function toString(value: unknown, fallback: string): string {
  return typeof value === 'string' ? value : fallback;
}

function toNoseProfile(value: unknown, fallback: NoseProfile): NoseProfile {
  return value === 'cone' || value === 'ogive' || value === 'parabolic' ? value : fallback;
}

function toFinMode(value: unknown, fallback: FinMode): FinMode {
  return value === 'none' || value === 'single' || value === 'twin' ? value : fallback;
}

function toThrustUnit(value: unknown, fallback: ThrustUnit): ThrustUnit {
  return value === 'g' || value === 'N' ? value : fallback;
}

function toSweepMode(value: unknown, fallback: WingSweepInputMode): WingSweepInputMode {
  return value === 'offset' || value === 'angle' ? value : fallback;
}

/**
 * Chuẩn hóa dữ liệu JSON thô thành đối tượng RocketDesign hợp lệ, điền giá trị mặc định cho các trường thiếu.
 */
export function normalizeRocketDesign(raw: unknown): RocketDesign | null {
  if (!isRecord(raw)) {
    return null;
  }
  const base = createSampleRocketDesign();

  const fRaw = isRecord(raw.fuselage) ? raw.fuselage : {};
  const wRaw = isRecord(raw.wing) ? raw.wing : {};
  const finRaw = isRecord(raw.fin) ? raw.fin : {};
  const pRaw = isRecord(raw.propulsion) ? raw.propulsion : {};
  const bRaw = isRecord(raw.balance) ? raw.balance : {};
  const balRaw = isRecord(raw.ballast) ? raw.ballast : {};

  let components: ComponentItem[] = base.components;
  if (Array.isArray(raw.components)) {
    components = raw.components.filter(isRecord).map((item, idx) => ({
      id: toString(item.id, `comp-import-${idx + 1}`),
      name: toString(item.name, `Linh kiện #${idx + 1}`),
      massG: toFiniteNumber(item.massG, 0),
      xMm: toFiniteNumber(item.xMm, 0),
      movable: toBoolean(item.movable, false),
      lengthMm: toFiniteNumber(item.lengthMm, 20),
      widthMm: toFiniteNumber(item.widthMm, 20),
      heightMm: toFiniteNumber(item.heightMm, 20),
    }));
  }

  return {
    schemaVersion: toFiniteNumber(raw.schemaVersion, APP_META.SCHEMA_VERSION),
    name: toString(raw.name, base.name),
    isSamplePreset: toBoolean(raw.isSamplePreset, false),
    fuselage: {
      lengthMm: toFiniteNumber(fRaw.lengthMm, base.fuselage.lengthMm),
      diameterMm: toFiniteNumber(fRaw.diameterMm, base.fuselage.diameterMm),
      noseLengthMm: toFiniteNumber(fRaw.noseLengthMm, base.fuselage.noseLengthMm),
      noseProfile: toNoseProfile(fRaw.noseProfile, base.fuselage.noseProfile),
      shellMassG: toFiniteNumber(fRaw.shellMassG, base.fuselage.shellMassG),
      autoShellCg: toBoolean(fRaw.autoShellCg, base.fuselage.autoShellCg),
      shellCgXMm: toFiniteNumber(fRaw.shellCgXMm, base.fuselage.shellCgXMm),
    },
    wing: {
      spanMm: toFiniteNumber(wRaw.spanMm, base.wing.spanMm),
      rootChordMm: toFiniteNumber(wRaw.rootChordMm, base.wing.rootChordMm),
      tipChordMm: toFiniteNumber(wRaw.tipChordMm, base.wing.tipChordMm),
      tipOffsetMm: toFiniteNumber(wRaw.tipOffsetMm, base.wing.tipOffsetMm),
      sweepInputMode: toSweepMode(wRaw.sweepInputMode, base.wing.sweepInputMode),
      xWingRootMm: toFiniteNumber(wRaw.xWingRootMm, base.wing.xWingRootMm),
      thicknessMm: toFiniteNumber(wRaw.thicknessMm, base.wing.thicknessMm),
      massG: toFiniteNumber(wRaw.massG, base.wing.massG),
      autoWingCg: toBoolean(wRaw.autoWingCg, base.wing.autoWingCg),
      wingCgXMm: toFiniteNumber(wRaw.wingCgXMm, base.wing.wingCgXMm),
    },
    fin: {
      mode: toFinMode(finRaw.mode, base.fin.mode),
      heightMm: toFiniteNumber(finRaw.heightMm, base.fin.heightMm),
      rootChordMm: toFiniteNumber(finRaw.rootChordMm, base.fin.rootChordMm),
      tipChordMm: toFiniteNumber(finRaw.tipChordMm, base.fin.tipChordMm),
      massG: toFiniteNumber(finRaw.massG, base.fin.massG),
      autoPosition: toBoolean(finRaw.autoPosition, base.fin.autoPosition),
      xFinLeMm: toFiniteNumber(finRaw.xFinLeMm, base.fin.xFinLeMm),
    },
    components,
    propulsion: {
      thrustValue: toFiniteNumber(pRaw.thrustValue, base.propulsion.thrustValue),
      thrustUnit: toThrustUnit(pRaw.thrustUnit, base.propulsion.thrustUnit),
      propDiameterMm: toFiniteNumber(pRaw.propDiameterMm, base.propulsion.propDiameterMm),
      airDensityKgM3: toFiniteNumber(pRaw.airDensityKgM3, PHYSICS.DEFAULT_AIR_DENSITY_KG_M3),
      clMax: toFiniteNumber(pRaw.clMax, PHYSICS.DEFAULT_CL_MAX),
    },
    balance: {
      cgMinPercentMac: toFiniteNumber(bRaw.cgMinPercentMac, DEFAULTS.CG_MIN_PERCENT_MAC),
      cgMaxPercentMac: toFiniteNumber(bRaw.cgMaxPercentMac, DEFAULTS.CG_MAX_PERCENT_MAC),
      cgTargetPercentMac: toFiniteNumber(bRaw.cgTargetPercentMac, DEFAULTS.CG_TARGET_PERCENT_MAC),
      fuselageNpShiftPercentMac: toFiniteNumber(
        bRaw.fuselageNpShiftPercentMac,
        DEFAULTS.FUSELAGE_NP_SHIFT_PERCENT_MAC,
      ),
    },
    ballast: {
      enabled: toBoolean(balRaw.enabled, false),
      massG: toFiniteNumber(balRaw.massG, 0),
      xMm: toFiniteNumber(balRaw.xMm, DEFAULTS.BALLAST_DEFAULT_X_MM),
    },
  };
}

/**
 * Đọc bản nháp lưu trong localStorage; nếu chưa có hoặc lỗi dữ liệu thì trả về preset mẫu.
 */
export function loadDraftDesign(): RocketDesign {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.DESIGN_DRAFT);
    if (!raw) {
      return createSampleRocketDesign();
    }
    const parsed: unknown = JSON.parse(raw);
    return normalizeRocketDesign(parsed) ?? createSampleRocketDesign();
  } catch {
    return createSampleRocketDesign();
  }
}

/**
 * Lưu bản nháp thiết kế hiện tại vào localStorage.
 */
export function saveDraftDesign(design: RocketDesign): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.DESIGN_DRAFT, JSON.stringify(design));
  } catch {
    // Bỏ qua lỗi hạn mức hoặc chế độ ẩn danh
  }
}

/**
 * Chuyển thiết kế thành chuỗi JSON đẹp để tải về máy.
 */
export function exportDesignToJson(design: RocketDesign): string {
  return JSON.stringify(design, null, 2);
}

/**
 * Đọc chuỗi JSON từ file người dùng nhập vào; trả về thiết kế hoặc thông báo lỗi.
 */
export function parseImportedDesignJson(
  jsonText: string,
): { ok: true; design: RocketDesign } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    const normalized = normalizeRocketDesign(parsed);
    if (!normalized) {
      return { ok: false, error: 'Tệp JSON không đúng cấu trúc dự án RC Rocket Designer.' };
    }
    return { ok: true, design: normalized };
  } catch {
    return { ok: false, error: 'Không thể đọc tệp JSON (sai cú pháp JSON).' };
  }
}

export function loadTheme(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEYS.THEME);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch {
    // Không làm gián đoạn giao diện nếu localStorage bị chặn
  }
}
