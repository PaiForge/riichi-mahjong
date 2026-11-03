import { describe, expect, it } from "vitest";
import {
  HaiKind,
  calculateScoreForTehai,
  getPaymentTotal,
  parseExtendedMpsz,
  tehaiToHaiKindId,
  validateTehai14,
  type HaiKindId,
  type Kazehai,
  type RuleConfig,
  type ScoreCalculationConfig,
} from "../../src";
import { unwrapOrThrow } from "../../src/utils/test-helpers";
import { SCORE_GOLDEN_CASES } from "./score-golden-cases.generated";
import type { GoldenKaze, ScoreGoldenCase } from "./score-golden-types";

/**
 * 参照実装 (Python mahjong) に合わせたルール設定。
 * 参照実装は連風牌の雀頭を常に 4 符とし、複数の役満を合算するため、
 * 凍結した期待値はこの設定での値になっている。
 */
const REFERENCE_RULE_CONFIG: RuleConfig = {
  doubleWindJantouFu: 4,
  fukugouYakuman: true,
};

const KAZE: Readonly<Record<GoldenKaze, Kazehai>> = {
  Ton: HaiKind.Ton,
  Nan: HaiKind.Nan,
  Sha: HaiKind.Sha,
  Pei: HaiKind.Pei,
};

function describeCase(c: ScoreGoldenCase): string {
  const [mpsz, agariHai, isTsumo, bakaze, jikaze, doraMarkers] = c;
  return `${mpsz} 和了${agariHai} ${isTsumo ? "ツモ" : "ロン"} 場${bakaze} 自${jikaze} ドラ表示[${doraMarkers.join(",")}]`;
}

function verify(c: ScoreGoldenCase, ruleConfig: RuleConfig | undefined): void {
  const [mpsz, agariHai, isTsumo, bakaze, jikaze, doraMarkers, expected] = c;
  const tehai = unwrapOrThrow(
    validateTehai14(tehaiToHaiKindId(unwrapOrThrow(parseExtendedMpsz(mpsz)))),
  );
  // 凍結データの牌種 ID は検証済みの手牌から来ているため、型だけ合わせる
  const config: ScoreCalculationConfig = {
    agariHai: agariHai as HaiKindId,
    isTsumo,
    bakaze: KAZE[bakaze],
    jikaze: KAZE[jikaze],
    doraMarkers: doraMarkers as readonly HaiKindId[],
    ...(ruleConfig ? { ruleConfig } : {}),
  };
  const result = calculateScoreForTehai(tehai, config);

  if (expected === null) {
    expect(result.isErr(), "役なしのはずが和了になりました").toBe(true);
    return;
  }
  const score = unwrapOrThrow(result);
  const [yaku, han, fu, total] = expected;
  const actualYaku = score.detail.yakuResult
    .map(([name, h]) => `${name}:${h}`)
    .sort()
    .join(",");
  expect(actualYaku, "役リストが期待値と異なります").toBe(yaku);
  if (han !== null) expect(score.han, "翻数が期待値と異なります").toBe(han);
  if (fu !== null) expect(score.fu, "符が期待値と異なります").toBe(fu);
  expect(getPaymentTotal(score.payment), "支払い合計が期待値と異なります").toBe(
    total,
  );
}

describe("受け入れテスト: 点数計算のゴールデンケース", () => {
  it("ケースが凍結されている", () => {
    expect(SCORE_GOLDEN_CASES.length).toBeGreaterThan(0);
  });

  describe("参照実装に合わせたルール設定（連風牌雀頭 4 符・複合役満の合算あり）", () => {
    it.each(SCORE_GOLDEN_CASES.map((c) => [describeCase(c), c] as const))(
      "%s",
      (_, c) => {
        verify(c, REFERENCE_RULE_CONFIG);
      },
    );
  });

  describe("既定のルール設定（設定に影響されないケースのみ）", () => {
    const insensitive = SCORE_GOLDEN_CASES.filter((c) => c[7] === "");
    it.each(insensitive.map((c) => [describeCase(c), c] as const))(
      "%s",
      (_, c) => {
        verify(c, undefined);
      },
    );
  });
});
