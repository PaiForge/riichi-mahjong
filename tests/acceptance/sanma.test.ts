import { describe, expect, it } from "vitest";
import {
  HaiKind,
  NoYakuError,
  calculateScoreForTehai,
  countDora,
  getPaymentTotal,
  parseExtendedMpsz,
  tehaiToHaiKindId,
  validateTehai14,
  type HaiKindId,
  type Kazehai,
  type NukiPeiCount,
  type Payment,
  type RuleConfig,
  type ScoreCalculationConfig,
  type YakuResult,
} from "../../src";
import { createTehai, unwrapOrThrow } from "../../src/utils/test-helpers";
import { SCORE_GOLDEN_CASES } from "./score-golden-cases.generated";
import type { GoldenKaze, ScoreGoldenCase } from "./score-golden-types";

// ============================================================================
// テストケース定義
// ============================================================================
// ゴールデンケース (score-golden.test.ts) は四麻で凍結した期待値なので、三麻の
// 支払い・ドラの送り・抜きドラはこのファイルの手計算の例で押さえます。
// 各ケースの `expected` は翻と符を手で積み上げた値です。実装の出力に合わせて
// 書き換えないでください。

/** ツモ損・萬子は一萬と九萬だけ・連風牌の雀頭 4 符 */
const TSUMO_ZON: RuleConfig = {
  tsumoPayment: "sanmaTsumoZon",
  manzuDoraCycle: "routou",
  doubleWindJantouFu: 4,
};

/** {@link TSUMO_ZON} のツモの支払いだけを北家折半に変えた設定 */
const SEPPAN: RuleConfig = { ...TSUMO_ZON, tsumoPayment: "sanmaSeppan" };

interface SanmaCase {
  description: string;
  /** 和了牌を除く 13 枚 (拡張 MPSZ)。抜いた北は含めない */
  tehai: string;
  agariHai: HaiKindId;
  agariStr: string;
  isTsumo: boolean;
  /** 親なら自風は東、子なら南。場風は常に東 */
  isOya: boolean;
  doraMarkers: HaiKindId[];
  nukiPeiCount: NukiPeiCount;
  ruleConfig: RuleConfig;
  /** 役なし（和了にならない）なら `"NoYaku"` */
  expected:
    | {
        han: number;
        fu: number;
        payment: Payment;
        /** 支払い合計 (ツモは全員分の合計、ロンは放銃者の支払い) */
        total: number;
        /** 役リスト（ドラを除く）。確かめたいケースだけ書く */
        yaku?: YakuResult;
      }
    | "NoYaku";
}

/** 平和・一気通貫のツモ。支払い方式だけを変えて比べるケースで共有する */
const PINFU_ITTSUU_TSUMO = {
  tehai: "123p456p789p23s99s",
  agariHai: HaiKind.SouZu4,
  agariStr: "4s",
  isTsumo: true,
  isOya: false,
  doraMarkers: [],
  nukiPeiCount: 1,
} satisfies Partial<SanmaCase>;

/** 九萬の暗刻を持つツモ。萬子のドラの送りだけを変えて比べるケースで共有する */
const KYUUMAN_ANKO_TSUMO = {
  tehai: "999m123p456p78s11s",
  agariHai: HaiKind.SouZu6,
  agariStr: "6s",
  isTsumo: true,
  isOya: false,
  doraMarkers: [HaiKind.ManZu1],
  nukiPeiCount: 0,
} satisfies Partial<SanmaCase>;

/** 白の暗刻を持つ親のツモ。支払い方式だけを変えて比べるケースで共有する */
const OYA_HAKU_TSUMO = {
  tehai: "555z123p456p78s11s",
  agariHai: HaiKind.SouZu9,
  agariStr: "9s",
  isTsumo: true,
  isOya: true,
  doraMarkers: [],
  nukiPeiCount: 0,
} satisfies Partial<SanmaCase>;

/** 北を抜かずに暗刻で残した子のツモ */
const PEI_ANKO_TSUMO = {
  tehai: "444z123p456p78s11s",
  agariHai: HaiKind.SouZu9,
  agariStr: "9s",
  isTsumo: true,
  isOya: false,
  ruleConfig: TSUMO_ZON,
} satisfies Partial<SanmaCase>;

const CASES: SanmaCase[] = [
  {
    ...PINFU_ITTSUU_TSUMO,
    description: "子ツモ 抜きドラ1枚を足して満貫になり、ツモ損で北家の分が減る",
    ruleConfig: TSUMO_ZON,
    // 平和 1 + 門前清自摸和 1 + 一気通貫 2 + 抜きドラ 1 = 5翻。平和ツモは 20符
    // 満貫 2000/4000 を子1人と親1人が払う: 2000 + 4000 = 6000
    expected: {
      han: 5,
      fu: 20,
      payment: { type: "koTsumo", amount: [2000, 4000], koPayerCount: 1 },
      total: 6000,
    },
  },
  {
    ...PINFU_ITTSUU_TSUMO,
    description:
      "子ツモ 支払い方式を指定しなければ、抜きドラを数えたまま四麻の支払いになる",
    // 各設定は独立している。抜きドラを渡しても支払いは三麻に変わらない
    ruleConfig: { manzuDoraCycle: "routou", doubleWindJantouFu: 4 },
    // 5翻20符の満貫 2000/4000 を子2人と親1人が払う: 2000x2 + 4000 = 8000
    expected: {
      han: 5,
      fu: 20,
      payment: { type: "koTsumo", amount: [2000, 4000] },
      total: 8000,
    },
  },
  {
    ...KYUUMAN_ANKO_TSUMO,
    description: "子ツモ 表示牌が一萬なら九萬がドラになる",
    ruleConfig: TSUMO_ZON,
    // 門前清自摸和 1 + ドラ 3（一萬→九萬） = 4翻
    // 20(副底) + 8(999m 暗刻) + 2(ツモ) = 30符
    // 基本点 30x2^6 = 1920 -> 2000/3900
    expected: {
      han: 4,
      fu: 30,
      payment: { type: "koTsumo", amount: [2000, 3900], koPayerCount: 1 },
      total: 5900,
    },
  },
  {
    ...KYUUMAN_ANKO_TSUMO,
    description:
      "子ツモ 萬子のドラの送りを指定しなければ、表示牌が一萬でも九萬はドラにならない",
    ruleConfig: { tsumoPayment: "sanmaTsumoZon", doubleWindJantouFu: 4 },
    // 一萬→二萬なのでドラなし。門前清自摸和 1 = 1翻、30符
    // 基本点 30x2^3 = 240 -> 300/500
    expected: {
      han: 1,
      fu: 30,
      payment: { type: "koTsumo", amount: [300, 500], koPayerCount: 1 },
      total: 800,
    },
  },
  {
    description: "子ロン 表示牌が西なら抜いた北にもドラが重なる",
    tehai: "555z123p456p78s11s",
    agariHai: HaiKind.SouZu9,
    agariStr: "9s",
    isTsumo: false,
    isOya: false,
    doraMarkers: [HaiKind.Sha],
    nukiPeiCount: 2,
    ruleConfig: TSUMO_ZON,
    // 白 1 + 抜きドラ 2 + 西表示の重なり 2 = 5翻
    // 20(副底) + 10(門前ロン) + 8(555z 暗刻) = 38 -> 40符
    // 満貫のロンは四麻と同じ 8000
    expected: {
      han: 5,
      fu: 40,
      payment: { type: "ron", amount: 8000 },
      total: 8000,
    },
  },
  {
    ...OYA_HAKU_TSUMO,
    description: "親ツモ ツモ損では子2人だけが四麻と同じ額を払う",
    ruleConfig: TSUMO_ZON,
    // 白 1 + 門前清自摸和 1 = 2翻
    // 20(副底) + 8(555z 暗刻) + 2(ツモ) = 30符
    // 基本点 30x2^4 = 480 -> 1000 オール、1000x2 = 2000
    expected: {
      han: 2,
      fu: 30,
      payment: { type: "oyaTsumo", amount: 1000, koPayerCount: 2 },
      total: 2000,
    },
  },
  {
    ...OYA_HAKU_TSUMO,
    description: "親ツモ 折半では北家の分の半額ずつを子2人が上乗せして払う",
    ruleConfig: SEPPAN,
    // 1000 + 1000/2 = 1500 オール、1500x2 = 3000
    expected: {
      han: 2,
      fu: 30,
      payment: { type: "oyaTsumo", amount: 1500, koPayerCount: 2 },
      total: 3000,
    },
  },
  {
    description: "子ツモ 折半の端数は100点単位に切り上げる",
    tehai: "123p456p222s78s11s",
    agariHai: HaiKind.SouZu9,
    agariStr: "9s",
    isTsumo: true,
    isOya: false,
    doraMarkers: [],
    nukiPeiCount: 0,
    ruleConfig: SEPPAN,
    // 門前清自摸和 1 = 1翻
    // 20(副底) + 4(222s 暗刻) + 2(ツモ) = 26 -> 30符
    // 300/500 に北家の分 300 の半額 150 を足す: 450 -> 500、650 -> 700
    expected: {
      han: 1,
      fu: 30,
      payment: { type: "koTsumo", amount: [500, 700], koPayerCount: 1 },
      total: 1200,
    },
  },
  {
    ...PEI_ANKO_TSUMO,
    description: "子ツモ 手に残した北はオタ風で、役牌にならない",
    doraMarkers: [],
    nukiPeiCount: 0,
    // 門前清自摸和 1 = 1翻
    // 20(副底) + 8(444z 暗刻) + 2(ツモ) = 30符
    expected: {
      han: 1,
      fu: 30,
      payment: { type: "koTsumo", amount: [300, 500], koPayerCount: 1 },
      total: 800,
      yaku: [["MenzenTsumo", 1]],
    },
  },
  {
    ...PEI_ANKO_TSUMO,
    description: "子ツモ 表示牌が西なら手牌の北と抜いた北の両方にドラが乗る",
    doraMarkers: [HaiKind.Sha],
    nukiPeiCount: 1,
    // 門前清自摸和 1 + 手牌の北 3 + 抜いた北への重なり 1 + 抜きドラ 1 = 6翻
    // 跳満 3000/6000: 3000 + 6000 = 9000
    expected: {
      han: 6,
      fu: 30,
      payment: { type: "koTsumo", amount: [3000, 6000], koPayerCount: 1 },
      total: 9000,
    },
  },
  {
    description: "子ロン 抜きドラとドラだけでは和了にならない",
    tehai: "999m123p456p78s11s",
    agariHai: HaiKind.SouZu6,
    agariStr: "6s",
    isTsumo: false,
    isOya: false,
    doraMarkers: [HaiKind.Sha],
    nukiPeiCount: 2,
    ruleConfig: TSUMO_ZON,
    // 抜きドラ 2 + 西表示の重なり 2 はあるが、役が無い
    expected: "NoYaku",
  },
];
// ============================================================================

function buildConfig(c: Readonly<SanmaCase>): ScoreCalculationConfig {
  return {
    agariHai: c.agariHai,
    isTsumo: c.isTsumo,
    bakaze: HaiKind.Ton,
    jikaze: c.isOya ? HaiKind.Ton : HaiKind.Nan,
    doraMarkers: c.doraMarkers,
    nukiPeiCount: c.nukiPeiCount,
    ruleConfig: c.ruleConfig,
  };
}

describe("受け入れテスト: 三人麻雀の点数計算の代表例", () => {
  CASES.forEach((c) => {
    it(c.description, () => {
      const result = calculateScoreForTehai(
        createTehai(c.tehai + c.agariStr),
        buildConfig(c),
      );

      if (c.expected === "NoYaku") {
        expect(result._unsafeUnwrapErr()).toBeInstanceOf(NoYakuError);
        return;
      }
      const score = unwrapOrThrow(result);
      expect(score.han, "飜数が期待値と異なります").toBe(c.expected.han);
      expect(score.fu, "符が期待値と異なります").toBe(c.expected.fu);
      // 四麻の支払いに koPayerCount のキーが無いことまで比べるため、
      // 値が undefined のキーも区別する toStrictEqual を使う
      expect(score.payment, "支払いが期待値と異なります").toStrictEqual(
        c.expected.payment,
      );
      expect(
        getPaymentTotal(score.payment),
        "支払い合計が期待値と異なります",
      ).toBe(c.expected.total);
      if (c.expected.yaku) {
        expect(score.detail.yakuResult, "役リストが期待値と異なります").toEqual(
          c.expected.yaku,
        );
      }
    });
  });
});

describe("受け入れテスト: 三人麻雀の裏ドラを利用側で数える手順", () => {
  const tehai = createTehai("555z123p456p78s11s9s");
  const config: ScoreCalculationConfig = {
    agariHai: HaiKind.SouZu9,
    isTsumo: false,
    bakaze: HaiKind.Ton,
    jikaze: HaiKind.Nan,
    doraMarkers: [],
    nukiPeiCount: 2,
    ruleConfig: TSUMO_ZON,
  };

  it("点数計算と同じ設定を渡すと、裏ドラ表示牌が西のとき抜いた北の枚数だけ乗る", () => {
    // 手牌に北は無い。抜いた北そのものの 2翻は含まれない（含まれていれば 4）
    expect(countDora(tehai, [HaiKind.Sha], config)).toBe(2);
  });

  it("設定を渡さなければ、抜いた北には乗らない", () => {
    expect(countDora(tehai, [HaiKind.Sha])).toBe(0);
  });
});

// ============================================================================
// 四麻の結果が変わらないこと
// ============================================================================

const KAZE: Readonly<Record<GoldenKaze, Kazehai>> = {
  Ton: HaiKind.Ton,
  Nan: HaiKind.Nan,
  Sha: HaiKind.Sha,
  Pei: HaiKind.Pei,
};

/** 三麻で足した項目をすべて既定値で明示した設定 */
const EXPLICIT_DEFAULTS = {
  nukiPeiCount: 0,
  ruleConfig: { tsumoPayment: "yonma", manzuDoraCycle: "all" },
} as const satisfies Partial<ScoreCalculationConfig>;

/** 点数計算の結果のうち比べる項目。役なしなら `"Err"` */
function summarize(
  c: ScoreGoldenCase,
  overrides: Readonly<Partial<ScoreCalculationConfig>>,
): unknown {
  const [mpsz, agariHai, isTsumo, bakaze, jikaze, doraMarkers] = c;
  const tehai = unwrapOrThrow(
    validateTehai14(tehaiToHaiKindId(unwrapOrThrow(parseExtendedMpsz(mpsz)))),
  );
  // 凍結データの牌種 ID は検証済みの手牌から来ているため、型だけ合わせる
  const config: ScoreCalculationConfig = {
    agariHai: agariHai as HaiKindId,
    isTsumo,
    bakaze: KAZE[bakaze],
    jikaze: KAZE[jikaze],
    doraMarkers: doraMarkers as readonly HaiKindId[],
    ...overrides,
  };
  return calculateScoreForTehai(tehai, config).match(
    ({ han, fu, scoreLevel, payment }) => ({ han, fu, scoreLevel, payment }),
    () => "Err",
  );
}

describe("受け入れテスト: 三麻の設定を足しても四麻の結果は変わらない", () => {
  // 件数が多いため 1 件ずつの it にせず、失敗したケースはメッセージで示す
  it("ゴールデンケースの全件で、設定なしと既定値を明示した設定の結果が一致する", () => {
    expect(SCORE_GOLDEN_CASES.length).toBeGreaterThan(0);
    for (const c of SCORE_GOLDEN_CASES) {
      const [mpsz, agariHai, isTsumo, bakaze, jikaze, doraMarkers] = c;
      expect(
        summarize(c, EXPLICIT_DEFAULTS),
        `${mpsz} 和了${agariHai} ${isTsumo ? "ツモ" : "ロン"} 場${bakaze} 自${jikaze} ドラ表示[${doraMarkers.join(",")}]`,
      ).toEqual(summarize(c, {}));
    }
  });
});
