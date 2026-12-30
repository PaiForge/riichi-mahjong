import { describe, it, expect } from "vitest";
import { getDoraNext, getDoraHai, countDora } from "./dora";
import { HAI_KIND_IDS, HaiKind } from "../types";
import {
  createScoreCalculationConfig,
  createTehai,
} from "../utils/test-helpers";

describe("dora", () => {
  describe("getDoraNext", () => {
    it("数牌の次は+1", () => {
      expect(getDoraNext(HaiKind.ManZu1)).toBe(HaiKind.ManZu2);
      expect(getDoraNext(HaiKind.PinZu5)).toBe(HaiKind.PinZu6);
      expect(getDoraNext(HaiKind.SouZu8)).toBe(HaiKind.SouZu9);
    });

    it("数牌の9の次は1", () => {
      expect(getDoraNext(HaiKind.ManZu9)).toBe(HaiKind.ManZu1);
      expect(getDoraNext(HaiKind.PinZu9)).toBe(HaiKind.PinZu1);
      expect(getDoraNext(HaiKind.SouZu9)).toBe(HaiKind.SouZu1);
    });

    it("風牌のループ (東南西北)", () => {
      expect(getDoraNext(HaiKind.Ton)).toBe(HaiKind.Nan);
      expect(getDoraNext(HaiKind.Nan)).toBe(HaiKind.Sha);
      expect(getDoraNext(HaiKind.Sha)).toBe(HaiKind.Pei);
      expect(getDoraNext(HaiKind.Pei)).toBe(HaiKind.Ton);
    });

    it("三元牌のループ (白發中)", () => {
      expect(getDoraNext(HaiKind.Haku)).toBe(HaiKind.Hatsu);
      expect(getDoraNext(HaiKind.Hatsu)).toBe(HaiKind.Chun);
      expect(getDoraNext(HaiKind.Chun)).toBe(HaiKind.Haku);
    });
  });

  describe("countDora", () => {
    it("手牌に含まれるドラの数を返す", () => {
      // Tehai: 123m 456p 789s 11z 222z
      const tehai = createTehai("123m456p789s11z222z");
      // Indicator: 9m (Dora: 1m), 3p (Dora: 4p), Pei (Dora: Ton=1z)
      const indicators = [HaiKind.ManZu9, HaiKind.PinZu3, HaiKind.Pei];
      // Dora in hand:
      // 1m: 1
      // 4p: 1
      // Ton (1z): 2
      // Total: 4
      expect(countDora(tehai, indicators)).toBe(4);
    });

    it("副露した牌もカウントする", () => {
      // Tehai: 123m [456p] 789s ...
      const tehai = createTehai("123m789s11z[4-56p]");
      // Indicator: 3p (Dora: 4p)
      const indicators = [HaiKind.PinZu3];
      // 4p in [456p] is 1.
      expect(countDora(tehai, indicators)).toBe(1);
    });

    it("槓子内のドラも4枚すべてカウントする", () => {
      // Tehai: [1111m] (Kan)
      const tehai = createTehai("234s99s[1=111m]");
      // Indicator: 9m (Dora: 1m)
      const indicators = [HaiKind.ManZu9];
      // 1m x4 = 4
      expect(countDora(tehai, indicators)).toBe(4);
    });

    it("複数のドラ表示牌に対応する", () => {
      // Tehai: 111m
      const tehai = createTehai("111m234s567p11z22z");
      // Indicators: 9m (Dora 1m), 9m (Dora 1m) -> Double Dora
      const indicators = [HaiKind.ManZu9, HaiKind.ManZu9];
      // 1m x 3 tiles. Each is doublg dora. Total 3 * 2 = 6?
      // Logic: for each tile, check if it matches ANY doraHai.
      // My logic:
      /*
            for (const hai of tehai.closed) {
              for (const dora of doraHais) {
                if (hai === dora) count++;
              }
            }
            */
      // If doraHais = [1m, 1m].
      // For tile 1m: matches dora[0] (+1), dora[1] (+1). Total +2.
      // Valid.
      expect(countDora(tehai, indicators)).toBe(6);
    });
  });

  describe("getDoraHai", () => {
    it("ルール設定が無ければ全34牌種で getDoraNext と一致すること", () => {
      expect(HAI_KIND_IDS).toHaveLength(34);
      for (const indicator of HAI_KIND_IDS) {
        expect(getDoraHai(indicator)).toBe(getDoraNext(indicator));
        expect(getDoraHai(indicator, {})).toBe(getDoraNext(indicator));
        expect(getDoraHai(indicator, { manzuDoraCycle: "all" })).toBe(
          getDoraNext(indicator),
        );
      }
    });

    it("萬子が老頭牌だけの送りでは一萬の次が九萬、九萬の次が一萬になること", () => {
      const ruleConfig = { manzuDoraCycle: "routou" } as const;

      expect(getDoraHai(HaiKind.ManZu1, ruleConfig)).toBe(HaiKind.ManZu9);
      expect(getDoraHai(HaiKind.ManZu9, ruleConfig)).toBe(HaiKind.ManZu1);
    });

    it("萬子が老頭牌だけの送りでも筒子・索子・字牌は標準の送りのままであること", () => {
      const others = HAI_KIND_IDS.filter((kind) => kind > HaiKind.ManZu9);

      expect(others).toHaveLength(25);
      for (const indicator of others) {
        expect(getDoraHai(indicator, { manzuDoraCycle: "routou" })).toBe(
          getDoraNext(indicator),
        );
      }
    });

    it("萬子が老頭牌だけの送りでも、卓に無い二萬の表示牌には標準の送りの三萬を返すこと", () => {
      expect(getDoraHai(HaiKind.ManZu2, { manzuDoraCycle: "routou" })).toBe(
        HaiKind.ManZu3,
      );
    });
  });

  describe("countDora の数え方の設定 (CountDoraOptions)", () => {
    // 北を2枚含む手
    const peiTehai = createTehai("123m456p789s11144z");
    // 九萬を2枚、一萬を含まない手
    const kyuumanTehai = createTehai("99m123456p789s111z");

    it("第3引数を省略すると、空の設定や抜き0枚と同じく手牌のドラだけを数えること", () => {
      const indicators = [HaiKind.Sha, HaiKind.PinZu3];

      // 北2枚 + 4p 1枚
      expect(countDora(peiTehai, indicators)).toBe(3);
      expect(countDora(peiTehai, indicators, {})).toBe(3);
      expect(countDora(peiTehai, indicators, { nukiPeiCount: 0 })).toBe(3);
    });

    it("表示牌が西なら、手牌の北に抜いた北の枚数を足すこと", () => {
      // 手牌の北2枚 + 抜いた北2枚（抜いた北そのものの翻は含まない）
      expect(countDora(peiTehai, [HaiKind.Sha], { nukiPeiCount: 2 })).toBe(4);
    });

    it("西の表示牌が2枚あれば、抜いた北1枚につき2を足すこと", () => {
      const indicators = [HaiKind.Sha, HaiKind.Sha];
      const base = countDora(peiTehai, indicators);

      expect(countDora(peiTehai, indicators, { nukiPeiCount: 1 })).toBe(
        base + 2,
      );
    });

    it("表示牌が西以外なら、抜いた北そのものの翻も含めて何も足さないこと", () => {
      expect(countDora(peiTehai, [], { nukiPeiCount: 4 })).toBe(0);
      // 表示牌が北ならドラは東（手牌に3枚）
      expect(countDora(peiTehai, [HaiKind.Pei], { nukiPeiCount: 4 })).toBe(3);
    });

    it("萬子が老頭牌だけの送りでは、表示牌が一萬のとき手牌の九萬を数えること", () => {
      expect(countDora(kyuumanTehai, [HaiKind.ManZu1])).toBe(0);
      expect(
        countDora(kyuumanTehai, [HaiKind.ManZu1], {
          ruleConfig: { manzuDoraCycle: "routou" },
        }),
      ).toBe(2);
    });

    it("点数計算コンフィグをそのまま渡して裏ドラを数えられること", () => {
      const config = createScoreCalculationConfig({
        nukiPeiCount: 1,
        ruleConfig: { manzuDoraCycle: "routou", kiriageMangan: true },
      });

      // 九萬2枚 + 抜いた北1枚に重なる分
      expect(
        countDora(kyuumanTehai, [HaiKind.ManZu1, HaiKind.Sha], config),
      ).toBe(3);
    });
  });
});
