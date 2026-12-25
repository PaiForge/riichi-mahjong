/**
 * キーが同じ要素を最初の 1 つだけ残して返す（重複の除去）。
 *
 * 元の並び順を保ち、引数の配列は変更しない。
 *
 * @param items 要素の列
 * @param keyOf 要素の同一性を表すキーを返す関数
 * @returns キーごとに最初の要素だけを残した新しい配列
 */
export function uniqueBy<T>(
  items: readonly T[],
  keyOf: (item: T) => string,
): T[] {
  const { kept } = items.reduce<{
    readonly kept: readonly T[];
    readonly seen: ReadonlySet<string>;
  }>(
    (acc, item) => {
      const key = keyOf(item);
      return acc.seen.has(key)
        ? acc
        : { kept: [...acc.kept, item], seen: new Set([...acc.seen, key]) };
    },
    { kept: [], seen: new Set() },
  );
  return [...kept];
}
