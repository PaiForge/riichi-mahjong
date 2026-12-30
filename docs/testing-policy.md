# テストガイド (Testing Guide)

## テストディレクトリの構造

### 単体テスト (Unit Tests) (`src/**/*.test.ts`)

**ルール:** 単体テストは、テスト対象のソースコードと **同じ場所** に配置（コロケーション）してください。

- 例: `src/features/shanten/logic/mentsute.ts` のテストは `src/features/shanten/logic/mentsute.test.ts`

**理由:**
- **発見容易性と保守性:** 実装コードとテストコードを物理的に近くに配置することで、対応するテストを即座に見つけ出し、コード修正時のフィードバックループを高速化するため。

### 受け入れテスト (Acceptance Tests) (`tests/acceptance/*.test.ts`)

**ルール:** 受け入れテストは、`src` とは分離された `tests/acceptance` ディレクトリ以下に配置してください。

**検証戦略 (Verification Strategy):**
1.  **参照実装と突き合わせて凍結した期待値（ゴールデンケース）との比較:**
    -   本ライブラリの計算結果が正しいことを保証するため、信頼性の高い外部ライブラリ（Python製 `mahjong` 1.4.0）を参照実装として使います。ただしテストのたびに参照実装を呼び出すのではなく、**乱数で網羅的に生成した和了形を参照実装に一度だけ通し、一致した結果を期待値としてコード内に凍結**します（`tests/acceptance/score-golden-cases.generated.ts`）。テストの実行に Docker や Python は不要です。
    -   **対象は点数計算のみです。** シャンテン数は運用実績があり、参照実装への依存に見合わないため、受け入れテストを持たず単体テスト（`src/features/shanten/`）で検証します。
    -   凍結する期待値は参照実装と比較した項目（役リスト・翻・符・支払い合計）だけです。役満は参照実装との実装差（国士無双の符など）があるため翻・符を比べず、役リストと支払いだけを凍結します。
    -   **ルール設定の扱い:** 参照実装は連風牌の雀頭を常に 4 符とし、複数の役満を常に合算します。凍結した期待値はこの設定（`{ doubleWindJantouFu: 4, fukugouYakuman: true }`）での値であり、`score-golden.test.ts` はまずこの設定で全件を検証します。各ケースには設定に影響されうるか（連風牌が雀頭になりうる / 役満が 2 つ以上）の印が付いており、印の無いケースは既定ルールでももう一度検証します。印の付くケースの既定ルール側と、切り上げ満貫のように参照実装で検証できない設定は、`score.test.ts` の手計算した代表例と単体テストで押さえます。
    -   **代表例 (`score.test.ts`):** 符の内訳と役を人が読める形で積み上げたケースです。期待値の根拠を示す役割と、上記のルール設定の分岐を担います。
    -   **三人麻雀 (`sanma.test.ts`):** ゴールデンケースは四麻で凍結した期待値なので、三麻の支払い方式・萬子のドラの送り・抜きドラは対象外です。これらは `sanma.test.ts` の手計算した代表例と単体テストで押さえます。あわせて同じファイルで、ゴールデンケースの全件を「設定なし」と「三麻の項目を既定値で明示した設定」の両方で計算し直し、翻・符・点数区分・支払いが一致すること（四麻の結果が変わらないこと）を確かめています。
    -   **実行コマンド:** `npm run test:acceptance`（`vitest run tests/acceptance`）。`npm test` には含まれません。CI（`.github/workflows/ci.yml`）では単体テストに続けて実行されます。
    -   **期待値の再生成:** 点数計算の挙動を意図して変えたときや、生成の範囲を広げたいときは次の手順で再生成します。参照実装は必ず Docker イメージ `riichi-mahjong-verifier`（`docker/Dockerfile.verification`）上で動かし、ホストの Python は使いません。再生成後は `report.md` の食い違いが 0 件であることを確認してから凍結してください。食い違いが残る場合は、どちらが正しいかを手計算で確かめ、本ライブラリの修正か生成ツールの修正を先に行います。
        ```bash
        docker build -t riichi-mahjong-verifier -f docker/Dockerfile.verification .
        pnpm build
        mkdir -p tools/score-cases/out
        node tools/score-cases/generate.ts 50000 1 > tools/score-cases/out/cases.json
        docker run -i --rm -v "$PWD/tools/score-cases:/app/tools:ro" riichi-mahjong-verifier \
          python /app/tools/score_reference.py < tools/score-cases/out/cases.json > tools/score-cases/out/reference.json
        node tools/score-cases/compare.ts tools/score-cases/out/cases.json tools/score-cases/out/reference.json tools/score-cases/out
        node tools/score-cases/freeze.ts tools/score-cases/out/matched.json tests/acceptance/score-golden-cases.generated.ts 1 50000
        ```
        `generate.ts` はシード固定の乱数で和了形を作り（テーマで清一色・役満などに偏らせる）、`compare.ts` は dist の公開 API と参照実装の結果を突き合わせて分類し、`freeze.ts` は一致したケースを「役の組み合わせ × 翻 × 符 × 門前/副露 × ツモ/ロン × 親/子」の分類ごとに 1 件ずつ抽出して凍結します。生成ファイルは手で編集しません。

2.  **Extended MPSZ の適合性テスト:**
    -   `mpsz.test.ts` は仕様リポジトリの JSON を TypeScript に変換した `mpsz-cases.generated.ts` を使い、公開 API の解析・正規化を検証します。取り込み手順は [Extended MPSZ](extended-mpsz.md#適合性テスト) を参照してください。

3.  **手書きのデータ駆動テスト:**
    -   テストケースはファイル上部に `[MPSZ文字列, 期待値]` のタプル形式で定義してください。
    -   外部ファイル（JSON等）ではなくコード内に定義することで、視認性を高め、テスト内容の把握を容易にします。また、I/Oオーバーヘッドを削減します。
    -   例:
        ```typescript
        const CASES: [string, number][] = [
            ["123m456p789s11z22z", 0], // テンパイ
        ];
        ```

**理由:**
- **関心事の分離:** 性質の異なる「単体テスト」と「受け入れテスト」を明確に区別するため。受け入れテストは内部構造（ホワイトボックス）ではなく、外部仕様（ブラックボックス）を検証するものであり、配置場所も実装から切り離すべきです。
- **信頼性の担保:** 既存の安定した実装と比較することで、仕様解釈の誤りを防ぐため。

### 公開APIテスト (Public API Tests) (`tests/public-api.test.ts`)

**ルール:** ライブラリとして公開するAPIのエクスポート有無や型シグネチャを検証するテストは `tests/public-api.test.ts` に集約してください。

**理由:**
- **契約の保証:** 誤って公開APIを変更・削除してしまう（破壊的変更）リスクを防ぐため。
- **後方互換性:** バージョンアップ時の互換性チェックを容易にするため。

## 型のテスト (Type Testing)

**目的:**
1. **複雑性の管理:** TypeScriptの型システムは条件分岐や再帰など高度なロジックを持つことができ、複雑化すると型定義自体がバグの温床となるため。
2. **実装との乖離防止:** 型定義（特に `.d.ts` や `as`）は実行時の実装と独立して定義可能であるため、開発に伴う「型定義と実態の乖離（同期ズレ）」を防ぎ、実体が型定義通りに振る舞うことを保証するため。

### ツールの使い分け基準

1.  **通常のプロジェクトコード (Recommended)**
    -   **ツール:** `vitest` (標準の `expectTypeOf`)
    -   **使用例:**
        ```typescript
        import { expectTypeOf } from 'vitest';
        expectTypeOf(value).toEqualTypeOf<ExpectedType>();
        ```
    -   **理由:** セットアップ不要で、構造的な型チェックが可能。リファクタリングへの追従性も高く、`1|2` と `2|1` のような意味のない順序の違いで失敗しないため扱いやすい。

2.  **型の「表示」をテストしたい場合**
    -   **ツール:** `eslint-plugin-expect-type`
    -   **使用例:** `// ^?` や `// $ExpectType string` コメント。
    -   **理由:** エディタ上での「型の見え方」を保証したい場合や、`number|string` と `string|number` のような表示上の違いを厳密に区別してテストしたい場合に利用。

3.  **DefinitelyTyped (型定義ライブラリ)**
    -   **ツール:** `dtslint`
    -   **理由:** 型定義ファイルのコミュニティ標準ツールであるため。

