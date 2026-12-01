/**
 * Kiểu dữ liệu cho góc nhìn và tùy chọn hiển thị của mô hình 3D (Giai đoạn 3).
 * Quy ước ánh xạ từ hệ tọa độ tên lửa (x: mũi->đuôi, y: sải phải, z: lên)
 * sang hệ tọa độ Three.js (Y-up thuận tay phải):
 *   X_three = x_rocket
 *   Y_three = z_rocket
 *   Z_three = -y_rocket
 */

export type CameraPreset = 'front' | 'back' | 'side' | 'top' | 'iso';

export interface View3DOptions {
  translucentShell: boolean;
  showComponents: boolean;
  showLabels: boolean;
  showAero: boolean;
  showGrid: boolean;
  elevonPitchDeg: number;
  elevonRollDeg: number;
}

export interface CameraPose {
  position: [number, number, number];
  target: [number, number, number];
  up: [number, number, number];
}
