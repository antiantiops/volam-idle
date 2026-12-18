// Bảy mẫu Bạch Kim cấp 0 đã xác minh; 5296 lệch mã dòng giữa hai đầu cặp nhưng vẫn là dữ liệu overload.
const ALLOWED = new Set([85, 139, 227, 233, 243]);

export function platinumLevelZero(item) {
  if (item.quality !== "platinum" || !(item.line >= 4835 && item.line <= 4840 || item.line === 5296)) return null;
  const byColumn = new Map(item.magic.map(({ column, fields }) => [column, fields]));
  const result = [];
  for (let col = 46; col <= 56; col += 2) {
    const lo = byColumn.get(col), hi = byColumn.get(col + 1);
    const scaledOverload = item.line === 5296;
    if (!lo || !hi || (!scaledOverload && lo[0] !== hi[0]) || !ALLOWED.has(lo[0])) continue;
    if (Number.isSafeInteger(lo[1]) && Number.isSafeInteger(hi[1]) && lo[1] === lo[2] && hi[1] === hi[2]) result.push([lo[0], lo[1], lo[1]]);
  }
  return result;
}
