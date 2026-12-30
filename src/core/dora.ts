import {
  HAI_KIND_IDS,
  HaiKind,
  type DoraRuleConfig,
  type HaiKindId,
  type NukiPeiCount,
  type Tehai,
} from "../types";
import { KAZEHAI_KIND_IDS, SANGENPAI_KIND_IDS } from "./hai";
import { flattenTehai } from "./tehai";

/**
 * 数牌スートの循環列（1→2→...→9→1）を生成する
 * @param start そのスートの 1 の牌種ID
 */
function suupaiCycle(start: HaiKindId): readonly HaiKindId[] {
  return HAI_KIND_IDS.slice(start, start + 9);
}

/**
 * ドラ表示牌から次の牌（ドラ）への循環グループ。
 *
 * - 数牌: 各スート内で 1→2→...→9→1
 * - 風牌: 東→南→西→北→東
 * - 三元牌: 白→發→中→白
 */
const DORA_CYCLES: readonly (readonly HaiKindId[])[] = [
  suupaiCycle(HaiKind.ManZu1),
  suupaiCycle(HaiKind.PinZu1),
  suupaiCycle(HaiKind.SouZu1),
  KAZEHAI_KIND_IDS,
  SANGENPAI_KIND_IDS,
];

/**
 * ドラ表示牌から次の牌（ドラ）を標準の送りで求める
 *
 * ルール設定を渡さない {@link getDoraHai} と同じ結果を返す。ルールを受け取る
 * 引数をここに足さず別の関数にしているのは、`indicators.map(getDoraNext)` と
 * 書けるようにしておくため（任意の第2引数を足すと、`map` が渡す index の型が
 * 合わず型エラーになる）。
 *
 * @param indicator ドラ表示牌のID (HaiKindId)
 * @returns ドラ牌のID (HaiKindId)
 */
export function getDoraNext(indicator: HaiKindId): HaiKindId {
  const cycle = DORA_CYCLES.find((c) => c.includes(indicator));
  if (cycle === undefined) return indicator; // 有効な HaiKindId なら到達しない

  const nextIndex = (cycle.indexOf(indicator) + 1) % cycle.length;
  return cycle[nextIndex] ?? indicator;
}

/**
 * ドラ表示牌からドラ牌をルール設定に従って求める
 *
 * 標準の送り（{@link getDoraNext}）と違うのは、萬子が一萬・九萬だけの送り
 * （`manzuDoraCycle: "routou"`）で表示牌が一萬のときだけで、ドラは九萬になる。
 *
 * 配列の `map` に関数のまま渡すと index が第2引数に入るため、
 * `indicators.map((i) => getDoraHai(i, ruleConfig))` のように呼ぶこと。
 *
 * @param indicator ドラ表示牌のID (HaiKindId)
 * @param ruleConfig ドラのルール差分設定（省略時は標準の送り）
 * @returns ドラ牌のID (HaiKindId)
 */
export function getDoraHai(
  indicator: HaiKindId,
  ruleConfig?: Readonly<DoraRuleConfig>,
): HaiKindId {
  if (ruleConfig?.manzuDoraCycle === "routou" && indicator === HaiKind.ManZu1) {
    return HaiKind.ManZu9;
  }
  return getDoraNext(indicator);
}

/**
 * ドラの数え方の設定 (CountDoraOptions)
 *
 * 点数計算コンフィグ（`ScoreCalculationConfig`）と同じ名前の項目だけを持つ
 * ので、裏ドラなどを利用側で数えるときに点数計算コンフィグをそのまま渡せる。
 */
export interface CountDoraOptions {
  /** 抜いた北の枚数（デフォルト 0）。ドラが北になる表示牌があるときだけ効く */
  readonly nukiPeiCount?: NukiPeiCount | undefined;
  /** ドラのルール差分設定（省略時は標準の送り） */
  readonly ruleConfig?: DoraRuleConfig | undefined;
}

/**
 * 表示牌から決まるドラの数を数える
 *
 * 手牌（副露を含む）のドラの枚数に、表示牌のドラが北のときは抜いた北の枚数を
 * 足したもの。同じドラを指す表示牌が複数あれば、その数だけ重ねて数える。
 *
 * **抜いた北そのものの翻（1枚1翻の抜きドラ）は含めない。** この関数は表ドラと
 * 裏ドラのそれぞれに対して呼べるようにしており、ここに抜きドラを含めると
 * 両方を足したときに二重に数えることになるため。抜きドラの翻は
 * `detectYaku` / `calculateScoreForTehai` が `nukiPeiCount` から足す。
 *
 * @param tehai 手牌（抜いた北は含めない）
 * @param indicators ドラ表示牌のリスト
 * @param options 抜いた北の枚数とドラのルール差分設定（任意）
 * @returns 表示牌から決まるドラの総数
 */
export function countDora(
  tehai: Tehai,
  indicators: readonly HaiKindId[],
  options?: Readonly<CountDoraOptions>,
): number {
  const doraHais = indicators.map((indicator) =>
    getDoraHai(indicator, options?.ruleConfig),
  );
  const allHais = flattenTehai(tehai);

  // TODO: Add Akadora counting logic here

  const tehaiDora = allHais.reduce<number>(
    (count, hai) => count + doraHais.filter((d) => d === hai).length,
    0,
  );
  // 抜いた北は手牌から離れているため、表示牌のドラが北のときに別に足す
  const nukiPeiDora =
    doraHais.filter((d) => d === HaiKind.Pei).length *
    (options?.nukiPeiCount ?? 0);

  return tehaiDora + nukiPeiDora;
}
