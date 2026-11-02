import { describe, it, expect } from "vitest";
import { calculateShanten } from "./index";
import { HaiKind } from "../../types";
import { createTehai13FromMpsz } from "../../utils/test-helpers";

describe("calculateShanten (Integration)", () => {
  describe("デフォルトの挙動（全てのフラグが有効）", () => {
    it("七対子の手が最善の場合、七対子のシャンテン数を返すこと", () => {
      // 11 22 33 44 55 66 7 (七対子 聴牌: 0, 面子手: 良好(一盃口?) 0?)
      // 11, 44, 77, 11, 44, 77, 9 (七対子 聴牌: 0. 面子手: 3シャンテン ※単体テストで確認済)
      const tehai = createTehai13FromMpsz("114477m225588p9s");
      const res = calculateShanten(tehai);
      expect(res.isOk()).toBe(true);
      if (res.isOk()) expect(res.value).toBe(0);
    });

    it("七対子が面子手より少ないシャンテン数の場合、七対子の値を返すこと", () => {
      // 対子は 11p・44p の2組 (七対子 4シャンテン, 面子手 5シャンテン)
      // 期待値は Python mahjong 1.4.0 の結果と一致することを確認済み
      const tehai = createTehai13FromMpsz("59m1144589p16s14z");
      const res = calculateShanten(tehai);
      expect(res.isOk()).toBe(true);
      if (res.isOk()) expect(res.value).toBe(4);
    });

    it("国士無双の手が最善の場合、国士無双のシャンテン数を返すこと", () => {
      // 19m 19p 19s 1234567z (国士無双 聴牌: 0)
      const tehai = createTehai13FromMpsz("19m19p19s1234567z");
      const res = calculateShanten(tehai);
      expect(res.isOk()).toBe(true);
      if (res.isOk()) expect(res.value).toBe(0);
    });

    it("面子手の手が最善の場合、面子手のシャンテン数を返すこと", () => {
      // 123m 456m 789p 11s 23s (面子手 聴牌: 0)
      const tehai = createTehai13FromMpsz("123456m789p1123s");
      const res = calculateShanten(tehai);
      expect(res.isOk()).toBe(true);
      if (res.isOk()) expect(res.value).toBe(0);
    });
  });

  describe("フラグ制御", () => {
    it("useChiitoitsu=false の場合、七対子の形でも面子手として評価されること", () => {
      // 11 22 33 44 55 66 7 (七対子 聴牌: 0)
      const tehai = createTehai13FromMpsz("114477m225588p9s");

      // Chiitoitsu無効なら 3 (面子手としての結果)
      const res = calculateShanten(tehai, false, true);
      expect(res.isOk()).toBe(true);
      if (res.isOk()) expect(res.value).toBe(3);
    });

    it("useKokushi=false の場合、国士無双の形でも面子手として評価されること", () => {
      // 19m 19p 19s 1234567z (国士無双 聴牌: 0)
      const tehai = createTehai13FromMpsz("19m19p19s1234567z");

      // Kokushi無効なら、七対子のシャンテン数(6)と面子手のシャンテン数(8)の最小値 -> 6
      const res1 = calculateShanten(tehai, true, false);
      expect(res1.isOk()).toBe(true);
      if (res1.isOk()) expect(res1.value).toBe(6);

      // 七対子も無効なら 8 (面子手としての結果)
      const res2 = calculateShanten(tehai, false, false);
      expect(res2.isOk()).toBe(true);
      if (res2.isOk()) expect(res2.value).toBe(8);
    });
  });

  describe("エラーハンドリング", () => {
    it("バリデーションエラーが伝播すること", () => {
      // 14 tiles
      const badTehai = {
        closed: Array(14).fill(HaiKind.ManZu1),
        exposed: [],
      };
      // Note: calculateShanten calls validateTehai13
      // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-argument
      const res = calculateShanten(badTehai as any);
      expect(res.isErr()).toBe(true);
    });
  });
});
