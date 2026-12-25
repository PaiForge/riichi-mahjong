import { describe, expect, it } from "vitest";
import { uniqueBy } from "./unique";

describe("uniqueBy", () => {
  it("キーが同じ要素は最初の 1 つだけを残し、元の並び順を保つこと", () => {
    const items = ["b1", "a1", "b2", "c1", "a2"];
    expect(uniqueBy(items, (item) => item.charAt(0))).toEqual([
      "b1",
      "a1",
      "c1",
    ]);
  });

  it("引数の配列を変更しないこと", () => {
    const items = ["a", "a"];
    uniqueBy(items, (item) => item);
    expect(items).toEqual(["a", "a"]);
  });

  it("空配列には空配列を返すこと", () => {
    expect(uniqueBy([], (item: string) => item)).toEqual([]);
  });
});
