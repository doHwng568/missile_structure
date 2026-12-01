import * as THREE from 'three';

/**
 * Tạo nhãn văn bản dạng THREE.Sprite từ Canvas 2D để luôn hiển thị rõ trên WebGL
 * và đi kèm trực tiếp trong ảnh chụp PNG.
 */
export function createLabelSprite(
  label: string,
  accentHex: string,
  widthMm = 68,
): THREE.Sprite | null {
  if (typeof document === 'undefined') {
    return null;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Nền bo tròn bán trong suốt
  const pad = 4;
  const w = canvas.width - pad * 2;
  const h = canvas.height - pad * 2;
  const r = 14;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.moveTo(pad + r, pad);
  ctx.lineTo(pad + w - r, pad);
  ctx.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
  ctx.lineTo(pad + w, pad + h - r);
  ctx.quadraticCurveTo(pad + w, pad + h, pad + w - r, pad + h);
  ctx.lineTo(pad + r, pad + h);
  ctx.quadraticCurveTo(pad, pad + h, pad, pad + h - r);
  ctx.lineTo(pad, pad + r);
  ctx.quadraticCurveTo(pad, pad, pad + r, pad);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Cắt ngắn nếu tên quá dài để giữ chữ rõ ràng
  const display = label.length > 20 ? `${label.slice(0, 18)}…` : label;
  ctx.fillText(display, canvas.width / 2, canvas.height / 2 + 1);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  texture.colorSpace = THREE.SRGBColorSpace;

  const mat = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: false,
    depthWrite: false,
  });

  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(widthMm, widthMm * (canvas.height / canvas.width), 1);
  sprite.renderOrder = 15;
  return sprite;
}
