# Extended MPSZ (Specification)

手牌表記法 Extended MPSZ（旧称 Extended MSPZ）の仕様は、専用リポジトリ
[PaiForge/extended-mpsz](https://github.com/PaiForge/extended-mpsz) を参照してください。

- **仕様本文**: [https://github.com/PaiForge/extended-mpsz/blob/main/SPEC.md](https://github.com/PaiForge/extended-mpsz/blob/main/SPEC.md)
- **raw**: https://raw.githubusercontent.com/PaiForge/extended-mpsz/refs/heads/main/SPEC.md

本ライブラリが対応している仕様のバージョンは README の「対応仕様」を参照してください。

## 適合性テスト

`pnpm test:acceptance` で点数計算と一緒に実行します。記法だけを確認する場合は
`pnpm exec vitest run tests/acceptance/mpsz.test.ts` を実行します。
どちらも実行時に仕様リポジトリやネットワーク接続は不要です。

- `valid.json` の入力を `parseExtendedMpsz` で受理し、`formatMpsz` の出力を再度解析します。牌と面子の並び順を除いた手牌の一致と、再度の正規化で文字列が変わらないことを確認します。
- `invalid.json` の入力は全体を拒否することを確認します。
- `canonical.json` は正規形の文字列を期待値と完全一致で比較します。

### 仕様更新時の取り込み

[Extended MPSZ の適合性データ](https://github.com/PaiForge/extended-mpsz/tree/main/conformance)
を含むローカルリポジトリと対象コミットを指定します。以下は 2.0.1 の例です。

```sh
node tools/import-mpsz.mjs ../extended-mpsz c3b9b68603030456dcf771e99dca81fad1df36e6
git diff -- tests/acceptance/mpsz-cases.generated.ts
pnpm test:acceptance
```

生成ファイルには出典のコミットとライセンスが記録されます。期待値は仕様側で管理し、
生成ファイルの差分と README の対応仕様を確認して一緒にコミットしてください。
