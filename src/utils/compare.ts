/**
 * 2 つの列を辞書式に比較する（辞書式比較）。
 *
 * 先頭から要素どうしを `compareItem` で比べ、最初に差が出た位置の結果を返す。
 * 一方が他方の接頭辞なら短い方が先。`Array.prototype.sort` の比較関数として使える。
 *
 * @param a 列
 * @param b 列
 * @param compareItem 要素の比較関数（負なら x が先、正なら y が先、0 なら同じ）
 * @returns 負なら a が先、正なら b が先、0 なら同じ列
 */
export function compareLexicographically<T>(
  a: readonly T[],
  b: readonly T[],
  compareItem: (x: T, y: T) => number,
): number {
  const common = Math.min(a.length, b.length);
  for (let i = 0; i < common; i += 1) {
    const x = a[i];
    const y = b[i];
    if (x === undefined || y === undefined) break;
    const diff = compareItem(x, y);
    if (diff !== 0) return diff;
  }
  return a.length - b.length;
}
