import { type Result, err, ok } from "neverthrow";
import { MahjongArgumentError } from "../errors";
import {
  AkaHai,
  type AkaHaiId,
  HAI_KIND_IDS,
  type HaiCode,
  type HaiId,
  HaiKind,
  type HaiKindId,
  HaiType,
  type Kazehai,
} from "../types";

/**
 * 物理牌ID (HaiId) の総数 (136)
 */
const HAI_ID_COUNT = 136;

/**
 * 数値を牌種ID (HaiKindId) として検証するスマートコンストラクタ。
 * 0〜33 の整数であれば Ok、それ以外は MahjongArgumentError を Err として返す。
 *
 * @param value 検証対象の数値
 * @returns 検証済みの牌種ID
 */
export function validateHaiKindId(
  value: number,
): Result<HaiKindId, MahjongArgumentError> {
  const kind = HAI_KIND_IDS.find((k) => k === value);
  return kind === undefined
    ? err(
        new MahjongArgumentError(
          `牌種IDは 0〜33 の整数である必要があります: ${value}`,
        ),
      )
    : ok(kind);
}

/**
 * 数値を物理牌ID (HaiId) として検証するスマートコンストラクタ。
 * 0〜135 の整数であれば Ok、それ以外は MahjongArgumentError を Err として返す。
 *
 * HaiId は Branded Type のため、ライブラリ利用者はこの関数を経由して生成する。
 *
 * @param value 検証対象の数値
 * @returns 検証済みの物理牌ID
 */
export function validateHaiId(
  value: number,
): Result<HaiId, MahjongArgumentError> {
  if (!Number.isInteger(value) || value < 0 || value >= HAI_ID_COUNT) {
    return err(
      new MahjongArgumentError(
        `牌IDは 0〜135 の整数である必要があります: ${value}`,
      ),
    );
  }
  // 範囲検証済みのため Branded Type への付与は安全
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
  return ok(value as HaiId);
}

/**
 * 赤牌IDの一覧 (34〜36)
 */
const AKA_HAI_IDS: readonly AkaHaiId[] = [
  AkaHai.ManZu5,
  AkaHai.PinZu5,
  AkaHai.SouZu5,
];

/**
 * 赤牌ID → 対応する牌種ID（5m / 5p / 5s）
 */
const AKA_HAI_KIND_OF: Readonly<Record<AkaHaiId, HaiKindId>> = {
  [AkaHai.ManZu5]: HaiKind.ManZu5,
  [AkaHai.PinZu5]: HaiKind.PinZu5,
  [AkaHai.SouZu5]: HaiKind.SouZu5,
};

/**
 * 赤牌 (AkaHai) かどうかを判定する型ガード。
 * 牌コードのうち赤 5（34〜36）であれば true。
 *
 * @param code 判定対象の牌コード
 * @returns 赤 5 であれば true
 */
export function isAkaHai(code: HaiCode): code is AkaHaiId {
  return AKA_HAI_IDS.some((aka) => aka === code);
}

/**
 * 数値を牌コード (HaiCode) として検証するスマートコンストラクタ。
 * 0〜33（牌種ID）または 34〜36（赤 5）の整数であれば Ok、それ以外は
 * MahjongArgumentError を Err として返す。
 *
 * @param value 検証対象の数値
 * @returns 検証済みの牌コード
 */
export function validateHaiCode(
  value: number,
): Result<HaiCode, MahjongArgumentError> {
  const aka = AKA_HAI_IDS.find((a) => a === value);
  if (aka !== undefined) return ok(aka);
  return validateHaiKindId(value).mapErr(
    () =>
      new MahjongArgumentError(
        `牌コードは 0〜36 の整数である必要があります: ${value}`,
      ),
  );
}

/**
 * 牌コードから牌種IDを取得する（赤属性を落とす）。
 * 赤 5 は対応する 5 の牌種ID、それ以外はそのまま返す。
 *
 * @param code 牌コード
 * @returns 牌種ID
 */
export function haiCodeToKindId(code: HaiCode): HaiKindId {
  return isAkaHai(code) ? AKA_HAI_KIND_OF[code] : code;
}

/**
 * 理牌の整列順（Extended MPSZ 正規形 SPEC 7.1）での牌コードの順位。
 * 牌種ID順を 2 倍し、赤 5 は同じ数字の 5 の直後に置く。
 */
function haiCodeSortKey(code: HaiCode): number {
  return haiCodeToKindId(code) * 2 + (isAkaHai(code) ? 1 : 0);
}

/**
 * 理牌の整列順で牌コードを比較する（牌の比較）。
 *
 * 色は萬子 → 筒子 → 索子 → 字牌（東南西北白發中）、色の中では
 * 1, 2, 3, 4, 5, 0, 6, 7, 8, 9 の順（赤 5 は通常の 5 の直後）。
 * `formatMpsz` の正規形と同じ順で、`Array.prototype.sort` にそのまま渡せる。
 * 牌種ID（`HaiKindId`）どうしの比較では牌種IDの大小と一致する。
 *
 * @param a 牌コード
 * @param b 牌コード
 * @returns 負なら a が先、正なら b が先、0 なら同じ牌
 */
export function compareHaiCode(a: HaiCode, b: HaiCode): number {
  return haiCodeSortKey(a) - haiCodeSortKey(b);
}

/**
 * 牌の列を理牌して返す（理牌）。
 *
 * {@link compareHaiCode} の順に並べ替えた新しい配列を返し、引数の配列は
 * 変更しない。牌種ID（`HaiKindId`）の列を渡せば牌種IDの列が返る。
 *
 * @param hais 牌コードの列
 * @returns 理牌した牌の列
 */
export function sortHaiCodes<T extends HaiCode>(hais: readonly T[]): T[] {
  return [...hais].sort(compareHaiCode);
}

/**
 * 牌種IDから牌種タイプを取得する
 */
export function kindIdToHaiType(kind: HaiKindId): HaiType {
  if (kind >= HaiKind.ManZu1 && kind <= HaiKind.ManZu9) {
    return HaiType.Manzu;
  }
  if (kind >= HaiKind.PinZu1 && kind <= HaiKind.PinZu9) {
    return HaiType.Pinzu;
  }
  if (kind >= HaiKind.SouZu1 && kind <= HaiKind.SouZu9) {
    return HaiType.Souzu;
  }
  return HaiType.Jihai;
}

/**
 * 物理牌IDから牌種IDを取得する
 * 0-35: 萬子 (36枚 = 9種 * 4枚) -> 0-8
 * 36-71: 筒子 (36枚) -> 9-17
 * 72-107: 索子 (36枚) -> 18-26
 * 108-135: 字牌 (28枚 = 7種 * 4枚) -> 27-33
 */
export function haiIdToKindId(id: HaiId): HaiKindId {
  // 各スートは 4 枚 × 9 種（字牌は 7 種）で隙間なく並ぶため、
  // 範囲ごとの場合分けは floor(id / 4) に一致する。
  // HaiId は validateHaiId で 0〜135 に検証済みのため、結果は常に 0〜33 に収まる。
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
  return Math.floor(id / 4) as HaiKindId;
}

/**
 * 牌種IDから数値(1-9)を取得する
 * 字牌の場合は undefined を返す
 */
export function haiKindToNumber(kind: HaiKindId): number | undefined {
  if (kindIdToHaiType(kind) === HaiType.Jihai) return undefined;

  return kindIdToNumberIndex(kind) + 1;
}

/**
 * 数牌の牌種IDから、スート内の数字インデックス（0-8。数字 1-9 に対応）を取得する
 * 字牌かどうかは判定しないため、数牌であることを確認済みの箇所で使う
 */
export function kindIdToNumberIndex(kind: HaiKindId): number {
  // 数牌は各スートとも9種連続で並んでいるため、剰余で数値を導出できる
  return kind % 9;
}

/**
 * 数牌かどうかを判定する
 */
export function isSuupai(kind: HaiKindId): boolean {
  return kindIdToHaiType(kind) !== HaiType.Jihai;
}

/**
 * 字牌かどうかを判定する
 */
export function isJihai(kind: HaiKindId): boolean {
  return kindIdToHaiType(kind) === HaiType.Jihai;
}

/**
 * 牌種IDから数牌の色インデックス（0:萬子, 1:筒子, 2:索子）を取得する
 * 字牌の場合は undefined を返す
 */
export function kindIdToSuitIndex(kind: HaiKindId): number | undefined {
  const type = kindIdToHaiType(kind);
  if (type === HaiType.Manzu) return 0;
  if (type === HaiType.Pinzu) return 1;
  if (type === HaiType.Souzu) return 2;
  return undefined;
}

/**
 * 風牌（東・南・西・北）の牌種IDセット
 */
export const KAZEHAI_KIND_IDS = [
  HaiKind.Ton,
  HaiKind.Nan,
  HaiKind.Sha,
  HaiKind.Pei,
] as const;

/**
 * 三元牌（白・發・中）の牌種IDセット
 */
export const SANGENPAI_KIND_IDS = [
  HaiKind.Haku,
  HaiKind.Hatsu,
  HaiKind.Chun,
] as const;

const KAZEHAI_KIND_ID_SET: ReadonlySet<HaiKindId> = new Set(KAZEHAI_KIND_IDS);

/**
 * 風牌（東・南・西・北）かどうかを判定する
 */
export function isKazehai(kind: HaiKindId): kind is Kazehai {
  return KAZEHAI_KIND_ID_SET.has(kind);
}

const SANGENPAI_KIND_ID_SET: ReadonlySet<HaiKindId> = new Set(
  SANGENPAI_KIND_IDS,
);

/**
 * 三元牌（白・發・中）かどうかを判定する
 */
export function isSangenpai(kind: HaiKindId): boolean {
  return SANGENPAI_KIND_ID_SET.has(kind);
}

/**
 * 牌種が役牌として数えられる回数を返す（役牌の重なり）。
 *
 * 三元牌・場風・自風のそれぞれに当たるごとに 1 と数える。場風と自風が同じ
 * 風牌（連風牌）は 2、役牌でなければ 0。雀頭の符と平和の条件（雀頭が役牌で
 * ないこと）がこの数え方を共有する。
 *
 * @param kind 判定する牌種ID
 * @param bakaze 場風
 * @param jikaze 自風
 * @returns 役牌として数えられる回数（0〜2）
 */
export function countYakuhai(
  kind: HaiKindId,
  bakaze: HaiKindId,
  jikaze: HaiKindId,
): number {
  return (
    (isSangenpai(kind) ? 1 : 0) +
    (kind === bakaze ? 1 : 0) +
    (kind === jikaze ? 1 : 0)
  );
}

/**
 * 么九牌（1,9,字牌）の牌種IDセット
 */
export const YAOCHU_KIND_IDS = [
  HaiKind.ManZu1,
  HaiKind.ManZu9,
  HaiKind.PinZu1,
  HaiKind.PinZu9,
  HaiKind.SouZu1,
  HaiKind.SouZu9,
  ...KAZEHAI_KIND_IDS,
  ...SANGENPAI_KIND_IDS,
] as const;

const YAOCHU_KIND_ID_SET: ReadonlySet<HaiKindId> = new Set(YAOCHU_KIND_IDS);

/**
 * 么九牌（1,9,字牌）かどうかを判定する
 */
export function isYaochu(kind: HaiKindId): boolean {
  return YAOCHU_KIND_ID_SET.has(kind);
}

/**
 * 老頭牌（1,9の数牌）かどうかを判定する
 *
 * 么九牌のうち字牌を除いたもの。純全帯幺九・清老頭の判定に使用する。
 */
export function isRoutou(kind: HaiKindId): boolean {
  return isYaochu(kind) && isSuupai(kind);
}
