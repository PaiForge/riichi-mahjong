import type { HaiCode, HaiId, HaiKindId } from "./hai";
import type { CompletedMentsu } from "./mentsu";

/**
 * 手牌 (Tehai)
 *
 * 純手牌と副露を合わせたもの。
 * @template T 牌の型 (HaiKindId | HaiCode | HaiId)
 */
export interface Tehai<T extends HaiCode | HaiId = HaiKindId> {
  readonly closed: readonly T[];
  readonly exposed: readonly CompletedMentsu<T>[];
}

declare const __tehai13Brand: unique symbol;
declare const __tehai14Brand: unique symbol;

/**
 * ツモる前の手牌 (13枚)
 *
 * Branded Type により Tehai14 と型レベルで区別される。
 * この型の値は枚数（13枚）と牌の整合性（同種4枚以下・物理牌IDの重複なし）を
 * 検証済みであることを表し、`Tehai13` を受け取る公開 API は入力を再検証しない。
 * 生成には `validateTehai13`（Result を返す）または `isTehai13`（型ガード）を使用する。
 */
export interface Tehai13<
  T extends HaiCode | HaiId = HaiKindId,
> extends Tehai<T> {
  readonly [__tehai13Brand]: never;
}

/**
 * ツモった後の手牌 (14枚)
 *
 * Branded Type により Tehai13 と型レベルで区別される。
 * この型の値は枚数（14枚）と牌の整合性（同種4枚以下・物理牌IDの重複なし）を
 * 検証済みであることを表し、`Tehai14` を受け取る公開 API は入力を再検証しない。
 * 生成には `validateTehai14`（Result を返す）または `isTehai14`（型ガード）を使用する。
 */
export interface Tehai14<
  T extends HaiCode | HaiId = HaiKindId,
> extends Tehai<T> {
  readonly [__tehai14Brand]: never;
}
