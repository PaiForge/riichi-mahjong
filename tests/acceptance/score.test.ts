import { describe, expect, it } from "vitest";
import {
  calculateScoreForTehai,
  getPaymentTotal,
  type RuleConfig,
  type ScoreCalculationConfig,
} from "../../src/features/score";
import { createTehai, unwrapOrThrow } from "../../src/utils/test-helpers";
import { HaiKind, type HaiKindId, type Kazehai } from "../../src/types";

// ============================================================================
// テストケース定義
// ============================================================================
// 各ケースの `expected` は符の内訳と役を手で積み上げた飜数・符・支払い合計です。
// 網羅的な期待値は参照実装 (Python mahjong) と突き合わせて凍結した
// score-golden.test.ts が持ち、このファイルは「期待値の根拠を人が読める」代表例と、
// 参照実装では検証できないルール設定の分岐を押さえます。
interface ScoreCase {
  description: string;
  /** 和了牌を除く 13 枚 (拡張 MPSZ) */
  tehai: string;
  agariHai: HaiKindId;
  agariStr: string;
  doraMarkers: HaiKindId[];
  isTsumo: boolean;
  isOya: boolean;
  /** 場風（省略時は東） */
  bakaze?: Kazehai;
  /** ルール差分設定（省略時は既定ルール） */
  ruleConfig?: RuleConfig;
  expected: {
    han: number;
    fu: number;
    /** 支払い合計 (ツモは全員分の合計、ロンは放銃者の支払い) */
    total: number;
  };
}

const CASES: ScoreCase[] = [
  {
    description: "子 門前 平和・ツモ・ドラ1 3飜20符",
    tehai: "234m456m789m23p99s", // 13枚
    agariHai: HaiKind.PinZu4,
    agariStr: "4p",
    doraMarkers: [HaiKind.ManZu1],
    isTsumo: true,
    isOya: false,
    // 子ツモ 3飜20符: 700/1300
    expected: { han: 3, fu: 20, total: 2700 },
  },
  {
    description: "子 門前 断幺九・ロン 1飜40符",
    tehai: "234m456m678m234p3s", // 789mではなく678m
    agariHai: HaiKind.SouZu3,
    agariStr: "3s",
    doraMarkers: [HaiKind.SouZu9],
    isTsumo: false,
    isOya: false,
    // 備考: 234m 456m 678m 234p 3s単騎待ち -> 40符
    expected: { han: 1, fu: 40, total: 1300 },
  },
  {
    description: "子 門前 七対子・混老頭・ツモ 5飜25符",
    tehai: "11m99m11p99p11s99s5z", // 13枚. 5z単騎.
    agariHai: HaiKind.Haku, // 5z
    agariStr: "5z",
    doraMarkers: [HaiKind.PinZu1],
    isTsumo: true,
    isOya: false,
    // 子ツモ 満貫: 2000/4000
    expected: { han: 5, fu: 25, total: 8000 },
  },
  {
    description: "親 門前 役牌・ロン 1飜40符",
    tehai: "123m456p789s11p55z", // 13枚. 55z対子で5z待ち（刻子にするため）。
    // 123m, 456p, 789s, 11p(雀頭), 55z(待ち)。
    // 5zで和了 -> 555z。
    // 20(副底) + 10(面前ロン) + 2(役牌雀頭) -> 32 -> 40符
    agariHai: HaiKind.Haku, // 5z
    agariStr: "5z",
    doraMarkers: [],
    isTsumo: false,
    isOya: true,
    expected: { han: 1, fu: 40, total: 2000 },
  },
  {
    description: "親 門前 場風・自風（連風牌 東）・ロン 2飜40符",
    tehai: "111z234m456p789s1p", // 13枚. 1p単騎.
    // 東場・東家なので 111z は場風1翻 + 自風1翻。
    // 20(副底) + 10(門前ロン) + 8(么九牌の暗刻) + 2(単騎) -> 40 -> 40符
    agariHai: HaiKind.PinZu1,
    agariStr: "1p",
    doraMarkers: [],
    isTsumo: false,
    isOya: true,
    expected: { han: 2, fu: 40, total: 3900 },
  },
  {
    description: "子 門前 自風（南）・ツモ 2飜40符",
    tehai: "222z234m456p789s1p", // 13枚. 1p単騎.
    // 東場・南家なので 222z は自風1翻。門前ツモで門前清自摸和1翻。
    // 20(副底) + 8(么九牌の暗刻) + 2(単騎) + 2(ツモ) -> 32 -> 40符
    agariHai: HaiKind.PinZu1,
    agariStr: "1p",
    doraMarkers: [],
    isTsumo: true,
    isOya: false,
    // 子ツモ 2飜40符: 700/1300
    expected: { han: 2, fu: 40, total: 2700 },
  },
  {
    description: "子 門前 客風牌（西）は役牌にならず 平和・ロン 1飜30符",
    tehai: "33z234m456p789s23s", // 13枚. 33z雀頭（西は東場・南家では客風）
    // 客風牌の雀頭は役牌ではないので平和が成立し、雀頭符も付かない。
    // 20(副底) + 10(門前ロン) -> 30符
    agariHai: HaiKind.SouZu1,
    agariStr: "1s",
    doraMarkers: [],
    isTsumo: false,
    isOya: false,
    expected: { han: 1, fu: 30, total: 1000 },
  },
  // --------------------------------------------------------------------------
  // 和了牌の置き場所が複数ある手（高点法）
  //
  // 同じ面子分解でも、和了牌を雀頭・順子・刻子のどこに入れたと見るかで役・符が
  // 変わる。ライブラリは最も高い解釈を採る必要がある。期待値は役と符を手で
  // 積み上げた値（Primary）で、参照実装は照合用（Secondary）。
  // --------------------------------------------------------------------------
  {
    description:
      "子 門前 雀頭と順子の両方に入る和了牌は平和が付く両面を採る 2飜30符",
    tehai: "3344555m123456s", // 13枚. 345m 345m 55m 123s 456s
    // 5m を 55m に入れると単騎（一盃口のみ 40符）、345m に入れると両面（平和 + 一盃口）。
    // 20(副底) + 10(門前ロン) -> 30符
    agariHai: HaiKind.ManZu5,
    agariStr: "5m",
    doraMarkers: [HaiKind.ManZu8],
    isTsumo: false,
    isOya: false,
    expected: { han: 2, fu: 30, total: 2000 },
  },
  {
    description:
      "子 門前 同じ牌姿でも和了牌が順子にしか入らなければ平和のみ 1飜30符",
    tehai: "3344555m123456s", // 13枚. 234m 345m 55m 123s 456s
    // 2m は 234m にしか入らないので両面。一盃口は無い。
    agariHai: HaiKind.ManZu2,
    agariStr: "2m",
    doraMarkers: [],
    isTsumo: false,
    isOya: false,
    expected: { han: 1, fu: 30, total: 1000 },
  },
  {
    description: "子 門前 雀頭と順子の両方に入るが単騎のほうが符が高い 3飜60符",
    tehai: "3455m999p666s111z", // 13枚. 345m 55m 999p 666s 111z
    // 刻子があるので平和は付かず、5m は単騎（+2符）で 60符、両面なら 50符。
    // 20(副底) + 10(門前ロン) + 8(999p) + 4(666s) + 8(111z) + 2(単騎) = 52 -> 60符
    // 場風(東) 1翻 + 三暗刻 2翻。
    agariHai: HaiKind.ManZu5,
    agariStr: "5m",
    doraMarkers: [],
    isTsumo: false,
    isOya: false,
    expected: { han: 3, fu: 60, total: 7700 },
  },
  {
    description:
      "子 門前 刻子と順子の両方に入る和了牌は刻子を暗刻に残す 1飜50符",
    tehai: "22234m555z678s33s", // 13枚. 222m 234m 555z 678s 33s
    // 2m を 222m に入れるとロンで明刻（2符）、234m に入れると両面で 222m は暗刻（4符）。
    // 20(副底) + 10(門前ロン) + 4(222m 暗刻) + 8(555z 暗刻) = 42 -> 50符。白 1翻。
    agariHai: HaiKind.ManZu2,
    agariStr: "2m",
    doraMarkers: [],
    isTsumo: false,
    isOya: false,
    expected: { han: 1, fu: 50, total: 1600 },
  },
  {
    description: "子 門前 刻子と順子の両方に入る和了牌で三暗刻を残す 2飜60符",
    tehai: "11123m999p555s66z", // 13枚. 111m 123m 999p 555s 66z
    // 1m を 111m に入れると明刻で暗刻 2 つ（役なし）、123m に入れると三暗刻。
    // 20(副底) + 10(門前ロン) + 8(111m) + 8(999p) + 4(555s) + 2(發の雀頭) = 52 -> 60符
    agariHai: HaiKind.ManZu1,
    agariStr: "1m",
    doraMarkers: [],
    isTsumo: false,
    isOya: false,
    expected: { han: 2, fu: 60, total: 3900 },
  },
  {
    description: "子 門前 2つの順子に入る和了牌は平和が付く両面を採る 1飜30符",
    tehai: "12345m456p678s99p", // 13枚. 123m 345m 456p 678s 99p
    // 3m を 123m に入れると辺張（役なし）、345m に入れると両面で平和。
    agariHai: HaiKind.ManZu3,
    agariStr: "3m",
    doraMarkers: [],
    isTsumo: false,
    isOya: false,
    expected: { han: 1, fu: 30, total: 1000 },
  },
  // --------------------------------------------------------------------------
  // ルール設定の分岐（参照実装では検証できない側）
  //
  // 参照実装は連風牌の雀頭を常に 4 符、複数の役満を常に合算するため、凍結した
  // ゴールデンケースはその設定での値になっている。既定ルール（2 符・合算なし）の
  // 側はここで代表例を手計算で押さえる。
  // --------------------------------------------------------------------------
  {
    description:
      "親 門前 連風牌（東）の雀頭は既定ルールでは2符 役牌（中）・ロン 1飜40符",
    tehai: "23m456p789s777z11z", // 13枚. 4m を 234m に入れる両面。
    // 20(副底) + 10(門前ロン) + 8(777z 暗刻) + 2(連風牌雀頭) = 40 -> 40符
    agariHai: HaiKind.ManZu4,
    agariStr: "4m",
    doraMarkers: [],
    isTsumo: false,
    isOya: true,
    expected: { han: 1, fu: 40, total: 2000 },
  },
  {
    description:
      "親 門前 連風牌（東）の雀頭は doubleWindJantouFu=4 で4符 役牌（中）・ロン 1飜50符",
    tehai: "23m456p789s777z11z",
    // 20(副底) + 10(門前ロン) + 8(777z 暗刻) + 4(連風牌雀頭) = 42 -> 50符
    agariHai: HaiKind.ManZu4,
    agariStr: "4m",
    doraMarkers: [],
    isTsumo: false,
    isOya: true,
    ruleConfig: { doubleWindJantouFu: 4 },
    expected: { han: 1, fu: 50, total: 2400 },
  },
  {
    description:
      "子 副露 大三元 + 字一色 は既定ルールでは役満1つ分・ロン 32000点",
    tehai: "555z666z777z2z[1=11z]", // 13枚相当. 2z 単騎。ポンがあるので四暗刻は付かない。
    // 20(副底) + 8x3(字牌の暗刻) + 4(字牌の明刻) + 2(自風の雀頭) + 2(単騎) = 52 -> 60符
    agariHai: HaiKind.Nan,
    agariStr: "2z",
    doraMarkers: [],
    isTsumo: false,
    isOya: false,
    expected: { han: 26, fu: 60, total: 32000 },
  },
  {
    description:
      "子 副露 大三元 + 字一色 は fukugouYakuman で役満2つ分・ロン 64000点",
    tehai: "555z666z777z2z[1=11z]",
    agariHai: HaiKind.Nan,
    agariStr: "2z",
    doraMarkers: [],
    isTsumo: false,
    isOya: false,
    ruleConfig: { fukugouYakuman: true },
    expected: { han: 26, fu: 60, total: 64000 },
  },
];
// ============================================================================

describe("受け入れテスト: 点数計算の代表例", () => {
  CASES.forEach((c) => {
    it(`${c.description} -> ${c.expected.total}点`, () => {
      const config: ScoreCalculationConfig = {
        agariHai: c.agariHai,
        isTsumo: c.isTsumo,
        jikaze: c.isOya ? HaiKind.Ton : HaiKind.Nan,
        bakaze: c.bakaze ?? HaiKind.Ton,
        doraMarkers: c.doraMarkers,
        ...(c.ruleConfig ? { ruleConfig: c.ruleConfig } : {}),
      };

      // calculateScoreForTehai は和了牌を含む 14 枚 (Tehai14) を受け取るため、
      // 13 枚の手牌文字列に和了牌を連結して作成する。
      const tehai14 = createTehai(c.tehai + c.agariStr);

      const score = unwrapOrThrow(calculateScoreForTehai(tehai14, config));

      expect(score.han, "飜数が期待値と異なります").toBe(c.expected.han);
      expect(score.fu, "符が期待値と異なります").toBe(c.expected.fu);
      expect(
        getPaymentTotal(score.payment),
        "支払い合計が期待値と異なります",
      ).toBe(c.expected.total);
    });
  });
});
