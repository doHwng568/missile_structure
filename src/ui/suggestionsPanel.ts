import type {
  BallastSuggestion,
  CombinedBalancePlan,
  FullCalculationResult,
  MoveComponentSuggestion,
  RocketDesign,
} from '../model/types.ts';
import { clearEl, createEl } from './dom.ts';
import { formatNum } from './format.ts';
import type { LocaleStrings } from './i18n.ts';

export interface SuggestionsPanelController {
  element: HTMLElement;
  render: (design: RocketDesign, calc: FullCalculationResult, canUndo: boolean) => void;
}

/**
 * Hiển thị bảng gợi ý dời từng linh kiện (kèm giới hạn thân an toàn),
 * phương án phối hợp nhiều linh kiện trong thân và tính toán đối trọng.
 */
export function createSuggestionsPanel(
  initialBallastXMm: number,
  text: LocaleStrings,
  handlers: {
    onApplyMove: (suggestion: MoveComponentSuggestion, clampToSafeBounds: boolean) => void;
    onApplyCombinedPlan: (plan: CombinedBalancePlan, includeBallast: boolean) => void;
    onApplyBallast: (ballast: BallastSuggestion) => void;
    onBallastXChange: (xMm: number) => void;
    onUndo: () => void;
  },
): SuggestionsPanelController {
  const section = createEl('section', { className: 'card suggestions-card' });

  const header = createEl('div', { className: 'card-header card-header-actions' });
  const titleEl = createEl('h2', { className: 'card-title', text: text.sections.suggestions });
  const rightHeader = createEl('div', { className: 'btn-group' });
  const targetBadge = createEl('span', { className: 'badge tone-muted' });
  const undoBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: text.toolbar.undo,
    attrs: { type: 'button' },
  });
  undoBtn.addEventListener('click', handlers.onUndo);
  rightHeader.append(targetBadge, undoBtn);
  header.append(titleEl, rightHeader);

  const movesContainer = createEl('div', { className: 'suggestions-moves' });
  const combinedContainer = createEl('div', { className: 'combined-plan-box' });

  // Khối đối trọng có ô nhập ổn định không bị dựng lại khi đang gõ
  const ballastBox = createEl('div', { className: 'ballast-suggestion-box' });
  const ballastTitle = createEl('h3', {
    className: 'subsection-title',
    text: text.suggestions.ballastTitle,
  });
  const ballastControls = createEl('div', { className: 'ballast-controls' });
  const ballastXLabel = createEl('label', {
    className: 'field-label',
    text: text.suggestions.ballastXLabel,
    attrs: { for: 'suggestion-ballast-x' },
  });
  const ballastXInput = createEl('input', {
    className: 'input input-sm input-num',
    attrs: {
      id: 'suggestion-ballast-x',
      name: 'suggestion-ballast-x',
      type: 'number',
      step: 'any',
      min: '0',
    },
  });
  ballastXInput.value = String(initialBallastXMm);
  ballastXInput.addEventListener('input', () => {
    const val = Number(ballastXInput.value);
    handlers.onBallastXChange(Number.isFinite(val) ? val : 0);
  });

  const ballastResultRow = createEl('div', { className: 'ballast-result-row' });
  const ballastText = createEl('span', { className: 'ballast-summary-text' });
  const ballastApplyBtn = createEl('button', {
    className: 'btn btn-primary btn-sm',
    text: text.suggestions.ballastApplyBtn,
    attrs: { type: 'button' },
  });

  let latestBallast: BallastSuggestion | null = null;
  ballastApplyBtn.addEventListener('click', () => {
    if (latestBallast) {
      handlers.onApplyBallast(latestBallast);
    }
  });

  ballastControls.append(ballastXLabel, ballastXInput);
  ballastResultRow.append(ballastText, ballastApplyBtn);
  ballastBox.append(ballastTitle, ballastControls, ballastResultRow);

  section.append(header, movesContainer, combinedContainer, ballastBox);

  function formatMoveDescription(move: MoveComponentSuggestion): string {
    const absDelta = Math.abs(move.deltaXMm);
    if (move.direction === 'aligned') {
      return text.suggestions.dirAligned;
    }
    const dirLabel =
      move.direction === 'forward' ? text.suggestions.dirForward : text.suggestions.dirAft;
    return `${formatNum(absDelta, 1)} mm ${dirLabel}`;
  }

  function renderMoves(calc: FullCalculationResult): void {
    clearEl(movesContainer);
    const moves = calc.suggestions.componentMoves;
    if (moves.length === 0) {
      movesContainer.appendChild(
        createEl('p', { className: 'empty-hint', text: text.suggestions.noMovableComponents }),
      );
      return;
    }

    const tableWrap = createEl('div', { className: 'table-wrap' });
    const table = createEl('table', { className: 'data-table' });
    table.appendChild(
      createEl('thead', undefined, [
        createEl('tr', undefined, [
          createEl('th', { text: text.suggestions.colComponent }),
          createEl('th', { text: text.suggestions.colCurrentX }),
          createEl('th', { text: text.suggestions.colMoveDelta }),
          createEl('th', { text: text.suggestions.colNewX }),
          createEl('th', { text: text.suggestions.colFit }),
          createEl('th', { text: text.suggestions.colApply }),
        ]),
      ]),
    );

    const tbody = createEl('tbody');
    for (const move of moves) {
      const tr = createEl('tr');

      const fitCell = createEl('td');
      const isOk = move.fitsInFuselage && move.fitsSafeBounds;
      fitCell.appendChild(
        createEl('span', {
          className: `badge ${isOk ? 'tone-green' : 'tone-red'}`,
          text: isOk ? text.suggestions.fitOk : text.suggestions.fitOutOfBounds,
        }),
      );
      if (!isOk) {
        fitCell.appendChild(
          createEl('div', {
            className: 'mini-warn',
            text: `${text.suggestions.fitSafeBoundsNote}: ${formatNum(move.safeMinXMm, 0)}–${formatNum(
              move.safeMaxXMm,
              0,
            )} mm`,
          }),
        );
      } else if (move.narrowNoseWarning) {
        fitCell.appendChild(
          createEl('div', {
            className: 'mini-warn',
            text: text.suggestions.narrowNoseTag,
          }),
        );
      }

      const newXCell = createEl('td');
      if (isOk || move.direction === 'aligned') {
        newXCell.textContent = `${formatNum(move.suggestedXMm, 1)} mm`;
      } else {
        newXCell.append(
          createEl('div', {
            className: 'out-of-bounds-val',
            text: `Cần ${formatNum(move.suggestedXMm, 1)} mm`,
          }),
          createEl('div', {
            className: 'clamped-val',
            text: `Tối đa trong thân: ${formatNum(move.clampedXMm, 1)} mm`,
          }),
        );
      }

      const applyBtn = createEl('button', {
        className: `btn ${isOk ? 'btn-primary' : 'btn-secondary'} btn-xs`,
        text: isOk
          ? text.suggestions.applyBtn
          : `${text.suggestions.applyClampedBtn} (${formatNum(move.clampedXMm, 0)})`,
        attrs: { type: 'button' },
      });
      const alreadyAtClamped = !isOk && Math.abs(move.currentXMm - move.clampedXMm) <= 0.1;
      applyBtn.disabled = move.direction === 'aligned' || alreadyAtClamped;
      applyBtn.addEventListener('click', () => {
        handlers.onApplyMove(move, !isOk);
      });

      tr.append(
        createEl('td', { text: `${move.componentName} (${formatNum(move.massG, 0)} g)` }),
        createEl('td', { text: `${formatNum(move.currentXMm, 1)} mm` }),
        createEl('td', {
          className:
            move.direction === 'forward'
              ? 'move-forward'
              : move.direction === 'aft'
                ? 'move-aft'
                : '',
          text: formatMoveDescription(move),
        }),
        newXCell,
        fitCell,
        createEl('td', { className: 'cell-center' }, [applyBtn]),
      );
      tbody.appendChild(tr);
    }

    table.appendChild(tbody);
    tableWrap.appendChild(table);
    movesContainer.appendChild(tableWrap);
  }

  function renderCombinedPlan(calc: FullCalculationResult): void {
    clearEl(combinedContainer);
    const plan = calc.suggestions.combinedPlan;
    const moves = calc.suggestions.componentMoves;
    if (moves.length === 0) {
      return;
    }

    combinedContainer.appendChild(
      createEl('h3', { className: 'subsection-title', text: text.suggestions.combinedTitle }),
    );

    if (calc.suggestions.cgDeltaMm !== null && Math.abs(calc.suggestions.cgDeltaMm) <= 0.1) {
      combinedContainer.appendChild(
        createEl('div', {
          className: 'status-ok-banner',
          text: text.suggestions.combinedNoMoveNeeded,
        }),
      );
      return;
    }

    if (plan.steps.length === 0) {
      combinedContainer.appendChild(
        createEl('p', {
          className: 'empty-hint tone-yellow-text',
          text: text.suggestions.combinedCannotImprove,
        }),
      );
      return;
    }

    const list = createEl('ul', { className: 'combined-steps-list' });
    for (const step of plan.steps) {
      const dir = step.deltaXMm < 0 ? text.suggestions.dirForward : text.suggestions.dirAft;
      list.appendChild(
        createEl('li', {
          text: `${step.componentName} (${formatNum(step.massG, 0)} g): ${formatNum(
            step.fromXMm,
            1,
          )} mm → ${formatNum(step.toXMm, 1)} mm (dời ${formatNum(Math.abs(step.deltaXMm), 1)} mm ${dir})`,
        }),
      );
    }
    combinedContainer.appendChild(list);

    const footer = createEl('div', { className: 'ballast-result-row' });
    const summarySpan = createEl('span', { className: 'ballast-summary-text' });

    if (plan.reachesTargetWithoutBallast) {
      summarySpan.textContent = text.suggestions.combinedReachOk;
      summarySpan.className = 'ballast-summary-text tone-green-text';
      const applyPlanBtn = createEl('button', {
        className: 'btn btn-primary btn-sm',
        text: text.suggestions.combinedApplyBtn,
        attrs: { type: 'button' },
      });
      applyPlanBtn.addEventListener('click', () => {
        handlers.onApplyCombinedPlan(plan, false);
      });
      footer.append(summarySpan, applyPlanBtn);
    } else {
      const pctText =
        plan.achievedCgPercentMac !== null
          ? `${formatNum(plan.achievedCgPercentMac, 1)}% MAC (${formatNum(plan.achievedCgXMm, 1)} mm)`
          : `${formatNum(plan.achievedCgXMm, 1)} mm`;
      const bal = plan.remainingBallast;
      if (bal && bal.feasible && bal.requiredMassG !== null) {
        summarySpan.textContent = `${text.suggestions.combinedPartialPrefix} ${pctText} • Còn thiếu ${formatNum(
          bal.requiredMassG,
          1,
        )} g đối trọng tại x=${formatNum(bal.targetXMm, 0)} mm`;
        summarySpan.className = 'ballast-summary-text tone-yellow-text';

        const btnGroup = createEl('div', { className: 'btn-group' });
        const applyMovesOnlyBtn = createEl('button', {
          className: 'btn btn-secondary btn-sm',
          text: text.suggestions.combinedApplyBtn,
          attrs: { type: 'button' },
        });
        applyMovesOnlyBtn.addEventListener('click', () => {
          handlers.onApplyCombinedPlan(plan, false);
        });
        const applyWithBallastBtn = createEl('button', {
          className: 'btn btn-primary btn-sm',
          text: text.suggestions.combinedApplyWithBallastBtn,
          attrs: { type: 'button' },
        });
        applyWithBallastBtn.addEventListener('click', () => {
          handlers.onApplyCombinedPlan(plan, true);
        });
        btnGroup.append(applyMovesOnlyBtn, applyWithBallastBtn);
        footer.append(summarySpan, btnGroup);
      } else {
        summarySpan.textContent = `${text.suggestions.combinedPartialPrefix} ${pctText}`;
        const applyMovesOnlyBtn = createEl('button', {
          className: 'btn btn-primary btn-sm',
          text: text.suggestions.combinedApplyBtn,
          attrs: { type: 'button' },
        });
        applyMovesOnlyBtn.addEventListener('click', () => {
          handlers.onApplyCombinedPlan(plan, false);
        });
        footer.append(summarySpan, applyMovesOnlyBtn);
      }
    }

    combinedContainer.appendChild(footer);
  }

  function renderBallast(ballast: BallastSuggestion): void {
    latestBallast = ballast;
    if (document.activeElement !== ballastXInput) {
      ballastXInput.value = String(ballast.targetXMm);
    }

    if (ballast.reasonCode === 'already_balanced') {
      ballastText.textContent = text.suggestions.ballastAlreadyBalanced;
      ballastText.className = 'ballast-summary-text tone-green-text';
      ballastApplyBtn.disabled = true;
      return;
    }

    if (ballast.feasible && ballast.requiredMassG !== null) {
      ballastText.textContent = `${text.suggestions.ballastNeedPrefix} ${formatNum(
        ballast.requiredMassG,
        1,
      )} g tại x = ${formatNum(ballast.targetXMm, 0)} mm`;
      ballastText.className = 'ballast-summary-text';
      ballastApplyBtn.disabled = ballast.requiredMassG <= 0;
      return;
    }

    ballastApplyBtn.disabled = true;
    ballastText.className = 'ballast-summary-text tone-yellow-text';
    switch (ballast.reasonCode) {
      case 'need_nose_ballast':
        ballastText.textContent = text.suggestions.ballastNeedNose;
        break;
      case 'need_tail_ballast':
        ballastText.textContent = text.suggestions.ballastNeedTail;
        break;
      case 'invalid_target_at_cg':
        ballastText.textContent = text.suggestions.ballastAtCgInvalid;
        break;
      default:
        ballastText.textContent = text.suggestions.ballastInvalidMass;
    }
  }

  function render(design: RocketDesign, calc: FullCalculationResult, canUndo: boolean): void {
    targetBadge.textContent = `${text.suggestions.targetHeader} ${formatNum(
      design.balance.cgTargetPercentMac,
      1,
    )}% MAC (${formatNum(calc.stability.targetCgXMm, 1)} mm)`;
    undoBtn.disabled = !canUndo;

    renderMoves(calc);
    renderCombinedPlan(calc);
    renderBallast(calc.suggestions.ballast);
  }

  return { element: section, render };
}
