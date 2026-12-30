# Riichi Mahjong Library

[![npm version](https://img.shields.io/npm/v/@pai-forge/riichi-mahjong)](https://www.npmjs.com/package/@pai-forge/riichi-mahjong)


リーチ麻雀のロジック（シャンテン数計算、点数計算など）を提供するTypeScriptライブラリです。

> [!NOTE]
> This package is **Pure ESM**. Please use `import` (not `require`) to use this library.
<br>
本パッケージは **Pure ESM** です。利用する際は `require` ではなく `import` を使用してください。

## 対応仕様 (Supported Specifications)

- **手牌表記法**: [Extended MPSZ](https://github.com/PaiForge/extended-mpsz) **2.0.1（Draft）**
  - 仕様の[適合性テスト](docs/extended-mpsz.md#適合性テスト)で受理・拒否・正規形を CI で検証しています。
  - `parseMpsz` / `parseExtendedMpsz` が仕様どおりに解釈し、`formatMpsz` が第 7 節の正規形に変換します。
  - 旧仕様（Extended MSPZ 1.x）の表記（方向注釈のない `[123m]` など）は受理しません。移行手順は [CHANGELOG](CHANGELOG.md) を参照してください。

```ts
import {
  parseExtendedMpsz,
  formatMpsz,
  tehaiToHaiKindId,
} from "@pai-forge/riichi-mahjong";

// 赤 5p を上家からチー、中を対面からポンして加槓
const parsed = parseExtendedMpsz("123m789s11z[40-6p]{7=777^z}");
if (parsed.isOk()) {
  // 正規形（等値比較・保存用）
  formatMpsz(parsed.value); // => "123m789s11z[40-6p]{7=777^z}"
  // 役・点数計算に渡す前に牌種 ID へ変換する（赤属性を落とす）
  const tehai = tehaiToHaiKindId(parsed.value);
}
```

## 手牌の検証 (Tehai Validation)

役判定・点数計算などの公開 API は、手牌を `Tehai13`（13枚）/ `Tehai14`（14枚）型で受け取ります。
これらは枚数と牌の整合性（同種4枚以下・物理牌 ID の重複なし）を**検証済み**であることを表す型で、
受け取った API は入力を再検証しません。パースや変換で得た `Tehai` は、`validateTehai13` /
`validateTehai14`（`Result` を返す）か `isTehai13` / `isTehai14`（型ガード）を通してから渡してください。

```ts
import {
  parseMpsz,
  tehaiToHaiKindId,
  validateTehai14,
  calculateScoreForTehai,
  HaiKind,
} from "@pai-forge/riichi-mahjong";

const result = parseMpsz("123m456p789s11z222z")
  .map(tehaiToHaiKindId)
  .andThen(validateTehai14) // 枚数・整合性の検証。以降は Tehai14 として扱える
  .andThen((tehai) =>
    calculateScoreForTehai(tehai, {
      agariHai: HaiKind.Nan,
      bakaze: HaiKind.Ton,
      jikaze: HaiKind.Nan,
      isTsumo: false,
      doraMarkers: [],
    }),
  );
```

例外として `calculateShanten` は後方互換のため入力を再検証し、`Result` を返します。

## 三人麻雀 (Sanma)

三人麻雀のルールは `ruleConfig` の独立した項目で、抜いた北の枚数は `nukiPeiCount` で指定します。
指定しなければ四人麻雀として計算します。

- **ツモの支払い方式** (`tsumoPayment`): ツモ損 (`"sanmaTsumoZon"`) と北家折半 (`"sanmaSeppan"`)
- **萬子のドラの送り** (`manzuDoraCycle`): `"routou"` で一萬の次を九萬とする
- **抜きドラ** (`nukiPeiCount`): 抜いた北 1 枚につき 1 翻。抜いた北は手牌に含めない

```ts
import {
  calculateScoreForTehai,
  getPaymentTotal,
  HaiKind,
  type RuleConfig,
} from "@pai-forge/riichi-mahjong";

// 天鳳の段位戦に相当する組み合わせ。
// 折半払いにするなら tsumoPayment を "sanmaSeppan" にする
const ruleConfig: RuleConfig = {
  tsumoPayment: "sanmaTsumoZon",
  manzuDoraCycle: "routou",
  doubleWindJantouFu: 4,
};

// tehai は検証済みの Tehai14（前節を参照）。例: 123p456p789p234s99s
const result = calculateScoreForTehai(tehai, {
  agariHai: HaiKind.SouZu4,
  bakaze: HaiKind.Ton,
  jikaze: HaiKind.Nan,
  isTsumo: true,
  doraMarkers: [],
  nukiPeiCount: 1,
  ruleConfig,
});
// 5 翻 20 符の満貫ツモ。payment は 2000/4000、支払う子は 1 人
result.map((score) => getPaymentTotal(score.payment)); // => Ok(6000)
```

組み合わせは例であり、対局サイトのルールとの一致をライブラリが保証するものではありません。
対応していないルールや矛盾する入力の扱いなど、詳細は [docs/scope.md](docs/scope.md#三人麻雀-sanma) を参照してください。

## 前提条件 (Prerequisites)

開発やテスト実行には以下のツールが必要です。

- **Node.js**: v20.0.0 以上
- **Docker**: 受け入れテストの期待値を再生成する場合（参照実装を動かす場合）のみ必要。テストの実行には不要

## セットアップ (Setup)

依存パッケージをインストールします。

```bash
npm install @pai-forge/riichi-mahjong
```

## テストの実行 (Running Tests)

### ユニットテスト (Unit Tests)

`src` ディレクトリ内の主要なロジックに対するユニットテストを実行します。

```bash
npm test
```
または
```bash
npx vitest src
```

### 受け入れテスト (Acceptance Tests)

点数計算の結果を、Python の [`mahjong`](https://github.com/MahjongRepository/mahjong) ライブラリ（参照実装）と突き合わせて凍結した期待値（ゴールデンケース）と比較します。
期待値はリポジトリに含まれているため、テストの実行に Docker や Python は不要です。

```bash
npm run test:acceptance
```

期待値を再生成する場合（和了形の生成 → 参照実装での計算 → 突き合わせ → 凍結）は Docker が必要です。手順は [docs/testing-policy.md](docs/testing-policy.md) を参照してください。

詳細は [docs/testing-policy.md](docs/testing-policy.md) を参照してください。

## その他のコマンド (Other Commands)

- **ビルド**: `npm run build`
- **リント**: `npm run lint`
- **フォーマット**: `npm run format`
