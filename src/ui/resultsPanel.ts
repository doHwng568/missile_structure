import type {
  FullCalculationResult,
  RocketDesign,
  StatusTone,
  ValidationIssue,
} from '../model/types.ts';
import { clearEl, createEl, createTooltipBadge } from './dom.ts';
import { formatNum, formatSigned } from './format.ts';
import type { LocaleStrings } from './i18n.ts';

export interface ResultsPanelController {
  element: HTMLElement;
  render: (design: RocketDesign, calc: FullCalculationResult, issues: ValidationIssue[]) => void;
}

function toneClass(tone: StatusTone): string {
  switch (tone) {
    case 'green':
      return 'tone-green';
    case 'yellow':
      return 'tone-yellow';
    case 'red':
      return 'tone-red';
    case 'muted':
      return 'tone-muted';
  }
}

/**
 * Tạo panel hiển thị cảnh báo, thước phân bố CG dọc thân và các thẻ kết quả khí động/cân bằng.
 */
export function createResultsPanel(text: LocaleStrings): ResultsPanelController {
  const root = createEl('div', { className: 'results-panel' });

  const validationCard = createEl('section', { className: 'card validation-card' });
  const rulerCard = createEl('section', { className: 'card ruler-card' });
  const metricsCard = createEl('section', { className: 'card metrics-card' });

  root.append(validationCard, rulerCard, metricsCard);

  function renderValidation(issues: ValidationIssue[], calc: FullCalculationResult): void {
    clearEl(validationCard);
    const header = createEl('div', { className: 'card-header' }, [
      createEl('h2', { className: 'card-title', text: text.sections.validation }),
    ]);
    validationCard.appendChild(header);

    const allAlerts: Array<{ severity: 'error' | 'warning'; message: string }> = issues.map(
      (i) => ({
        severity: i.severity,
        message: i.message,
      }),
    );

    if (calc.performance.fuselageLargeWarning) {
      allAlerts.push({
        severity: 'warning',
        message: text.validation.fuselageLargeWarn,
      });
    }
    if (calc.performance.propClearanceWarning) {
      allAlerts.push({
        severity: 'warning',
        message: text.validation.propClearanceWarn,
      });
    }

    if (allAlerts.length === 0) {
      validationCard.appendChild(
        createEl('div', {
          className: 'status-ok-banner',
          text: text.validation.allValid,
        }),
      );
      return;
    }

    const list = createEl('ul', { className: 'alert-list' });
    for (const alert of allAlerts) {
      const badge = createEl('span', {
        className: `badge ${alert.severity === 'error' ? 'tone-red' : 'tone-yellow'}`,
        text:
          alert.severity === 'error' ? text.validation.errorBadge : text.validation.warningBadge,
      });
      const li = createEl(
        'li',
        { className: `alert-item ${alert.severity === 'error' ? 'is-error' : 'is-warning'}` },
        [badge, createEl('span', { text: alert.message })],
      );
      list.appendChild(li);
    }
    validationCard.appendChild(list);
  }

  function renderRuler(design: RocketDesign, calc: FullCalculationResult): void {
    clearEl(rulerCard);
    const L = Math.max(1, design.fuselage.lengthMm);
    const toPct = (x: number): number => Math.max(0, Math.min(100, (x / L) * 100));

    const header = createEl('div', { className: 'card-header' }, [
      createEl('h2', { className: 'card-title', text: text.results.rulerTitle }),
      createEl('span', {
        className: 'card-subtitle',
        text: `${text.results.rulerNose} — ${text.results.rulerTail} (${formatNum(L, 0)} mm)`,
      }),
    ]);

    const track = createEl('div', { className: 'ruler-track' });

    // Vùng phần mũi
    const noseBar = createEl('div', {
      className: 'ruler-nose',
      attrs: { title: `Mũi: 0 – ${formatNum(design.fuselage.noseLengthMm, 0)} mm` },
    });
    noseBar.style.width = `${toPct(design.fuselage.noseLengthMm)}%`;

    // Vùng dây cung gốc cánh
    const wingBar = createEl('div', {
      className: 'ruler-wing',
      attrs: {
        title: `Gốc cánh: ${formatNum(design.wing.xWingRootMm, 0)} – ${formatNum(
          design.wing.xWingRootMm + design.wing.rootChordMm,
          0,
        )} mm`,
      },
    });
    const wingStart = toPct(design.wing.xWingRootMm);
    const wingEnd = toPct(design.wing.xWingRootMm + design.wing.rootChordMm);
    wingBar.style.left = `${wingStart}%`;
    wingBar.style.width = `${Math.max(0, wingEnd - wingStart)}%`;

    // Vùng MAC
    const macBar = createEl('div', {
      className: 'ruler-mac',
      attrs: {
        title: `MAC: ${formatNum(calc.wing.xMacLeMm, 1)} – ${formatNum(
          calc.wing.xMacLeMm + calc.wing.macMm,
          1,
        )} mm`,
      },
    });
    const macStart = toPct(calc.wing.xMacLeMm);
    const macEnd = toPct(calc.wing.xMacLeMm + calc.wing.macMm);
    macBar.style.left = `${macStart}%`;
    macBar.style.width = `${Math.max(0, macEnd - macStart)}%`;

    // Vùng CG khuyến nghị (xanh lá)
    const cgZone = createEl('div', {
      className: 'ruler-cg-zone',
      attrs: {
        title: `Vùng CG khuyến nghị: ${formatNum(
          calc.stability.recommendedCgMinXMm,
          1,
        )} – ${formatNum(calc.stability.recommendedCgMaxXMm, 1)} mm`,
      },
    });
    const zoneStart = toPct(calc.stability.recommendedCgMinXMm);
    const zoneEnd = toPct(calc.stability.recommendedCgMaxXMm);
    cgZone.style.left = `${zoneStart}%`;
    cgZone.style.width = `${Math.max(0.5, zoneEnd - zoneStart)}%`;

    // Vạch CG mục tiêu
    const targetPin = createEl('div', {
      className: 'ruler-marker marker-target',
      attrs: { title: `CG mục tiêu: ${formatNum(calc.stability.targetCgXMm, 1)} mm` },
    });
    targetPin.style.left = `${toPct(calc.stability.targetCgXMm)}%`;

    // Vạch NP (xanh dương)
    const npPin = createEl('div', {
      className: 'ruler-marker marker-np',
      attrs: { title: `NP: ${formatNum(calc.stability.npXMm, 1)} mm` },
    });
    npPin.style.left = `${toPct(calc.stability.npXMm)}%`;

    track.append(noseBar, wingBar, macBar, cgZone, targetPin, npPin);

    // Chấm CG hiện tại
    if (calc.massCg.isValid) {
      const cgPin = createEl('div', {
        className: `ruler-marker marker-cg ${toneClass(calc.stability.tone)}`,
        attrs: { title: `CG hiện tại: ${formatNum(calc.massCg.cgXMm, 1)} mm` },
      });
      cgPin.style.left = `${toPct(calc.massCg.cgXMm)}%`;
      track.appendChild(cgPin);
    }

    const legend = createEl('div', { className: 'ruler-legend' }, [
      createEl('span', { className: 'legend-item' }, [
        createEl('i', { className: 'swatch swatch-wing' }),
        createEl('span', { text: 'Gốc cánh' }),
      ]),
      createEl('span', { className: 'legend-item' }, [
        createEl('i', { className: 'swatch swatch-mac' }),
        createEl('span', { text: 'MAC' }),
      ]),
      createEl('span', { className: 'legend-item' }, [
        createEl('i', { className: 'swatch swatch-zone' }),
        createEl('span', {
          text: `Vùng CG (${design.balance.cgMinPercentMac}–${design.balance.cgMaxPercentMac}%)`,
        }),
      ]),
      createEl('span', { className: 'legend-item' }, [
        createEl('i', { className: 'swatch swatch-np' }),
        createEl('span', { text: `NP (${formatNum(calc.stability.npXMm, 1)} mm)` }),
      ]),
      createEl('span', { className: 'legend-item' }, [
        createEl('i', { className: `swatch swatch-cg ${toneClass(calc.stability.tone)}` }),
        createEl('span', {
          text: calc.massCg.isValid ? `CG (${formatNum(calc.massCg.cgXMm, 1)} mm)` : 'CG (—)',
        }),
      ]),
    ]);

    rulerCard.append(header, track, legend);
  }

  function createMetricBox(options: {
    label: string;
    value: string;
    subtext?: string;
    tooltip?: string;
    badgeText?: string;
    tone?: StatusTone;
    isEstimate?: boolean;
  }): HTMLElement {
    const box = createEl('div', {
      className: `metric-box ${options.tone ? toneClass(options.tone) : ''}`,
    });

    const top = createEl('div', { className: 'metric-top' });
    const titleSpan = createEl('span', { className: 'metric-label', text: options.label });
    top.appendChild(titleSpan);
    if (options.isEstimate) {
      top.appendChild(
        createEl('span', { className: 'estimate-tag', text: text.results.estimatedNote }),
      );
    }
    if (options.tooltip) {
      top.appendChild(createTooltipBadge(options.tooltip, options.label));
    }

    const valEl = createEl('div', { className: 'metric-value', text: options.value });
    box.append(top, valEl);

    if (options.badgeText) {
      box.appendChild(
        createEl('div', {
          className: `metric-badge ${options.tone ? toneClass(options.tone) : 'tone-muted'}`,
          text: options.badgeText,
        }),
      );
    }
    if (options.subtext) {
      box.appendChild(createEl('div', { className: 'metric-sub', text: options.subtext }));
    }

    return box;
  }

  function renderMetrics(design: RocketDesign, calc: FullCalculationResult): void {
    clearEl(metricsCard);
    const header = createEl('div', { className: 'card-header' }, [
      createEl('h2', { className: 'card-title', text: text.sections.results }),
    ]);

    const grid = createEl('div', { className: 'metrics-grid' });

    const { wing, massCg, stability, performance } = calc;

    grid.append(
      createMetricBox({
        label: text.results.totalMass,
        value: `${formatNum(massCg.totalMassG, 1)} g`,
        subtext: `${formatNum(massCg.totalMassG / 1000, 3)} kg`,
      }),
      createMetricBox({
        label: text.results.cgFromNose,
        value: massCg.isValid ? `${formatNum(massCg.cgXMm, 1)} mm` : '—',
        subtext: `Mục tiêu: ${formatNum(stability.targetCgXMm, 1)} mm`,
      }),
      createMetricBox({
        label: text.results.cgPercentMac,
        value: stability.cgPercentMac !== null ? `${formatNum(stability.cgPercentMac, 1)} %` : '—',
        tooltip: text.tooltips.cgPercentMac,
        badgeText:
          stability.cgPercentMac !== null
            ? stability.inRecommendedRange
              ? text.results.inRangeBadge
              : text.results.outOfRangeBadge
            : undefined,
        tone:
          stability.cgPercentMac === null
            ? 'muted'
            : stability.inRecommendedRange
              ? 'green'
              : 'yellow',
        subtext: `Vùng: ${design.balance.cgMinPercentMac}–${design.balance.cgMaxPercentMac}% MAC`,
      }),
      createMetricBox({
        label: text.results.staticMargin,
        value:
          stability.staticMargin !== null
            ? `${formatSigned(stability.staticMarginPercent, 1)} % (${formatSigned(
                stability.staticMargin,
                2,
              )})`
            : '—',
        tooltip: text.tooltips.staticMargin,
        badgeText: text.results.stabilityLabels[stability.rating],
        tone: stability.tone,
        isEstimate: true,
        subtext: `NP = ${formatNum(stability.npPercentMac, 1)}% (${formatNum(
          stability.npXMm,
          1,
        )} mm)`,
      }),
      createMetricBox({
        label: text.results.wingLoading,
        value:
          performance.wingLoadingGPerDm2 !== null
            ? `${formatNum(performance.wingLoadingGPerDm2, 1)} g/dm²`
            : '—',
        tooltip: text.tooltips.wingLoading,
        badgeText: text.results.wingLoadingLabels[performance.wingLoadingLevel],
        tone: performance.wingLoadingTone,
        subtext: `S = ${formatNum(wing.areaDm2, 2)} dm²`,
      }),
      createMetricBox({
        label: text.results.thrustToWeight,
        value: performance.thrustToWeight !== null ? formatNum(performance.thrustToWeight, 2) : '—',
        tooltip: text.tooltips.thrustToWeight,
        badgeText: text.results.thrustToWeightLabels[performance.thrustToWeightLevel],
        tone: performance.thrustToWeightTone,
        subtext: `T = ${formatNum(performance.thrustG, 0)} g`,
      }),
      createMetricBox({
        label: text.results.stallSpeed,
        value:
          performance.stallSpeedMs !== null ? `${formatNum(performance.stallSpeedMs, 1)} m/s` : '—',
        tooltip: text.tooltips.stallSpeed,
        isEstimate: true,
        subtext:
          performance.stallSpeedMs !== null
            ? `≈ ${formatNum(performance.stallSpeedMs * 3.6, 0)} km/h (CLmax=${formatNum(
                design.propulsion.clMax,
                2,
              )})`
            : undefined,
      }),
      createMetricBox({
        label: text.results.wingArea,
        value: `${formatNum(wing.areaDm2, 2)} dm²`,
        subtext: `${formatNum(wing.areaMm2, 0)} mm² • AR = ${formatNum(wing.aspectRatio, 2)}`,
        tooltip: text.tooltips.aspectRatio,
      }),
      createMetricBox({
        label: text.results.mac,
        value: `${formatNum(wing.macMm, 2)} mm`,
        tooltip: text.tooltips.mac,
        subtext: `y_MAC = ${formatNum(wing.yMacMm, 1)} mm • x_MAC_LE = ${formatNum(
          wing.xMacLeMm,
          1,
        )} mm`,
      }),
      createMetricBox({
        label: text.results.fuselageIndex,
        value:
          performance.fuselageToWingRatio !== null
            ? formatNum(performance.fuselageToWingRatio, 2)
            : '—',
        tooltip: text.tooltips.fuselageIndex,
        tone: performance.fuselageLargeWarning ? 'yellow' : 'green',
        subtext: `L·D = ${formatNum(performance.fuselageSideAreaMm2 / 100, 1)} cm²`,
      }),
    );

    metricsCard.append(header, grid);
  }

  function render(
    design: RocketDesign,
    calc: FullCalculationResult,
    issues: ValidationIssue[],
  ): void {
    renderValidation(issues, calc);
    renderRuler(design, calc);
    renderMetrics(design, calc);
  }

  return { element: root, render };
}
