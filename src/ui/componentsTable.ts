import type { ComponentItem, RocketDesign } from '../model/types.ts';
import { clearEl, createEl } from './dom.ts';
import type { LocaleStrings } from './i18n.ts';

export interface ComponentsTableController {
  element: HTMLElement;
  sync: (design: RocketDesign) => void;
}

interface RowRefs {
  nameInput: HTMLInputElement;
  massInput: HTMLInputElement;
  xInput: HTMLInputElement;
  movableInput: HTMLInputElement;
  lenInput: HTMLInputElement;
  widthInput: HTMLInputElement;
  heightInput: HTMLInputElement;
}

function parseNum(raw: string): number {
  const t = raw.trim();
  if (t === '' || t === '-' || t === '.') return 0;
  const n = Number(t);
  return Number.isFinite(n) ? n : 0;
}

function fmtNum(val: number): string {
  return Number.isFinite(val) ? Number(val.toFixed(2)).toString() : '0';
}

/**
 * Tạo bảng linh kiện cho phép thêm/xóa dòng và sửa trực tiếp khối lượng, vị trí x,
 * cờ "có thể dời", kích thước hộp (Dài × Rộng × Cao).
 */
export function createComponentsTable(
  initialDesign: RocketDesign,
  text: LocaleStrings,
  handlers: {
    onChange: (mutator: (draft: RocketDesign) => void) => void;
    onAddRow: () => void;
    onDeleteRow: (id: string) => void;
    onResetDefaultRows: () => void;
  },
): ComponentsTableController {
  const section = createEl('section', { className: 'card components-card' });

  const header = createEl('div', { className: 'card-header card-header-actions' }, [
    createEl('h2', { className: 'card-title', text: text.sections.components }),
    createEl('div', { className: 'btn-group' }, [
      createEl('button', {
        className: 'btn btn-secondary btn-sm',
        text: text.componentsTable.resetDefaults,
        attrs: { type: 'button' },
      }),
      createEl('button', {
        className: 'btn btn-primary btn-sm',
        text: text.componentsTable.addRow,
        attrs: { type: 'button' },
      }),
    ]),
  ]);

  const buttons = header.querySelectorAll('button');
  buttons[0]?.addEventListener('click', handlers.onResetDefaultRows);
  buttons[1]?.addEventListener('click', handlers.onAddRow);

  const tableWrap = createEl('div', { className: 'table-wrap' });
  const table = createEl('table', { className: 'data-table' });
  const thead = createEl('thead', undefined, [
    createEl('tr', undefined, [
      createEl('th', { text: text.componentsTable.colName }),
      createEl('th', { text: text.componentsTable.colMass }),
      createEl('th', { text: text.componentsTable.colX }),
      createEl('th', { text: text.componentsTable.colMovable }),
      createEl('th', { text: text.componentsTable.colSize }),
      createEl('th', { text: text.componentsTable.colActions }),
    ]),
  ]);
  const tbody = createEl('tbody');
  table.append(thead, tbody);
  tableWrap.appendChild(table);

  const emptyEl = createEl('p', {
    className: 'empty-hint',
    text: text.componentsTable.emptyState,
  });

  section.append(header, tableWrap, emptyEl);

  let renderedIdsSignature = '';
  const rowRefsById = new Map<string, RowRefs>();

  function buildRows(components: ComponentItem[]): void {
    clearEl(tbody);
    rowRefsById.clear();

    for (const comp of components) {
      const tr = createEl('tr');

      const nameInput = createEl('input', {
        className: 'input input-sm',
        attrs: {
          id: `${comp.id}-name`,
          name: `${comp.id}-name`,
          type: 'text',
          'aria-label': `${text.componentsTable.colName} - ${comp.name}`,
        },
      });
      nameInput.value = comp.name;
      nameInput.addEventListener('input', () => {
        handlers.onChange((draft) => {
          const item = draft.components.find((c) => c.id === comp.id);
          if (item) item.name = nameInput.value;
        });
      });

      const massInput = createEl('input', {
        className: 'input input-sm input-num',
        attrs: {
          id: `${comp.id}-mass`,
          name: `${comp.id}-mass`,
          type: 'number',
          step: 'any',
          min: '0',
          'aria-label': `${comp.name} ${text.componentsTable.colMass}`,
        },
      });
      massInput.value = fmtNum(comp.massG);
      massInput.addEventListener('input', () => {
        const val = parseNum(massInput.value);
        handlers.onChange((draft) => {
          const item = draft.components.find((c) => c.id === comp.id);
          if (item) item.massG = val;
        });
      });

      const xInput = createEl('input', {
        className: 'input input-sm input-num',
        attrs: {
          id: `${comp.id}-x`,
          name: `${comp.id}-x`,
          type: 'number',
          step: 'any',
          min: '0',
          'aria-label': `${comp.name} ${text.componentsTable.colX}`,
        },
      });
      xInput.value = fmtNum(comp.xMm);
      xInput.addEventListener('input', () => {
        const val = parseNum(xInput.value);
        handlers.onChange((draft) => {
          const item = draft.components.find((c) => c.id === comp.id);
          if (item) item.xMm = val;
        });
      });

      const movableInput = createEl('input', {
        attrs: {
          id: `${comp.id}-movable`,
          name: `${comp.id}-movable`,
          type: 'checkbox',
          'aria-label': `${comp.name} ${text.componentsTable.colMovable}`,
        },
      });
      movableInput.checked = comp.movable;
      movableInput.addEventListener('change', () => {
        handlers.onChange((draft) => {
          const item = draft.components.find((c) => c.id === comp.id);
          if (item) item.movable = movableInput.checked;
        });
      });

      const lenInput = createEl('input', {
        className: 'input input-xs input-num',
        attrs: {
          id: `${comp.id}-len`,
          name: `${comp.id}-len`,
          type: 'number',
          step: 'any',
          min: '0',
          'aria-label': `${comp.name} Dài (mm)`,
        },
      });
      lenInput.value = fmtNum(comp.lengthMm);
      lenInput.addEventListener('input', () => {
        const val = parseNum(lenInput.value);
        handlers.onChange((draft) => {
          const item = draft.components.find((c) => c.id === comp.id);
          if (item) item.lengthMm = val;
        });
      });

      const widthInput = createEl('input', {
        className: 'input input-xs input-num',
        attrs: {
          id: `${comp.id}-width`,
          name: `${comp.id}-width`,
          type: 'number',
          step: 'any',
          min: '0',
          'aria-label': `${comp.name} Rộng (mm)`,
        },
      });
      widthInput.value = fmtNum(comp.widthMm);
      widthInput.addEventListener('input', () => {
        const val = parseNum(widthInput.value);
        handlers.onChange((draft) => {
          const item = draft.components.find((c) => c.id === comp.id);
          if (item) item.widthMm = val;
        });
      });

      const heightInput = createEl('input', {
        className: 'input input-xs input-num',
        attrs: {
          id: `${comp.id}-height`,
          name: `${comp.id}-height`,
          type: 'number',
          step: 'any',
          min: '0',
          'aria-label': `${comp.name} Cao (mm)`,
        },
      });
      heightInput.value = fmtNum(comp.heightMm);
      heightInput.addEventListener('input', () => {
        const val = parseNum(heightInput.value);
        handlers.onChange((draft) => {
          const item = draft.components.find((c) => c.id === comp.id);
          if (item) item.heightMm = val;
        });
      });

      const sizeCellWrap = createEl('div', { className: 'dims-group' }, [
        lenInput,
        createEl('span', { text: '×' }),
        widthInput,
        createEl('span', { text: '×' }),
        heightInput,
      ]);

      const delBtn = createEl('button', {
        className: 'btn btn-danger btn-xs',
        text: text.componentsTable.deleteRow,
        attrs: { type: 'button', 'aria-label': `Xóa ${comp.name}` },
      });
      delBtn.addEventListener('click', () => {
        handlers.onDeleteRow(comp.id);
      });

      tr.append(
        createEl('td', { className: 'cell-name' }, [nameInput]),
        createEl('td', undefined, [massInput]),
        createEl('td', undefined, [xInput]),
        createEl('td', { className: 'cell-center' }, [movableInput]),
        createEl('td', undefined, [sizeCellWrap]),
        createEl('td', { className: 'cell-center' }, [delBtn]),
      );

      tbody.appendChild(tr);
      rowRefsById.set(comp.id, {
        nameInput,
        massInput,
        xInput,
        movableInput,
        lenInput,
        widthInput,
        heightInput,
      });
    }
  }

  function sync(design: RocketDesign): void {
    const signature = design.components.map((c) => c.id).join('|');
    if (signature !== renderedIdsSignature) {
      renderedIdsSignature = signature;
      buildRows(design.components);
    } else {
      for (const comp of design.components) {
        const refs = rowRefsById.get(comp.id);
        if (!refs) continue;
        if (document.activeElement !== refs.nameInput) refs.nameInput.value = comp.name;
        if (document.activeElement !== refs.massInput) refs.massInput.value = fmtNum(comp.massG);
        if (document.activeElement !== refs.xInput) refs.xInput.value = fmtNum(comp.xMm);
        if (document.activeElement !== refs.movableInput) refs.movableInput.checked = comp.movable;
        if (document.activeElement !== refs.lenInput) refs.lenInput.value = fmtNum(comp.lengthMm);
        if (document.activeElement !== refs.widthInput)
          refs.widthInput.value = fmtNum(comp.widthMm);
        if (document.activeElement !== refs.heightInput)
          refs.heightInput.value = fmtNum(comp.heightMm);
      }
    }

    const isEmpty = design.components.length === 0;
    tableWrap.style.display = isEmpty ? 'none' : 'block';
    emptyEl.style.display = isEmpty ? 'block' : 'none';
  }

  sync(initialDesign);
  return { element: section, sync };
}
