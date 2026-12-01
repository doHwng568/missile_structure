import { DRAWING } from '../config.ts';
import {
  buildAllTemplateSheets,
  buildCombinedTemplateSvg,
  buildOrthographicSvg,
  buildTiledPageSvg,
  downloadTemplatesPdf,
  downloadTextFile,
  exportSvgMarkupToPng,
  paginateTemplateSheets,
} from '../drawing/index.ts';
import type {
  CylinderWrapMode,
  PageTile,
  PaperFormat,
  TemplateOptions,
  TemplateSheet,
  WingTemplateMode,
} from '../drawing/types.ts';
import type { FullCalculationResult, RocketDesign, ThemeMode } from '../model/types.ts';
import { clearEl, createEl } from './dom.ts';
import type { LocaleStrings } from './i18n.ts';

export interface DrawingViewController {
  element: HTMLElement;
  render: (design: RocketDesign, calc: FullCalculationResult, theme: ThemeMode) => void;
}

interface ViewBoxState {
  baseX: number;
  baseY: number;
  baseW: number;
  baseH: number;
  x: number;
  y: number;
  w: number;
  h: number;
}

function parseSvgFromString(svgMarkup: string): SVGSVGElement | null {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgMarkup, 'image/svg+xml');
  const root = doc.documentElement;
  if (root instanceof SVGSVGElement) {
    return root;
  }
  return null;
}

function makeSafeSlug(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/^-|-$/g, '') || 'rc-rocket'
  );
}

/**
 * Tạo giao diện Giai đoạn 2 gồm:
 * 1) Bản vẽ kỹ thuật 2D nhìn bên & nhìn từ trên (zoom/pan, bật tắt lớp, xuất PNG/SVG).
 * 2) Bản vẽ cắt xốp tỉ lệ 1:1 chia trang A4/Letter (xem trước từng trang, xuất PDF/SVG).
 */
export function createDrawingView(
  text: LocaleStrings,
  onStatusMessage: (msg: string, isError?: boolean) => void,
): DrawingViewController {
  const root = createEl('div', { className: 'drawing-view' });

  let showDimensions = true;
  let showComponents = true;
  let showAero = true;

  const templateOpts: TemplateOptions = {
    paper: 'A4',
    wingMode: 'half',
    cylinderMode: 'body_only',
    seamAllowanceMm: DRAWING.DEFAULT_SEAM_ALLOWANCE_MM,
    includeFin: true,
  };

  let previewMode: 'all' | 'tiled' = 'tiled';
  let activeTileIndex = 0;

  let latestDesign: RocketDesign | null = null;
  let latestCalc: FullCalculationResult | null = null;
  let latestTheme: ThemeMode = 'dark';
  let latestOrthoSvg = '';
  let latestSheets: TemplateSheet[] = [];
  let latestTiles: PageTile[] = [];

  // ==========================================================
  // Card 1: Bản vẽ kỹ thuật 2D (Side + Top) + Zoom/Pan
  // ==========================================================
  const orthoCard = createEl('section', { className: 'card ortho-card' });
  const orthoHeader = createEl('div', { className: 'card-header' }, [
    createEl('div', undefined, [
      createEl('h2', { className: 'card-title', text: text.drawing.orthoTitle }),
      createEl('p', { className: 'card-subtitle', text: text.drawing.orthoSubtitle }),
    ]),
  ]);

  const orthoControls = createEl('div', { className: 'drawing-toolbar' });

  function makeToggle(
    label: string,
    initial: boolean,
    onChange: (val: boolean) => void,
  ): HTMLElement {
    const id = `toggle-${Math.random().toString(36).slice(2, 8)}`;
    const wrap = createEl('label', { className: 'checkbox-field', attrs: { for: id } });
    const input = createEl('input', { attrs: { id, name: id, type: 'checkbox' } });
    input.checked = initial;
    input.addEventListener('change', () => {
      onChange(input.checked);
      rerenderOrtho();
    });
    wrap.append(input, createEl('span', { text: label }));
    return wrap;
  }

  const togglesWrap = createEl('div', { className: 'btn-group' }, [
    makeToggle(text.drawing.toggleDimensions, showDimensions, (v) => {
      showDimensions = v;
    }),
    makeToggle(text.drawing.toggleComponents, showComponents, (v) => {
      showComponents = v;
    }),
    makeToggle(text.drawing.toggleAero, showAero, (v) => {
      showAero = v;
    }),
  ]);

  const zoomInBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: text.drawing.zoomIn,
    attrs: { type: 'button' },
  });
  const zoomOutBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: text.drawing.zoomOut,
    attrs: { type: 'button' },
  });
  const zoomFitBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: text.drawing.zoomFit,
    attrs: { type: 'button' },
  });
  const exportPngBtn = createEl('button', {
    className: 'btn btn-primary btn-sm',
    text: text.drawing.exportPng,
    attrs: { type: 'button' },
  });
  const exportOrthoSvgBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: text.drawing.exportOrthoSvg,
    attrs: { type: 'button' },
  });

  const actionBtns = createEl('div', { className: 'btn-group' }, [
    zoomInBtn,
    zoomOutBtn,
    zoomFitBtn,
    exportPngBtn,
    exportOrthoSvgBtn,
  ]);
  orthoControls.append(togglesWrap, actionBtns);

  const viewport = createEl('div', {
    className: 'svg-viewport',
    attrs: { tabindex: '0', 'aria-label': text.drawing.orthoTitle },
  });

  let vb: ViewBoxState | null = null;
  let activeSvgEl: SVGSVGElement | null = null;
  let isDragging = false;
  let dragStartClientX = 0;
  let dragStartClientY = 0;
  let dragStartVbX = 0;
  let dragStartVbY = 0;
  let lastPinchDist: number | null = null;

  function applyViewBox(): void {
    if (!activeSvgEl || !vb) return;
    activeSvgEl.setAttribute(
      'viewBox',
      `${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`,
    );
  }

  function zoomBy(factor: number, centerRatioX = 0.5, centerRatioY = 0.5): void {
    if (!vb) return;
    const minW = vb.baseW * 0.15;
    const maxW = vb.baseW * 3.0;
    const nextW = Math.min(maxW, Math.max(minW, vb.w * factor));
    const actualFactor = nextW / vb.w;
    const nextH = vb.h * actualFactor;
    vb.x += (vb.w - nextW) * centerRatioX;
    vb.y += (vb.h - nextH) * centerRatioY;
    vb.w = nextW;
    vb.h = nextH;
    applyViewBox();
  }

  function fitViewBox(): void {
    if (!vb) return;
    vb.x = vb.baseX;
    vb.y = vb.baseY;
    vb.w = vb.baseW;
    vb.h = vb.baseH;
    applyViewBox();
  }

  zoomInBtn.addEventListener('click', () => zoomBy(0.8));
  zoomOutBtn.addEventListener('click', () => zoomBy(1.25));
  zoomFitBtn.addEventListener('click', fitViewBox);

  viewport.addEventListener(
    'wheel',
    (e) => {
      if (!vb) return;
      e.preventDefault();
      const rect = viewport.getBoundingClientRect();
      const rx = rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0.5;
      const ry = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5;
      zoomBy(e.deltaY > 0 ? 1.12 : 0.89, rx, ry);
    },
    { passive: false },
  );

  viewport.addEventListener('pointerdown', (e) => {
    if (!vb) return;
    isDragging = true;
    dragStartClientX = e.clientX;
    dragStartClientY = e.clientY;
    dragStartVbX = vb.x;
    dragStartVbY = vb.y;
    viewport.setPointerCapture(e.pointerId);
  });

  viewport.addEventListener('pointermove', (e) => {
    if (!isDragging || !vb) return;
    const rect = viewport.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const scale = Math.max(vb.w / rect.width, vb.h / rect.height);
    vb.x = dragStartVbX - (e.clientX - dragStartClientX) * scale;
    vb.y = dragStartVbY - (e.clientY - dragStartClientY) * scale;
    applyViewBox();
  });

  const stopDrag = (): void => {
    isDragging = false;
  };
  viewport.addEventListener('pointerup', stopDrag);
  viewport.addEventListener('pointercancel', stopDrag);

  viewport.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches.length === 2 && vb) {
        e.preventDefault();
        const t1 = e.touches[0];
        const t2 = e.touches[1];
        if (!t1 || !t2) return;
        const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
        if (lastPinchDist !== null && dist > 10) {
          zoomBy(lastPinchDist / dist);
        }
        lastPinchDist = dist;
      }
    },
    { passive: false },
  );
  viewport.addEventListener('touchend', () => {
    lastPinchDist = null;
  });

  exportOrthoSvgBtn.addEventListener('click', () => {
    if (!latestDesign || !latestOrthoSvg) return;
    downloadTextFile(
      latestOrthoSvg,
      'image/svg+xml;charset=utf-8',
      `${makeSafeSlug(latestDesign.name)}-2d.svg`,
    );
    onStatusMessage('Đã xuất bản vẽ kỹ thuật 2D (SVG).');
  });

  exportPngBtn.addEventListener('click', () => {
    if (!latestDesign || !latestOrthoSvg) return;
    void exportSvgMarkupToPng(latestOrthoSvg, `${makeSafeSlug(latestDesign.name)}-2d.png`, 2)
      .then(() => {
        onStatusMessage('Đã xuất ảnh PNG của hai hình nhìn 2D.');
      })
      .catch((err: unknown) => {
        const msg = err instanceof Error ? err.message : 'Lỗi xuất ảnh PNG.';
        onStatusMessage(msg, true);
      });
  });

  orthoCard.append(orthoHeader, orthoControls, viewport);

  // ==========================================================
  // Card 2: Bản vẽ cắt xốp tỉ lệ 1:1 (nhiều trang A4/Letter)
  // ==========================================================
  const tplCard = createEl('section', { className: 'card templates-card' });
  const tplHeader = createEl('div', { className: 'card-header' }, [
    createEl('div', undefined, [
      createEl('h2', { className: 'card-title', text: text.drawing.templatesTitle }),
      createEl('p', { className: 'card-subtitle', text: text.drawing.templatesSubtitle }),
    ]),
  ]);

  const tplOptionsGrid = createEl('div', { className: 'template-options-grid' });

  function makeSelect<T extends string>(
    id: string,
    label: string,
    items: Array<{ value: T; label: string }>,
    current: T,
    onChange: (val: T) => void,
  ): HTMLElement {
    const wrap = createEl('div', { className: 'field' });
    wrap.appendChild(
      createEl('label', { className: 'field-label', text: label, attrs: { for: id } }),
    );
    const sel = createEl('select', { className: 'input input-sm', attrs: { id, name: id } });
    for (const item of items) {
      sel.appendChild(createEl('option', { text: item.label, attrs: { value: item.value } }));
    }
    sel.value = current;
    sel.addEventListener('change', () => {
      onChange(sel.value as T);
      rerenderTemplates();
    });
    wrap.appendChild(sel);
    return wrap;
  }

  const paperSelect = makeSelect<PaperFormat>(
    'tpl-paper',
    text.drawing.paperLabel,
    [
      { value: 'A4', label: DRAWING.PAPER_SIZES.A4.label },
      { value: 'LETTER', label: DRAWING.PAPER_SIZES.LETTER.label },
    ],
    templateOpts.paper,
    (v) => {
      templateOpts.paper = v;
      activeTileIndex = 0;
    },
  );

  const wingModeSelect = makeSelect<WingTemplateMode>(
    'tpl-wing-mode',
    text.drawing.wingModeLabel,
    [
      { value: 'half', label: text.drawing.wingModeHalf },
      { value: 'full', label: text.drawing.wingModeFull },
    ],
    templateOpts.wingMode,
    (v) => {
      templateOpts.wingMode = v;
      activeTileIndex = 0;
    },
  );

  const cylModeSelect = makeSelect<CylinderWrapMode>(
    'tpl-cyl-mode',
    text.drawing.cylinderModeLabel,
    [
      { value: 'body_only', label: text.drawing.cylinderModeBody },
      { value: 'full_length', label: text.drawing.cylinderModeFull },
    ],
    templateOpts.cylinderMode,
    (v) => {
      templateOpts.cylinderMode = v;
      activeTileIndex = 0;
    },
  );

  const seamSelect = makeSelect<string>(
    'tpl-seam',
    text.drawing.seamLabel,
    DRAWING.SEAM_ALLOWANCE_OPTIONS_MM.map((mm) => ({
      value: String(mm),
      label: mm === 0 ? 'Không thêm (0 mm)' : `${mm} mm`,
    })),
    String(templateOpts.seamAllowanceMm),
    (v) => {
      templateOpts.seamAllowanceMm = Number(v);
      activeTileIndex = 0;
    },
  );

  const finCheckId = 'tpl-include-fin';
  const finCheckWrap = createEl('label', {
    className: 'checkbox-field',
    attrs: { for: finCheckId },
  });
  const finCheck = createEl('input', {
    attrs: { id: finCheckId, name: finCheckId, type: 'checkbox' },
  });
  finCheck.checked = templateOpts.includeFin;
  finCheck.addEventListener('change', () => {
    templateOpts.includeFin = finCheck.checked;
    activeTileIndex = 0;
    rerenderTemplates();
  });
  finCheckWrap.append(finCheck, createEl('span', { text: text.drawing.includeFinLabel }));

  tplOptionsGrid.append(paperSelect, wingModeSelect, cylModeSelect, seamSelect);

  const printBanner = createEl('div', {
    className: 'print-warning-banner',
    text: text.drawing.printWarning,
  });

  const tplToolbar = createEl('div', { className: 'drawing-toolbar' });
  const pageNavGroup = createEl('div', { className: 'btn-group' });
  const pageSummaryBadge = createEl('span', { className: 'badge tone-muted' });
  const modeAllBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: text.drawing.viewAllSheets,
    attrs: { type: 'button' },
  });
  const modeTiledBtn = createEl('button', {
    className: 'btn btn-primary btn-sm',
    text: text.drawing.viewTiledPage,
    attrs: { type: 'button' },
  });
  const prevPageBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: '◀',
    attrs: { type: 'button', 'aria-label': 'Trang trước' },
  });
  const pageCounterText = createEl('span', { className: 'page-counter' });
  const nextPageBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: '▶',
    attrs: { type: 'button', 'aria-label': 'Trang sau' },
  });

  modeAllBtn.addEventListener('click', () => {
    previewMode = 'all';
    rerenderTemplates();
  });
  modeTiledBtn.addEventListener('click', () => {
    previewMode = 'tiled';
    rerenderTemplates();
  });
  prevPageBtn.addEventListener('click', () => {
    if (activeTileIndex > 0) {
      activeTileIndex--;
      rerenderTemplates();
    }
  });
  nextPageBtn.addEventListener('click', () => {
    if (activeTileIndex < latestTiles.length - 1) {
      activeTileIndex++;
      rerenderTemplates();
    }
  });

  pageNavGroup.append(
    pageSummaryBadge,
    modeTiledBtn,
    modeAllBtn,
    prevPageBtn,
    pageCounterText,
    nextPageBtn,
  );

  const exportPdfBtn = createEl('button', {
    className: 'btn btn-primary btn-sm',
    text: text.drawing.exportPdf,
    attrs: { type: 'button' },
  });
  const exportTemplateSvgBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: text.drawing.exportTemplateSvg,
    attrs: { type: 'button' },
  });

  exportPdfBtn.addEventListener('click', () => {
    if (!latestDesign || latestTiles.length === 0) return;
    downloadTemplatesPdf(
      latestTiles,
      templateOpts.paper,
      latestDesign.name,
      `${makeSafeSlug(latestDesign.name)}-cat-xop-1-1-${templateOpts.paper.toLowerCase()}.pdf`,
    );
    onStatusMessage(`Đã xuất PDF cắt xốp 1:1 (${latestTiles.length} trang ${templateOpts.paper}).`);
  });

  exportTemplateSvgBtn.addEventListener('click', () => {
    if (!latestDesign || latestSheets.length === 0) return;
    const svg = buildCombinedTemplateSvg(latestSheets);
    downloadTextFile(
      svg,
      'image/svg+xml;charset=utf-8',
      `${makeSafeSlug(latestDesign.name)}-cat-xop-1-1.svg`,
    );
    onStatusMessage('Đã xuất file SVG 1:1 (mm thật).');
  });

  const tplExportGroup = createEl('div', { className: 'btn-group' }, [
    exportPdfBtn,
    exportTemplateSvgBtn,
  ]);
  tplToolbar.append(pageNavGroup, tplExportGroup);

  const tplPreviewStage = createEl('div', { className: 'template-preview-stage' });

  tplCard.append(tplHeader, tplOptionsGrid, finCheckWrap, printBanner, tplToolbar, tplPreviewStage);

  root.append(orthoCard, tplCard);

  function rerenderOrtho(): void {
    if (!latestDesign || !latestCalc) return;
    latestOrthoSvg = buildOrthographicSvg(latestDesign, latestCalc, {
      theme: latestTheme,
      showDimensions,
      showComponents,
      showAero,
    });
    const svgEl = parseSvgFromString(latestOrthoSvg);
    clearEl(viewport);
    if (!svgEl) return;

    const vbAttr = svgEl.getAttribute('viewBox') ?? '0 0 800 500';
    const [bx = 0, by = 0, bw = 800, bh = 500] = vbAttr.trim().split(/\s+/).map(Number);

    // Nếu lần đầu hoặc tỉ lệ khung thay đổi nhiều thì tự căn vừa khung
    if (!vb || Math.abs(vb.baseW - bw) > 1 || Math.abs(vb.baseH - bh) > 1) {
      vb = { baseX: bx, baseY: by, baseW: bw, baseH: bh, x: bx, y: by, w: bw, h: bh };
    }
    activeSvgEl = svgEl;
    applyViewBox();
    viewport.appendChild(svgEl);
  }

  function rerenderTemplates(): void {
    if (!latestDesign || !latestCalc) return;
    latestSheets = buildAllTemplateSheets(latestDesign, latestCalc, templateOpts);
    latestTiles = paginateTemplateSheets(latestSheets, templateOpts.paper);

    if (activeTileIndex >= latestTiles.length) {
      activeTileIndex = Math.max(0, latestTiles.length - 1);
    }

    pageSummaryBadge.textContent = `${text.drawing.pageSummary}: ${latestTiles.length} trang ${templateOpts.paper} (${latestSheets.length} mảnh)`;

    modeTiledBtn.className = `btn btn-sm ${previewMode === 'tiled' ? 'btn-primary' : 'btn-secondary'}`;
    modeAllBtn.className = `btn btn-sm ${previewMode === 'all' ? 'btn-primary' : 'btn-secondary'}`;

    const isTiled = previewMode === 'tiled' && latestTiles.length > 0;
    prevPageBtn.style.display = isTiled ? 'inline-flex' : 'none';
    pageCounterText.style.display = isTiled ? 'inline-block' : 'none';
    nextPageBtn.style.display = isTiled ? 'inline-flex' : 'none';

    if (isTiled) {
      const tile = latestTiles[activeTileIndex];
      if (!tile) return;
      prevPageBtn.disabled = activeTileIndex === 0;
      nextPageBtn.disabled = activeTileIndex >= latestTiles.length - 1;
      pageCounterText.textContent = `Trang ${tile.pageNumber}/${tile.totalPages}`;

      const pageSvg = buildTiledPageSvg(tile, templateOpts.paper);
      const svgEl = parseSvgFromString(pageSvg);
      clearEl(tplPreviewStage);
      if (svgEl) {
        svgEl.removeAttribute('width');
        svgEl.removeAttribute('height');
        svgEl.classList.add('template-paper-svg');
        tplPreviewStage.appendChild(svgEl);
      }
    } else {
      const combinedSvg = buildCombinedTemplateSvg(latestSheets);
      const svgEl = parseSvgFromString(combinedSvg);
      clearEl(tplPreviewStage);
      if (svgEl) {
        svgEl.removeAttribute('width');
        svgEl.removeAttribute('height');
        svgEl.classList.add('template-combined-svg');
        tplPreviewStage.appendChild(svgEl);
      }
    }
  }

  function render(design: RocketDesign, calc: FullCalculationResult, theme: ThemeMode): void {
    latestDesign = design;
    latestCalc = calc;
    latestTheme = theme;
    rerenderOrtho();
    rerenderTemplates();
  }

  return { element: root, render };
}
