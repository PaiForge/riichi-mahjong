import { describe, it, expect } from "vitest";
import { chuurenPoutouDefinition } from "./chuuren-poutou";
import {
  createHouraContext,
  createMentsuStructureFromMpsz,
} from "../../../../utils/test-helpers";
import { HaiKind } from "../../../../types";
import type { HouraContext } from "../../types";

describe("九蓮宝燈（チューレンポートー）の判定", () => {
  const mockContextMenzen: HouraContext = createHouraContext();

  const mockContextOpen: HouraContext = createHouraContext({
    isMenzen: false,
  });

  it("1112345678999 + 1枚の形（純正九蓮宝燈含む）で成立すること", () => {
    // 1111m 2345678 999m (1m待ち, 1mで和了)
    // 九蓮宝燈は分解結果にかかわらず、元の手牌構成で判定するため
    // 任意の分解結果を渡してチェックする
    const hand = createMentsuStructureFromMpsz("1111m2345678m999m");

    expect(chuurenPoutouDefinition.isSatisfied(hand, mockContextMenzen)).toBe(
      true,
    );
    expect(chuurenPoutouDefinition.getHansu(hand, mockContextMenzen)).toBe(13);
  });

  it("1112345678999 + 5枚の形でも成立すること", () => {
    // 111m 234 55 678 999m (5m待ち, 5mで和了)
    const hand = createMentsuStructureFromMpsz("111m234m55m678m999m");

    expect(chuurenPoutouDefinition.isSatisfied(hand, mockContextMenzen)).toBe(
      true,
    );
    expect(chuurenPoutouDefinition.getHansu(hand, mockContextMenzen)).toBe(13);
  });

  it("門前でない場合（鳴きあり）は不成立", () => {
    // 形は九蓮宝燈だが、暗槓を除く副露がある場合は不成立（門前役）
    // ただし九蓮宝燈の定義上、鳴いてこの形を作ることは通常不可能（1-9全て揃えるため）
    // テストとしてフラグチェックを行う
    const hand = createMentsuStructureFromMpsz("1111m2345678m999m");

    expect(chuurenPoutouDefinition.isSatisfied(hand, mockContextOpen)).toBe(
      false,
    );
    expect(chuurenPoutouDefinition.getHansu(hand, mockContextOpen)).toBe(0);
  });

  it("暗槓を含む場合は不成立（門前でも 14 枚の形にならない）", () => {
    // 111m 234m 567m 88m (9999m): 数字の出現数は 1112345678999 を満たすが槓子を含む
    const hand = createMentsuStructureFromMpsz("111m234m567m88m(9999m)");

    expect(chuurenPoutouDefinition.isSatisfied(hand, mockContextMenzen)).toBe(
      false,
    );
    expect(chuurenPoutouDefinition.getHansu(hand, mockContextMenzen)).toBe(0);
  });

  it("清一色でない場合は不成立", () => {
    // 111m 234m 567m 888p 99p (筒子が混ざる、しかし面子手として成立する形)
    const hand = createMentsuStructureFromMpsz("111m234m567m888p99p");

    expect(chuurenPoutouDefinition.isSatisfied(hand, mockContextMenzen)).toBe(
      false,
    );
  });

  it("1が3枚未満の場合は不成立", () => {
    // 11m 234m 456m 789m 999m (1が2枚)
    const hand = createMentsuStructureFromMpsz("11m234m456m789m999m"); // 14枚

    expect(chuurenPoutouDefinition.isSatisfied(hand, mockContextMenzen)).toBe(
      false,
    );
  });

  describe("純正九蓮宝燈（九面待ち）ダブルルール", () => {
    const contextWithRule = (agariHai: HouraContext["agariHai"]) => ({
      ...mockContextMenzen,
      agariHai,
      yakumanRuleConfig: { junseiChuurenPoutou: true },
    });

    it("純正形（和了前が1112345678999）は、ルール有効なら26翻（ダブル役満）であること", () => {
      // 1112345678999m + 1m（和了前が純正形の九面待ち）
      const hand = createMentsuStructureFromMpsz("1111m2345678m999m");

      expect(
        chuurenPoutouDefinition.getHansu(hand, contextWithRule(HaiKind.ManZu1)),
      ).toBe(26);
    });

    it("純正形の5待ちも、ルール有効なら26翻であること", () => {
      // 1112345678999m + 5m
      const hand = createMentsuStructureFromMpsz("111m234m55m678m999m");

      expect(
        chuurenPoutouDefinition.getHansu(hand, contextWithRule(HaiKind.ManZu5)),
      ).toBe(26);
    });

    it("純正でない九蓮宝燈（和了前に対子があり待ちが狭い形）は、ルール有効でも13翻であること", () => {
      // 和了前: 1112245678999m（3m待ち）→ 3mで和了
      const hand = createMentsuStructureFromMpsz("11122345678999m");

      expect(chuurenPoutouDefinition.isSatisfied(hand, mockContextMenzen)).toBe(
        true,
      );
      expect(
        chuurenPoutouDefinition.getHansu(hand, contextWithRule(HaiKind.ManZu3)),
      ).toBe(13);
    });

    it("純正形でも、既定（ルール設定なし）では13翻であること", () => {
      const hand = createMentsuStructureFromMpsz("1111m2345678m999m");

      expect(chuurenPoutouDefinition.getHansu(hand, mockContextMenzen)).toBe(
        13,
      );
    });
  });
});
