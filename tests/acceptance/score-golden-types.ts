/**
 * 点数計算のゴールデンケース（参照実装と突き合わせて凍結した期待値）の型。
 * データ本体は tools/score-cases/freeze.ts が生成する score-golden-cases.generated.ts。
 */

export type GoldenKaze = "Ton" | "Nan" | "Sha" | "Pei";

/**
 * 期待値。参照実装と比較した項目だけを持つ。
 * 役満は翻・符を比較していない（参照実装が国士無双の符を 0 で返すなど実装差が
 * あるため）ので null。
 */
export type ScoreGoldenExpected = readonly [
  /** 成立した役を `役名:翻` の形で名前順に並べ、`,` で結合したもの（ドラを除く） */
  yaku: string,
  han: number | null,
  fu: number | null,
  /** 支払い合計（ツモは全員分の合計、ロンは放銃者の支払い） */
  total: number,
];

export type ScoreGoldenCase = readonly [
  /** 和了牌を含む 14 枚（槓子は 4 枚）の拡張 MPSZ */
  mpsz: string,
  /** 和了牌の牌種 ID */
  agariHai: number,
  isTsumo: boolean,
  bakaze: GoldenKaze,
  jikaze: GoldenKaze,
  /** ドラ表示牌の牌種 ID */
  doraMarkers: readonly number[],
  /** 役なし（和了にならない）なら null */
  expected: ScoreGoldenExpected | null,
  /**
   * ルール設定に影響されうるケースの印。空ならどの設定でも期待値は同じ。
   * - W: 場風＝自風で、その風牌が雀頭になりうる（連風牌雀頭の符）
   * - Y: 役満が 2 つ以上成立している（複合役満の合算）
   */
  sensitivity: string,
];
