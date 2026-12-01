/**
 * Các kiểu dữ liệu lõi của mô hình thiết kế máy bay RC hình tên lửa.
 * Quy ước hệ tọa độ toàn dự án:
 * - x = 0 tại đỉnh mũi, dương về phía đuôi (mm)
 * - y = 0 tại đường tâm thân, dương sang cánh phải (mm)
 * - z = 0 tại đường tâm thân, dương hướng lên (mm)
 */

export type NoseProfile = 'cone' | 'ogive' | 'parabolic';

export type FinMode = 'none' | 'single' | 'twin';

export type ThrustUnit = 'g' | 'N';

export type WingSweepInputMode = 'offset' | 'angle';

export type ThemeMode = 'dark' | 'light';

export interface FuselageSpec {
  /** Chiều dài tổng của thân từ đỉnh mũi tới đuôi (mm). */
  lengthMm: number;
  /** Đường kính ngoài của phần thân trụ (mm). */
  diameterMm: number;
  /** Chiều dài phần mũi (mm). */
  noseLengthMm: number;
  /** Kiểu biên dạng mũi. */
  noseProfile: NoseProfile;
  /** Khối lượng riêng phần vỏ thân (g). */
  shellMassG: number;
  /** Tự động đặt tâm khối lượng vỏ thân ở giữa thân (L / 2). */
  autoShellCg: boolean;
  /** Vị trí tâm khối lượng vỏ thân từ đỉnh mũi (mm) khi tắt tự động. */
  shellCgXMm: number;
}

export interface WingSpec {
  /** Sải cánh toàn phần (mm), tính xuyên qua thân. */
  spanMm: number;
  /** Dây cung gốc (mm). */
  rootChordMm: number;
  /** Dây cung ngọn (mm). */
  tipChordMm: number;
  /** Độ lệch mép trước ở ngọn so với gốc (mm). */
  tipOffsetMm: number;
  /** Chế độ nhập chính của người dùng cho độ quét cánh ('offset' mm hoặc 'angle' độ). */
  sweepInputMode: WingSweepInputMode;
  /** Vị trí mép trước tại gốc cánh, tính từ đỉnh mũi (mm). */
  xWingRootMm: number;
  /** Độ dày tấm xốp/cánh (mm) — dùng cho bản vẽ 2D và mô hình 3D. */
  thicknessMm: number;
  /** Khối lượng phần cánh (g). */
  massG: number;
  /** Tự động ước lượng CG cánh tại 40% dây cung gốc. */
  autoWingCg: boolean;
  /** Vị trí tâm khối lượng của cánh từ đỉnh mũi (mm) khi ghi đè thủ công. */
  wingCgXMm: number;
}

export interface FinSpec {
  /** Chế độ cánh đứng / vây: không có / 1 vây giữa / 2 vây đầu cánh. */
  mode: FinMode;
  /** Chiều cao vây đứng (mm). */
  heightMm: number;
  /** Dây cung gốc vây đứng (mm). */
  rootChordMm: number;
  /** Dây cung ngọn vây đứng (mm). */
  tipChordMm: number;
  /** Tổng khối lượng bộ vây (g). */
  massG: number;
  /** Tự động căn mép sau vây trùng mép sau cánh/đầu cánh. */
  autoPosition: boolean;
  /** Vị trí mép trước gốc vây từ đỉnh mũi (mm) khi nhập thủ công. */
  xFinLeMm: number;
}

export interface ComponentItem {
  /** Định danh nội bộ ổn định cho từng dòng linh kiện. */
  id: string;
  /** Tên hiển thị của linh kiện. */
  name: string;
  /** Khối lượng (g). */
  massG: number;
  /** Tọa độ x của tâm khối lượng linh kiện từ đỉnh mũi (mm). */
  xMm: number;
  /** Có thể dời vị trí dọc thân để chỉnh CG hay không. */
  movable: boolean;
  /** Kích thước hộp linh kiện (mm) để vẽ trong 2D/3D và kiểm tra chỗ trống. */
  lengthMm: number;
  widthMm: number;
  heightMm: number;
}

export interface PropulsionSpec {
  /** Giá trị lực đẩy tĩnh tối đa theo đơn vị đang chọn. */
  thrustValue: number;
  /** Đơn vị lực đẩy ('g' hoặc 'N'). */
  thrustUnit: ThrustUnit;
  /** Đường kính cánh quạt (mm). */
  propDiameterMm: number;
  /** Mật độ không khí (kg/m³). */
  airDensityKgM3: number;
  /** Hệ số nâng tối đa ước lượng của cánh. */
  clMax: number;
}

export interface BalanceTargetSpec {
  /** Giới hạn dưới vùng CG khuyến nghị (% MAC). */
  cgMinPercentMac: number;
  /** Giới hạn trên vùng CG khuyến nghị (% MAC). */
  cgMaxPercentMac: number;
  /** Điểm CG mục tiêu để tính gợi ý cân bằng (% MAC). */
  cgTargetPercentMac: number;
  /** Hiệu chỉnh ảnh hưởng làm mất ổn định của thân (% MAC, >0 đẩy NP về phía mũi). */
  fuselageNpShiftPercentMac: number;
}

export interface BallastSpec {
  /** Có đang gắn vật nặng bù cố định vào mô hình hay không. */
  enabled: boolean;
  /** Khối lượng vật nặng bù (g). */
  massG: number;
  /** Vị trí đặt vật nặng bù từ đỉnh mũi (mm). */
  xMm: number;
}

export interface RocketDesign {
  /** Phiên bản cấu trúc dữ liệu để tương thích ngược khi nhập JSON. */
  schemaVersion: number;
  /** Tên phương án thiết kế. */
  name: string;
  /** Đánh dấu đây là preset mẫu tham khảo. */
  isSamplePreset: boolean;
  fuselage: FuselageSpec;
  wing: WingSpec;
  fin: FinSpec;
  components: ComponentItem[];
  propulsion: PropulsionSpec;
  balance: BalanceTargetSpec;
  ballast: BallastSpec;
}

export type IssueSeverity = 'error' | 'warning';

export interface ValidationIssue {
  /** Mã lỗi ổn định để i18n hoặc test kiểm tra. */
  code: string;
  /** Trường liên quan (nếu có) để tô sáng hoặc truy vết. */
  field: string;
  severity: IssueSeverity;
  /** Thông báo tiếng Việt đầy đủ cho người dùng. */
  message: string;
  /** Tham số bổ sung dùng trong test hoặc tooltip. */
  params?: Record<string, string | number>;
}

export interface WingMetrics {
  /** Diện tích cánh toàn phần (mm²). */
  areaMm2: number;
  /** Diện tích cánh toàn phần (dm²). */
  areaDm2: number;
  /** Diện tích cánh toàn phần (m²). */
  areaM2: number;
  /** Dây cung khí động trung bình (mm). */
  macMm: number;
  /** Vị trí MAC theo sải tính từ đường tâm thân (mm). */
  yMacMm: number;
  /** Vị trí mép trước của MAC theo trục x từ đỉnh mũi (mm). */
  xMacLeMm: number;
  /** Góc quét mép trước (độ). */
  leadingEdgeSweepDeg: number;
  /** Tỉ lệ cánh AR = b² / S. */
  aspectRatio: number;
  /** Vị trí tâm khối lượng cánh đang dùng trong tính CG (mm). */
  wingCgXMm: number;
}

export interface MassContribution {
  id: string;
  label: string;
  massG: number;
  xMm: number;
  momentGmm: number;
  source: 'fuselage' | 'wing' | 'fin' | 'component' | 'ballast';
}

export interface MassCgResult {
  /** Tổng khối lượng M (g). */
  totalMassG: number;
  /** Tọa độ x của trọng tâm CG từ đỉnh mũi (mm). */
  cgXMm: number;
  /** Tổng mô-men khối lượng Σ(mᵢ · xᵢ) (g·mm). */
  totalMomentGmm: number;
  /** Danh sách thành phần tham gia tính CG. */
  contributions: MassContribution[];
  /** True nếu M > 0 và phép chia hợp lệ. */
  isValid: boolean;
}

export type StabilityRating = 'stable' | 'neutral' | 'unstable' | 'unknown';
export type StatusTone = 'green' | 'yellow' | 'red' | 'muted';

export interface StabilityResult {
  /** Vị trí CG theo % MAC (NaN không bao giờ xuất hiện; nếu không xác định trả về null). */
  cgPercentMac: number | null;
  /** Vị trí điểm trung hòa sau hiệu chỉnh thân (% MAC). */
  npPercentMac: number;
  /** Tọa độ x của điểm trung hòa từ đỉnh mũi (mm). */
  npXMm: number;
  /** Tọa độ x của CG mục tiêu (mm). */
  targetCgXMm: number;
  /** Giới hạn dưới/trên vùng CG khuyến nghị tính bằng mm từ đỉnh mũi. */
  recommendedCgMinXMm: number;
  recommendedCgMaxXMm: number;
  /** Biên ổn định tĩnh SM = (x_NP - x_CG) / MAC (không thứ nguyên). */
  staticMargin: number | null;
  /** Biên ổn định tĩnh tính theo % MAC (= SM * 100). */
  staticMarginPercent: number | null;
  /** Đánh giá phân loại độ ổn định. */
  rating: StabilityRating;
  /** Màu hiển thị tương ứng. */
  tone: StatusTone;
  /** Có nằm trong vùng CG khuyến nghị hay không. */
  inRecommendedRange: boolean;
}

export type WingLoadingLevel = 'very_easy' | 'normal' | 'fast' | 'very_hard' | 'unknown';
export type ThrustToWeightLevel = 'cannot_launch' | 'weak' | 'launch_ok' | 'good' | 'unknown';

export interface PerformanceResult {
  /** Lực đẩy tĩnh quy đổi sang gram-lực (g). */
  thrustG: number;
  /** Tải cánh (g/dm²). */
  wingLoadingGPerDm2: number | null;
  wingLoadingLevel: WingLoadingLevel;
  wingLoadingTone: StatusTone;
  /** Tỉ số lực đẩy / trọng lượng (T/M). */
  thrustToWeight: number | null;
  thrustToWeightLevel: ThrustToWeightLevel;
  thrustToWeightTone: StatusTone;
  /** Tốc độ chúi ước lượng (m/s). */
  stallSpeedMs: number | null;
  /** Diện tích mặt bên thân L·D (mm²). */
  fuselageSideAreaMm2: number;
  /** Chỉ số thân (L·D) / S. */
  fuselageToWingRatio: number | null;
  /** Cảnh báo thân lớn ảnh hưởng điểm trung hòa. */
  fuselageLargeWarning: boolean;
  /** Cảnh báo cánh quạt lớn hơn bán kính thân nhiều (chạm đất khi hạ cánh bụng). */
  propClearanceWarning: boolean;
}

export type MoveDirection = 'forward' | 'aft' | 'aligned';

export interface MoveComponentSuggestion {
  componentId: string;
  componentName: string;
  massG: number;
  currentXMm: number;
  /** Độ dịch chuyển cần thiết Δx (mm): âm = về mũi, dương = về đuôi. */
  deltaXMm: number;
  /** Vị trí lý thuyết cần đặt để một mình linh kiện này đưa CG về mục tiêu (mm). */
  suggestedXMm: number;
  /** Vị trí đã kẹp trong giới hạn an toàn bên trong thân (mm). */
  clampedXMm: number;
  direction: MoveDirection;
  /** Khoảng tọa độ hợp lệ trong chiều dài thân [length/2, L - length/2]. */
  minValidXMm: number;
  maxValidXMm: number;
  /** Khoảng tọa độ an toàn có tính thêm độ thuôn chóp mũi. */
  safeMinXMm: number;
  safeMaxXMm: number;
  /** True nếu nằm gọn trong chiều dài thân [minValidXMm, maxValidXMm]. */
  fitsInFuselage: boolean;
  /** True nếu vừa nằm trong chiều dài thân vừa không kẹt chóp mũi hẹp. */
  fitsSafeBounds: boolean;
  /** True nếu đường kính thân tại vị trí mới nhỏ hơn bề ngang linh kiện (vùng chóp mũi). */
  narrowNoseWarning: boolean;
}

export interface CombinedMoveStep {
  componentId: string;
  componentName: string;
  massG: number;
  fromXMm: number;
  toXMm: number;
  deltaXMm: number;
}

export interface CombinedBalancePlan {
  steps: CombinedMoveStep[];
  achievedCgXMm: number | null;
  achievedCgPercentMac: number | null;
  reachesTargetWithoutBallast: boolean;
  remainingBallast: BallastSuggestion | null;
}

export interface BallastSuggestion {
  /** Vị trí muốn đặt đối trọng (mm từ mũi). */
  targetXMm: number;
  /** Khối lượng đối trọng cần thêm (g). Null nếu không khả thi tại vị trí đã chọn. */
  requiredMassG: number | null;
  /** True nếu có thể thêm đối trọng >= 0 để đạt CG mục tiêu. */
  feasible: boolean;
  /** Lý do nếu không khả thi (ví dụ: đang nặng mũi mà chọn đặt đối trọng ở mũi). */
  reasonCode:
    | 'ok'
    | 'already_balanced'
    | 'invalid_target_at_cg'
    | 'need_tail_ballast'
    | 'need_nose_ballast'
    | 'invalid_mass';
}

export interface BalanceSuggestionsResult {
  targetCgXMm: number;
  currentCgXMm: number | null;
  /** Chênh lệch x_CG_target - x_CG_current (mm). */
  cgDeltaMm: number | null;
  componentMoves: MoveComponentSuggestion[];
  ballast: BallastSuggestion;
  combinedPlan: CombinedBalancePlan;
}

export interface FullCalculationResult {
  wing: WingMetrics;
  massCg: MassCgResult;
  stability: StabilityResult;
  performance: PerformanceResult;
  suggestions: BalanceSuggestionsResult;
  finCgXMm: number;
  finLeXMm: number;
}
