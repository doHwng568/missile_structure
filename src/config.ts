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

export const DRAWING = {
  /** Kích thước khổ giấy in chuẩn (mm). */
  PAPER_SIZES: {
    A4: { widthMm: 210, heightMm: 297, label: 'A4 (210 × 297 mm)' },
    LETTER: { widthMm: 215.9, heightMm: 279.4, label: 'Letter (215.9 × 279.4 mm)' },
  },
  /** Lề trang in an toàn trên mọi máy in (mm). */
  PAGE_MARGIN_MM: 12,
  /** Phần chân trang dành cho thước kiểm chuẩn 100 mm và số trang (mm). */
  PAGE_FOOTER_MM: 16,
  /** Độ dài thước kiểm chuẩn tỉ lệ 1:1 (mm). */
  CALIBRATION_RULER_MM: 100,
  /** Kích thước dấu căn góc (registration marks) (mm). */
  REGISTRATION_MARK_SIZE_MM: 5,
  /** Mép dán mặc định cho thân trụ và mũi nón (mm). */
  DEFAULT_SEAM_ALLOWANCE_MM: 10,
  /** Các lựa chọn mép dán gợi ý (mm). */
  SEAM_ALLOWANCE_OPTIONS_MM: [0, 8, 10] as const,
  /** Khoảng hở khi xếp các mảnh cắt xốp lên mặt phẳng 1:1 (mm). */
  SHEET_GAP_MM: 18,
  /** Bảng màu thống nhất cho linh kiện trong 2D và 3D. */
  COMPONENT_COLORS: [
    '#f59e0b', // Vàng cam (Pin)
    '#3b82f6', // Xanh dương (Motor)
    '#8b5cf6', // Tím (ESC)
    '#10b981', // Xanh ngọc (Gyro)
    '#ec4899', // Hồng (RX)
    '#f97316', // Cam (Servo)
    '#06b6d4', // Cyan
    '#64748b', // Xám thép
  ] as const,
} as const;

export const VIEW3D = {
  /** Số đoạn tròn cho LatheGeometry thân tên lửa (cân bằng giữa độ mượt và hiệu năng mobile). */
  FUSELAGE_RADIAL_SEGMENTS: 36,
  /** Số điểm lấy mẫu dọc biên dạng phần mũi. */
  NOSE_PROFILE_SEGMENTS: 24,
  /** Độ mờ mặc định khi bật chế độ vỏ trong suốt để soi linh kiện bên trong. */
  TRANSLUCENT_SHELL_OPACITY: 0.36,
  /** Tỉ lệ dây cung của tấm elevon so với dây cung cánh (hoặc tối đa 42 mm). */
  ELEVON_CHORD_RATIO: 0.18,
  ELEVON_MAX_CHORD_MM: 42,
  /** Giới hạn góc bẻ elevon minh họa (độ). */
  ELEVON_MAX_DEFLECTION_DEG: 25,
  /** Bước chia lưới sàn mm. */
  FLOOR_GRID_STEP_MM: 50,
  /** Màu sắc vật liệu 3D thống nhất. */
  COLORS: {
    FUSELAGE: '#cbd5e1',
    WING: '#60a5fa',
    FIN: '#94a3b8',
    ELEVON: '#f97316',
    PROP_DISC: '#38bdf8',
    CG_MARKER: '#ef4444',
    NP_MARKER: '#2563eb',
    MAC_MARKER: '#f59e0b',
    CG_ZONE: '#22c55e',
    PUSHROD: '#e2e8f0',
  },
} as const;

export const AUTO_DESIGN = {
  /** Kích thước tham chiếu từ preset mẫu 500 mm để nội suy khối lượng vỏ/cánh/vây. */
  REF_FUSELAGE_L_MM: 650,
  REF_FUSELAGE_D_MM: 70,
  REF_SHELL_MASS_G: 70,
  REF_WING_AREA_DM2: 8.5,
  REF_WING_MASS_G: 45,
  REF_FIN_AREA_MM2: 6000,
  REF_FIN_MASS_G: 12,
  /** Tỉ lệ hình học khuyến nghị theo L và D. */
  NOSE_TO_DIAMETER_RATIO: 2.0,
  NOSE_MIN_L_RATIO: 0.16,
  NOSE_MAX_L_RATIO: 0.3,
  WING_SPAN_TO_L_RATIO: 0.77,
  WING_ROOT_CHORD_TO_L_RATIO: 0.4,
  WING_TAPER_RATIO: 0.3,
  TAIL_CLEARANCE_TO_L_RATIO: 0.025,
  FIN_HEIGHT_TO_SPAN_RATIO: 0.15,
  FIN_ROOT_TO_WING_ROOT_RATIO: 0.42,
  FIN_TAPER_RATIO: 0.45,
  PROP_TO_DIAMETER_RATIO: 2.17,
  RECOMMENDED_T_OVER_W: 1.25,
} as const;
