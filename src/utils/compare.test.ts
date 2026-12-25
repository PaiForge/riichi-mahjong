import { describe, expect, it } from "vitest";
import { compareLexicographically } from "./compare";

const byNumber = (x: number, y: number): number => x - y;

const CASES: [readonly number[], readonly number[], number][] = [
  [[1, 2, 3], [1, 2, 3], 0], // 同じ列
  [[1, 2, 3], [1, 3, 0], -1], // 最初に差が出た位置で決まる
  [[2], [1, 9, 9], 1], // 長さより先頭の差が優先される
  [[1, 2], [1, 2, 3], -1], // 接頭辞なら短い方が先
  [[], [], 0], // 空どうし
];

describe("compareLexicographically", () => {
  it.each(CASES)("%j と %j の比較結果の符号が %i であること", (a, b, sign) => {
    expect(Math.sign(compareLexicographically(a, b, byNumber))).toBe(sign);
    expect(Math.sign(compareLexicographically(b, a, byNumber))).toBe(0 - sign);
  });
});
