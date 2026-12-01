/**
 * Xuất chuỗi SVG (ví dụ bản vẽ kỹ thuật 2D nhìn bên & nhìn từ trên) sang ảnh PNG sắc nét.
 */
export async function exportSvgMarkupToPng(
  svgMarkup: string,
  fileName: string,
  scale = 2,
): Promise<void> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgMarkup, 'image/svg+xml');
  const svgEl = doc.documentElement;
  const viewBox = svgEl.getAttribute('viewBox') ?? '0 0 800 600';
  const parts = viewBox.trim().split(/\s+/).map(Number);
  const width = parts[2] && Number.isFinite(parts[2]) ? parts[2] : 800;
  const height = parts[3] && Number.isFinite(parts[3]) ? parts[3] : 600;

  // Đảm bảo SVG có width/height pixel tường minh khi nạp vào Image
  svgEl.setAttribute('width', String(Math.round(width)));
  svgEl.setAttribute('height', String(Math.round(height)));
  const serialized = new XMLSerializer().serializeToString(svgEl);

  const blob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Không thể render SVG thành ảnh PNG.'));
      image.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Trình duyệt không hỗ trợ Canvas 2D.');
    }
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/png');
    });
    if (!pngBlob) {
      throw new Error('Không thể tạo dữ liệu ảnh PNG.');
    }

    const downloadUrl = URL.createObjectURL(pngBlob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(downloadUrl);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Tải xuống nội dung văn bản (SVG / JSON) thành file cục bộ.
 */
export function downloadTextFile(content: string, mimeType: string, fileName: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
