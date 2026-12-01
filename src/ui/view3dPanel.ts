import { VIEW3D } from '../config.ts';
import type { FullCalculationResult, RocketDesign, ThemeMode } from '../model/types.ts';
import {
  createRocketSceneController,
  downloadAirframeStl,
  type CameraPreset,
  type RocketSceneController,
  type View3DOptions,
} from '../view3d/index.ts';
import { createEl } from './dom.ts';
import type { LocaleStrings } from './i18n.ts';

export interface View3DPanelController {
  element: HTMLElement;
  render: (design: RocketDesign, calc: FullCalculationResult, theme: ThemeMode) => void;
  setVisible: (visible: boolean) => void;
}

function makeSlug(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-_]+/gi, '-')
      .replace(/^-|-$/g, '') || 'rc-rocket'
  );
}

/**
 * Tạo giao diện Tab 3 — Mô hình 3D Three.js với góc nhìn mẫu, vỏ trong suốt,
 * thanh thử góc lái elevon, chụp ảnh PNG và xuất STL vỏ ngoài.
 */
export function createView3DPanel(
  text: LocaleStrings,
  onStatusMessage: (msg: string, isError?: boolean) => void,
): View3DPanelController {
  const card = createEl('section', { className: 'card view3d-card' });
  const header = createEl('div', { className: 'card-header' }, [
    createEl('div', undefined, [
      createEl('h2', { className: 'card-title', text: text.view3d.title }),
      createEl('p', { className: 'card-subtitle', text: text.view3d.subtitle }),
    ]),
  ]);

  const options: View3DOptions = {
    translucentShell: true,
    showComponents: true,
    showLabels: true,
    showAero: true,
    showGrid: true,
    elevonPitchDeg: 0,
    elevonRollDeg: 0,
  };

  let latestDesign: RocketDesign | null = null;
  let latestCalc: FullCalculationResult | null = null;
  let latestTheme: ThemeMode = 'dark';
  let activeVisible = false;
  let sceneCtrl: RocketSceneController | null = null;
  let webglFailed = false;

  // --- Thanh góc nhìn & xuất file ---
  const topToolbar = createEl('div', { className: 'drawing-toolbar' });
  const presets: Array<{ id: CameraPreset; label: string }> = [
    { id: 'front', label: text.view3d.viewFront },
    { id: 'back', label: text.view3d.viewBack },
    { id: 'side', label: text.view3d.viewSide },
    { id: 'top', label: text.view3d.viewTop },
    { id: 'iso', label: text.view3d.viewIso },
  ];

  const presetBtns = createEl(
    'div',
    { className: 'btn-group' },
    presets.map((p) => {
      const btn = createEl('button', {
        className: `btn btn-sm ${p.id === 'iso' ? 'btn-primary' : 'btn-secondary'}`,
        text: p.label,
        attrs: { type: 'button', 'data-preset': p.id },
      });
      btn.addEventListener('click', () => {
        for (const sibling of presetBtns.querySelectorAll('button')) {
          const isMe = sibling.getAttribute('data-preset') === p.id;
          sibling.className = `btn btn-sm ${isMe ? 'btn-primary' : 'btn-secondary'}`;
        }
        sceneCtrl?.setCameraPreset(p.id);
      });
      return btn;
    }),
  );

  const capturePngBtn = createEl('button', {
    className: 'btn btn-primary btn-sm',
    text: text.view3d.capturePng,
    attrs: { type: 'button' },
  });
  const exportStlBtn = createEl('button', {
    className: 'btn btn-secondary btn-sm',
    text: text.view3d.exportStl,
    attrs: { type: 'button' },
  });

  capturePngBtn.addEventListener('click', () => {
    if (!sceneCtrl || !latestDesign) return;
    const dataUrl = sceneCtrl.capturePngDataUrl();
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${makeSlug(latestDesign.name)}-3d.png`;
    a.click();
    onStatusMessage('Đã chụp ảnh PNG mô hình 3D.');
  });

  exportStlBtn.addEventListener('click', () => {
    if (!latestDesign) return;
    downloadAirframeStl(latestDesign, `${makeSlug(latestDesign.name)}-airframe.stl`);
    onStatusMessage('Đã xuất file STL vỏ ngoài (đơn vị mm).');
  });

  topToolbar.append(
    presetBtns,
    createEl('div', { className: 'btn-group' }, [capturePngBtn, exportStlBtn]),
  );

  // --- Bật / tắt lớp hiển thị ---
  const togglesBar = createEl('div', { className: 'btn-group view3d-toggles' });
  function addToggle(
    id: string,
    label: string,
    initial: boolean,
    onChange: (checked: boolean) => void,
  ): void {
    const wrap = createEl('label', { className: 'checkbox-field', attrs: { for: id } });
    const input = createEl('input', { attrs: { id, name: id, type: 'checkbox' } });
    input.checked = initial;
    input.addEventListener('change', () => {
      onChange(input.checked);
      sceneCtrl?.updateDisplayOptions(options, latestTheme);
    });
    wrap.append(input, createEl('span', { text: label }));
    togglesBar.appendChild(wrap);
  }

  addToggle('v3d-translucent', text.view3d.toggleTranslucent, options.translucentShell, (v) => {
    options.translucentShell = v;
  });
  addToggle('v3d-components', text.view3d.toggleComponents, options.showComponents, (v) => {
    options.showComponents = v;
  });
  addToggle('v3d-labels', text.view3d.toggleLabels, options.showLabels, (v) => {
    options.showLabels = v;
  });
  addToggle('v3d-aero', text.view3d.toggleAero, options.showAero, (v) => {
    options.showAero = v;
  });
  addToggle('v3d-grid', text.view3d.toggleGrid, options.showGrid, (v) => {
    options.showGrid = v;
  });

  // --- Thanh trượt Elevon ---
  const elevonBar = createEl('div', { className: 'elevon-bar' });
  const maxDefl = String(VIEW3D.ELEVON_MAX_DEFLECTION_DEG);

  const pitchValEl = createEl('span', { className: 'elevon-val', text: '0°' });
  const pitchSlider = createEl('input', {
    className: 'elevon-slider',
    attrs: {
      id: 'v3d-elevon-pitch',
      name: 'v3d-elevon-pitch',
      type: 'range',
      min: `-${maxDefl}`,
      max: maxDefl,
      step: '1',
      value: '0',
    },
  });

  const rollValEl = createEl('span', { className: 'elevon-val', text: '0°' });
  const rollSlider = createEl('input', {
    className: 'elevon-slider',
    attrs: {
      id: 'v3d-elevon-roll',
      name: 'v3d-elevon-roll',
      type: 'range',
      min: `-${maxDefl}`,
      max: maxDefl,
      step: '1',
      value: '0',
    },
  });

  const resetElevonBtn = createEl('button', {
    className: 'btn btn-secondary btn-xs',
    text: text.view3d.elevonReset,
    attrs: { type: 'button' },
  });

  function syncElevonSliders(): void {
    pitchValEl.textContent = `${options.elevonPitchDeg > 0 ? '+' : ''}${options.elevonPitchDeg}°`;
    rollValEl.textContent = `${options.elevonRollDeg > 0 ? '+' : ''}${options.elevonRollDeg}°`;
    sceneCtrl?.updateElevons(options.elevonPitchDeg, options.elevonRollDeg);
  }

  pitchSlider.addEventListener('input', () => {
    options.elevonPitchDeg = Number(pitchSlider.value);
    syncElevonSliders();
  });
  rollSlider.addEventListener('input', () => {
    options.elevonRollDeg = Number(rollSlider.value);
    syncElevonSliders();
  });
  resetElevonBtn.addEventListener('click', () => {
    options.elevonPitchDeg = 0;
    options.elevonRollDeg = 0;
    pitchSlider.value = '0';
    rollSlider.value = '0';
    syncElevonSliders();
  });

  elevonBar.append(
    createEl('strong', { className: 'elevon-title', text: text.view3d.elevonTitle }),
    createEl('label', { className: 'elevon-control', attrs: { for: 'v3d-elevon-pitch' } }, [
      createEl('span', { text: text.view3d.elevonPitch }),
      pitchSlider,
      pitchValEl,
    ]),
    createEl('label', { className: 'elevon-control', attrs: { for: 'v3d-elevon-roll' } }, [
      createEl('span', { text: text.view3d.elevonRoll }),
      rollSlider,
      rollValEl,
    ]),
    resetElevonBtn,
  );

  // --- Khung Canvas WebGL ---
  const canvasWrap = createEl('div', {
    className: 'view3d-canvas-wrap',
    attrs: { 'aria-label': text.view3d.title },
  });
  const fallbackBox = createEl('div', {
    className: 'status-ok-banner tone-yellow',
    text: text.view3d.webglUnsupported,
  });
  fallbackBox.style.display = 'none';

  const legendNote = createEl('p', {
    className: 'card-subtitle view3d-legend',
    text: text.view3d.legendHint,
  });

  card.append(header, topToolbar, togglesBar, elevonBar, canvasWrap, fallbackBox, legendNote);

  function ensureSceneInitialized(): void {
    if (sceneCtrl || webglFailed) return;
    sceneCtrl = createRocketSceneController(canvasWrap, () => {
      webglFailed = true;
      canvasWrap.style.display = 'none';
      fallbackBox.style.display = 'block';
    });
    if (sceneCtrl && latestDesign && latestCalc) {
      sceneCtrl.rebuild(latestDesign, latestCalc, options, latestTheme);
    }
  }

  function render(design: RocketDesign, calc: FullCalculationResult, theme: ThemeMode): void {
    latestDesign = design;
    latestCalc = calc;
    latestTheme = theme;
    if (sceneCtrl) {
      sceneCtrl.rebuild(design, calc, options, theme);
    }
  }

  function setVisible(visible: boolean): void {
    activeVisible = visible;
    if (visible) {
      ensureSceneInitialized();
    }
    sceneCtrl?.setVisible(activeVisible);
  }

  return { element: card, render, setVisible };
}
