/**
 * Cấu hình hằng số vật lý, giá trị mặc định và ngưỡng cảnh báo cho toàn bộ ứng dụng.
 * Không hard-code số ma thuật trong các module tính toán hay giao diện.
 */

export const PHYSICS = {
  /** Gia tốc trọng trường tiêu chuẩn (m/s²), dùng để quy đổi g <-> N. */
  GRAVITY_MS2: 9.80665,
  /** Mật độ không khí tiêu chuẩn mực nước biển 15°C (kg/m³). */
  DEFAULT_AIR_DENSITY_KG_M3: 1.225,
  /** Hệ số nâng tối đa ước lượng thận trọng cho cánh delta xốp mỏng. */
  DEFAULT_CL_MAX: 0.8,
  /** Điểm trung hòa lý thuyết của riêng cánh quy đổi theo % MAC. */
  WING_BASE_NP_PERCENT_MAC: 25,
  /** Tỉ lệ dây cung gốc mặc định dùng ước lượng CG cánh phẳng (~40% cr). */
  DEFAULT_WING_CG_CHORD_RATIO: 0.4,
  /** Tỉ lệ dây cung gốc mặc định dùng ước lượng CG vây đứng (~40% fin cr). */
  DEFAULT_FIN_CG_CHORD_RATIO: 0.4,
} as const;

export const DEFAULTS = {
  /** Giá trị hiệu chỉnh ảnh hưởng thân mặc định (% MAC). */
  FUSELAGE_NP_SHIFT_PERCENT_MAC: 0,
  /** Vùng CG khuyến nghị mặc định theo % MAC. */
  CG_MIN_PERCENT_MAC: 15,
  CG_MAX_PERCENT_MAC: 25,
  /** Điểm CG mục tiêu mặc định theo % MAC. */
  CG_TARGET_PERCENT_MAC: 20,
  /** Vị trí đặt đối trọng mũi mặc định (mm từ đỉnh mũi). */
  BALLAST_DEFAULT_X_MM: 25,
  /** Độ trễ debounce khi cập nhật tính toán từ form nhập (ms). */
  INPUT_DEBOUNCE_MS: 80,
  /** Sai số nhỏ dùng để coi khoảng dịch chuyển bằng 0 (mm). */
  SUGGESTION_EPSILON_MM: 0.1,
} as const;

export const THRESHOLDS = {
  /** Ngưỡng biên ổn định tĩnh SM (tỉ số không thứ nguyên = % MAC / 100). */
  STATIC_MARGIN: {
    /** SM > 0.05 (5% MAC) được coi là ổn định. */
    STABLE_MIN: 0.05,
    /** SM >= 0 nhưng <= 0.05 được coi là gần trung hòa / nhạy lái. */
    NEUTRAL_MIN: 0,
  },
  /** Ngưỡng tải cánh (g/dm²) cho mô hình RC xốp bay giải trí. */
  WING_LOADING_G_DM2: {
    VERY_EASY_MAX: 30,
    NORMAL_MAX: 50,
    FAST_MAX: 80,
  },
  /** Ngưỡng tỉ số lực đẩy / trọng lượng T/M (không thứ nguyên). */
  THRUST_TO_WEIGHT: {
    CANNOT_HAND_LAUNCH_MAX: 0.6,
    WEAK_MAX: 0.8,
    HAND_LAUNCH_OK_MAX: 1.0,
  },
  /**
   * Ngưỡng chỉ số thân: (L * D) / S.
   * Khi diện tích hình chiếu bên của thân > 65% diện tích cánh, hiệu ứng mất ổn định thân đáng kể.
   */
  FUSELAGE_INDEX_WARN: 0.65,
  /**
   * Ngưỡng cánh quạt ló ra ngoài bán kính thân nhiều (tỉ lệ bán kính cánh quạt / bán kính thân).
   * Dùng để nhắc người chơi bảo vệ cánh quạt khi hạ cánh bụng.
   */
  PROP_RADIUS_OVER_BODY_WARN_RATIO: 1.15,
  /** Sai số tối thiểu để không chia cho số quá gần 0. */
  NUMERIC_EPSILON: 1e-9,
} as const;

export const STORAGE_KEYS = {
  /** Khóa lưu nháp thiết kế hiện tại trong localStorage. */
  DESIGN_DRAFT: 'rc_rocket_designer_draft_v1',
  /** Khóa lưu giao diện sáng/tối. */
  THEME: 'rc_rocket_designer_theme_v1',
} as const;

export const APP_META = {
  /** Phiên bản schema JSON dùng khi xuất/nhập file dự án. */
  SCHEMA_VERSION: 1,
} as const;
