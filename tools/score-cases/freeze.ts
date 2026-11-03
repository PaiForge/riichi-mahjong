/**
 * 突き合わせで一致したケースを分類ごとに 1 件ずつ抽出し、受け入れテストの
 * 期待値（ゴールデンケース）として TypeScript ファイルに凍結する。
 *
 * 使い方: node tools/score-cases/freeze.ts <matched.json> <出力 .ts> [シード] [件数]
 *
 * 期待値は参照実装 (Python mahjong) と一致した「役リスト・翻・符・支払い」だけを
 * 持つ。役満は翻・符を比べていないため null にする。
 *
 * 各ケースには、参照実装に合わせたルール設定（連風牌雀頭 4 符・複合役満の合算
 * あり）と本ライブラリの既定ルールとで結果が変わりうるかを示すフラグを付ける。
 * フラグの無いケースは既定ルールでも同じ期待値で検証できる。
 */
import fs from "node:fs";
import type { GeneratedCase } from "./generate.ts";

interface MatchedEntry {
  readonly key: string;
  readonly case: GeneratedCase;
  readonly outcome:
    | { readonly noYaku: true }
    | {
        readonly noYaku: false;
        readonly han: number;
        readonly fu: number;
        readonly total: number;
        readonly yaku: readonly string[];
        readonly isYakuman: boolean;
      };
}

const KAZE_ID = { Ton: 27, Nan: 28, Sha: 29, Pei: 30 } as const;
const YAKUMAN_HAN = 13;

/**
 * ルール設定に影響されうるケースの印。
 * - W: 場風＝自風で、その風牌が純手牌に 2 枚以上ある（雀頭になりうる）
 * - Y: 役満が 2 つ以上成立している（合算の有無で支払いが変わる）
 */
function sensitivity(c: GeneratedCase, o: MatchedEntry["outcome"]): string {
  let flags = "";
  if (c.bakaze === c.jikaze) {
    const meldTiles = new Set(c.melds.flatMap((m) => m.tiles136));
    const wind = KAZE_ID[c.bakaze];
    const count = c.tiles136.filter(
      (t) => !meldTiles.has(t) && Math.floor(t / 4) === wind,
    ).length;
    if (count >= 2) flags += "W";
  }
  if (!o.noYaku) {
    const yakuman = o.yaku.filter(
      (y) => Number(y.split(":")[1]) >= YAKUMAN_HAN,
    ).length;
    if (yakuman >= 2) flags += "Y";
  }
  return flags;
}

function toLine(c: GeneratedCase, o: MatchedEntry["outcome"]): string {
  const expected = o.noYaku
    ? "null"
    : JSON.stringify([
        o.yaku.join(","),
        o.isYakuman ? null : o.han,
        o.isYakuman ? null : o.fu,
        o.total,
      ]);
  const fields = [
    JSON.stringify(c.mpsz),
    String(c.agariHai),
    String(c.isTsumo),
    JSON.stringify(c.bakaze),
    JSON.stringify(c.jikaze),
    JSON.stringify(c.doraMarkers),
    expected,
    JSON.stringify(sensitivity(c, o)),
  ];
  return `  [${fields.join(", ")}],`;
}

function main(): void {
  const [matchedPath, outPath, seed = "1", count = "?"] = process.argv.slice(2);
  if (!matchedPath || !outPath) {
    throw new Error(
      "使い方: freeze.ts <matched.json> <出力 .ts> [シード] [件数]",
    );
  }
  const matched = JSON.parse(
    fs.readFileSync(matchedPath, "utf-8"),
  ) as MatchedEntry[];

  // 分類（役の組み合わせ × 翻 × 符 × 門前/副露 × ツモ/ロン × 親/子）ごとに先頭の 1 件
  const picked = new Map<string, MatchedEntry>();
  for (const m of matched) if (!picked.has(m.key)) picked.set(m.key, m);

  const lines = [
    "// このファイルは tools/score-cases/freeze.ts が生成する。手で編集しないこと。",
    `// 生成元: generate.ts のシード ${seed}・${count} 件を Python mahjong 1.4.0 と突き合わせ、`,
    `// 一致した ${matched.length} 件から分類ごとに 1 件ずつ ${picked.size} 件を抽出した。`,
    "// 再生成の手順は docs/testing-policy.md を参照。",
    "",
    'import type { ScoreGoldenCase } from "./score-golden-types";',
    "",
    "export const SCORE_GOLDEN_CASES: readonly ScoreGoldenCase[] = [",
    ...[...picked.values()].map((m) => toLine(m.case, m.outcome)),
    "];",
    "",
  ];
  fs.writeFileSync(outPath, lines.join("\n"));
  console.log(`${picked.size} 件を ${outPath} に書き出しました`);
}

main();
