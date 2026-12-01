import * as THREE from 'three';

function disposeSingleMaterial(mat: unknown): void {
  if (!(mat instanceof THREE.Material)) {
    return;
  }
  const record = mat as unknown as Record<string, unknown>;
  const textureKeys = [
    'map',
    'alphaMap',
    'aoMap',
    'bumpMap',
    'emissiveMap',
    'normalMap',
    'roughnessMap',
  ];
  for (const key of textureKeys) {
    const tex = record[key];
    if (tex instanceof THREE.Texture) {
      tex.dispose();
    }
  }
  mat.dispose();
}

function disposeMaterialOrList(mat: unknown): void {
  if (Array.isArray(mat)) {
    for (const item of mat) {
      disposeSingleMaterial(item);
    }
  } else {
    disposeSingleMaterial(mat);
  }
}

/**
 * Giải phóng triệt để toàn bộ Geometry, Material và Texture trong cây Object3D
 * để tránh rò rỉ bộ nhớ GPU khi người dùng kéo thanh trượt hoặc đổi thông số liên tục.
 */
export function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const candidate = obj as { geometry?: unknown; material?: unknown };
    if (candidate.geometry instanceof THREE.BufferGeometry) {
      candidate.geometry.dispose();
    }
    if (candidate.material !== undefined) {
      disposeMaterialOrList(candidate.material);
    }
  });
  root.clear();
}
