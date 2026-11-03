/**
 * 点数計算の網羅パターン用に、乱数で和了形を生成する。
 *
 * 使い方: node tools/score-cases/generate.ts [件数] [シード] > out/cases.json
 *
 * 面子 4 つ + 雀頭（または七対子・国士無双・九蓮宝燈の形）を組み、副露・
 * 場風・自風・ドラ・ツモ/ロンを振る。一様乱数だけでは清一色や役満がほぼ
 * 出ないため、使う牌の範囲や面子の組み方を「テーマ」で偏らせる。
 * 出力は本ライブラリ向けの拡張 MPSZ と、参照実装向けの 136 形式の両方を持つ。
 */

type Kind = number; // 0-33 (HaiKindId と同じ並び)
type Kaze = "Ton" | "Nan" | "Sha" | "Pei";
type FuroKind = "chi" | "pon" | "daiminkan" | "kakan" | "ankan";

interface Block {
  readonly kinds: readonly Kind[]; // 3 枚（順子・刻子）または 4 枚（槓子）、雀頭は 2 枚
  readonly furo: FuroKind | null;
}

export interface GeneratedCase {
  readonly id: string;
  readonly theme: string;
  /** 本ライブラリ向け: 和了牌を含む 14 枚（槓子は 4 枚）の拡張 MPSZ */
  readonly mpsz: string;
  readonly agariHai: Kind;
  readonly doraMarkers: readonly Kind[];
  readonly isTsumo: boolean;
  readonly bakaze: Kaze;
  readonly jikaze: Kaze;
  /** 参照実装向け (136 形式) */
  readonly tiles136: readonly number[];
  readonly winTile136: number;
  readonly melds: readonly {
    readonly type: "chi" | "pon" | "kan" | "shouminkan";
    readonly tiles136: readonly number[];
    readonly opened: boolean;
  }[];
  readonly dora136: readonly number[];
}

// ---------------------------------------------------------------------------
// 乱数 (シード固定で再現できるよう mulberry32 を使う)
// ---------------------------------------------------------------------------
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let rand = mulberry32(1);
const chance = (p: number): boolean => rand() < p;
function pick<T>(xs: readonly T[]): T {
  const x = xs[Math.floor(rand() * xs.length)];
  if (x === undefined) throw new Error("空の配列から選べません");
  return x;
}
function weighted<T>(entries: readonly (readonly [T, number])[]): T {
  const total = entries.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [v, w] of entries) {
    r -= w;
    if (r < 0) return v;
  }
  const last = entries[entries.length - 1];
  if (!last) throw new Error("空の候補です");
  return last[0];
}

// ---------------------------------------------------------------------------
// 牌の範囲
// ---------------------------------------------------------------------------
const range = (from: number, to: number): Kind[] =>
  Array.from({ length: to - from + 1 }, (_, i) => from + i);
const SUITS = [0, 9, 18] as const; // 萬子・筒子・索子の先頭
const ALL = range(0, 33);
const HONORS = range(27, 33);
const WINDS = range(27, 30);
const DRAGONS = range(31, 33);
const TERMINALS = SUITS.flatMap((s) => [s, s + 8]);
const YAOCHU = [...TERMINALS, ...HONORS];
const SIMPLES = SUITS.flatMap((s) => range(s + 1, s + 7));
const GREEN = [19, 20, 21, 23, 25, 32]; // 2s3s4s6s8s 發
const isSuupai = (k: Kind): boolean => k < 27;
const suitOf = (k: Kind): number => Math.floor(k / 9);
const numOf = (k: Kind): number => k % 9; // 0-8

// ---------------------------------------------------------------------------
// 面子の組み立て
// ---------------------------------------------------------------------------
class Counter {
  private readonly counts = new Array<number>(34).fill(0);
  canAdd(kinds: readonly Kind[]): boolean {
    const tmp = [...this.counts];
    for (const k of kinds) {
      tmp[k] = (tmp[k] ?? 0) + 1;
      if ((tmp[k] ?? 0) > 4) return false;
    }
    return true;
  }
  add(kinds: readonly Kind[]): void {
    for (const k of kinds) this.counts[k] = (this.counts[k] ?? 0) + 1;
  }
}

const shuntsu = (start: Kind): Kind[] => [start, start + 1, start + 2];
const koutsu = (k: Kind): Kind[] => [k, k, k];
const canStartShuntsu = (k: Kind): boolean => isSuupai(k) && numOf(k) <= 6;

/** 牌の範囲 pool の中から面子を 1 つ作る */
function randomMentsu(pool: readonly Kind[], shuntsuRate: number): Kind[] {
  const starts = pool.filter(
    (k) => canStartShuntsu(k) && pool.includes(k + 1) && pool.includes(k + 2),
  );
  if (starts.length > 0 && chance(shuntsuRate)) return shuntsu(pick(starts));
  return koutsu(pick(pool));
}

interface Theme {
  readonly name: string;
  readonly weight: number;
  /** 固定で入れる面子（テーマの骨格）と、残りを埋める牌の範囲 */
  readonly build: () => {
    fixed: Kind[][];
    pool: readonly Kind[];
    shuntsuRate: number;
    jantouPool?: readonly Kind[];
  };
}

const THEMES: readonly Theme[] = [
  {
    name: "自由",
    weight: 30,
    build: () => ({ fixed: [], pool: ALL, shuntsuRate: 0.65 }),
  },
  {
    name: "断幺九",
    weight: 8,
    build: () => ({ fixed: [], pool: SIMPLES, shuntsuRate: 0.7 }),
  },
  {
    name: "混一色",
    weight: 8,
    build: () => {
      const s = pick(SUITS);
      return {
        fixed: [],
        pool: [...range(s, s + 8), ...HONORS],
        shuntsuRate: 0.6,
      };
    },
  },
  {
    name: "清一色",
    weight: 7,
    build: () => {
      const s = pick(SUITS);
      return { fixed: [], pool: range(s, s + 8), shuntsuRate: 0.6 };
    },
  },
  {
    name: "幺九牌のみ",
    weight: 4,
    build: () => ({ fixed: [], pool: YAOCHU, shuntsuRate: 0 }),
  },
  {
    name: "老頭牌のみ",
    weight: 1.5,
    build: () => ({ fixed: [], pool: TERMINALS, shuntsuRate: 0 }),
  },
  {
    name: "字牌のみ",
    weight: 1.5,
    build: () => ({ fixed: [], pool: HONORS, shuntsuRate: 0 }),
  },
  {
    name: "緑一色",
    weight: 1.5,
    build: () => ({ fixed: [], pool: GREEN, shuntsuRate: 0.4 }),
  },
  {
    name: "全帯",
    weight: 5,
    build: () => {
      // 么九牌を含む順子（123 / 789）と么九牌の刻子だけで組む
      const pool = YAOCHU;
      const starts = SUITS.flatMap((s) => [s, s + 6]);
      const fixed = Array.from({ length: 4 }, () =>
        chance(0.6) ? shuntsu(pick(starts)) : koutsu(pick(pool)),
      );
      return { fixed, pool, shuntsuRate: 0, jantouPool: pool };
    },
  },
  {
    name: "三元牌",
    weight: 4,
    build: () => {
      const n = weighted([
        [2, 3],
        [3, 1],
      ] as const);
      const dragons = [...DRAGONS].sort(() => rand() - 0.5).slice(0, n);
      return {
        fixed: dragons.map(koutsu),
        pool: ALL,
        shuntsuRate: 0.6,
        jantouPool: n === 2 ? DRAGONS : ALL,
      };
    },
  },
  {
    name: "風牌",
    weight: 3,
    build: () => {
      const n = weighted([
        [3, 2],
        [4, 1],
      ] as const);
      const winds = [...WINDS].sort(() => rand() - 0.5).slice(0, n);
      return {
        fixed: winds.map(koutsu),
        pool: ALL,
        shuntsuRate: 0.6,
        jantouPool: n === 3 ? WINDS : ALL,
      };
    },
  },
  {
    name: "三色同順",
    weight: 4,
    build: () => {
      const n = pick(range(0, 6));
      return {
        fixed: SUITS.map((s) => shuntsu(s + n)),
        pool: ALL,
        shuntsuRate: 0.6,
      };
    },
  },
  {
    name: "三色同刻",
    weight: 2,
    build: () => {
      const n = pick(range(0, 8));
      return {
        fixed: SUITS.map((s) => koutsu(s + n)),
        pool: ALL,
        shuntsuRate: 0.6,
      };
    },
  },
  {
    name: "一気通貫",
    weight: 4,
    build: () => {
      const s = pick(SUITS);
      return {
        fixed: [shuntsu(s), shuntsu(s + 3), shuntsu(s + 6)],
        pool: ALL,
        shuntsuRate: 0.6,
      };
    },
  },
  {
    name: "盃口",
    weight: 5,
    build: () => {
      const starts = SUITS.flatMap((s) => range(s, s + 6));
      const a = pick(starts);
      const fixed = [shuntsu(a), shuntsu(a)];
      if (chance(0.35)) {
        const b = pick(starts);
        fixed.push(shuntsu(b), shuntsu(b));
      }
      return { fixed, pool: ALL, shuntsuRate: 0.6 };
    },
  },
  {
    name: "対々和",
    weight: 5,
    build: () => ({ fixed: [], pool: ALL, shuntsuRate: 0 }),
  },
];

// ---------------------------------------------------------------------------
// 副露の振り方
// ---------------------------------------------------------------------------
interface FuroPlan {
  /** 副露のある手を作る確率 */
  readonly openRate: number;
  /** 副露のある手で、各面子を鳴く確率 */
  readonly furoRate: number;
  /** 刻子を槓子にする確率 */
  readonly kanRate: number;
}

function assignFuro(mentsu: Kind[][], plan: FuroPlan): Block[] {
  const open = chance(plan.openRate);
  return mentsu.map((kinds): Block => {
    const isKoutsu = kinds[0] === kinds[1];
    const makeKan = isKoutsu && chance(plan.kanRate);
    if (open && chance(plan.furoRate)) {
      if (!isKoutsu) return { kinds, furo: "chi" };
      if (makeKan)
        return {
          kinds: [...kinds, kinds[0] as Kind],
          furo: chance(0.5) ? "daiminkan" : "kakan",
        };
      return { kinds, furo: "pon" };
    }
    if (makeKan) return { kinds: [...kinds, kinds[0] as Kind], furo: "ankan" };
    return { kinds, furo: null };
  });
}

// ---------------------------------------------------------------------------
// 手の形
// ---------------------------------------------------------------------------
type Shape =
  | {
      readonly kind: "mentsu";
      readonly theme: string;
      readonly blocks: Block[];
      readonly jantou: Kind;
    }
  | {
      readonly kind: "special";
      readonly theme: string;
      readonly closed: Kind[];
    };

function buildMentsuShape(counter: Counter, plan: FuroPlan): Shape | null {
  const theme = weighted(THEMES.map((t) => [t, t.weight] as const));
  const { fixed, pool, shuntsuRate, jantouPool } = theme.build();
  const mentsu: Kind[][] = [];
  for (const m of fixed.slice(0, 4)) {
    if (!counter.canAdd(m)) return null;
    counter.add(m);
    mentsu.push(m);
  }
  let guard = 0;
  while (mentsu.length < 4) {
    if (++guard > 50) return null;
    const m = randomMentsu(pool, shuntsuRate);
    if (!counter.canAdd(m)) continue;
    counter.add(m);
    mentsu.push(m);
  }
  const candidates = (jantouPool ?? pool).filter((k) => counter.canAdd([k, k]));
  if (candidates.length === 0) return null;
  const jantou = pick(candidates);
  counter.add([jantou, jantou]);
  const blocks = assignFuro(mentsu, plan);
  for (const b of blocks)
    if (b.kinds.length === 4) {
      if (!counter.canAdd([b.kinds[0] as Kind])) return null;
      counter.add([b.kinds[0] as Kind]);
    }
  return { kind: "mentsu", theme: theme.name, blocks, jantou };
}

function buildChiitoitsu(counter: Counter): Shape | null {
  const s = pick(SUITS);
  const pool = weighted<readonly Kind[]>([
    [ALL, 6],
    [SIMPLES, 1.5],
    [YAOCHU, 1],
    [HONORS, 0.5],
    [[...range(s, s + 8), ...HONORS], 1],
    [range(s, s + 8), 1],
  ]);
  const kinds = [...pool].sort(() => rand() - 0.5).slice(0, 7);
  if (kinds.length < 7) return null;
  const closed = kinds.flatMap((k) => [k, k]);
  counter.add(closed);
  return { kind: "special", theme: "七対子", closed };
}

function buildKokushi(counter: Counter): Shape {
  const closed = [...YAOCHU, pick(YAOCHU)];
  counter.add(closed);
  return { kind: "special", theme: "国士無双", closed };
}

function buildChuuren(counter: Counter): Shape {
  const s = pick(SUITS);
  const base = [0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8].map((n) => s + n);
  const closed = [...base, s + pick(range(0, 8))];
  counter.add(closed);
  return { kind: "special", theme: "九蓮宝燈", closed };
}

// ---------------------------------------------------------------------------
// 出力形式への変換
// ---------------------------------------------------------------------------
const SUFFIX = ["m", "p", "s", "z"] as const;
const digitOf = (k: Kind): string =>
  String(isSuupai(k) ? numOf(k) + 1 : k - 27 + 1);
const suffixOf = (k: Kind): string => SUFFIX[suitOf(k)] ?? "z";
const KAZE: readonly Kaze[] = ["Ton", "Nan", "Sha", "Pei"];

function toMpsz(kinds: readonly Kind[]): string {
  const sorted = [...kinds].sort((a, b) => a - b);
  let out = "";
  for (let i = 0; i < sorted.length; i++) {
    const k = sorted[i] as Kind;
    out += digitOf(k);
    const next = sorted[i + 1];
    if (next === undefined || suitOf(next) !== suitOf(k)) out += suffixOf(k);
  }
  return out;
}

function furoToMpsz(b: Block): string {
  const [first] = b.kinds;
  if (first === undefined) throw new Error("空の面子です");
  const s = suffixOf(first);
  const ds = b.kinds.map(digitOf);
  const dir = b.furo === "chi" ? "-" : pick(["-", "=", "+"]);
  switch (b.furo) {
    case "chi":
    case "pon":
    case "daiminkan":
      return `[${ds[0]}${dir}${ds.slice(1).join("")}${s}]`;
    case "kakan":
      return `{${ds[0]}${dir}${ds[1]}${ds[2]}${ds[3]}^${s}}`;
    case "ankan":
      return `(${ds.join("")}${s})`;
    default:
      throw new Error(`副露ではありません: ${String(b.furo)}`);
  }
}

/** 牌種ごとに 136 形式の ID を若い順に払い出す */
class IdAllocator {
  private readonly used = new Array<number>(34).fill(0);
  take(k: Kind): number {
    const n = this.used[k] ?? 0;
    if (n >= 4) throw new Error(`牌種 ${k} が 5 枚目です`);
    this.used[k] = n + 1;
    return k * 4 + n;
  }
}

function generateOne(id: string): GeneratedCase | null {
  const counter = new Counter();
  // 1 割は槓子を多めに作る（三槓子・四槓子・符の大きい手を出すため）
  const plan: FuroPlan = {
    openRate: 0.4,
    furoRate: 0.5,
    kanRate: chance(0.1) ? 0.8 : 0.12,
  };
  const shape = weighted<() => Shape | null>([
    [() => buildMentsuShape(counter, plan), 90],
    [() => buildChiitoitsu(counter), 6],
    [() => buildKokushi(counter), 2],
    [() => buildChuuren(counter), 2],
  ])();
  if (!shape) return null;

  const closedKinds =
    shape.kind === "special"
      ? shape.closed
      : [
          ...shape.blocks
            .filter((b) => b.furo === null || b.furo === "ankan")
            .flatMap((b) => (b.furo === "ankan" ? [] : b.kinds)),
          shape.jantou,
          shape.jantou,
        ];
  const furo =
    shape.kind === "special" ? [] : shape.blocks.filter((b) => b.furo !== null);

  const agariHai = pick(closedKinds);
  const kanCount = furo.filter((b) => b.kinds.length === 4).length;
  const doraMarkers: Kind[] = [];
  while (doraMarkers.length < 1 + kanCount) {
    const k = pick(ALL);
    if (!counter.canAdd([k])) continue;
    counter.add([k]);
    doraMarkers.push(k);
  }

  const ids = new IdAllocator();
  const closed136 = closedKinds.map((k) => ids.take(k));
  const winIndex = closedKinds.indexOf(agariHai);
  const winTile136 = closed136[winIndex];
  if (winTile136 === undefined) throw new Error("和了牌が手牌にありません");
  const melds = furo.map((b) => ({
    type:
      b.furo === "chi"
        ? ("chi" as const)
        : b.furo === "pon"
          ? ("pon" as const)
          : b.furo === "kakan"
            ? ("shouminkan" as const)
            : ("kan" as const),
    tiles136: b.kinds.map((k) => ids.take(k)),
    opened: b.furo !== "ankan",
  }));
  const dora136 = doraMarkers.map((k) => ids.take(k));

  return {
    id,
    theme: shape.theme,
    mpsz: toMpsz(closedKinds) + furo.map(furoToMpsz).join(""),
    agariHai,
    doraMarkers,
    isTsumo: chance(0.5),
    bakaze: weighted([
      ["Ton", 6],
      ["Nan", 3],
      ["Sha", 0.5],
      ["Pei", 0.5],
    ] as const),
    jikaze: pick(KAZE),
    tiles136: [...closed136, ...melds.flatMap((m) => m.tiles136)],
    winTile136,
    melds,
    dora136,
  };
}

function main(): void {
  const count = Number(process.argv[2] ?? 20000);
  const seed = Number(process.argv[3] ?? 1);
  rand = mulberry32(seed);
  const cases: GeneratedCase[] = [];
  // 牌姿・和了牌・局面が同じケースは 1 件にまとめる（件数の水増しを防ぐ）
  const seen = new Set<string>();
  while (cases.length < count) {
    const c = generateOne(`g${seed}_${cases.length}`);
    if (!c) continue;
    const key = JSON.stringify([
      c.mpsz,
      c.agariHai,
      c.isTsumo,
      c.bakaze,
      c.jikaze,
      c.doraMarkers,
    ]);
    if (seen.has(key)) continue;
    seen.add(key);
    cases.push(c);
  }
  process.stdout.write(JSON.stringify(cases));
}

main();
