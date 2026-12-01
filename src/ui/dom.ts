/**
 * Tiện ích tạo DOM thuần TypeScript gọn nhẹ, rõ ràng, không dùng innerHTML cho dữ liệu người dùng.
 */

export function createEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  options?: {
    className?: string;
    text?: string;
    attrs?: Record<string, string>;
  },
  children?: Array<HTMLElement | Text | null | undefined>,
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (options?.className) {
    el.className = options.className;
  }
  if (options?.text !== undefined) {
    el.textContent = options.text;
  }
  if (options?.attrs) {
    for (const [k, v] of Object.entries(options.attrs)) {
      el.setAttribute(k, v);
    }
  }
  if (children) {
    for (const child of children) {
      if (child) {
        el.appendChild(child);
      }
    }
  }
  return el;
}

export function clearEl(el: HTMLElement): void {
  while (el.firstChild) {
    el.removeChild(el.firstChild);
  }
}

/**
 * Tạo nút tooltip nhỏ (`?`) dễ truy cập bằng chuột, bàn phím và màn hình cảm ứng.
 */
export function createTooltipBadge(tooltipText: string, ariaLabel: string): HTMLElement {
  const wrapper = createEl('span', { className: 'tooltip-wrap' });
  const btn = createEl('button', {
    className: 'tooltip-trigger',
    text: '?',
    attrs: {
      type: 'button',
      'aria-label': ariaLabel,
      'data-tooltip': tooltipText,
      title: tooltipText,
    },
  });
  const bubble = createEl('span', {
    className: 'tooltip-bubble',
    text: tooltipText,
    attrs: { role: 'tooltip' },
  });
  wrapper.append(btn, bubble);
  return wrapper;
}
