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
1.  **外部ライブラリとのクロスチェック:**
    -   本ライブラリの計算結果が正しいことを保証するため、Dockerコンテナ上で動作する信頼性の高い外部ライブラリ（Python製 `mahjong`）の結果と突き合わせる「Differential Testing」を行います。
    -   **対象は点数計算のみです。** シャンテン数は運用実績があり、参照実装への依存に見合わないため、受け入れテストを持たず単体テスト（`src/features/shanten/`）で検証します。
    -   これにより、ライブラリの移植ミスやロジックの欠陥を確実に検出します。
    -   各ケースは「コード内に定義した期待値との一致 (Primary)」と「参照実装の結果との一致 (Secondary)」の両方を検証します。参照実装の結果が期待値と食い違う場合もテスト失敗とし、テストデータの誤りを検出します。
    -   **参照実装の呼び出し方:** 参照実装はホストの Python ではなく、必ず Docker イメージ `riichi-mahjong-verifier` 上で実行します（ホストに Python 環境を要求せず、CI と手元で同じ結果になるため）。呼び出しは `tests/acceptance/reference-verifier.ts` の共通ヘルパー（`ensureVerifierImage` / `runReferenceVerifier`）に集約し、各テストファイルで `docker` や `python` を直接起動しないでください。入力は JSON 配列を stdin で渡し、`tests/acceptance/scripts/*.py` が stdout に JSON 配列を返します。
    -   **Docker イメージ:** Dockerfile は `docker/Dockerfile.verification` です。イメージが存在しない場合はテスト実行時に自動ビルドされますが、手動でビルドする場合は次を実行します。
        ```bash
        docker build -t riichi-mahjong-verifier -f docker/Dockerfile.verification .
        ```
    -   **実行コマンド:** `npm run test:acceptance`（`vitest run tests/acceptance`）。`npm test` には含まれません。CI（`.github/workflows/ci.yml`）では単体テストに続けて実行されます。
    -   **参照実装が動かない場合:** Docker が利用できない・イメージのビルドに失敗した・スクリプトが異常終了した場合は、検証をスキップせず `ReferenceVerifierError` でテストを失敗させます。参照実装を呼び出せないまま緑になる状態を作らないでください。

2.  **データ駆動テスト:**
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

