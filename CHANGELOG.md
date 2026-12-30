## 1.2.0 (2026-12-30)

三人麻雀の点数計算に対応しました。ツモの支払い方式・萬子のドラの送り・抜きドラを、
それぞれ独立した任意の項目として指定できます。既存 API の挙動は変わりません
（純粋な追加）。指定しなければ、これまでどおり四人麻雀として計算します。

### Added

- `ruleConfig.tsumoPayment`: ツモの支払い方式（既定は四人麻雀の `"yonma"`）
  - `"sanmaTsumoZon"` はツモ損。1 人あたりの支払いは四麻と同じで、北家の分だけ
    和了者の収入が減る（子の満貫ツモは 2000/4000 の計 6000）
  - `"sanmaSeppan"` は北家折半。北家が払うはずだった点数を、支払う 2 人で半分ずつ
    負担する（子の満貫ツモは 3000/5000 の計 8000）
  - ロンの点数はどの方式でも変わらない
- `ruleConfig.manzuDoraCycle`: 萬子のドラの送り（既定は `"all"`）
  - `"routou"` は萬子が一萬・九萬だけの卓の送りで、表示牌が一萬ならドラは九萬になる
- `nukiPeiCount`: 抜いた北の枚数（`0`〜`4`、既定は `0`）。`detectYaku` と
  `calculateScoreForTehai` の設定で受け取る
  - 1 枚につき 1 翻をドラとして足す。ドラ表示牌が西なら、表示牌 1 枚ごとに抜いた北
    にもドラが重なる
  - 役ではないため、抜きドラだけでは和了にならない。抜いた北は手牌に含めない
- `koPayerCount`: ツモの支払い結果（`KoTsumo` / `OyaTsumo`）に、支払う子の人数を
  追加した
  - 三麻の支払い方式のときだけ付く。`getPaymentTotal` はこの人数で合計を求めるため、
    支払い方式を渡し直す必要は無い
- `getDoraHai(indicator, ruleConfig?)`: ドラ表示牌からドラを、ルール設定に従って
  求める。設定を省略すると `getDoraNext` と同じ結果を返す
- `countDora` の第 3 引数 `options`（任意）: `nukiPeiCount` と `ruleConfig` を受け取る
  - 点数計算の設定をそのまま渡せるので、裏ドラも表ドラと同じ規則で数えられる
  - 返すのは表示牌から決まるドラだけで、抜いた北そのものの翻（1 枚 1 翻）は含まない
- 型 `TsumoPaymentMethod` / `PaymentRuleConfig` / `ManzuDoraCycle` / `DoraRuleConfig` /
  `NukiPeiCount` / `CountDoraOptions` を公開した

### Notes

- 四麻の結果と型は変わらない。型に加わったのは任意の項目だけで、四麻の支払い結果には
  `koPayerCount` をキーごと出さない。`getDoraNext` の型も変わらず、
  `indicators.map(getDoraNext)` はそのまま書ける
- 折半の端数は、四麻の支払い額に北家の分の半額を足して 100 点単位に切り上げる
  （300/500 は 500/700、500 オールは 800 オール）。**雀魂の実際の処理と合うかは
  未確認**。満貫以上では端数が出ないため、違いが出うるのは満貫未満のツモだけ
- 北を全員の役牌とするルールには対応していない。対象範囲と設定の組み合わせの例は
  [docs/scope.md](docs/scope.md#三人麻雀-sanma) を参照

## 1.1.3 (2026-12-25)

面子の型の `hais` に代入できてしまう型定義の不具合を修正しました。計算結果と
実行時の挙動に変更はありません。

### Fixed

- 面子の型（`Shuntsu` / `Koutsu` / `Kantsu` / `Toitsu` / `Tatsu` と、それらを束ねる
  `CompletedMentsu` など）の `hais` に代入できた
  - 各型は `readonly hais` と宣言しているが、内部の基底の型に `readonly` が無く、
    `mentsu.hais = [...]` が型エラーにならなかった
  - 宣言どおり読み取り専用にした。`hais` に代入しているコードは型エラーになるので、
    `{ ...mentsu, hais: [...] }` のように新しいオブジェクトを作る

### Notes

- 対応する Extended MPSZ の仕様を 2.0.1 と明記し、仕様側の適合性データによる
  受け入れテストを追加した
- 開発環境を TypeScript 7・Vite 8・Vitest 5・Oxlint に移行した。型定義の生成に使う
  ツールも変わったが、公開 API は変わらない

## 1.1.2 (2026-12-25)

内部のリファクタリングと、依存の配り方の修正です。公開 API と計算結果に変更は
ありません。

### Fixed

- `neverthrow` が `dist/index.js` に同梱されていた
  - 型定義は `neverthrow` から `Result` を import する一方、実体は同梱された別の
    クラスだったため、利用側で import した `Ok` / `Err` との `instanceof` が
    一致しなかった
  - 同梱をやめ、`dependencies` の `neverthrow` を利用側の `node_modules` から解決する
    ようにした。パッケージマネージャーでインストールしていれば追加の作業は不要

### Changed

- 重複していた内部処理（明刻扱いの判定、役牌の数え方、手牌の全牌展開、MPSZ の括弧・
  方向注釈の対応表など）を共通化した。挙動は変わらない

### Docs

- `validateTehai13` / `validateTehai14` / `validateTehai` の TSDoc に、物理牌 ID
  （`HaiId`）の重複を検出できない条件を明記した

### Notes

- 開発依存を更新し、既知の脆弱性の報告を解消した。配布物には影響しない
- リリースワークフローで使う action をコミット SHA に、npm をバージョンに固定した

## 1.1.1 (2026-11-03)

役判定の不具合 2 件を修正しました。公開 API の変更はありません。

### Fixed

- 七対子に断幺九が付かなかった
  - 断幺九の判定が面子手の構造だけを見ていたため、全ての対子が中張牌の七対子
    （例: 2233m2233446677s）でも断幺九が成立せず、1 翻低い点数を返していた
  - 標準的なルールどおり、七対子でも断幺九が複合する
- 暗槓を含む手が九蓮宝燈になっていた
  - 判定が門前かどうかと一色かどうかだけを見ていたため、111m234m567m88m(9999m) の
    ように暗槓で 1〜9 の出現数を満たす手を役満としていた
  - 九蓮宝燈は 1112345678999 + 1 枚の 14 枚で完成する形なので、槓子を含む手は
    不成立とする（清一色などの通常役で計算する）

### Notes

- 点数計算の受け入れテストを、参照実装（Python `mahjong`）と突き合わせて凍結した
  期待値（ゴールデンケース 7,220 件）との比較に切り替えた。テストの実行に Docker は
  不要になった。配布物には影響しない

## 1.1.0 (2026-10-09)

牌の並び順（理牌）と、手牌のブロック（面子・雀頭）を手牌の並びの順に揃える
API を追加しました。並び順の定義はこれまで `formatMpsz` の内部にしかなく、
利用側が `.sort((a, b) => a - b)` 等で独自に持つ必要がありましたが、
ライブラリから公開することで定義を 1 か所にします。既存 API の挙動は
変わりません（純粋な追加）。

### Added

- 牌の比較と理牌（`src/core/hai`）
  - `compareHaiCode(a, b): number`: 理牌の順（萬子 → 筒子 → 索子 → 字牌、色の中では
    1, 2, 3, 4, 5, 0, 6, 7, 8, 9 で赤 5 は通常の 5 の直後）で牌コードを比較する。
    `formatMpsz` の正規形と同じ順で、`Array.prototype.sort` にそのまま渡せる。
    牌種 ID（`HaiKindId`）どうしでは牌種 ID の大小と一致する
  - `sortHaiCodes(hais): T[]`: 牌の列を理牌した新しい配列を返す。`HaiKindId[]` を
    渡せば `HaiKindId[]` が返る（ジェネリック）
- `sortTehai(tehai): H`（`src/core/tehai`）: 純手牌（`closed`）を理牌した手牌を返す。
  晒した面子（`exposed`）は順も中身も変えない。`Tehai13` / `Tehai14` を渡せば
  同じ型のまま返る
- 手牌配置（`src/core/tehai-layout`）: 手牌から切り出したブロックを「手牌の左から右」
  の順に並べる
  - `sortBlocksByTehai(blocks, describe): B[]`: 手の内のブロックを、各ブロックの牌を
    理牌した列の辞書順（接頭辞なら短い方が先）に並べ、晒したブロック（副露・暗槓）を
    その後ろに元の順（鳴いた順）で置く。安定ソートで同じ牌のブロックは元の順を保つ。
    `describe` はブロックの牌と晒すかどうか（`TehaiBlock`）を返す
  - `sortHouraBlocksByTehai(structure): readonly HouraBlock[]`: 面子手の和了構造
    （`MentsuHouraStructure`）の雀頭と 4 面子を同じ規則で並べた 5 要素を返す。
    雀頭は面子の間に混ざる。各要素は `{ kind: "Jantou", block }` または
    `{ kind: "Mentsu", index, block }` で、`kind` / `index` は `AgariPlacement` と
    同じ形なので和了牌のブロックを突き合わせられる
  - 型 `TehaiBlock`、`HouraBlock`

### Notes

- `parseMpsz` / `parseExtendedMpsz` は引き続き純手牌を表記順のまま返す。理牌した
  手牌が欲しいときは `parseExtendedMpsz(s).map(sortTehai)` のように合成する
- 晒したブロックの順は `tehai.exposed`（鳴いた順）を保つ。`formatMpsz` の正規形の
  順（色 → 数字列 → 括弧の種類）とは異なる。正規形の順に揃えたい場合は
  `parseExtendedMpsz(formatMpsz(tehai))` を通してから渡す

## 1.0.0 (2026-10-07)

初の安定版です。手牌表記法を [Extended MPSZ](https://github.com/PaiForge/extended-mpsz)
2.0（Draft）に対応させました。旧仕様（Extended MSPZ 1.x）との後方互換はありません。
方向注釈のない副露（`[123m]`）は不正になり、パーサー関連の識別子は `Mspz` から
`Mpsz` に改名しています。移行手順は「移行ガイド」を参照してください。

### Added

- `formatMpsz(tehai): string` を公開 API に追加した
  - 手牌を仕様第 7 節の正規形（純手牌を色ごとにまとめて整列し、面子ブロックを色 → 数字列 → 括弧の種類 → 文字列全体の順に並べた文字列）に変換する。同じ手牌を表す `Tehai` は必ず同じ文字列になるため、等値比較や保存のキーに使える
  - 牌種 ID（`HaiKindId`）の手牌はそのまま渡せる（赤 5 を含まない手牌として書き出す）
- 赤 5 を保持する牌コード `HaiCode` と、その周辺を追加した
  - `HaiCode = HaiKindId | AkaHaiId`。赤でない牌は牌種 ID と同じ値、赤 5 は `AkaHai`（`ManZu5: 34`, `PinZu5: 35`, `SouZu5: 36`）
  - `validateHaiCode(value)`、`isAkaHai(code)`、`haiCodeToKindId(code)`
  - `tehaiToHaiKindId(tehai)`: 牌コードの手牌を牌種 ID の手牌に変換する（純手牌・面子・副露情報の赤属性を落とす）
- 加槓を表記できるようになった。`{5=555^p}` は「5p を対面からポンした明刻子に 5p を加槓」
- 赤 5 を表記できるようになった。`0m` `0p` `0s` は赤 5 で、順子・刻子・槓子の判定では 5 と同一視しつつ赤属性を保持する

### Changed

- **破壊的変更**: パーサー関連の識別子を `Mspz` から `Mpsz` に改名した（互換エイリアスなし）

  | 変更前               | 変更後               |
  | -------------------- | -------------------- |
  | `parseMspz`          | `parseMpsz`          |
  | `parseExtendedMspz`  | `parseExtendedMpsz`  |
  | `isMspz`             | `isMpsz`             |
  | `isExtendedMspz`     | `isExtendedMpsz`     |
  | `MspzParseError`     | `MpszParseError`     |
  | `MspzString`         | `MpszString`         |
  | `ExtendedMspzString` | `ExtendedMpszString` |

- **破壊的変更**: `parseMpsz` / `parseExtendedMpsz` の戻り値が `Result<Tehai<HaiCode>, MpszParseError>` になった
  - 赤 5 を落とさないため、純手牌・面子の牌が牌コードになる。シャンテン数・役・点数の計算に渡す前に `tehaiToHaiKindId` で牌種 ID の手牌へ変換する（`validateTehai13` / `validateTehai14` は牌種 ID と牌 ID の手牌だけを受け付ける）
- **破壊的変更**: 受理する表記が Extended MPSZ 2.0 の仕様どおりになった
  - 副露 `[...]` には鳴いた牌に方向注釈（`-` 上家 / `=` 対面 / `+` 下家）がちょうど 1 つ必要。`[123m]` `[555p]` は不正。チーは `-` のみ
  - 1.x で暗黙に設定していた鳴き元（チー=上家、ポン・大明槓=対面）のデフォルトは廃止
  - `[5555p]` は大明槓ではなく不正（方向注釈がない）。大明槓は `[5=555p]`、加槓は `{5=555^p}`
  - 範囲外の数字（`0z` `8z` `9z`）、ブロック内の複数サフィックス（`[1m2m3m]`）、純手牌への注釈、括弧の入れ子、大文字、空白は、黙って読み飛ばさず文字列全体を不正として拒否する
  - `isMpsz` / `isExtendedMpsz` も同じ検証を行う。1.x で true だった `isMspz("0z")` のような文字列は false になる
- **破壊的変更**: `Furo` に鳴いた牌 `nakiHai` を必須で追加し、加槓（`type: "Kakan"`）には加槓牌 `kakanHai` も必須で追加した
  - `Furo<T>` は牌の型でジェネリックになった（既定は `HaiKindId`）。`Shuntsu<T>` 等の `furo` は `Furo<T>`
  - チーの `from` は型で `Tacha.Kamicha` に固定した
  - 「鳴いた牌が未指定」の状態は持たない。`Furo` を自前で組み立てている場合は必ず鳴いた牌を入れる
- 面子の牌（`hais`）は表記順ではなく正規形の整列順（1, 2, 3, 4, 5, 0, 6, 7, 8, 9）で返す。1.x でも順子は昇順に並べていたため、刻子・槓子に赤 5 が混ざる場合以外は変わらない
- `MpszParseError` のメッセージを日本語にし、不正な位置（何文字目か）を含めるようにした

### 移行ガイド (0.11.x → 1.0.0)

**手牌文字列を書き換える**: 副露ブロックに方向注釈を付ける。鳴き元が分からない保存データは、1.x のデフォルト（チー=上家 `-`、ポン・大明槓=対面 `=`）を付ければ従来と同じ意味になる。

| 1.x            | 2.0         | 意味                                             |
| -------------- | ----------- | ------------------------------------------------ |
| `[123m]`       | `[1-23m]`   | 1m を上家からチー（鳴いた牌は任意の 1 枚を選ぶ） |
| `[555p]`       | `[5=55p]`   | 5p を対面からポン                                |
| `[5555p]`      | `[5=555p]`  | 5p を対面から大明槓                              |
| （表現不可）   | `{5=555^p}` | 5p を対面からポンした明刻子に 5p を加槓          |
| `(1111z)`      | `(1111z)`   | 暗槓（変更なし）                                 |
| （読み飛ばし） | `0p`        | 赤 5p                                            |

**識別子を置き換える**: 上の対応表のとおり `Mspz` を `Mpsz` に置き換える。

**解釈結果を計算系に渡していた場合**: `tehaiToHaiKindId` を挟む。

```ts
// Before
const tehai = unwrap(parseExtendedMspz(str));
const validated = unwrap(validateTehai14(tehai));

// After
const tehai = tehaiToHaiKindId(unwrap(parseExtendedMpsz(str)));
const validated = unwrap(validateTehai14(tehai));
```

**`Furo` を自前で組み立てていた場合**: 鳴いた牌を足す。加槓は加槓牌も足す。

```ts
// Before
{ type: "Pon", from: Tacha.Toimen }

// After
{ type: "Pon", from: Tacha.Toimen, nakiHai: HaiKind.PinZu5 }
{ type: "Kakan", from: Tacha.Toimen, nakiHai: HaiKind.PinZu5, kakanHai: HaiKind.PinZu5 }
```

**独自に手牌を文字列化していた場合**: `formatMpsz` に置き換える。鳴き元・鳴いた牌・赤属性を含めて正規形になるため、文字列の一致で手牌の等値を判定できる。

```ts
const key = formatMpsz(tehai); // 例: "123m4506p{5=5^55p}(1111z)[7+77z]"
```

## 0.11.0 (2026-10-06)

和了牌の置き場所（雀頭・順子・刻子のどこに入れたと見るか）まで高点法で選ぶようにしました。
置き場所が複数ある手で点数が変わります（例: 33445555m123456s の 5m ロンは
「一盃口のみ 1翻40符 1300点」から「平和 + 一盃口 2翻30符 2000点」に）。
あわせて、和了解釈ごとの点数を順位付きで返す `rankScoresForTehai` を追加し、
和了構造の型と `classifyMachi` の引数を変えました。移行手順は「移行ガイド」を参照してください。

### Fixed

- 和了牌を入れられるブロックが複数ある手で、役・符・点数が低い解釈を返していた
  - 従来は待ちの判定（`classifyMachi`）・ロン時の刻子の明暗（符）・暗刻の数（三暗刻・四暗刻）の 3 か所が、それぞれ「和了牌を含む最初のブロック」で独立に決め打ちしていた。雀頭に入る牌はつねに単騎、刻子に入る牌はつねに明刻になり、順子に入れて平和や三暗刻を付ける解釈が検討されなかった
  - 影響する手の例（いずれも東場・南家・門前ロン）
    - 33445555m123456s（5m）: 一盃口のみ 1翻40符 → 平和 + 一盃口 2翻30符
    - 222234m555z678s33s（2m）: 白 1翻40符（222m を明刻扱い）→ 白 1翻50符（222m は暗刻）
    - 111123m999p555s66z（1m）: 役なし → 三暗刻 2翻60符
    - 123345m456p678s99p（3m）: 役なし → 平和 1翻30符
  - 和了牌が 1 か所にしか入らない手（和了形の大半）の結果は変わらない

### Added

- `rankScoresForTehai(tehai, config): readonly RankedScoreResult[]` を公開 API に追加した
  - 「面子分解 × 和了牌の置き場所」の全候補のうち役が成立するものを、高点法（基本点 → 翻数 → 符の降順）に並べて返す。先頭は `calculateScoreForTehai` が返す解釈と同じ
  - `RankedScoreResult` は `ScoreResult` の `detail` を必須にした型。要素ごとに `detail.structure.agari`（和了牌の位置）と `detail.fuResult`（符の内訳）が取れるため、利用側で解釈の一覧（面子分解の切り替え表示など）を作れる
  - 役なしの解釈は含めない。成立する和了が無ければ空配列
  - 面子の並びだけが違う分解と、同じ面子への置き場所は 1 つにまとめる。役・符・点数が同じでも置き場所が違う解釈は別の要素として残り、同点どうしの順序は列挙順で安定している。同点の先頭を唯一の正解として扱わないこと
- `AgariPlacement` / `MentsuIndex` 型をエクスポートするようにした（下記 `MentsuHouraStructure.agari` の型）

### Changed

- **破壊的変更**: `MentsuHouraStructure` に和了牌の置き場所 `agari: AgariPlacement` を必須で追加した
  - `{ kind: "Jantou", hai }`（雀頭で和了）か `{ kind: "Mentsu", index, hai }`（`fourMentsu[index]` で和了）。`hai` は和了牌で、ライブラリが返す構造では `agariHai` と必ず一致する
  - 待ちの形・ロン時の刻子の明暗・暗刻の数はすべてこのフィールドから導く。「和了牌を含むブロックを探す」判定経路は残していない（任意フィールドにしてフォールバックを残すと、置き場所が複数ある手でどの経路を通ったかで結果が変わるため）
  - `calculateScoreForTehai` の `detail.structure` にもこの値が乗る。利用側で待ちの形から和了牌の位置を推定していた処理は不要になる
- **破壊的変更**: `classifyMachi(hand, agariHai)` を `classifyMachi(hand)` に変えた
  - 待ちは `hand.agari` から決まるため和了牌の引数は不要。面子手でない構造（七対子・国士無双）では従来どおり `undefined`
- `calculateScoreForTehai` の `Ok` の型が `RankedScoreResult`（`detail` 必須）になった。`ScoreResult` として受けていたコードはそのまま動く
- `ScoreDetail.machiType` の説明を改めた。従来の「符が高くなる待ち形（両面より単騎）が採用される」は誤った挙動を仕様として書いたもので、実際は高点法で採用した置き場所の待ち

### 移行ガイド (0.10.x → 0.11.0)

**`classifyMachi` を呼んでいた場合**: 和了牌の引数を外す。渡す構造はライブラリが返したもの（`detail.structure`）を使う。

```ts
// Before
const machi = classifyMachi(result.detail.structure, agariHai);

// After
const machi = classifyMachi(result.detail.structure);
// または、待ちの形は結果に含まれている
const machi = result.detail.machiType;
```

**`MentsuHouraStructure` を自前で組み立てていた場合**: `agari` を足す。`index` は `fourMentsu` の添字、`hai` は和了牌。

```ts
const hand: MentsuHouraStructure = {
  type: "Mentsu",
  fourMentsu: [shuntsu345m, shuntsu345m, shuntsu123s, shuntsu456s],
  jantou: toitsu55m,
  agari: { kind: "Mentsu", index: 0, hai: HaiKind.ManZu5 }, // 5m を先頭の 345m に入れた
};
```

**ロン和了の刻子の明暗を「和了牌を含むか」で判定していた場合**: `agari` を読む。順子に入れた解釈では、和了牌と同じ牌の刻子が暗刻のまま残る。

```ts
// Before
const isOpen =
  mentsu.furo !== undefined || (!isTsumo && mentsu.hais.includes(agariHai));

// After: agari は面子手（type === "Mentsu"）だけが持つので、先に絞り込む
const { structure } = result.detail;
if (structure.type === "Mentsu") {
  const { agari } = structure;
  const isOpen =
    mentsu.furo !== undefined ||
    (!isTsumo && agari.kind === "Mentsu" && agari.index === index);
}
```

`agari.index` は `fourMentsu` の添字なので、表示のために面子を並べ替える場合は添字も付け替えること。

**待ちの形から和了牌の位置を推定していた場合**: `detail.structure.agari` をそのまま使う。推定は不要になる。

**点数が変わる手**: 置き場所が複数ある手（上記 Fixed の例）で、保存済みの期待値や問題の正解を持っている場合は再計算すること。

## 0.10.0 (2026-10-03)

数値を範囲検証したうえで牌種ID・牌IDに変換する `validateHaiKindId` / `validateHaiId` を追加しました。
既存の公開 API に変更はなく、そのほかは挙動を変えない内部リファクタリングです。

### Added

- `validateHaiKindId` / `validateHaiId` を公開 API に追加した
  - 任意の `number` を検証し、`Result<HaiKindId, MahjongArgumentError>` / `Result<HaiId, MahjongArgumentError>` を返す。牌種IDは 0〜33、牌IDは 0〜135 の整数のみを `Ok` とし、範囲外・非整数・`NaN`・`Infinity` は `Err` になる
  - 従来は外部入力の数値を `HaiKindId`（0〜33 のリテラル型）や `HaiId`（ブランド型）に変換する検証付きの手段が公開されておらず、利用側で型アサーションを書くか独自に検証する必要があった
  - 追加のみで既存の型・関数に変更はない

### Changed

- 内部実装のリファクタリング（公開 API・計算結果に変更なし）
  - 牌種IDの導出から範囲検証のない型アサーションを除去し、`HAI_KIND_IDS` の参照に置き換えた
  - 面子分解・役判定ヘルパー・向聴数計算・MSPZ トークナイザを、引数を破壊的に更新しない宣言的な実装に整理した
  - `detectYaku` と `calculateScoreForTehai` で重複していたコンテキスト構築処理を共通化した

## 0.9.0 (2026-09-07)

`uraDoraMarkers`（裏ドラ表示牌）を公開 API から削除しました。渡していた場合は
コンパイルエラーになりますが、この値は従来から点数計算に反映されていなかったため、
指定を消しても点数は変わりません。裏ドラを点数に乗せていた利用側は、立直の翻と
セットで加算する形に移してください。移行手順は「移行ガイド」を参照してください。

### 移行ガイド (0.8.x → 0.9.0)

`uraDoraMarkers` を渡していた場合はその指定を削除し、立直と裏ドラの加算を呼び出し側に移してください。
渡していなかった場合、点数計算の結果は変わりません（従来から無視されていたため）。

```ts
// Before: 渡しても効いていなかった
const result = calculateScoreForTehai(tehai, {
  agariHai,
  isTsumo,
  bakaze,
  jikaze,
  doraMarkers,
  uraDoraMarkers, // 無視されていた
});

// After: 表ドラまでをライブラリが計算し、立直と裏ドラは利用側で足して点数を再計算する
const scored = calculateScoreForTehai(tehai, {
  agariHai,
  isTsumo,
  bakaze,
  jikaze,
  doraMarkers,
  ruleConfig,
});

const result = scored.map((base) => {
  if (!isRiichi) return base;
  const riichiHan = isDoubleRiichi ? 2 : 1;
  const uraDoraHan = countDora(tehai, uraDoraMarkers);
  // 符と役満単位は翻を足しても変わらないため元の結果から引き継ぐ。
  // 点数区分（満貫・数え役満・切り上げ満貫）はライブラリが再判定する
  return calculateScore(base.han + riichiHan + uraDoraHan, base.fu, {
    isOya: jikaze === HaiKind.Ton,
    isTsumo,
    ruleConfig,
    yakumanMultiplier: base.yakumanMultiplier,
  });
});
```

`calculateScore` の結果は構造解釈の詳細（`detail`）を持たないため、符の内訳や待ちの形は元の結果（上記の `base`）から参照してください。

### Added

- `MspzString` / `ExtendedMspzString` 型をエクスポートするようにした
  - 型ガード `isMspz` / `isExtendedMspz` は公開されていた一方、絞り込み先の型が公開されていなかった。そのため利用側は絞り込みはできても、その値を変数や関数の引数として型付けできなかった（型に名前を付けられない状態だった）
  - 追加のみで既存の型・関数に変更はない

### Changed

- 拡張MSPZ の解析で、囲みの構造が壊れている入力のエラーメッセージが変わる場合がある
  - `parseExtendedMspz` を「囲みの切り分け」と「各ブロックの面子解釈」に分割した内部リファクタリングに伴う変更
  - 影響するのは**二重に不正な入力**のみ（例: `"[135m]abc["` は非連続のチーであり、かつ囲みが閉じていない）。従来は面子のエラー、現在は構造のエラーを返す
  - `Err` を返すこと・エラーの型が `MspzParseError` であることは変わらない。単独の不正（`"[135m]"` / `"[135m"` / `"123m]"` / `"[[123m]]"`）ではメッセージも従来どおり

### Removed

- `uraDoraMarkers`（裏ドラ表示牌）を公開 API から削除した（`DetectYakuConfig` / `ScoreCalculationConfig`）
  - このフィールドは値がコンテキストに詰め替えられるだけで、点数計算からは一度も参照されていなかった。裏ドラ表示牌を渡しても翻は増えず、エラーも警告も出ないまま黙って無視されていた
  - 実装を足すのではなく削除を選んだのは、本ライブラリが立直を役として数えないため。立直を扱わないまま裏ドラだけを受け取ると「立直の翻は付かないのに裏ドラの翻は乗る」という、実際の和了には存在しない結果を返すことになる。裏ドラを扱うなら立直・ダブル立直・一発を役として数える設計とセットでなければ整合せず、それは責務範囲を変える別の判断になる（詳細は [docs/scope.md](docs/scope.md) を参照）
  - 立直の翻と裏ドラの翻は利用側でセットで加算すること。表示牌からドラを求める `getDoraNext`、手牌中の枚数を数える `countDora`、翻数と符から点数を求める `calculateScore` は引き続き公開しているため、そのまま流用できる

## 0.8.0 (2026-09-04)

場風・自風の役牌を役として判定するようになりました。`YakuName` にキーが増えるため、
役名を網羅する対応表を持つ利用側はコンパイルエラーになります。移行手順は
「移行ガイド」を参照してください。

### 移行ガイド (0.7.x → 0.8.0)

#### 1. `YakuName` に `"Bakaze"` / `"Jikaze"` が増えた

`Record<YakuName, ...>` のように役名を網羅する対応表には 2 つのキーを追加してください。

```ts
const YAKU_NAME_JA: Record<YakuName, string> = {
  // ...
  Haku: "白",
  Hatsu: "發",
  Chun: "中",
  Bakaze: "場風牌", // 追加
  Jikaze: "自風牌", // 追加
};
```

#### 2. 利用側で風牌の役牌を補完していた場合は削除する

0.7.x までは `detectYaku` が風牌の役牌を返さなかったため、利用側で手牌の風牌を
数えて翻を足していた場合があります。0.8.0 では `detectYaku` の結果と
`calculateScoreForTehai` の翻数に含まれるので、そのままでは二重に数えます。

```ts
// 0.7.x: 利用側で補完していた
const yaku = detectYaku(tehai, config);
const kazeHan = countKoutsu(tehai, config.bakaze) > 0 ? 1 : 0; // 削除する

// 0.8.0: ライブラリが返す
const yaku = detectYaku(tehai, config);
// 東場・東家で東の刻子があれば [["Bakaze", 1], ["Jikaze", 1], ...]
```

### Added

- 場風・自風の役牌を役として判定するようにした（`YakuName` に `"Bakaze"` / `"Jikaze"` を追加）
  - 場風の刻子・槓子で `Bakaze` 1翻、自風で `Jikaze` 1翻。連風牌（場風＝自風）の刻子は両方が成立して合計 2翻になる
  - 従来は三元牌（白・發・中）だけが役牌として判定され、風牌の役牌は `detectYaku` の結果にも翻数にも含まれていなかった。一方で雀頭の役牌判定（平和の不成立・雀頭符）では場風・自風を役牌として扱っており、ライブラリ内で扱いが食い違っていた
  - この結果、風牌の役牌だけが役の手は `calculateScoreForTehai` が `NoYakuError` ではなく点数を返すようになり、風牌の役牌を含む手は翻数がその分増える。高点法の解釈選択にも風牌の翻が反映される
  - 利用側で風牌の役牌を補完していた場合は二重に数えないよう削除すること。`YakuName` を網羅する対応表（`Record<YakuName, ...>` など）には 2 つのキーを追加する必要がある
- `Yakuhai` 型を三元牌（`Sangenpai`）と風牌（`KazeYakuhai`）の合併に拡張し、両方の型をエクスポートした

## 0.7.0 (2026-09-04)

破壊的変更を3件含みます。移行手順は「移行ガイド」を参照してください。

### 移行ガイド (0.6.x → 0.7.0)

#### 1. `calculateScoreForTehai` が `Result` を返す

役なし（形式和了）は例外ではなく `Err` で返るようになりました。

```ts
// 0.6.x
try {
  const score = calculateScoreForTehai(tehai, config);
  console.log(score.han, score.fu);
} catch (e) {
  // NoYakuError
}

// 0.7.0
const result = calculateScoreForTehai(tehai, config);
if (result.isErr()) {
  // result.error は NoYakuError
} else {
  const score = result.value;
  console.log(score.han, score.fu);
}
```

`result.match(...)` / `result.map(...)` など neverthrow の API も使えます。
エラー型は `NoYakuError` として公開済みです。

#### 2. `detectYaku` の `bakaze` / `jikaze` が必須

```ts
// 0.6.x（省略できたが、平和判定に到達すると MahjongArgumentError が投げられた）
detectYaku(tehai, { agariHai });

// 0.7.0
detectYaku(tehai, { agariHai, bakaze: HaiKind.Ton, jikaze: HaiKind.Nan });
```

雀頭が役牌かどうか（平和の判定）と連風牌の雀頭符の算出に必要なため、
型で必須にしました。`calculateScoreForTehai` の `config` は元から必須です。

#### 3. `Fu` 型の上限が 170 に拡張

`Fu` を網羅的に扱っている場合（`switch` や独自の符テーブルなど）は
120〜170 の分岐を追加してください。么九牌の暗槓を複数含む手で実際に
110符を超えます。

```ts
// 0.6.x: 20 | 25 | 30 | ... | 110
// 0.7.0: 20 | 25 | 30 | ... | 110 | 120 | 130 | 140 | 150 | 160 | 170
```

### Changed

- **破壊的変更**: `calculateScoreForTehai` が `Result<ScoreResult, NoYakuError>` を返すようになった（[#3](https://github.com/PaiForge/riichi-mahjong/issues/3)）
  - 役なし（形式和了）は呼び出し側が必ず扱うべきドメイン上の失敗であり、シグネチャに現れない例外ではハンドリング漏れを招くため
  - 移行: `const result = calculateScoreForTehai(...)` → `if (result.isErr()) { ... } else { result.value }`
- **破壊的変更**: `detectYaku` の `config` で `bakaze` / `jikaze` が必須になった（[#3](https://github.com/PaiForge/riichi-mahjong/issues/3)）
  - 雀頭が役牌かどうか（平和）と連風牌の雀頭符の判定に必要。従来は未指定でも型は通り、平和判定に到達した時点で `MahjongArgumentError` が投げられていた
- **破壊的変更**: `Fu` 型の上限を110符から170符に拡張した（120〜170を追加）
- 公開されていなかったエラー型 `TehaiError`（`calculateShanten` / `validateTehai*` の Err 型）をエクスポートした

### Fixed

- 拡張MSPZパーサーがチー（順子副露）の連続性を検証していなかった問題を修正（[#4](https://github.com/PaiForge/riichi-mahjong/issues/4)）
  - `[135m]` `[123z]` `[12m3p]` のような非連続・異色の3枚がチーとして受理されていたが、`MspzParseError` を返すようになった
  - あわせて、チーの牌の並びを昇順に正規化するようにした（表記上の並び順に意味はなく、順子がソート済みであることを前提とする処理があるため）
- 110符を超える手で例外が投げられていた問題を修正（么九牌の暗槓を複数含む形。例: `(1111m)(9999m)(1111z)[999p]22z` ツモ = 130符）
- 公開APIの型シグネチャテストが型チェックされておらず、実装と食い違ったまま通っていた問題を修正（`typecheck` の対象に `tests/` を追加）

## 0.6.0 (2026-09-04)

### Added

- 切り上げ満貫 `ruleConfig.kiriageMangan` を追加（既定 false・[#5](https://github.com/PaiForge/riichi-mahjong/issues/5)）
  - 基本点1920（30符4翻・60符3翻）を満貫の支払いに切り上げる（子ロン 7700 → 8000、親ロン 11600 → 12000、子ツモ 2000/3900 → 2000/4000、親ツモ 3900オール → 4000オール）
  - 翻数・符は変わらず、点数区分（`scoreLevel`）と支払いだけが満貫になる
- `calculateScore(han, fu, config)` を公開（点数表の生成など、手牌を伴わず翻数と符だけが分かっている場面向け）
- ルール差分設定の型を整理し、`RuleConfig`（= `FuRuleConfig` + `ScoreLevelRuleConfig` + `YakumanRuleConfig`）を共有の型として公開
  - 切り上げ満貫は符のルールではないため `ScoreLevelRuleConfig` を新設。`FuRuleConfig` / `YakumanRuleConfig` は従来どおり利用可能（定義位置の移動のみ・後方互換）

### Fixed

- 高点法の判定をライブラリ内で一意にした（[#6](https://github.com/PaiForge/riichi-mahjong/issues/6)）
  - `detectYaku` と `calculateScoreForTehai` が別々の評価軸（前者は翻数の合計、後者は支払い点数）で和了構造を選んでいたため、同一の和了手でも役リスト・翻数・符・待ちが食い違っていた問題を修正
  - 採用する解釈の決定を `selectHouraInterpretation` に集約し、両APIはその結果を参照するだけにした
  - 解釈の比較を「点数（基本点）→ 翻数 → 符」の辞書式に変更し、同点時のタイブレークを決定的にした（従来は面子分解の列挙順に依存）
  - この結果、`detectYaku` は「翻数は同じだが点数の低い解釈」を返さなくなった（例: `677778888999m + 55p` ロン `6m` は平和+一盃口(2翻30符)ではなく三暗刻(2翻50符)を採用）

### Changed

- `DetectYakuConfig.ruleConfig` が `RuleConfig` 全体（符・点数区分のルールを含む）を受け付けるようになった（型の拡大のみ・後方互換）
  - 符と点数が高点法の解釈選択に影響するため、点数計算と同じ解釈を得るには両APIに同じルール設定を渡す

## 0.5.0 (2026-09-03)

### Added

- 役満ルール設定 `YakumanRuleConfig` を追加（`DetectYakuConfig.ruleConfig` / `ScoreCalculationConfig.ruleConfig`）
  - 形によるダブル役満の採否をフラグで指定: 四暗刻単騎 (`suuankouTanki`)・大四喜 (`daisuushii`)・国士無双十三面待ち (`kokushiMusouJuusanmen`)・純正九蓮宝燈 (`junseiChuurenPoutou`)
  - 複合役満の合算 (`fukugouYakuman`): 複数役満の同時成立時に役満単位を合算して支払う（トリプル以上も表現可能）
- `ScoreResult.yakumanMultiplier` を追加（支払いが役満何個分か。0 = 役満役なし）
- `getYakumanMultiplier` を公開（役満単位の集計ルールの実装）
- `RuleConfig` 型を追加（`FuRuleConfig` + `YakumanRuleConfig` の統合。`ScoreCalculationConfig.ruleConfig` の型）

### Changed

- **破壊的変更**: ダブル役満は既定で無効になった
  - 四暗刻単騎はルール未指定なら 13 翻（従来はハードコードで 26 翻）
  - `getScoreLevel` が `DoubleYakuman` を返さなくなった（26 翻以上でも `Yakuman`。数え役満は役満止まり。`DoubleYakuman` は役満単位が 2 以上のときに点数計算側で付く）
  - 役満役なしで 26 翻以上に達した手（リーチ+裏+ドラ等）が誤ってダブル役満の支払いになる問題もこれで解消

## 0.4.2 (2026-07-12)

### Changed

- 内部リファクタリング（公開APIの変更なし・後方互換）
  - core定数の集約（風牌・三元牌・么九牌ID）とドラ循環判定のデータ駆動化
  - 手牌バリデーション（Tehai13/14）の重複排除、Result合成による宣言的な記述への変更
  - 拡張MSPZパーサーの囲みブロック（`[...]`/`(...)`）走査ロジックの統一
  - シャンテン計算から無効化していたバリデーション呼び出しを削除し、探索処理を整理
  - YakuBuilder をミューテーションするクラスから不変なファクトリ関数へ置換
  - 役判定ヘルパー（順子ペア数、一色系判定など）の集約と役定義の重複排除
  - 符計算ロジックを構成要素（面子符・雀頭符・待ち符・和了符）ごとの純関数に分割

## 0.4.1 (2026-06-27)

### Changed

- 内部リファクタリング（公開APIの変更なし・後方互換）
  - コード重複の除去: 役定義のボイラープレート、字牌/色算出、刻子・順子・ブロック抽出、三色判定、固定符計算の共通化
  - 責務分離・モジュール分割: 点数の純粋計算（calculation.ts）、MSPZ パーサ、型定義（types/）の分割、countHaiKind の分離、和了解釈の最良選択（selectBestInterpretation）の共通化
  - 未使用コード（factory.ts）の削除と役定義生成機構の統一

## 0.4.0 (2026-06-25)

### Added

- 連風牌の雀頭符を FuRuleConfig で 2符/4符 選択可能にする

## 0.3.6 (2026-03-02)

### Fixed

- 役の判定ロジックの共通化と不要コードの削除
- カスタム例外パターンの廃止と Result 型への移行

## 0.3.5 (2026-02-25)

### Fixed

- 公開APIのI/F改善(多すぎる引数を設定の形状に集約)

## 0.3.4 (2026-02-23)

### Fixed

- 最高得点を算出したコンテキストを明示的に返すインターフェースに変更

## 0.3.3 (2026-02-14)

### Fixed

- 一盃口と二盃口が複合するバグを修正

## 0.3.2 (2026-02-14)

### Fixed

- 役満成立時に通常役が不正に複合するバグを修正

## 0.3.1 (2026-01-14)

### Changed

- ESM 互換性向上（vitest/vite-node で動作するように）を目的としてtsc → Vite バンドルに変更

## 0.3.0 (2026-01-11)

### Added

- バリデーション関数や型ガードなど汎用的なI/Fを公開APIに追加
- AIのメモリ調整
- 符を型定義する
- カスタム例外を追加

### Changed

- 点数計算関数を改善
  - I/Fを変更
  - 責務過多になっていたため関数分割
- 不正な手牌を使ったテストを修正

## 0.2.0 (2026-01-10)

### Added

- 手牌バリデーションに牌種枚数チェックを追加

### Changed

- 術語表記を統一
- ドキュメント更新

## 0.1.0 (2025-12-20)

- 初回リリース
