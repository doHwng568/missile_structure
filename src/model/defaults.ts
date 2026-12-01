import { APP_META, DEFAULTS, PHYSICS } from '../config.ts';
import type { ComponentItem, RocketDesign } from './types.ts';

/**
 * Tạo danh sách linh kiện mặc định cho một chiếc RC hình tên lửa cánh delta ~500 mm.
 * Mọi vị trí x đều tính từ đỉnh mũi (mm).
 */
export function createDefaultComponents(): ComponentItem[] {
  return [
    {
      id: 'comp-lipo',
      name: 'Pin LiPo 3S 1300mAh',
      massG: 105,
      xMm: 540,
      movable: true,
      lengthMm: 72,
      widthMm: 34,
      heightMm: 24,
    },
    {
      id: 'comp-motor',
      name: 'Motor brushless 2205',
      massG: 32,
      xMm: 640,
      movable: false,
      lengthMm: 28,
      widthMm: 28,
      heightMm: 28,
    },
    {
      id: 'comp-prop',
      name: 'Cánh quạt 6×4 inch',
      massG: 6,
      xMm: 650,
      movable: false,
      lengthMm: 10,
      widthMm: 152,
      heightMm: 18,
    },
    {
      id: 'comp-esc',
      name: 'ESC 20A',
      massG: 20,
      xMm: 560,
      movable: true,
      lengthMm: 40,
      widthMm: 24,
      heightMm: 10,
    },
    {
      id: 'comp-gyro',
      name: 'Mạch cân bằng (Gyro)',
      massG: 12,
      xMm: 420,
      movable: true,
      lengthMm: 35,
      widthMm: 25,
      heightMm: 12,
    },
    {
      id: 'comp-rx',
      name: 'Bộ thu RX (MC6C)',
      massG: 10,
      xMm: 450,
      movable: true,
      lengthMm: 38,
      widthMm: 22,
      heightMm: 12,
    },
    {
      id: 'comp-servo-l',
      name: 'Servo trái 9g',
      massG: 9,
      xMm: 570,
      movable: false,
      lengthMm: 23,
      widthMm: 12,
      heightMm: 22,
    },
    {
      id: 'comp-servo-r',
      name: 'Servo phải 9g',
      massG: 9,
      xMm: 570,
      movable: false,
      lengthMm: 23,
      widthMm: 12,
      heightMm: 22,
    },
    {
      id: 'comp-misc',
      name: 'Dây điện / ốc vít / keo',
      massG: 18,
      xMm: 450,
      movable: false,
      lengthMm: 40,
      widthMm: 20,
      heightMm: 10,
    },
  ];
}

/**
 * Tạo preset mẫu "Tên lửa delta 500 mm" với thông số giả định hợp lý,
 * đánh dấu rõ là mẫu để người dùng thử nghiệm ngay khi mở ứng dụng.
 */
export function createSampleRocketDesign(): RocketDesign {
  return {
    schemaVersion: APP_META.SCHEMA_VERSION,
    name: 'Tên lửa delta 500 mm (Mẫu)',
    isSamplePreset: true,
    fuselage: {
      lengthMm: 650,
      diameterMm: 70,
      noseLengthMm: 140,
      noseProfile: 'ogive',
      shellMassG: 70,
      autoShellCg: true,
      shellCgXMm: 325,
    },
    wing: {
      spanMm: 500,
      rootChordMm: 260,
      tipChordMm: 80,
      tipOffsetMm: 180,
      sweepInputMode: 'offset',
      xWingRootMm: 375,
      thicknessMm: 8,
      massG: 45,
      autoWingCg: true,
      wingCgXMm: 479,
    },
    fin: {
      mode: 'twin',
      heightMm: 75,
      rootChordMm: 110,
      tipChordMm: 50,
      massG: 12,
      autoPosition: true,
      xFinLeMm: 525,
    },
    components: createDefaultComponents(),
    propulsion: {
      thrustValue: 450,
      thrustUnit: 'g',
      propDiameterMm: 152,
      airDensityKgM3: PHYSICS.DEFAULT_AIR_DENSITY_KG_M3,
      clMax: PHYSICS.DEFAULT_CL_MAX,
    },
    balance: {
      cgMinPercentMac: DEFAULTS.CG_MIN_PERCENT_MAC,
      cgMaxPercentMac: DEFAULTS.CG_MAX_PERCENT_MAC,
      cgTargetPercentMac: DEFAULTS.CG_TARGET_PERCENT_MAC,
      fuselageNpShiftPercentMac: DEFAULTS.FUSELAGE_NP_SHIFT_PERCENT_MAC,
    },
    ballast: {
      enabled: false,
      massG: 0,
      xMm: DEFAULTS.BALLAST_DEFAULT_X_MM,
    },
  };
}

/**
 * Tạo bản sao sâu (deep clone) của một RocketDesign để hỗ trợ Undo và tránh đột biến ngoài ý muốn.
 */
export function cloneDesign(design: RocketDesign): RocketDesign {
  return {
    ...design,
    fuselage: { ...design.fuselage },
    wing: { ...design.wing },
    fin: { ...design.fin },
    components: design.components.map((item) => ({ ...item })),
    propulsion: { ...design.propulsion },
    balance: { ...design.balance },
    ballast: { ...design.ballast },
  };
}
