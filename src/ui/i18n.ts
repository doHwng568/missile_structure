/**
 * Tập trung toàn bộ chuỗi văn bản giao diện tiếng Việt.
 * Tách riêng để dễ bảo trì và bổ sung ngôn ngữ khác (ví dụ tiếng Anh) về sau.
 */

export interface LocaleStrings {
  app: {
    title: string;
    subtitle: string;
    sampleBadge: string;
    coordConventionTitle: string;
    coordConventionText: string;
    safetyDisclaimer: string;
    phases: {
      phase1: string;
      phase2: string;
      phase3: string;
    };
  };
  toolbar: {
    projectNameLabel: string;
    loadSamplePreset: string;
    exportJson: string;
    importJson: string;
    undo: string;
    themeDark: string;
    themeLight: string;
    draftSaved: string;
    importErrorPrefix: string;
    importSuccess: string;
  };
  sections: {
    fuselage: string;
    wing: string;
    fin: string;
    propulsion: string;
    balance: string;
    validation: string;
    results: string;
    components: string;
    suggestions: string;
  };
  fields: {
    autoDesignTitle: string;
    autoDesignHint: string;
    autoDesignIncludeLayout: string;
    autoDesignBtn: string;
    fuselageLength: string;
    fuselageDiameter: string;
    noseLength: string;
    noseProfile: string;
    noseProfiles: {
      cone: string;
      ogive: string;
      parabolic: string;
    };
    shellMass: string;
    autoShellCg: string;
    shellCgX: string;
    wingSpan: string;
    rootChord: string;
    tipChord: string;
    sweepModeLabel: string;
    sweepModeOffset: string;
    sweepModeAngle: string;
    tipOffset: string;
    sweepAngle: string;
    xWingRoot: string;
    wingThickness: string;
    wingMass: string;
    autoWingCg: string;
    wingCgX: string;
    finMode: string;
    finModes: {
      none: string;
      single: string;
      twin: string;
    };
    finHeight: string;
    finRootChord: string;
    finTipChord: string;
    finMass: string;
    autoFinPos: string;
    xFinLe: string;
    thrust: string;
    thrustUnitG: string;
    thrustUnitN: string;
    propDiameter: string;
    airDensity: string;
    clMax: string;
    clMaxHint: string;
    cgMinPercent: string;
    cgMaxPercent: string;
    cgTargetPercent: string;
    fuselageNpShift: string;
    ballastEnabled: string;
    ballastMass: string;
    ballastX: string;
  };
  tooltips: {
    fuselageNpShift: string;
    mac: string;
    cgPercentMac: string;
    np: string;
    staticMargin: string;
    wingLoading: string;
    thrustToWeight: string;
    stallSpeed: string;
    aspectRatio: string;
    fuselageIndex: string;
  };
  results: {
    totalMass: string;
    cgFromNose: string;
    wingArea: string;
    mac: string;
    yMacAndLe: string;
    cgPercentMac: string;
    neutralPoint: string;
    staticMargin: string;
    wingLoading: string;
    thrustToWeight: string;
    stallSpeed: string;
    aspectRatio: string;
    fuselageIndex: string;
    estimatedNote: string;
    inRangeBadge: string;
    outOfRangeBadge: string;
    rulerTitle: string;
    rulerNose: string;
    rulerTail: string;
    rulerWingSpanNote: string;
    stabilityLabels: {
      stable: string;
      neutral: string;
      unstable: string;
      unknown: string;
    };
    wingLoadingLabels: {
      very_easy: string;
      normal: string;
      fast: string;
      very_hard: string;
      unknown: string;
    };
    thrustToWeightLabels: {
      cannot_launch: string;
      weak: string;
      launch_ok: string;
      good: string;
      unknown: string;
    };
  };
  validation: {
    allValid: string;
    errorBadge: string;
    warningBadge: string;
    fuselageLargeWarn: string;
    propClearanceWarn: string;
  };
  componentsTable: {
    colName: string;
    colMass: string;
    colX: string;
    colMovable: string;
    colSize: string;
    colActions: string;
    addRow: string;
    resetDefaults: string;
    deleteRow: string;
    emptyState: string;
    newItemDefaultName: string;
  };
  suggestions: {
    targetHeader: string;
    noMovableComponents: string;
    colComponent: string;
    colCurrentX: string;
    colMoveDelta: string;
    colNewX: string;
    colFit: string;
    colApply: string;
    dirForward: string;
    dirAft: string;
    dirAligned: string;
    fitOk: string;
    fitOutOfBounds: string;
    fitSafeBoundsNote: string;
    narrowNoseTag: string;
    applyBtn: string;
    applyClampedBtn: string;
    combinedTitle: string;
    combinedReachOk: string;
    combinedPartialPrefix: string;
    combinedNoMoveNeeded: string;
    combinedCannotImprove: string;
    combinedApplyBtn: string;
    combinedApplyWithBallastBtn: string;
    ballastTitle: string;
    ballastXLabel: string;
    ballastNeedPrefix: string;
    ballastApplyBtn: string;
    ballastAlreadyBalanced: string;
    ballastNeedNose: string;
    ballastNeedTail: string;
    ballastAtCgInvalid: string;
    ballastInvalidMass: string;
  };
  drawing: {
    orthoTitle: string;
    orthoSubtitle: string;
    sideViewLabel: string;
    topViewLabel: string;
    toggleDimensions: string;
    toggleComponents: string;
    toggleAero: string;
    zoomIn: string;
    zoomOut: string;
    zoomFit: string;
    exportPng: string;
    exportOrthoSvg: string;
    templatesTitle: string;
    templatesSubtitle: string;
    paperLabel: string;
    wingModeLabel: string;
    wingModeHalf: string;
    wingModeFull: string;
    cylinderModeLabel: string;
    cylinderModeBody: string;
    cylinderModeFull: string;
    seamLabel: string;
    includeFinLabel: string;
    exportPdf: string;
    exportTemplateSvg: string;
    pagePreviewLabel: string;
    viewAllSheets: string;
    viewTiledPage: string;
    printWarning: string;
    pageSummary: string;
  };
  view3d: {
    title: string;
    subtitle: string;
    viewFront: string;
    viewBack: string;
    viewSide: string;
    viewTop: string;
    viewIso: string;
    toggleTranslucent: string;
    toggleComponents: string;
    toggleLabels: string;
    toggleAero: string;
    toggleGrid: string;
    elevonTitle: string;
    elevonPitch: string;
    elevonRoll: string;
    elevonReset: string;
    capturePng: string;
    exportStl: string;
    legendHint: string;
    webglUnsupported: string;
  };
}

export const VI_TEXT: LocaleStrings = {
  app: {
    title: 'RC Rocket Designer',
    subtitle: 'Thiết kế & tính toán cân bằng mô hình RC hình tên lửa cánh delta',
    sampleBadge: 'Preset mẫu',
    coordConventionTitle: 'Quy ước tọa độ:',
    coordConventionText:
      'x = 0 tại đỉnh mũi (dương về phía đuôi, mm) • y = 0 ở trục thân (dương sang cánh phải) • z hướng lên. Mọi vị trí x là tâm khối lượng linh kiện.',
    safetyDisclaimer:
      'Kết quả chỉ là ước lượng. Hãy cân thực tế, kiểm tra CG bằng tay và ném thử bản glider trước khi gắn đồ điện.',
    phases: {
      phase1: '1. Thông số & Cân bằng',
      phase2: '2. Bản vẽ 2D & Cắt xốp',
      phase3: '3. Mô hình 3D',
    },
  },
  toolbar: {
    projectNameLabel: 'Tên phương án',
    loadSamplePreset: 'Nạp mẫu 500 mm',
    exportJson: 'Xuất JSON',
    importJson: 'Nhập JSON',
    undo: 'Hoàn tác (Undo)',
    themeDark: 'Giao diện tối',
    themeLight: 'Giao diện sáng',
    draftSaved: 'Đã tự lưu nháp',
    importErrorPrefix: 'Lỗi nhập JSON:',
    importSuccess: 'Đã nạp dự án từ tệp JSON.',
  },
  sections: {
    fuselage: '1. Thân tên lửa (Fuselage)',
    wing: '2. Cánh delta (Trapezoid Planform)',
    fin: '3. Cánh đứng / Vây (Fin)',
    propulsion: '4. Động lực & Khí động',
    balance: '5. Mục tiêu cân bằng & Đối trọng',
    validation: 'Kiểm tra hợp lệ & Cảnh báo hình học',
    results: 'Kết quả tính toán & Đánh giá bay',
    components: 'Danh sách linh kiện trên thân',
    suggestions: 'Gợi ý cân bằng (Đưa CG về mục tiêu)',
  },
  fields: {
    autoDesignTitle: 'Đề xuất hình học theo L & D (giữ nguyên khối lượng bạn nhập)',
    autoDesignHint:
      'Nhập L, D và các khối lượng thực tế (vỏ, cánh, vây, đồ điện) theo vật liệu bạn làm; web chỉ tự tính kích thước mũi, cánh delta, vây đứng rồi tính vị trí cân bằng CG dựa trên đúng khối lượng đó.',
    autoDesignIncludeLayout: 'Đồng thời tự xếp lại vị trí linh kiện để đạt CG mục tiêu',
    autoDesignBtn: 'Tự tính hình học & bố trí theo L, D',
    fuselageLength: 'Chiều dài thân tổng L (mm)',
    fuselageDiameter: 'Đường kính thân D (mm)',
    noseLength: 'Chiều dài phần mũi Ln (mm)',
    noseProfile: 'Kiểu mũi',
    noseProfiles: {
      cone: 'Nón thẳng (Cone)',
      ogive: 'Cong tiếp tuyến (Ogive)',
      parabolic: 'Parabol mượt (Parabolic)',
    },
    shellMass: 'Khối lượng vỏ thân (g)',
    autoShellCg: 'Tự đặt tâm vỏ ở giữa thân (L / 2)',
    shellCgX: 'Vị trí tâm khối lượng vỏ thân x (mm)',
    wingSpan: 'Sải cánh toàn phần b (mm)',
    rootChord: 'Dây cung gốc cr (mm)',
    tipChord: 'Dây cung ngọn ct (mm)',
    sweepModeLabel: 'Ưu tiên nhập góc quét theo',
    sweepModeOffset: 'Độ lệch tipOffset (mm)',
    sweepModeAngle: 'Góc quét mép trước (°)',
    tipOffset: 'Độ lệch mép trước ngọn tipOffset (mm)',
    sweepAngle: 'Góc quét mép trước (độ °)',
    xWingRoot: 'Vị trí mép trước gốc cánh xWingRoot (mm)',
    wingThickness: 'Độ dày tấm cánh (mm)',
    wingMass: 'Khối lượng phần cánh (g)',
    autoWingCg: 'Tự tính CG cánh ở 40% dây cung gốc',
    wingCgX: 'Vị trí tâm khối lượng cánh x (mm)',
    finMode: 'Chế độ vây đứng',
    finModes: {
      none: 'Không có vây',
      single: '1 vây đứng ở đuôi',
      twin: '2 vây đứng hai đầu cánh',
    },
    finHeight: 'Chiều cao vây (mm)',
    finRootChord: 'Dây cung gốc vây (mm)',
    finTipChord: 'Dây cung ngọn vây (mm)',
    finMass: 'Tổng khối lượng bộ vây (g)',
    autoFinPos: 'Tự căn mép sau vây trùng mép sau cánh',
    xFinLe: 'Vị trí mép trước gốc vây x (mm)',
    thrust: 'Lực đẩy tĩnh tối đa T',
    thrustUnitG: 'gram-lực (g)',
    thrustUnitN: 'Newton (N)',
    propDiameter: 'Đường kính cánh quạt (mm)',
    airDensity: 'Mật độ không khí ρ (kg/m³)',
    clMax: 'Hệ số nâng tối đa CLmax (ước lượng)',
    clMaxHint: 'Mặc định 0.8 là mức ước lượng thận trọng cho cánh delta xốp mỏng.',
    cgMinPercent: 'CG khuyến nghị tối thiểu (% MAC)',
    cgMaxPercent: 'CG khuyến nghị tối đa (% MAC)',
    cgTargetPercent: 'CG mục tiêu (% MAC)',
    fuselageNpShift: 'Hiệu chỉnh ảnh hưởng của thân (% MAC)',
    ballastEnabled: 'Bật vật nặng bù cố định (đối trọng)',
    ballastMass: 'Khối lượng đối trọng (g)',
    ballastX: 'Vị trí đặt đối trọng x (mm)',
  },
  tooltips: {
    fuselageNpShift:
      'Thân trụ lớn ở phía trước cánh tạo lực nâng/mô-men làm điểm trung hòa (NP) dịch về phía mũi. Nhập giá trị dương (% MAC) để dời NP lên trước khi thân rất to.',
    mac: 'Dây cung khí động trung bình (Mean Aerodynamic Chord): dây cung quy đổi đại diện cho toàn cánh hình thang.',
    cgPercentMac:
      'Vị trí trọng tâm (CG) tính theo phần trăm chiều dài MAC kể từ mép trước của MAC (0% = mép trước MAC, 100% = mép sau MAC).',
    np: 'Điểm trung hòa (Neutral Point): ranh giới cân bằng khí động. CG phải nằm phía trước NP để máy bay tự ổn định dọc.',
    staticMargin:
      'Biên ổn định tĩnh SM = (x_NP − x_CG) / MAC. Từ 5% MAC trở lên là ổn định; 0–5% rất nhạy lái; âm sẽ lật ngửa.',
    wingLoading:
      'Tải cánh = Tổng khối lượng / Diện tích cánh (g/dm²). Càng nhỏ bay càng chậm, dễ ném và dễ điều khiển.',
    thrustToWeight:
      'Tỉ số lực đẩy / trọng lượng (T/M). Trên 0.8 giúp ném tay cất cánh an toàn; trên 1.0 bay bốc và leo thẳng khỏe.',
    stallSpeed:
      'Tốc độ bay tối thiểu ước lượng trước khi mất lực nâng (chúi). Phụ thuộc nhiều vào CLmax thực tế của tấm cánh.',
    aspectRatio:
      'Tỉ lệ sải cánh trên dây cung trung bình AR = b² / S. Cánh delta thường có AR thấp (1.8 – 3.5).',
    fuselageIndex:
      'Tỉ số diện tích mặt bên thân (L·D) so với diện tích cánh S. Nếu quá lớn, thân ảnh hưởng mạnh đến điểm trung hòa.',
  },
  results: {
    totalMass: 'Tổng khối lượng (M)',
    cgFromNose: 'Trọng tâm (x_CG từ mũi)',
    wingArea: 'Diện tích cánh (S)',
    mac: 'Dây cung trung bình (MAC)',
    yMacAndLe: 'Tọa độ MAC (y_MAC / x_MAC_LE)',
    cgPercentMac: 'Vị trí CG (% MAC)',
    neutralPoint: 'Điểm trung hòa (NP)',
    staticMargin: 'Biên ổn định tĩnh (SM)',
    wingLoading: 'Tải cánh (Wing Loading)',
    thrustToWeight: 'Tỉ số lực đẩy / trọng lượng (T/M)',
    stallSpeed: 'Tốc độ chúi ước lượng',
    aspectRatio: 'Tỉ lệ cánh (AR)',
    fuselageIndex: 'Chỉ số thân (L·D / S)',
    estimatedNote: 'ước lượng',
    inRangeBadge: 'Trong vùng khuyến nghị',
    outOfRangeBadge: 'Ngoài vùng khuyến nghị',
    rulerTitle: 'Thước phân bố dọc thân (0 → L mm)',
    rulerNose: 'Mũi (0 mm)',
    rulerTail: 'Đuôi',
    rulerWingSpanNote:
      'Vùng xanh lá: khoảng CG khuyến nghị • Xanh dương: NP • Đỏ/Xanh: CG hiện tại',
    stabilityLabels: {
      stable: 'Ổn định',
      neutral: 'Gần trung hòa (nhạy lái)',
      unstable: 'Mất ổn định (nguy cơ lật ngửa)',
      unknown: 'Chưa xác định',
    },
    wingLoadingLabels: {
      very_easy: 'Rất nhẹ, rất dễ bay',
      normal: 'Bình thường',
      fast: 'Bay nhanh / khó hơn',
      very_hard: 'Rất nặng, khó cho người mới',
      unknown: 'Chưa xác định',
    },
    thrustToWeightLabels: {
      cannot_launch: 'Không đủ lực ném tay',
      weak: 'Thiếu lực đẩy',
      launch_ok: 'Ném tay cất cánh được',
      good: 'Tốt (dư lực)',
      unknown: 'Chưa xác định',
    },
  },
  validation: {
    allValid: 'Các thông số hình học và khối lượng đều hợp lệ.',
    errorBadge: 'Lỗi',
    warningBadge: 'Lưu ý',
    fuselageLargeWarn:
      'Thân lớn so với diện tích cánh (L·D/S vượt ngưỡng): điểm trung hòa thực tế có thể tiến/lùi so với ước lượng, hãy bay thử glider và cân nhắc tăng hiệu chỉnh thân.',
    propClearanceWarn:
      'Đường kính cánh quạt lớn hơn thân đáng kể — cánh quạt dễ chạm đất khi hạ cánh bụng nếu không có vây bảo vệ dưới bụng hoặc phanh motor (motor brake).',
  },
  componentsTable: {
    colName: 'Tên linh kiện',
    colMass: 'Khối lượng (g)',
    colX: 'Vị trí x (mm)',
    colMovable: 'Có thể dời',
    colSize: 'Dài × Rộng × Cao (mm)',
    colActions: 'Thao tác',
    addRow: '+ Thêm linh kiện',
    resetDefaults: 'Khôi phục DS mặc định',
    deleteRow: 'Xóa',
    emptyState: 'Chưa có linh kiện nào. Bấm "+ Thêm linh kiện" để thêm.',
    newItemDefaultName: 'Linh kiện mới',
  },
  suggestions: {
    targetHeader: 'CG mục tiêu:',
    noMovableComponents:
      'Chưa có linh kiện nào đánh dấu "Có thể dời" (và khối lượng > 0). Hãy tích chọn cột "Có thể dời" ở bảng linh kiện hoặc dùng đối trọng bên dưới.',
    colComponent: 'Linh kiện',
    colCurrentX: 'Hiện tại',
    colMoveDelta: 'Cần dời Δx',
    colNewX: 'Vị trí mới',
    colFit: 'Chỗ đặt trong thân',
    colApply: 'Thao tác',
    dirForward: 'về phía mũi',
    dirAft: 'về phía đuôi',
    dirAligned: 'Đã đúng mục tiêu',
    fitOk: 'Đủ chỗ',
    fitOutOfBounds: 'Không đủ chỗ (vượt thân)',
    fitSafeBoundsNote: 'Giới hạn trong thân',
    narrowNoseTag: 'Mũi hẹp — kiểm tra bề rộng',
    applyBtn: 'Áp dụng gợi ý',
    applyClampedBtn: 'Đặt sát giới hạn',
    combinedTitle: 'Phương án phối hợp nhiều linh kiện (giữ gọn trong thân)',
    combinedReachOk: 'Đạt đúng CG mục tiêu hoàn toàn bằng cách dời các linh kiện trong thân.',
    combinedPartialPrefix: 'Sau khi dời hết cỡ trong thân, CG đạt',
    combinedNoMoveNeeded: 'CG đã nằm đúng mục tiêu.',
    combinedCannotImprove:
      'Các linh kiện có thể dời đã nằm sát giới hạn thân theo hướng cần chỉnh — hãy dùng đối trọng hoặc dời vị trí cánh.',
    combinedApplyBtn: 'Áp dụng phương án phối hợp',
    combinedApplyWithBallastBtn: 'Áp dụng phối hợp + đối trọng',
    ballastTitle: 'Phương án thêm đối trọng (khi không đủ chỗ dời linh kiện)',
    ballastXLabel: 'Vị trí đặt đối trọng x (mm từ mũi)',
    ballastNeedPrefix: 'Cần thêm:',
    ballastApplyBtn: 'Áp dụng đối trọng',
    ballastAlreadyBalanced: 'CG hiện tại đã trùng mục tiêu, không cần thêm đối trọng.',
    ballastNeedNose:
      'Đang nặng đuôi — cần chọn vị trí đặt đối trọng về phía mũi (nhỏ hơn x_CG mục tiêu).',
    ballastNeedTail:
      'Đang nặng mũi — cần chọn vị trí đặt đối trọng về phía đuôi (lớn hơn x_CG mục tiêu) hoặc dời linh kiện về sau.',
    ballastAtCgInvalid: 'Vị trí đặt đối trọng đang trùng đúng CG mục tiêu, hãy đổi vị trí khác.',
    ballastInvalidMass: 'Không thể tính đối trọng khi tổng khối lượng bằng 0.',
  },
  drawing: {
    orthoTitle: 'Bản vẽ kỹ thuật 2D (Nhìn từ trên & Nhìn bên)',
    orthoSubtitle:
      'Hai hình chiếu thẳng hàng theo trục x (mm). Cuộn chuột để zoom, kéo để di chuyển.',
    sideViewLabel: 'NHÌN BÊN (Side View)',
    topViewLabel: 'NHÌN TỪ TRÊN (Top View)',
    toggleDimensions: 'Đường kích thước',
    toggleComponents: 'Linh kiện',
    toggleAero: 'CG / MAC / NP',
    zoomIn: 'Phóng to (+)',
    zoomOut: 'Thu nhỏ (−)',
    zoomFit: 'Vừa khung',
    exportPng: 'Xuất ảnh PNG (2D)',
    exportOrthoSvg: 'Xuất SVG (2D)',
    templatesTitle: 'Bản vẽ cắt xốp tỉ lệ 1:1 (mm thật)',
    templatesSubtitle:
      'Bao gồm mẫu cánh, trải phẳng thân trụ, trải phẳng mũi nón, vây đứng, dấu căn góc và thước 100 mm.',
    paperLabel: 'Khổ giấy in',
    wingModeLabel: 'Mẫu cánh',
    wingModeHalf: 'Nửa cánh (×2 đối xứng)',
    wingModeFull: 'Cả cánh (1 mảnh liền)',
    cylinderModeLabel: 'Chiều dài ống thân',
    cylinderModeBody: 'Phần thân trụ (L − Ln)',
    cylinderModeFull: 'Cả chiều dài thân (L)',
    seamLabel: 'Mép dán thêm',
    includeFinLabel: 'Kèm mẫu vây đứng (nếu có)',
    exportPdf: 'Xuất PDF 1:1 (nhiều trang)',
    exportTemplateSvg: 'Xuất SVG 1:1 (đầy đủ)',
    pagePreviewLabel: 'Xem trước trang cắt xốp',
    viewAllSheets: 'Tất cả mảnh (1:1)',
    viewTiledPage: 'Trang in',
    printWarning:
      'Khi in PDF: chọn "Actual size / 100%" (KHÔNG chọn Fit to page) và đo lại thước kiểm 100 mm trên giấy bằng thước thật trước khi cắt xốp.',
    pageSummary: 'Tổng cộng',
  },
  view3d: {
    title: 'Mô hình 3D tham số (Three.js)',
    subtitle:
      'Kéo chuột/chạm để xoay, cuộn/chụm ngón để zoom, giữ chuột phải (hoặc 2 ngón) để dịch chuyển. Lưới sàn chia mỗi ô 50 mm.',
    viewFront: 'Trước',
    viewBack: 'Sau',
    viewSide: 'Bên',
    viewTop: 'Trên',
    viewIso: '3/4',
    toggleTranslucent: 'Vỏ trong suốt',
    toggleComponents: 'Linh kiện',
    toggleLabels: 'Nhãn tên',
    toggleAero: 'CG / NP / MAC',
    toggleGrid: 'Lưới sàn (50 mm)',
    elevonTitle: 'Thử góc lái Elevon (±25°)',
    elevonPitch: 'Ngóc / Chúi (Pitch)',
    elevonRoll: 'Nghiêng (Roll)',
    elevonReset: 'Đưa về 0°',
    capturePng: 'Chụp ảnh PNG (3D)',
    exportStl: 'Xuất STL vỏ ngoài',
    legendHint:
      'Quả cầu đỏ: CG • Quả cầu xanh dương: NP • Thanh vàng: MAC • Dải xanh lá: Vùng CG khuyến nghị • Đĩa xanh lơ: Cánh quạt',
    webglUnsupported:
      'Trình duyệt hoặc thiết bị hiện tại không hỗ trợ WebGL để hiển thị 3D. Bạn vẫn có thể sử dụng Tab 1 và Tab 2 bình thường.',
  },
};
