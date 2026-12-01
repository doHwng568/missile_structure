import './styles/main.css';
import {
  applyBallastSuggestion,
  applyCombinedBalancePlan,
  applyComponentMoveSuggestion,
  calculateRocketDesign,
  generateAutoSizedDesign,
} from './calc/index.ts';
import { DEFAULTS } from './config.ts';
import {
  cloneDesign,
  createDefaultComponents,
  createSampleRocketDesign,
} from './model/defaults.ts';
import type { RocketDesign, ThemeMode } from './model/types.ts';
import { validateDesign } from './model/validate.ts';
import {
  exportDesignToJson,
  loadDraftDesign,
  loadTheme,
  parseImportedDesignJson,
  saveDraftDesign,
  saveTheme,
} from './storage/projectStorage.ts';
import { createComponentsTable } from './ui/componentsTable.ts';
import { createEl } from './ui/dom.ts';
import { createDrawingView } from './ui/drawingView.ts';
import { createFormPanel } from './ui/formPanel.ts';
import { VI_TEXT } from './ui/i18n.ts';
import { createResultsPanel } from './ui/resultsPanel.ts';
import { createSuggestionsPanel } from './ui/suggestionsPanel.ts';
import { createView3DPanel } from './ui/view3dPanel.ts';

type ActiveTab = 'phase1' | 'phase2' | 'phase3';

function bootstrap(): void {
  const mount = document.getElementById('app');
  if (!mount) {
    throw new Error('Không tìm thấy phần tử gốc #app.');
  }

  const text = VI_TEXT;
  let design: RocketDesign = loadDraftDesign();
  let undoSnapshot: RocketDesign | null = null;
  let ballastTargetXMm: number = DEFAULTS.BALLAST_DEFAULT_X_MM;
  let theme: ThemeMode = loadTheme();
  let activeTab: ActiveTab = 'phase1';
  let debounceTimer: number | undefined;

  document.documentElement.setAttribute('data-theme', theme);

  // --- Header & Toolbar ---
  const shell = createEl('div', { className: 'app-shell' });
  const header = createEl('header', { className: 'app-header' });

  const sampleBadge = createEl('span', {
    className: 'badge tone-green',
    text: text.app.sampleBadge,
  });

  const brandTitleRow = createEl('div', { className: 'brand-title-row' }, [
    createEl('h1', { className: 'app-title', text: text.app.title }),
    sampleBadge,
  ]);
  const brandWrap = createEl('div', { className: 'brand-wrap' }, [
    brandTitleRow,
    createEl('p', { className: 'app-subtitle', text: text.app.subtitle }),
  ]);

  const phase1TabBtn = createEl('button', {
    className: 'phase-pill is-active',
    text: text.app.phases.phase1,
    attrs: { type: 'button', role: 'tab', 'aria-selected': 'true' },
  });
  const phase2TabBtn = createEl('button', {
    className: 'phase-pill',
    text: text.app.phases.phase2,
    attrs: { type: 'button', role: 'tab', 'aria-selected': 'false' },
  });
  const phase3TabBtn = createEl('button', {
    className: 'phase-pill',
    text: text.app.phases.phase3,
    attrs: { type: 'button', role: 'tab', 'aria-selected': 'false' },
  });

  const phaseTabs = createEl(
    'nav',
    {
      className: 'phase-tabs',
      attrs: { role: 'tablist', 'aria-label': 'Các giai đoạn công cụ' },
    },
    [phase1TabBtn, phase2TabBtn, phase3TabBtn],
  );

  const headerTop = createEl('div', { className: 'header-top' }, [brandWrap, phaseTabs]);

  const projectNameInput = createEl('input', {
    className: 'input input-sm',
    attrs: { id: 'project-name-input', name: 'project-name-input', type: 'text' },
  });
  projectNameInput.value = design.name;
  projectNameInput.addEventListener('input', () => {
    design.name = projectNameInput.value;
    design.isSamplePreset = false;
    scheduleRecompute();
  });

  const projectNameGroup = createEl('div', { className: 'project-name-group' }, [
    createEl('label', {
      text: text.toolbar.projectNameLabel,
      attrs: { for: 'project-name-input' },
    }),
    projectNameInput,
  ]);

  const statusToast = createEl('span', {
    className: 'status-toast',
    text: text.toolbar.draftSaved,
    attrs: { role: 'status', 'aria-live': 'polite' },
  });

  const sampleBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: text.toolbar.loadSamplePreset,
    attrs: { type: 'button' },
  });
  const undoHeaderBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: text.toolbar.undo,
    attrs: { type: 'button' },
  });
  const exportBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: text.toolbar.exportJson,
    attrs: { type: 'button' },
  });
  const importBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: text.toolbar.importJson,
    attrs: { type: 'button' },
  });
  const importInput = createEl('input', {
    attrs: {
      id: 'import-json-file',
      name: 'import-json-file',
      type: 'file',
      accept: '.json,application/json',
      hidden: '',
    },
  });
  const themeBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: theme === 'dark' ? text.toolbar.themeLight : text.toolbar.themeDark,
    attrs: { type: 'button' },
  });

  const toolbarActions = createEl('div', { className: 'toolbar-actions' }, [
    statusToast,
    sampleBtn,
    undoHeaderBtn,
    exportBtn,
    importBtn,
    importInput,
    themeBtn,
  ]);

  const toolbarRow = createEl('div', { className: 'toolbar-row' }, [
    projectNameGroup,
    toolbarActions,
  ]);
  header.append(headerTop, toolbarRow);

  // --- Banners ---
  const coordBanner = createEl('div', { className: 'coord-banner' }, [
    createEl('strong', { text: `${text.app.coordConventionTitle} ` }),
    createEl('span', { text: text.app.coordConventionText }),
  ]);
  const safetyBanner = createEl('div', {
    className: 'safety-banner',
    text: text.app.safetyDisclaimer,
  });
  const noticeStrip = createEl('div', { className: 'notice-strip' }, [coordBanner, safetyBanner]);

  // --- Panels ---
  const formPanel = createFormPanel(
    design,
    text,
    (mutator) => {
      mutator(design);
      design.isSamplePreset = false;
      scheduleRecompute();
    },
    (repositionComponents) => {
      pushUndoSnapshot();
      design = generateAutoSizedDesign(design, { repositionComponents });
      commitImmediate(
        `Đã tự đề xuất thông số theo thân L=${design.fuselage.lengthMm} mm, D=${design.fuselage.diameterMm} mm.`,
      );
    },
  );

  const resultsPanel = createResultsPanel(text);

  const componentsTable = createComponentsTable(design, text, {
    onChange: (mutator) => {
      mutator(design);
      design.isSamplePreset = false;
      scheduleRecompute();
    },
    onAddRow: () => {
      pushUndoSnapshot();
      design.components.push({
        id: `comp-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name: text.componentsTable.newItemDefaultName,
        massG: 10,
        xMm: Math.round(design.fuselage.lengthMm * 0.5),
        movable: true,
        lengthMm: 30,
        widthMm: 20,
        heightMm: 15,
      });
      design.isSamplePreset = false;
      commitImmediate();
    },
    onDeleteRow: (id) => {
      pushUndoSnapshot();
      design.components = design.components.filter((c) => c.id !== id);
      design.isSamplePreset = false;
      commitImmediate();
    },
    onResetDefaultRows: () => {
      pushUndoSnapshot();
      design.components = createDefaultComponents();
      design.isSamplePreset = false;
      commitImmediate();
    },
  });

  const suggestionsPanel = createSuggestionsPanel(ballastTargetXMm, text, {
    onApplyMove: (suggestion, clampToSafeBounds) => {
      pushUndoSnapshot();
      design = applyComponentMoveSuggestion(design, suggestion, clampToSafeBounds);
      design.isSamplePreset = false;
      commitImmediate(
        clampToSafeBounds
          ? 'Đã đặt linh kiện sát giới hạn hợp lệ trong thân.'
          : 'Đã áp dụng vị trí mới cho linh kiện.',
      );
    },
    onApplyCombinedPlan: (plan, includeBallast) => {
      pushUndoSnapshot();
      design = applyCombinedBalancePlan(design, plan, includeBallast);
      design.isSamplePreset = false;
      commitImmediate(
        includeBallast
          ? 'Đã áp dụng phương án phối hợp linh kiện và đối trọng.'
          : 'Đã áp dụng phương án phối hợp dời linh kiện trong thân.',
      );
    },
    onApplyBallast: (ballast) => {
      pushUndoSnapshot();
      design = applyBallastSuggestion(design, ballast);
      design.isSamplePreset = false;
      commitImmediate('Đã áp dụng đối trọng vào phương án.');
    },
    onBallastXChange: (xMm) => {
      ballastTargetXMm = Math.max(0, xMm);
      scheduleRecompute();
    },
    onUndo: () => {
      performUndo();
    },
  });

  const leftCol = createEl('aside', { className: 'left-col' }, [formPanel.element]);
  const phase1MainWrap = createEl('div', { className: 'tab-pane' }, [
    resultsPanel.element,
    componentsTable.element,
    suggestionsPanel.element,
  ]);
  const drawingView = createDrawingView(text, (msg, isError) => {
    setToast(msg, Boolean(isError));
  });
  const phase2MainWrap = createEl('div', { className: 'tab-pane' }, [drawingView.element]);
  phase2MainWrap.style.display = 'none';

  const view3dPanel = createView3DPanel(text, (msg, isError) => {
    setToast(msg, Boolean(isError));
  });
  const phase3MainWrap = createEl('div', { className: 'tab-pane' }, [view3dPanel.element]);
  phase3MainWrap.style.display = 'none';

  const rightCol = createEl('main', { className: 'right-col' }, [
    phase1MainWrap,
    phase2MainWrap,
    phase3MainWrap,
  ]);
  const workspace = createEl('div', { className: 'workspace-grid' }, [leftCol, rightCol]);

  shell.append(header, noticeStrip, workspace);
  mount.appendChild(shell);

  // --- Helpers ---
  function setToast(msg: string, isError = false): void {
    statusToast.textContent = msg;
    statusToast.className = isError ? 'status-toast is-error' : 'status-toast';
  }

  function pushUndoSnapshot(): void {
    undoSnapshot = cloneDesign(design);
  }

  function performUndo(): void {
    if (!undoSnapshot) return;
    design = undoSnapshot;
    undoSnapshot = null;
    commitImmediate('Đã hoàn tác thao tác vừa rồi.');
  }

  function renderAll(toastMsg?: string, isError = false): void {
    const issues = validateDesign(design);
    const calc = calculateRocketDesign(design, ballastTargetXMm);

    sampleBadge.style.display = design.isSamplePreset ? 'inline-flex' : 'none';
    undoHeaderBtn.disabled = undoSnapshot === null;

    if (document.activeElement !== projectNameInput) {
      projectNameInput.value = design.name;
    }

    formPanel.sync(design);
    componentsTable.sync(design);
    resultsPanel.render(design, calc, issues);
    suggestionsPanel.render(design, calc, undoSnapshot !== null);
    drawingView.render(design, calc, theme);
    view3dPanel.render(design, calc, theme);

    saveDraftDesign(design);
    if (toastMsg) {
      setToast(toastMsg, isError);
    } else {
      setToast(text.toolbar.draftSaved, false);
    }
  }

  function commitImmediate(toastMsg?: string): void {
    if (debounceTimer !== undefined) {
      window.clearTimeout(debounceTimer);
      debounceTimer = undefined;
    }
    renderAll(toastMsg);
  }

  function scheduleRecompute(): void {
    if (debounceTimer !== undefined) {
      window.clearTimeout(debounceTimer);
    }
    debounceTimer = window.setTimeout(() => {
      debounceTimer = undefined;
      renderAll();
    }, DEFAULTS.INPUT_DEBOUNCE_MS);
  }

  // --- Toolbar Events ---
  sampleBtn.addEventListener('click', () => {
    pushUndoSnapshot();
    design = createSampleRocketDesign();
    commitImmediate('Đã nạp preset mẫu Tên lửa delta 500 mm.');
  });

  undoHeaderBtn.addEventListener('click', () => {
    performUndo();
  });

  exportBtn.addEventListener('click', () => {
    const json = exportDesignToJson(design);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName =
      design.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]+/gi, '-')
        .replace(/^-|-$/g, '') || 'rc-rocket-design';
    a.href = url;
    a.download = `${safeName}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setToast('Đã xuất tệp JSON dự án.');
  });

  importBtn.addEventListener('click', () => {
    importInput.click();
  });

  importInput.addEventListener('change', () => {
    const file = importInput.files?.[0];
    importInput.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const parsed = parseImportedDesignJson(content);
      if (!parsed.ok) {
        setToast(`${text.toolbar.importErrorPrefix} ${parsed.error}`, true);
        return;
      }
      pushUndoSnapshot();
      design = parsed.design;
      commitImmediate(text.toolbar.importSuccess);
    };
    reader.readAsText(file);
  });

  themeBtn.addEventListener('click', () => {
    theme = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    themeBtn.textContent = theme === 'dark' ? text.toolbar.themeLight : text.toolbar.themeDark;
    saveTheme(theme);
    renderAll();
  });

  function switchTab(nextTab: ActiveTab): void {
    activeTab = nextTab;
    phase1TabBtn.classList.toggle('is-active', activeTab === 'phase1');
    phase1TabBtn.setAttribute('aria-selected', String(activeTab === 'phase1'));
    phase2TabBtn.classList.toggle('is-active', activeTab === 'phase2');
    phase2TabBtn.setAttribute('aria-selected', String(activeTab === 'phase2'));
    phase3TabBtn.classList.toggle('is-active', activeTab === 'phase3');
    phase3TabBtn.setAttribute('aria-selected', String(activeTab === 'phase3'));

    phase1MainWrap.style.display = activeTab === 'phase1' ? 'flex' : 'none';
    phase2MainWrap.style.display = activeTab === 'phase2' ? 'flex' : 'none';
    phase3MainWrap.style.display = activeTab === 'phase3' ? 'flex' : 'none';
    view3dPanel.setVisible(activeTab === 'phase3');
  }

  phase1TabBtn.addEventListener('click', () => switchTab('phase1'));
  phase2TabBtn.addEventListener('click', () => switchTab('phase2'));
  phase3TabBtn.addEventListener('click', () => switchTab('phase3'));

  // Lần tính toán & hiển thị đầu tiên
  renderAll();
}

bootstrap();
