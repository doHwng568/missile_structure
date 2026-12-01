import { fuselageRadiusAtX } from '../calc/geometry.ts';
import type { RocketDesign, ValidationIssue } from './types.ts';

function isFiniteNonNegative(n: number): boolean {
  return Number.isFinite(n) && n >= 0;
}

function isFinitePositive(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

/**
 * Kiểm tra tính hợp lệ và hợp lý hình học của một thiết kế tên lửa RC.
 * Không ném ngoại lệ; luôn trả về danh sách lỗi/cảnh báo tiếng Việt rõ ràng.
 */
export function validateDesign(design: RocketDesign): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const { fuselage, wing, fin, propulsion, balance, ballast, components } = design;

  // --- 1. Thân (Fuselage) ---
  if (!isFinitePositive(fuselage.lengthMm)) {
    issues.push({
      code: 'FUSELAGE_LENGTH_INVALID',
      field: 'fuselage.lengthMm',
      severity: 'error',
      message: 'Chiều dài thân L phải lớn hơn 0 mm.',
    });
  }
  if (!isFinitePositive(fuselage.diameterMm)) {
    issues.push({
      code: 'FUSELAGE_DIAMETER_INVALID',
      field: 'fuselage.diameterMm',
      severity: 'error',
      message: 'Đường kính thân D phải lớn hơn 0 mm.',
    });
  }
  if (!isFiniteNonNegative(fuselage.noseLengthMm)) {
    issues.push({
      code: 'NOSE_LENGTH_NEGATIVE',
      field: 'fuselage.noseLengthMm',
      severity: 'error',
      message: 'Chiều dài mũi Ln không được âm.',
    });
  } else if (isFinitePositive(fuselage.lengthMm) && fuselage.noseLengthMm > fuselage.lengthMm) {
    issues.push({
      code: 'NOSE_LONGER_THAN_FUSELAGE',
      field: 'fuselage.noseLengthMm',
      severity: 'error',
      message: 'Chiều dài mũi Ln không được vượt quá chiều dài thân tổng L.',
    });
  }
  if (
    fuselage.noseProfile === 'ogive' &&
    isFinitePositive(fuselage.diameterMm) &&
    isFinitePositive(fuselage.noseLengthMm) &&
    fuselage.noseLengthMm < fuselage.diameterMm / 2
  ) {
    issues.push({
      code: 'OGIVE_NOSE_TOO_SHORT',
      field: 'fuselage.noseLengthMm',
      severity: 'warning',
      message:
        'Mũi tangent ogive nên có chiều dài Ln ≥ bán kính thân (D/2) để tiếp tuyến mượt vào thân.',
    });
  }
  if (!isFiniteNonNegative(fuselage.shellMassG)) {
    issues.push({
      code: 'SHELL_MASS_NEGATIVE',
      field: 'fuselage.shellMassG',
      severity: 'error',
      message: 'Khối lượng vỏ thân không được âm.',
    });
  }
  if (!fuselage.autoShellCg) {
    if (!Number.isFinite(fuselage.shellCgXMm) || fuselage.shellCgXMm < 0) {
      issues.push({
        code: 'SHELL_CG_NEGATIVE',
        field: 'fuselage.shellCgXMm',
        severity: 'error',
        message: 'Tâm khối lượng vỏ thân không được âm.',
      });
    } else if (isFinitePositive(fuselage.lengthMm) && fuselage.shellCgXMm > fuselage.lengthMm) {
      issues.push({
        code: 'SHELL_CG_OUTSIDE',
        field: 'fuselage.shellCgXMm',
        severity: 'warning',
        message: 'Tâm khối lượng vỏ thân đang nằm ngoài chiều dài thân L.',
      });
    }
  }

  // --- 2. Cánh chính (Wing) ---
  if (!isFinitePositive(wing.spanMm)) {
    issues.push({
      code: 'WING_SPAN_INVALID',
      field: 'wing.spanMm',
      severity: 'error',
      message: 'Sải cánh b phải lớn hơn 0 mm.',
    });
  } else if (isFinitePositive(fuselage.diameterMm) && wing.spanMm <= fuselage.diameterMm) {
    issues.push({
      code: 'WING_SPAN_WITHIN_FUSELAGE',
      field: 'wing.spanMm',
      severity: 'warning',
      message: 'Sải cánh b nhỏ hơn hoặc bằng đường kính thân D — cánh chưa nhô ra ngoài thân.',
    });
  }
  if (!isFinitePositive(wing.rootChordMm)) {
    issues.push({
      code: 'ROOT_CHORD_INVALID',
      field: 'wing.rootChordMm',
      severity: 'error',
      message: 'Dây cung gốc cr phải lớn hơn 0 mm.',
    });
  }
  if (!isFiniteNonNegative(wing.tipChordMm)) {
    issues.push({
      code: 'TIP_CHORD_NEGATIVE',
      field: 'wing.tipChordMm',
      severity: 'error',
      message: 'Dây cung ngọn ct không được âm.',
    });
  } else if (isFinitePositive(wing.rootChordMm) && wing.tipChordMm > wing.rootChordMm) {
    issues.push({
      code: 'TIP_CHORD_GREATER_THAN_ROOT',
      field: 'wing.tipChordMm',
      severity: 'warning',
      message:
        'Dây cung ngọn ct đang lớn hơn dây cung gốc cr (cánh loe ngược, không điển hình cho cánh delta).',
    });
  }
  if (!Number.isFinite(wing.tipOffsetMm)) {
    issues.push({
      code: 'TIP_OFFSET_INVALID',
      field: 'wing.tipOffsetMm',
      severity: 'error',
      message: 'Độ lệch mép trước tipOffset không hợp lệ.',
    });
  } else if (wing.tipOffsetMm < 0) {
    issues.push({
      code: 'TIP_OFFSET_NEGATIVE',
      field: 'wing.tipOffsetMm',
      severity: 'warning',
      message: 'Độ lệch tipOffset âm nghĩa là cánh quét về phía trước (forward sweep).',
    });
  }
  if (!Number.isFinite(wing.xWingRootMm) || wing.xWingRootMm < 0) {
    issues.push({
      code: 'WING_ROOT_X_NEGATIVE',
      field: 'wing.xWingRootMm',
      severity: 'error',
      message: 'Vị trí gốc cánh xWingRoot không được âm.',
    });
  } else if (isFinitePositive(fuselage.lengthMm)) {
    if (wing.xWingRootMm > fuselage.lengthMm) {
      issues.push({
        code: 'WING_ROOT_OUTSIDE_FUSELAGE',
        field: 'wing.xWingRootMm',
        severity: 'error',
        message: 'Vị trí gốc cánh xWingRoot đang vượt quá chiều dài thân L.',
      });
    } else if (
      isFinitePositive(wing.rootChordMm) &&
      wing.xWingRootMm + wing.rootChordMm > fuselage.lengthMm
    ) {
      issues.push({
        code: 'WING_TRAILING_PAST_TAIL',
        field: 'wing.xWingRootMm',
        severity: 'warning',
        message: 'Mép sau gốc cánh (xWingRoot + cr) đang thò ra sau đuôi thân L.',
      });
    }
  }
  if (!isFinitePositive(wing.thicknessMm)) {
    issues.push({
      code: 'WING_THICKNESS_INVALID',
      field: 'wing.thicknessMm',
      severity: 'warning',
      message: 'Độ dày cánh nên lớn hơn 0 mm để dựng bản vẽ và mô hình 3D.',
    });
  }
  if (!isFiniteNonNegative(wing.massG)) {
    issues.push({
      code: 'WING_MASS_NEGATIVE',
      field: 'wing.massG',
      severity: 'error',
      message: 'Khối lượng cánh không được âm.',
    });
  }
  if (!wing.autoWingCg && (!Number.isFinite(wing.wingCgXMm) || wing.wingCgXMm < 0)) {
    issues.push({
      code: 'WING_CG_NEGATIVE',
      field: 'wing.wingCgXMm',
      severity: 'error',
      message: 'Tâm khối lượng cánh không được âm.',
    });
  }

  // --- 3. Vây đứng (Fin) ---
  if (fin.mode !== 'none') {
    if (!isFinitePositive(fin.heightMm)) {
      issues.push({
        code: 'FIN_HEIGHT_INVALID',
        field: 'fin.heightMm',
        severity: 'error',
        message: 'Chiều cao vây đứng phải lớn hơn 0 mm khi đang bật vây.',
      });
    }
    if (!isFinitePositive(fin.rootChordMm)) {
      issues.push({
        code: 'FIN_ROOT_CHORD_INVALID',
        field: 'fin.rootChordMm',
        severity: 'error',
        message: 'Dây cung gốc vây đứng phải lớn hơn 0 mm.',
      });
    }
    if (!isFiniteNonNegative(fin.tipChordMm)) {
      issues.push({
        code: 'FIN_TIP_CHORD_NEGATIVE',
        field: 'fin.tipChordMm',
        severity: 'error',
        message: 'Dây cung ngọn vây đứng không được âm.',
      });
    } else if (fin.tipChordMm > fin.rootChordMm) {
      issues.push({
        code: 'FIN_TIP_GREATER_THAN_ROOT',
        field: 'fin.tipChordMm',
        severity: 'warning',
        message: 'Dây cung ngọn của vây đang lớn hơn dây cung gốc vây.',
      });
    }
    if (!isFiniteNonNegative(fin.massG)) {
      issues.push({
        code: 'FIN_MASS_NEGATIVE',
        field: 'fin.massG',
        severity: 'error',
        message: 'Khối lượng vây đứng không được âm.',
      });
    }
    if (!fin.autoPosition && (!Number.isFinite(fin.xFinLeMm) || fin.xFinLeMm < 0)) {
      issues.push({
        code: 'FIN_X_NEGATIVE',
        field: 'fin.xFinLeMm',
        severity: 'error',
        message: 'Vị trí mép trước vây đứng không được âm.',
      });
    }
  }

  // --- 4. Động lực & Khí động ---
  if (!isFiniteNonNegative(propulsion.thrustValue)) {
    issues.push({
      code: 'THRUST_NEGATIVE',
      field: 'propulsion.thrustValue',
      severity: 'error',
      message: 'Lực đẩy tĩnh không được âm.',
    });
  }
  if (!isFiniteNonNegative(propulsion.propDiameterMm)) {
    issues.push({
      code: 'PROP_DIAMETER_NEGATIVE',
      field: 'propulsion.propDiameterMm',
      severity: 'error',
      message: 'Đường kính cánh quạt không được âm.',
    });
  }
  if (!isFinitePositive(propulsion.airDensityKgM3)) {
    issues.push({
      code: 'AIR_DENSITY_INVALID',
      field: 'propulsion.airDensityKgM3',
      severity: 'error',
      message: 'Mật độ không khí ρ phải lớn hơn 0 kg/m³.',
    });
  }
  if (!isFinitePositive(propulsion.clMax)) {
    issues.push({
      code: 'CL_MAX_INVALID',
      field: 'propulsion.clMax',
      severity: 'error',
      message: 'Hệ số nâng tối đa CLmax phải lớn hơn 0.',
    });
  }

  // --- 5. Mục tiêu cân bằng & đối trọng ---
  if (!Number.isFinite(balance.cgMinPercentMac) || !Number.isFinite(balance.cgMaxPercentMac)) {
    issues.push({
      code: 'CG_RANGE_INVALID',
      field: 'balance.cgMinPercentMac',
      severity: 'error',
      message: 'Khoảng CG khuyến nghị (% MAC) không hợp lệ.',
    });
  } else if (balance.cgMinPercentMac > balance.cgMaxPercentMac) {
    issues.push({
      code: 'CG_RANGE_INVERTED',
      field: 'balance.cgMinPercentMac',
      severity: 'error',
      message: 'CG tối thiểu (% MAC) không được lớn hơn CG tối đa (% MAC).',
    });
  }
  if (!Number.isFinite(balance.cgTargetPercentMac)) {
    issues.push({
      code: 'CG_TARGET_INVALID',
      field: 'balance.cgTargetPercentMac',
      severity: 'error',
      message: 'CG mục tiêu (% MAC) không hợp lệ.',
    });
  } else if (
    balance.cgTargetPercentMac < balance.cgMinPercentMac ||
    balance.cgTargetPercentMac > balance.cgMaxPercentMac
  ) {
    issues.push({
      code: 'CG_TARGET_OUTSIDE_RANGE',
      field: 'balance.cgTargetPercentMac',
      severity: 'warning',
      message: 'CG mục tiêu đang nằm ngoài vùng CG khuyến nghị.',
    });
  }
  if (!Number.isFinite(balance.fuselageNpShiftPercentMac)) {
    issues.push({
      code: 'NP_SHIFT_INVALID',
      field: 'balance.fuselageNpShiftPercentMac',
      severity: 'error',
      message: 'Hiệu chỉnh ảnh hưởng thân (% MAC) không hợp lệ.',
    });
  }

  if (ballast.enabled) {
    if (!isFiniteNonNegative(ballast.massG)) {
      issues.push({
        code: 'BALLAST_MASS_NEGATIVE',
        field: 'ballast.massG',
        severity: 'error',
        message: 'Khối lượng đối trọng bổ sung không được âm.',
      });
    }
    if (!Number.isFinite(ballast.xMm) || ballast.xMm < 0) {
      issues.push({
        code: 'BALLAST_X_NEGATIVE',
        field: 'ballast.xMm',
        severity: 'error',
        message: 'Vị trí đối trọng bổ sung không được âm.',
      });
    } else if (isFinitePositive(fuselage.lengthMm) && ballast.xMm > fuselage.lengthMm) {
      issues.push({
        code: 'BALLAST_OUTSIDE_FUSELAGE',
        field: 'ballast.xMm',
        severity: 'warning',
        message: 'Vị trí đối trọng đang nằm ngoài chiều dài thân L.',
      });
    }
  }

  // --- 6. Linh kiện ---
  components.forEach((comp, idx) => {
    const label = comp.name.trim() || `Linh kiện #${idx + 1}`;
    if (!isFiniteNonNegative(comp.massG)) {
      issues.push({
        code: 'COMPONENT_MASS_NEGATIVE',
        field: `components.${comp.id}.massG`,
        severity: 'error',
        message: `${label}: khối lượng không được âm.`,
      });
    }
    if (!Number.isFinite(comp.xMm) || comp.xMm < 0) {
      issues.push({
        code: 'COMPONENT_X_NEGATIVE',
        field: `components.${comp.id}.xMm`,
        severity: 'error',
        message: `${label}: vị trí x phải ≥ 0 mm.`,
      });
    } else if (isFinitePositive(fuselage.lengthMm) && comp.xMm > fuselage.lengthMm) {
      issues.push({
        code: 'COMPONENT_OUTSIDE_FUSELAGE',
        field: `components.${comp.id}.xMm`,
        severity: 'warning',
        message: `${label}: vị trí x (${comp.xMm} mm) vượt quá chiều dài thân L (${fuselage.lengthMm} mm).`,
      });
    } else if (
      isFinitePositive(fuselage.lengthMm) &&
      isFinitePositive(fuselage.diameterMm) &&
      comp.xMm < fuselage.noseLengthMm
    ) {
      const localDiameter = 2 * fuselageRadiusAtX(fuselage, comp.xMm);
      const maxCrossSection = Math.max(comp.widthMm, comp.heightMm);
      // Chú ý không cảnh báo nhầm với đối trọng nhỏ hoặc cánh quạt (đã ở đuôi)
      if (maxCrossSection > 0 && localDiameter > 0 && maxCrossSection > localDiameter) {
        issues.push({
          code: 'COMPONENT_TOO_WIDE_FOR_NOSE',
          field: `components.${comp.id}.xMm`,
          severity: 'warning',
          message: `${label}: tại x=${Math.round(comp.xMm)} mm thân chỉ rộng ~${Math.round(localDiameter)} mm, có thể chật so với kích thước linh kiện (${maxCrossSection} mm).`,
        });
      }
    }
    if (
      !isFiniteNonNegative(comp.lengthMm) ||
      !isFiniteNonNegative(comp.widthMm) ||
      !isFiniteNonNegative(comp.heightMm)
    ) {
      issues.push({
        code: 'COMPONENT_DIM_NEGATIVE',
        field: `components.${comp.id}.dimensions`,
        severity: 'error',
        message: `${label}: kích thước (dài × rộng × cao) không được âm.`,
      });
    }
  });

  return issues;
}
