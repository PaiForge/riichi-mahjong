import type {
  Fu,
  RuleConfig,
  ScoreLevelRuleConfig,
  TsumoPaymentMethod,
  YakumanRuleConfig,
} from "../../../types";
import type { Hansu, YakuName } from "../../yaku/types";
import { YAKUMAN_HAN_THRESHOLD } from "../../yaku/lib/detect";
import type { FuResult } from "./fu/types";
import {
  BASE_SCORE_KIRIAGE_MANGAN,
  BASE_SCORE_LIMIT,
  HAN_BAIMAN,
  HAN_HANEMAN,
  HAN_MANGAN,
  HAN_SANBAIMAN,
  HAN_YAKUMAN,
  SCORE_BASE_BAIMAN,
  SCORE_BASE_HANEMAN,
  SCORE_BASE_MANGAN,
  SCORE_BASE_SANBAIMAN,
  SCORE_BASE_YAKUMAN,
} from "../constants";
import {
  ScoreLevel,
  type CalculateScoreConfig,
  type ScoreContext,
  type ScoreResult,
  type Payment,
} from "../types";

/**
 * 100点単位で切り上げる
 */
function ceil100(points: number): number {
  return Math.ceil(points / 100) * 100;
}

/**
 * 基本点を計算する
 * 基本点 = 符 × 2^(2+翻)
 *
 * 基本点は子がツモ和了したときの他の子1人あたりの支払い点数に相当する。
 * - 子ツモ: 子の支払い = 基本点, 親の支払い = 基本点 × 2
 * - 子ロン: 支払い = 基本点 × 4
 * - 親ツモ: 各子の支払い = 基本点 × 2
 * - 親ロン: 支払い = 基本点 × 6
 */
export function calculateBasePoints(fu: Fu, han: number): number {
  return fu * Math.pow(2, 2 + han);
}

/**
 * 支払い情報から和了者が受け取る総点数を計算する
 *
 * ツモの合計は支払い情報の `koPayerCount`（支払う子の人数）から求めるため、
 * 支払い方式の設定を渡し直す必要は無い。`koPayerCount` の無い支払いは
 * 四人麻雀（子ツモは子2人と親1人、親ツモは子3人）として合計する。
 */
export function getPaymentTotal(payment: Readonly<Payment>): number {
  switch (payment.type) {
    case "ron":
      return payment.amount;
    case "koTsumo":
      return (
        payment.amount[0] * (payment.koPayerCount ?? 2) + payment.amount[1]
      );
    case "oyaTsumo":
      return payment.amount * (payment.koPayerCount ?? 3);
  }
}

/**
 * 役満単位を算出する (YakumanMultiplier)
 *
 * 支払いが役満何個分かを、成立した役満役の集計から求める。
 * 各役満役の単位は 翻数 / 13（役満 = 1、ダブル役満 = 2）。
 *
 * - 役満役がなければ 0（数え役満もここでは 0。数え役満を役満として
 *   扱うのは {@link getScoreLevel} の役割）
 * - 複合の合算（`ruleConfig.fukugouYakuman`）が有効なら全役満の単位の合計
 * - 無効なら最高位の役満1つ分（単体で成立しているダブル役満は
 *   合算しない設定でも 2 のまま減らない）
 *
 * @param yakuResult 成立した役と翻数のリスト
 * @param ruleConfig 役満ルール設定（省略時は複合の合算なし）
 * @returns 役満単位（0 = 役満役なし）
 */
export function getYakumanMultiplier(
  yakuResult: readonly (readonly [YakuName, Hansu])[],
  ruleConfig?: Readonly<YakumanRuleConfig>,
): number {
  const units = yakuResult
    .filter(([, han]) => han >= YAKUMAN_HAN_THRESHOLD)
    .map(([, han]) => han / YAKUMAN_HAN_THRESHOLD);
  if (units.length === 0) return 0;
  return ruleConfig?.fukugouYakuman === true
    ? units.reduce((sum, unit) => sum + unit, 0)
    : Math.max(...units);
}

/**
 * 翻数と基本点から点数レベルを判定する
 *
 * 翻数ベースの区分は役満（13翻以上）が上限。数え役満は翻数がいくら
 * 積み上がっても役満止まりで、ダブル役満（DoubleYakuman）は役満単位
 * （{@link getYakumanMultiplier}）が2以上のときに点数計算側で付く区分の
 * ため、この関数からは返らない。
 *
 * @param han 翻数
 * @param basePoints 基本点（符 × 2^(2+翻)）
 * @param ruleConfig 点数区分のルール差分設定（省略時は切り上げ満貫なし）
 * @returns 点数レベル
 */
export function getScoreLevel(
  han: number,
  basePoints: number,
  ruleConfig?: Readonly<ScoreLevelRuleConfig>,
): ScoreLevel {
  // 切り上げ満貫: 30符4翻・60符3翻（基本点1920）を満貫に切り上げる
  const manganBaseScore =
    ruleConfig?.kiriageMangan === true
      ? BASE_SCORE_KIRIAGE_MANGAN
      : BASE_SCORE_LIMIT;

  if (han >= HAN_YAKUMAN) {
    return ScoreLevel.Yakuman;
  }
  if (han >= HAN_SANBAIMAN) {
    return ScoreLevel.Sanbaiman;
  }
  if (han >= HAN_BAIMAN) {
    return ScoreLevel.Baiman;
  }
  if (han >= HAN_HANEMAN) {
    return ScoreLevel.Haneman;
  }
  if (han >= HAN_MANGAN || basePoints >= manganBaseScore) {
    return ScoreLevel.Mangan;
  }
  return ScoreLevel.Normal;
}

/**
 * 点数レベルに対応する基本点を取得する
 *
 * @param level 点数レベル
 * @returns 基本点（Normal の場合は undefined）
 */
function getLimitBasePoints(level: ScoreLevel): number | undefined {
  switch (level) {
    case ScoreLevel.DoubleYakuman:
      return SCORE_BASE_YAKUMAN * 2;
    case ScoreLevel.Yakuman:
      return SCORE_BASE_YAKUMAN;
    case ScoreLevel.Sanbaiman:
      return SCORE_BASE_SANBAIMAN;
    case ScoreLevel.Baiman:
      return SCORE_BASE_BAIMAN;
    case ScoreLevel.Haneman:
      return SCORE_BASE_HANEMAN;
    case ScoreLevel.Mangan:
      return SCORE_BASE_MANGAN;
    case ScoreLevel.Normal:
      return undefined;
  }
}

/**
 * 翻数・符・役満単位から、支払いの基になる基本点と点数レベルを確定する
 *
 * 満貫以上の丸め（固定基本点）と役満単位による固定支払いを適用した後の
 * 基本点を返す。支払い点数は親／子・ロン／ツモによらずこの基本点の
 * 単調非減少な関数（{@link calculatePayment}）であるため、複数の和了解釈の
 * 優劣を比較する際は、親か子かを知らなくてもこの値で比較できる。
 *
 * @param totalHan 総翻数（役 + ドラ）
 * @param fu 符
 * @param yakumanMultiplier 役満単位（{@link getYakumanMultiplier} で算出。
 *   1 以上なら翻数・符によらず役満単位分の固定支払いになる）
 * @param ruleConfig ルール差分設定（省略時は切り上げ満貫なし）
 * @returns 基本点と点数レベル
 */
export function resolveBasePoints(
  totalHan: number,
  fu: Fu,
  yakumanMultiplier = 0,
  ruleConfig?: Readonly<ScoreLevelRuleConfig>,
): { readonly basePoints: number; readonly scoreLevel: ScoreLevel } {
  // 役満役が成立していれば、支払いは役満単位で決まる（翻数・符は使わない）
  if (yakumanMultiplier >= 1) {
    return {
      basePoints: SCORE_BASE_YAKUMAN * yakumanMultiplier,
      scoreLevel:
        yakumanMultiplier >= 2 ? ScoreLevel.DoubleYakuman : ScoreLevel.Yakuman,
    };
  }

  const rawBasePoints = calculateBasePoints(fu, totalHan);
  const scoreLevel = getScoreLevel(totalHan, rawBasePoints, ruleConfig);

  // 満貫以上なら固定の基本点、それ以外は計算値を使用
  return {
    basePoints: getLimitBasePoints(scoreLevel) ?? rawBasePoints,
    scoreLevel,
  };
}

/**
 * 翻数と符から点数（支払い情報を含む結果）を計算する (calculateScore)
 *
 * 手牌を伴わず、翻数と符だけが分かっている場面（点数表の生成、確定した
 * 和了結果の再計算など）のための公開API。手牌から計算する場合は
 * `calculateScoreForTehai` を使うこと。
 *
 * @param han 総翻数（役 + ドラ）
 * @param fu 符
 * @param config 親か子か・ツモかロンか・ルール差分設定
 * @returns 点数計算結果（構造解釈の詳細 detail は持たない）
 */
export function calculateScore(
  han: number,
  fu: Fu,
  config: Readonly<CalculateScoreConfig>,
): ScoreResult {
  const yakumanMultiplier = config.yakumanMultiplier ?? 0;
  const { basePoints, scoreLevel } = resolveBasePoints(
    han,
    fu,
    yakumanMultiplier,
    config.ruleConfig,
  );

  return {
    han,
    fu,
    scoreLevel,
    payment: calculatePayment(basePoints, config),
    yakumanMultiplier: yakumanMultiplier >= 1 ? yakumanMultiplier : 0,
  };
}

/**
 * 翻数・符・ドラから点数（支払い情報を含む結果）を計算する純粋関数
 *
 * @param yakuHansu 役の翻数合計（ドラを含まない）
 * @param fuResult 符計算結果
 * @param dora ドラの数
 * @param context 点数計算用コンテキスト
 * @param yakumanMultiplier 役満単位（{@link getYakumanMultiplier} で算出。
 *   1 以上なら翻数・符によらず役満単位分の固定支払いになる。
 *   省略時は 0 = 役満役なしとして翻数・符から計算する）
 * @param ruleConfig ルール差分設定（省略時は切り上げ満貫なし・四人麻雀の
 *   ツモの支払い）
 */
export function calculateScoreFromHanAndFu(
  yakuHansu: number,
  fuResult: Readonly<FuResult>,
  dora: number,
  context: Readonly<ScoreContext>,
  yakumanMultiplier = 0,
  ruleConfig?: Readonly<RuleConfig>,
): ScoreResult {
  return calculateScore(yakuHansu + dora, fuResult.total, {
    isOya: context.isOya,
    isTsumo: context.isTsumo ?? false,
    ...(ruleConfig ? { ruleConfig } : {}),
    yakumanMultiplier,
  });
}

/**
 * 北家折半の支払い額を計算する (Seppan)
 *
 * 四人麻雀の支払い額に、北家が払うはずだった点数の半額を足し、100点単位に
 * 切り上げる。
 *
 *   折半の支払い = ceil100(四麻の支払い + 北家の分 / 2)
 *
 * 例: 子ツモ 300/500 は北家の分 300 の半額 150 を足して 500/700、
 * 親ツモ 500 オールは 250 を足して 800 オールになる。満貫以上では端数が
 * 出ない。
 *
 * 切り上げは、点棒の最小単位が100点であることと、麻雀の点数の端数は切り上げる
 * 慣行に合わせたもの。雀魂の実際の処理は未確認。端数の扱いを変える場合に
 * 直す場所が1か所で済むよう、折半の計算はこの関数に閉じている。
 *
 * @param yonmaPay 四人麻雀での支払い額
 * @param peichaPay 北家が払うはずだった点数
 */
function addHalfOfPeichaPay(yonmaPay: number, peichaPay: number): number {
  return ceil100(yonmaPay + peichaPay / 2);
}

/**
 * 基本点から支払い情報を計算する
 *
 * ロンの点数はツモの支払い方式によらない（三麻でも四麻と同じ）。ツモは
 * 四人麻雀での1人あたりの支払いを先に出し、方式の分岐で形を決める。
 * どの方式でもツモの支払いは基本点の単調非減少な関数なので、高点法の比較
 * （基本点 → 翻数 → 符）は支払い方式を知らなくてよい。
 *
 * 方式ごとの計算はこの switch に閉じる。既定の分岐を置かないので、
 * {@link TsumoPaymentMethod} に方式を足すと対応する分岐を書くまで型エラーに
 * なる。
 */
function calculatePayment(
  basePoints: number,
  config: Readonly<
    Pick<CalculateScoreConfig, "isOya" | "isTsumo" | "ruleConfig">
  >,
): Payment {
  const { isOya, isTsumo } = config;

  if (!isTsumo) {
    // 親ロン: 基本点 * 6, 子ロン: 基本点 * 4
    return { type: "ron", amount: ceil100(basePoints * (isOya ? 6 : 4)) };
  }

  // 四人麻雀での1人あたりの支払い
  // 子ツモ: 子は基本点 * 1, 親は基本点 * 2 / 親ツモ: 子は全員 基本点 * 2
  const koPay = ceil100(basePoints);
  const oyaPay = ceil100(basePoints * 2);
  const allPay = ceil100(basePoints * 2);

  const method: TsumoPaymentMethod = config.ruleConfig?.tsumoPayment ?? "yonma";
  switch (method) {
    case "yonma":
      // koPayerCount は出さない（四麻の結果の形を変えないため）
      return isOya
        ? { type: "oyaTsumo", amount: allPay }
        : { type: "koTsumo", amount: [koPay, oyaPay] };
    case "sanmaTsumoZon":
      return isOya
        ? { type: "oyaTsumo", amount: allPay, koPayerCount: 2 }
        : { type: "koTsumo", amount: [koPay, oyaPay], koPayerCount: 1 };
    case "sanmaSeppan":
      // 北家は子なので、北家の分は子ツモなら子の支払い、親ツモならオールの額
      return isOya
        ? {
            type: "oyaTsumo",
            amount: addHalfOfPeichaPay(allPay, allPay),
            koPayerCount: 2,
          }
        : {
            type: "koTsumo",
            amount: [
              addHalfOfPeichaPay(koPay, koPay),
              addHalfOfPeichaPay(oyaPay, koPay),
            ],
            koPayerCount: 1,
          };
  }
}
