import {
  resolveFinLeX,
  resolveShellCgX,
  resolveWingCgX,
  sweepDegFromTipOffset,
  tipOffsetFromSweepDeg,
} from '../calc/index.ts';
import type {
  FinMode,
  NoseProfile,
  RocketDesign,
  ThrustUnit,
  WingSweepInputMode,
} from '../model/types.ts';
import { createEl, createTooltipBadge } from './dom.ts';
import type { LocaleStrings } from './i18n.ts';

export interface FormPanelController {
  element: HTMLElement;
  sync: (design: RocketDesign) => void;
}

function formatInputNum(val: number, decimals = 2): string {
  if (!Number.isFinite(val)) return '0';
  return Number(val.toFixed(decimals)).toString();
}

function parseInputNum(raw: string): number {
  const trimmed = raw.trim();
  if (trimmed === '' || trimmed === '-' || trimmed === '.') {
    return 0;
  }
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : 0;
}

/**
 * Tạo panel nhập thông số bên trái với các nhóm có thể thu gọn (collapsible).
 * Giữ nguyên DOM input và chỉ cập nhật giá trị cho các ô không có focus để không mất con trỏ khi gõ.
 */
export function createFormPanel(
  initialDesign: RocketDesign,
  text: LocaleStrings,
  onDesignChange: (mutator: (draft: RocketDesign) => void) => void,
  onAutoDesign?: (repositionComponents: boolean) => void,
): FormPanelController {
  const root = createEl('div', { className: 'form-panel' });

  const inputSyncers: Array<(d: RocketDesign) => void> = [];

  function createSection(
    title: string,
    openByDefault = true,
  ): {
    details: HTMLDetailsElement;
    body: HTMLElement;
  } {
    const details = createEl('details', {
      className: 'accordion',
      attrs: openByDefault ? { open: '' } : undefined,
    });
    const summary = createEl('summary', { className: 'accordion-summary', text: title });
    const body = createEl('div', { className: 'accordion-body' });
    details.append(summary, body);
    root.appendChild(details);
    return { details, body };
  }

  function createNumberField(options: {
    id: string;
    label: string;
    step?: string;
    min?: string;
    tooltip?: string;
    hint?: string;
    decimals?: number;
    getValue: (d: RocketDesign) => number;
    isDisabled?: (d: RocketDesign) => boolean;
    onInput: (d: RocketDesign, value: number) => void;
  }): HTMLElement {
    const field = createEl('div', { className: 'field' });
    const labelRow = createEl('div', { className: 'field-label-row' });
    const labelEl = createEl('label', {
      className: 'field-label',
      text: options.label,
      attrs: { for: options.id },
    });
    labelRow.appendChild(labelEl);
    if (options.tooltip) {
      labelRow.appendChild(createTooltipBadge(options.tooltip, options.label));
    }

    const input = createEl('input', {
      className: 'input',
      attrs: {
        id: options.id,
        name: options.id,
        type: 'number',
        step: options.step ?? 'any',
        ...(options.min !== undefined ? { min: options.min } : {}),
      },
    });

    input.addEventListener('input', () => {
      const num = parseInputNum(input.value);
      onDesignChange((draft) => {
        options.onInput(draft, num);
      });
    });

    field.append(labelRow, input);
    if (options.hint) {
      field.appendChild(createEl('div', { className: 'field-hint', text: options.hint }));
    }

    inputSyncers.push((d) => {
      const disabled = options.isDisabled ? options.isDisabled(d) : false;
      input.disabled = disabled;
      if (document.activeElement !== input) {
        input.value = formatInputNum(options.getValue(d), options.decimals ?? 2);
      }
    });

    return field;
  }

  function createSelectField<T extends string>(options: {
    id: string;
    label: string;
    items: Array<{ value: T; label: string }>;
    getValue: (d: RocketDesign) => T;
    onChange: (d: RocketDesign, value: T) => void;
  }): HTMLElement {
    const field = createEl('div', { className: 'field' });
    const labelEl = createEl('label', {
      className: 'field-label',
      text: options.label,
      attrs: { for: options.id },
    });
    const select = createEl('select', {
      className: 'input select',
      attrs: { id: options.id, name: options.id },
    });
    for (const item of options.items) {
      const opt = createEl('option', {
        text: item.label,
        attrs: { value: item.value },
      });
      select.appendChild(opt);
    }
    select.addEventListener('change', () => {
      onDesignChange((draft) => {
        options.onChange(draft, select.value as T);
      });
    });
    field.append(labelEl, select);

    inputSyncers.push((d) => {
      if (document.activeElement !== select) {
        select.value = options.getValue(d);
      }
    });
    return field;
  }

  function createCheckboxField(options: {
    id: string;
    label: string;
    getValue: (d: RocketDesign) => boolean;
    onChange: (d: RocketDesign, checked: boolean) => void;
  }): HTMLElement {
    const wrap = createEl('label', {
      className: 'checkbox-field',
      attrs: { for: options.id },
    });
    const input = createEl('input', {
      attrs: { id: options.id, name: options.id, type: 'checkbox' },
    });
    input.addEventListener('change', () => {
      onDesignChange((draft) => {
        options.onChange(draft, input.checked);
      });
    });
    const span = createEl('span', { text: options.label });
    wrap.append(input, span);

    inputSyncers.push((d) => {
      if (document.activeElement !== input) {
        input.checked = options.getValue(d);
      }
    });
    return wrap;
  }

  // --- Nhóm 1: Thân (Fuselage) ---
  const secFuselage = createSection(text.sections.fuselage, true);
  const gridFuselage = createEl('div', { className: 'field-grid' });
  gridFuselage.append(
    createNumberField({
      id: 'fuselage-length',
      label: text.fields.fuselageLength,
      step: '1',
      min: '1',
      getValue: (d) => d.fuselage.lengthMm,
      onInput: (d, v) => {
        d.fuselage.lengthMm = v;
        if (d.fuselage.autoShellCg) {
          d.fuselage.shellCgXMm = v / 2;
        }
      },
    }),
    createNumberField({
      id: 'fuselage-diameter',
      label: text.fields.fuselageDiameter,
      step: '1',
      min: '1',
      getValue: (d) => d.fuselage.diameterMm,
      onInput: (d, v) => {
        d.fuselage.diameterMm = v;
      },
    }),
    createNumberField({
      id: 'nose-length',
      label: text.fields.noseLength,
      step: '1',
      min: '0',
      getValue: (d) => d.fuselage.noseLengthMm,
      onInput: (d, v) => {
        d.fuselage.noseLengthMm = v;
      },
    }),
    createSelectField<NoseProfile>({
      id: 'nose-profile',
      label: text.fields.noseProfile,
      items: [
        { value: 'cone', label: text.fields.noseProfiles.cone },
        { value: 'ogive', label: text.fields.noseProfiles.ogive },
        { value: 'parabolic', label: text.fields.noseProfiles.parabolic },
      ],
      getValue: (d) => d.fuselage.noseProfile,
      onChange: (d, v) => {
        d.fuselage.noseProfile = v;
      },
    }),
    createNumberField({
      id: 'shell-mass',
      label: text.fields.shellMass,
      step: '0.5',
      min: '0',
      getValue: (d) => d.fuselage.shellMassG,
      onInput: (d, v) => {
        d.fuselage.shellMassG = v;
      },
    }),
    createNumberField({
      id: 'shell-cg-x',
      label: text.fields.shellCgX,
      step: '1',
      min: '0',
      getValue: (d) => resolveShellCgX(d.fuselage),
      isDisabled: (d) => d.fuselage.autoShellCg,
      onInput: (d, v) => {
        d.fuselage.shellCgXMm = v;
      },
    }),
  );
  secFuselage.body.append(
    gridFuselage,
    createCheckboxField({
      id: 'auto-shell-cg',
      label: text.fields.autoShellCg,
      getValue: (d) => d.fuselage.autoShellCg,
      onChange: (d, checked) => {
        d.fuselage.autoShellCg = checked;
        if (checked) {
          d.fuselage.shellCgXMm = Math.max(0, d.fuselage.lengthMm) / 2;
        }
      },
    }),
  );

  if (onAutoDesign) {
    const autoCard = createEl('div', { className: 'auto-design-card' });
    const autoTitle = createEl('div', {
      className: 'auto-design-title',
      text: text.fields.autoDesignTitle,
    });
    const autoHint = createEl('p', {
      className: 'field-hint',
      text: text.fields.autoDesignHint,
    });
    const autoCheckId = 'auto-design-reposition';
    const autoCheckWrap = createEl('label', {
      className: 'checkbox-field',
      attrs: { for: autoCheckId },
    });
    const autoCheck = createEl('input', {
      attrs: { id: autoCheckId, name: autoCheckId, type: 'checkbox' },
    });
    autoCheck.checked = true;
    autoCheckWrap.append(
      autoCheck,
      createEl('span', { text: text.fields.autoDesignIncludeLayout }),
    );
    const autoBtn = createEl('button', {
      className: 'btn btn-primary btn-sm',
      text: text.fields.autoDesignBtn,
      attrs: { type: 'button' },
    });
    autoBtn.addEventListener('click', () => {
      onAutoDesign(autoCheck.checked);
    });
    autoCard.append(autoTitle, autoHint, autoCheckWrap, autoBtn);
    secFuselage.body.appendChild(autoCard);
  }

  // --- Nhóm 2: Cánh delta ---
  const secWing = createSection(text.sections.wing, true);
  const gridWing = createEl('div', { className: 'field-grid' });
  gridWing.append(
    createNumberField({
      id: 'wing-span',
      label: text.fields.wingSpan,
      step: '1',
      min: '1',
      getValue: (d) => d.wing.spanMm,
      onInput: (d, v) => {
        const prevAngle = sweepDegFromTipOffset(d.wing.tipOffsetMm, d.wing.spanMm);
        d.wing.spanMm = v;
        // Nếu người dùng chọn ưu tiên góc quét, giữ nguyên góc quét khi đổi sải cánh
        if (d.wing.sweepInputMode === 'angle') {
          d.wing.tipOffsetMm = tipOffsetFromSweepDeg(prevAngle, v);
        }
      },
    }),
    createNumberField({
      id: 'wing-root-chord',
      label: text.fields.rootChord,
      step: '1',
      min: '1',
      getValue: (d) => d.wing.rootChordMm,
      onInput: (d, v) => {
        d.wing.rootChordMm = v;
        if (d.wing.autoWingCg) {
          d.wing.wingCgXMm = resolveWingCgX(d.wing);
        }
      },
    }),
    createNumberField({
      id: 'wing-tip-chord',
      label: text.fields.tipChord,
      step: '1',
      min: '0',
      getValue: (d) => d.wing.tipChordMm,
      onInput: (d, v) => {
        d.wing.tipChordMm = v;
      },
    }),
    createSelectField<WingSweepInputMode>({
      id: 'wing-sweep-mode',
      label: text.fields.sweepModeLabel,
      items: [
        { value: 'offset', label: text.fields.sweepModeOffset },
        { value: 'angle', label: text.fields.sweepModeAngle },
      ],
      getValue: (d) => d.wing.sweepInputMode,
      onChange: (d, v) => {
        d.wing.sweepInputMode = v;
      },
    }),
    createNumberField({
      id: 'wing-tip-offset',
      label: text.fields.tipOffset,
      step: '1',
      getValue: (d) => d.wing.tipOffsetMm,
      onInput: (d, v) => {
        d.wing.tipOffsetMm = v;
        d.wing.sweepInputMode = 'offset';
      },
    }),
    createNumberField({
      id: 'wing-sweep-angle',
      label: text.fields.sweepAngle,
      step: 'any',
      decimals: 2,
      getValue: (d) => sweepDegFromTipOffset(d.wing.tipOffsetMm, d.wing.spanMm),
      onInput: (d, deg) => {
        d.wing.tipOffsetMm = tipOffsetFromSweepDeg(deg, d.wing.spanMm);
        d.wing.sweepInputMode = 'angle';
      },
    }),
    createNumberField({
      id: 'wing-x-root',
      label: text.fields.xWingRoot,
      step: '1',
      min: '0',
      getValue: (d) => d.wing.xWingRootMm,
      onInput: (d, v) => {
        d.wing.xWingRootMm = v;
        if (d.wing.autoWingCg) {
          d.wing.wingCgXMm = resolveWingCgX(d.wing);
        }
      },
    }),
    createNumberField({
      id: 'wing-thickness',
      label: text.fields.wingThickness,
      step: '0.5',
      min: '0.5',
      getValue: (d) => d.wing.thicknessMm,
      onInput: (d, v) => {
        d.wing.thicknessMm = v;
      },
    }),
    createNumberField({
      id: 'wing-mass',
      label: text.fields.wingMass,
      step: '0.5',
      min: '0',
      getValue: (d) => d.wing.massG,
      onInput: (d, v) => {
        d.wing.massG = v;
      },
    }),
    createNumberField({
      id: 'wing-cg-x',
      label: text.fields.wingCgX,
      step: '1',
      min: '0',
      getValue: (d) => resolveWingCgX(d.wing),
      isDisabled: (d) => d.wing.autoWingCg,
      onInput: (d, v) => {
        d.wing.wingCgXMm = v;
      },
    }),
  );
  secWing.body.append(
    gridWing,
    createCheckboxField({
      id: 'auto-wing-cg',
      label: text.fields.autoWingCg,
      getValue: (d) => d.wing.autoWingCg,
      onChange: (d, checked) => {
        d.wing.autoWingCg = checked;
        if (checked) {
          d.wing.wingCgXMm = resolveWingCgX(d.wing);
        }
      },
    }),
  );

  // --- Nhóm 3: Cánh đứng / Vây ---
  const secFin = createSection(text.sections.fin, true);
  const finModeField = createSelectField<FinMode>({
    id: 'fin-mode',
    label: text.fields.finMode,
    items: [
      { value: 'none', label: text.fields.finModes.none },
      { value: 'single', label: text.fields.finModes.single },
      { value: 'twin', label: text.fields.finModes.twin },
    ],
    getValue: (d) => d.fin.mode,
    onChange: (d, v) => {
      d.fin.mode = v;
      if (d.fin.autoPosition) {
        d.fin.xFinLeMm = resolveFinLeX(d.fin, d.wing);
      }
    },
  });

  const finDetailsWrap = createEl('div', { className: 'fin-details-wrap' });
  const gridFin = createEl('div', { className: 'field-grid' });
  gridFin.append(
    createNumberField({
      id: 'fin-height',
      label: text.fields.finHeight,
      step: '1',
      min: '0',
      getValue: (d) => d.fin.heightMm,
      onInput: (d, v) => {
        d.fin.heightMm = v;
      },
    }),
    createNumberField({
      id: 'fin-root-chord',
      label: text.fields.finRootChord,
      step: '1',
      min: '0',
      getValue: (d) => d.fin.rootChordMm,
      onInput: (d, v) => {
        d.fin.rootChordMm = v;
      },
    }),
    createNumberField({
      id: 'fin-tip-chord',
      label: text.fields.finTipChord,
      step: '1',
      min: '0',
      getValue: (d) => d.fin.tipChordMm,
      onInput: (d, v) => {
        d.fin.tipChordMm = v;
      },
    }),
    createNumberField({
      id: 'fin-mass',
      label: text.fields.finMass,
      step: '0.5',
      min: '0',
      getValue: (d) => d.fin.massG,
      onInput: (d, v) => {
        d.fin.massG = v;
      },
    }),
    createNumberField({
      id: 'fin-x-le',
      label: text.fields.xFinLe,
      step: '1',
      min: '0',
      getValue: (d) => resolveFinLeX(d.fin, d.wing),
      isDisabled: (d) => d.fin.autoPosition,
      onInput: (d, v) => {
        d.fin.xFinLeMm = v;
      },
    }),
  );
  finDetailsWrap.append(
    gridFin,
    createCheckboxField({
      id: 'auto-fin-pos',
      label: text.fields.autoFinPos,
      getValue: (d) => d.fin.autoPosition,
      onChange: (d, checked) => {
        d.fin.autoPosition = checked;
        if (checked) {
          d.fin.xFinLeMm = resolveFinLeX(d.fin, d.wing);
        }
      },
    }),
  );
  inputSyncers.push((d) => {
    finDetailsWrap.style.display = d.fin.mode === 'none' ? 'none' : 'block';
  });
  secFin.body.append(finModeField, finDetailsWrap);

  // --- Nhóm 4: Động lực & Khí động ---
  const secProp = createSection(text.sections.propulsion, true);
  const gridProp = createEl('div', { className: 'field-grid' });
  gridProp.append(
    createNumberField({
      id: 'prop-thrust',
      label: text.fields.thrust,
      step: '1',
      min: '0',
      getValue: (d) => d.propulsion.thrustValue,
      onInput: (d, v) => {
        d.propulsion.thrustValue = v;
      },
    }),
    createSelectField<ThrustUnit>({
      id: 'prop-thrust-unit',
      label: 'Đơn vị lực đẩy',
      items: [
        { value: 'g', label: text.fields.thrustUnitG },
        { value: 'N', label: text.fields.thrustUnitN },
      ],
      getValue: (d) => d.propulsion.thrustUnit,
      onChange: (d, unit) => {
        d.propulsion.thrustUnit = unit;
      },
    }),
    createNumberField({
      id: 'prop-diameter',
      label: text.fields.propDiameter,
      step: '1',
      min: '0',
      getValue: (d) => d.propulsion.propDiameterMm,
      onInput: (d, v) => {
        d.propulsion.propDiameterMm = v;
      },
    }),
    createNumberField({
      id: 'air-density',
      label: text.fields.airDensity,
      step: '0.005',
      min: '0.1',
      decimals: 3,
      getValue: (d) => d.propulsion.airDensityKgM3,
      onInput: (d, v) => {
        d.propulsion.airDensityKgM3 = v;
      },
    }),
    createNumberField({
      id: 'cl-max',
      label: text.fields.clMax,
      step: '0.05',
      min: '0.1',
      decimals: 2,
      hint: text.fields.clMaxHint,
      getValue: (d) => d.propulsion.clMax,
      onInput: (d, v) => {
        d.propulsion.clMax = v;
      },
    }),
  );
  secProp.body.appendChild(gridProp);

  // --- Nhóm 5: Mục tiêu cân bằng & Đối trọng ---
  const secBalance = createSection(text.sections.balance, true);
  const gridBalance = createEl('div', { className: 'field-grid' });
  gridBalance.append(
    createNumberField({
      id: 'cg-min-pct',
      label: text.fields.cgMinPercent,
      step: '0.5',
      getValue: (d) => d.balance.cgMinPercentMac,
      onInput: (d, v) => {
        d.balance.cgMinPercentMac = v;
      },
    }),
    createNumberField({
      id: 'cg-max-pct',
      label: text.fields.cgMaxPercent,
      step: '0.5',
      getValue: (d) => d.balance.cgMaxPercentMac,
      onInput: (d, v) => {
        d.balance.cgMaxPercentMac = v;
      },
    }),
    createNumberField({
      id: 'cg-target-pct',
      label: text.fields.cgTargetPercent,
      step: '0.5',
      getValue: (d) => d.balance.cgTargetPercentMac,
      onInput: (d, v) => {
        d.balance.cgTargetPercentMac = v;
      },
    }),
    createNumberField({
      id: 'fuselage-np-shift',
      label: text.fields.fuselageNpShift,
      step: '0.5',
      tooltip: text.tooltips.fuselageNpShift,
      getValue: (d) => d.balance.fuselageNpShiftPercentMac,
      onInput: (d, v) => {
        d.balance.fuselageNpShiftPercentMac = v;
      },
    }),
  );

  const ballastBox = createEl('div', { className: 'ballast-box' });
  const ballastGrid = createEl('div', { className: 'field-grid' });
  ballastGrid.append(
    createNumberField({
      id: 'ballast-mass',
      label: text.fields.ballastMass,
      step: 'any',
      min: '0',
      getValue: (d) => d.ballast.massG,
      isDisabled: (d) => !d.ballast.enabled,
      onInput: (d, v) => {
        d.ballast.massG = v;
      },
    }),
    createNumberField({
      id: 'ballast-x',
      label: text.fields.ballastX,
      step: 'any',
      min: '0',
      getValue: (d) => d.ballast.xMm,
      isDisabled: (d) => !d.ballast.enabled,
      onInput: (d, v) => {
        d.ballast.xMm = v;
      },
    }),
  );
  ballastBox.append(
    createCheckboxField({
      id: 'ballast-enabled',
      label: text.fields.ballastEnabled,
      getValue: (d) => d.ballast.enabled,
      onChange: (d, checked) => {
        d.ballast.enabled = checked;
      },
    }),
    ballastGrid,
  );

  secBalance.body.append(gridBalance, ballastBox);

  function sync(design: RocketDesign): void {
    for (const fn of inputSyncers) {
      fn(design);
    }
  }

  sync(initialDesign);
  return { element: root, sync };
}
