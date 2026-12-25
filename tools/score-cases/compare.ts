/**
 * 生成した和了形を本ライブラリと参照実装 (Python mahjong) の両方で計算し、
 * 結果を突き合わせて分類する。
 *
 * 使い方: node tools/score-cases/compare.ts <cases.json> <reference.json> <出力ディレクトリ>
 * 事前に `pnpm build` で dist を作っておくこと（dist の公開 API を使う）。
 *
 * 出力:
 *   - report.md: 分類ごとの件数と、食い違いの一覧
 *   - matched.json: 一致したケース（分類キー付き）
 *   - mismatched.json: 食い違ったケース（両者の結果付き）
 */
import fs from "node:fs";
import path from "node:path";
import {
  calculateScoreForTehai,
  getPaymentTotal,
  parseExtendedMpsz,
  tehaiToHaiKindId,
  validateTehai14,
} from "../../dist/index.js";
import type { GeneratedCase } from "./generate.ts";

/**
 * 参照実装に揃えたルール設定。
 * 連風牌の雀頭は 4 符、複数の役満は合算する（参照実装の既定）。
 */
export const RULE_CONFIG = {
  doubleWindJantouFu: 4,
  fukugouYakuman: true,
} as const;

const KAZE_ID = { Ton: 27, Nan: 28, Sha: 29, Pei: 30 } as const;

/**
 * 参照実装の役名 → 本ライブラリの役名（ドラは別扱い）。
 *
 * 四暗刻単騎・国士無双十三面・純正九蓮宝燈は素の役名に潰している。参照実装は
 * ダブル役満なし（`has_double_yakuman=False`）で動かし、本ライブラリも既定で
 * ダブル役満を採らないため、どちらも 13 翻で区別する必要がないため。
 * ダブル役満の設定（`YakumanRuleConfig` の各フラグ）を凍結データで検証する
 * 場合は、この対応表で待ちの形の情報が落ちることを前提に見直すこと。
 */
const YAKU_NAME: Readonly<Record<string, string>> = {
  "Menzen Tsumo": "MenzenTsumo",
  Pinfu: "Pinfu",
  Tanyao: "Tanyao",
  Iipeiko: "Iipeikou",
  "Yakuhai (haku)": "Haku",
  "Yakuhai (hatsu)": "Hatsu",
  "Yakuhai (chun)": "Chun",
  "Yakuhai (wind of place)": "Jikaze",
  "Yakuhai (wind of round)": "Bakaze",
  "Sanshoku Doujun": "SanshokuDoujun",
  Ittsu: "Ikkitsuukan",
  Chantai: "Honchan",
  Honroutou: "Honroutou",
  Toitoi: "Toitoi",
  "San Ankou": "Sanankou",
  "San Kantsu": "Sankantsu",
  "Sanshoku Doukou": "SanshokuDoukou",
  Chiitoitsu: "Chiitoitsu",
  "Shou Sangen": "Shousangen",
  Honitsu: "Honitsu",
  Junchan: "Junchan",
  Ryanpeikou: "Ryanpeikou",
  Chinitsu: "Chinitsu",
  "Kokushi Musou": "KokushiMusou",
  "Kokushi Musou Juusanmen Matchi": "KokushiMusou",
  "Chuuren Poutou": "ChuurenPoutou",
  "Daburu Chuuren Poutou": "ChuurenPoutou",
  "Suu Ankou": "Suuankou",
  "Suu Ankou Tanki": "Suuankou",
  Daisangen: "Daisangen",
  Shousuushii: "Shousuushii",
  "Dai Suushii": "Daisuushii",
  Ryuuiisou: "Ryuuiisou",
  "Suu Kantsu": "Suukantsu",
  "Tsuu Iisou": "Tsuuiisou",
  Chinroutou: "Chinroutou",
};

interface ReferenceResult {
  readonly id: string;
  readonly han?: number;
  readonly fu?: number;
  readonly cost?: { readonly main: number; readonly additional: number };
  readonly yaku?: readonly (readonly [string, number])[];
  readonly error: string | null;
}

/** 突き合わせ用に正規化した結果。役なしは noYaku */
export type Outcome =
  | { readonly noYaku: true }
  | {
      readonly noYaku: false;
      readonly han: number;
      readonly fu: number;
      readonly total: number;
      /** 役名:翻 を名前順に並べたもの（ドラを除く） */
      readonly yaku: readonly string[];
      readonly isYakuman: boolean;
    };

const isOya = (c: GeneratedCase): boolean => c.jikaze === "Ton";
const isMenzen = (c: GeneratedCase): boolean => c.melds.every((m) => !m.opened);

function localOutcome(c: GeneratedCase): Outcome {
  const parsed = parseExtendedMpsz(c.mpsz);
  if (parsed.isErr())
    throw new Error(
      `${c.id}: ${c.mpsz} を解釈できません: ${parsed.error.message}`,
    );
  const tehai = validateTehai14(tehaiToHaiKindId(parsed.value));
  if (tehai.isErr())
    throw new Error(
      `${c.id}: ${c.mpsz} は 14 枚の手牌ではありません: ${tehai.error.message}`,
    );
  const result = calculateScoreForTehai(tehai.value, {
    agariHai: c.agariHai,
    bakaze: KAZE_ID[c.bakaze],
    jikaze: KAZE_ID[c.jikaze],
    isTsumo: c.isTsumo,
    doraMarkers: c.doraMarkers,
    ruleConfig: RULE_CONFIG,
  });
  if (result.isErr()) return { noYaku: true };
  const score = result.value;
  return {
    noYaku: false,
    han: score.han,
    fu: score.fu,
    total: getPaymentTotal(score.payment),
    yaku: score.detail.yakuResult.map(([name, han]) => `${name}:${han}`).sort(),
    isYakuman: score.yakumanMultiplier > 0,
  };
}

function referenceOutcome(
  c: GeneratedCase,
  r: ReferenceResult,
): Outcome | { readonly error: string } {
  if (r.error === "no_yaku") return { noYaku: true };
  if (r.error !== null) return { error: r.error };
  if (r.han === undefined || r.fu === undefined || !r.cost || !r.yaku) {
    return { error: `結果が不完全です: ${JSON.stringify(r)}` };
  }
  const yaku: string[] = [];
  let isYakuman = false;
  for (const [name, han] of r.yaku) {
    if (name === "Dora") continue;
    const mapped = YAKU_NAME[name];
    if (!mapped) return { error: `対応表に無い役です: ${name}` };
    if (han >= 13) isYakuman = true;
    yaku.push(`${mapped}:${han}`);
  }
  const { main, additional } = r.cost;
  const total = !c.isTsumo ? main : isOya(c) ? main * 3 : main + additional * 2;
  return {
    noYaku: false,
    han: r.han,
    fu: r.fu,
    total,
    yaku: yaku.sort(),
    isYakuman,
  };
}

/**
 * 役満では翻と符を比べない。点数に効かないうえ、ドラを翻に足すか・符を
 * 報告するかが実装ごとに違うため（役満の成立は役リストと支払いで比べる）。
 */
function sameOutcome(a: Outcome, b: Outcome): boolean {
  if (a.noYaku || b.noYaku) return a.noYaku === b.noYaku;
  const yakuman = a.isYakuman || b.isYakuman;
  return (
    (yakuman || (a.han === b.han && a.fu === b.fu)) &&
    a.total === b.total &&
    a.yaku.join(",") === b.yaku.join(",")
  );
}

/** 網羅の単位: 役の組み合わせ × 翻 × 符 × 門前/副露 × ツモ/ロン × 親/子 */
function bucketKey(c: GeneratedCase, o: Outcome): string {
  if (o.noYaku) return "役なし";
  const yaku = o.yaku.map((y) => y.split(":")[0]).join("+");
  const fu = o.isYakuman ? "-" : String(o.fu);
  return [
    yaku,
    `${o.han}翻`,
    `${fu}符`,
    isMenzen(c) ? "門前" : "副露",
    c.isTsumo ? "ツモ" : "ロン",
    isOya(c) ? "親" : "子",
  ].join(" / ");
}

function main(): void {
  const [casesPath, refPath, outDir] = process.argv.slice(2);
  if (!casesPath || !refPath || !outDir) {
    throw new Error(
      "使い方: compare.ts <cases.json> <reference.json> <出力ディレクトリ>",
    );
  }
  const cases = JSON.parse(
    fs.readFileSync(casesPath, "utf-8"),
  ) as GeneratedCase[];
  const refs = new Map(
    (JSON.parse(fs.readFileSync(refPath, "utf-8")) as ReferenceResult[]).map(
      (r) => [r.id, r],
    ),
  );

  const matched: { key: string; case: GeneratedCase; outcome: Outcome }[] = [];
  const mismatched: {
    case: GeneratedCase;
    local: Outcome;
    reference: unknown;
  }[] = [];
  for (const c of cases) {
    const r = refs.get(c.id);
    if (!r) throw new Error(`${c.id}: 参照実装の結果がありません`);
    const local = localOutcome(c);
    const reference = referenceOutcome(c, r);
    if (!("error" in reference) && sameOutcome(local, reference)) {
      matched.push({ key: bucketKey(c, local), case: c, outcome: local });
    } else {
      mismatched.push({ case: c, local, reference });
    }
  }

  const buckets = new Map<string, number>();
  for (const m of matched) buckets.set(m.key, (buckets.get(m.key) ?? 0) + 1);
  const yakuCounts = new Map<string, number>();
  for (const m of matched) {
    if (m.outcome.noYaku) continue;
    for (const y of m.outcome.yaku) {
      const name = y.split(":")[0] ?? y;
      yakuCounts.set(name, (yakuCounts.get(name) ?? 0) + 1);
    }
  }
  const hanFu = new Map<string, number>();
  for (const m of matched) {
    if (m.outcome.noYaku) continue;
    const k = m.outcome.isYakuman
      ? "役満"
      : `${Math.min(m.outcome.han, 13)}翻${m.outcome.fu}符`;
    hanFu.set(k, (hanFu.get(k) ?? 0) + 1);
  }

  const lines = [
    "# 点数計算 網羅パターン 突き合わせ結果",
    "",
    `- 生成数: ${cases.length}`,
    `- 一致: ${matched.length}`,
    `- 食い違い: ${mismatched.length}`,
    `- 一致したケースの分類数: ${buckets.size}`,
    "",
    "## 役ごとの出現数（一致分）",
    "",
    ...[...yakuCounts]
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `- ${k}: ${v}`),
    "",
    "## 翻・符ごとの出現数（一致分）",
    "",
    ...[...hanFu].sort((a, b) => b[1] - a[1]).map(([k, v]) => `- ${k}: ${v}`),
    "",
    "## 食い違い（先頭 50 件）",
    "",
    ...mismatched
      .slice(0, 50)
      .map(
        (m) =>
          `- ${m.case.id} \`${m.case.mpsz}\` 和了${m.case.agariHai} ${m.case.isTsumo ? "ツモ" : "ロン"} 場${m.case.bakaze} 自${m.case.jikaze} ドラ表示${m.case.doraMarkers.join(",")}\n  - local: ${JSON.stringify(m.local)}\n  - reference: ${JSON.stringify(m.reference)}`,
      ),
  ];
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, "report.md"), lines.join("\n") + "\n");
  fs.writeFileSync(path.join(outDir, "matched.json"), JSON.stringify(matched));
  fs.writeFileSync(
    path.join(outDir, "mismatched.json"),
    JSON.stringify(mismatched, null, 2),
  );
  console.log(
    `一致 ${matched.length} / 食い違い ${mismatched.length} / 分類 ${buckets.size}`,
  );
}

main();
