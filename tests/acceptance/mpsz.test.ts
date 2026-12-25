import { describe, expect, it } from "vitest";
import {
  formatMpsz,
  parseExtendedMpsz,
  type HaiCode,
  type Tehai,
} from "../../src";
import { unwrapOrThrow } from "../../src/utils/test-helpers";
import { canonical, invalid, valid } from "./mpsz-cases.generated";

/** 面子内の牌はパース時に整列済み。純手牌と面子の順序だけを無視し、重複や副露情報は残す。 */
function contents(hand: Tehai<HaiCode>) {
  return {
    closed: [...hand.closed].sort(),
    exposed: hand.exposed.map((meld) => JSON.stringify(meld)).sort(),
  };
}

describe("Extended MPSZ 仕様への適合性", () => {
  it.each(valid)("受理し、正規化後も手牌と正規形を保つ %j", (input) => {
    const hand = unwrapOrThrow(parseExtendedMpsz(input));
    const normalized = formatMpsz(hand);
    const reparsed = unwrapOrThrow(parseExtendedMpsz(normalized));
    expect(contents(reparsed)).toEqual(contents(hand));
    expect(formatMpsz(reparsed)).toBe(normalized);
  });

  it.each(invalid)("入力全体を拒否する %j", (input) => {
    expect(parseExtendedMpsz(input).isErr()).toBe(true);
  });

  it.each(canonical)(
    "正規形 $input → $canonical",
    ({ input, canonical: expected }) => {
      expect(formatMpsz(unwrapOrThrow(parseExtendedMpsz(input)))).toBe(
        expected,
      );
    },
  );
});
