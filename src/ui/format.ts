/**
 * Hàm định dạng số an toàn cho giao diện, không bao giờ để lộ NaN hay Infinity.
 */
export function formatNum(value: number | null | undefined, decimals = 1, fallback = '—'): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return fallback;
  }
  const fixed = value.toFixed(decimals);
  // Tránh hiển thị "-0.0" khi làm tròn giá trị rất gần 0
  return fixed === `-0.${'0'.repeat(decimals)}` || fixed === '-0' ? (0).toFixed(decimals) : fixed;
}

/**
 * Định dạng giá trị kèm dấu +/- rõ ràng.
 */
export function formatSigned(
  value: number | null | undefined,
  decimals = 1,
  fallback = '—',
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return fallback;
  }
  const absFormatted = Math.abs(value).toFixed(decimals);
  if (Number(absFormatted) === 0) {
    return (0).toFixed(decimals);
  }
  return value > 0 ? `+${absFormatted}` : `-${absFormatted}`;
}
