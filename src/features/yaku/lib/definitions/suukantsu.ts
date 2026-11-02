import { createYaku } from "../builder";
import type { HouraStructure, YakuDefinition } from "../../types";
import { extractKantsu } from "../helpers";

const checkSuukantsu = (hand: HouraStructure): boolean =>
  // 槓子が4つあれば成立
  extractKantsu(hand).length === 4;

export const suukantsuDefinition: YakuDefinition = createYaku("Suukantsu", {
  open: 13,
  closed: 13,
})
  .require(checkSuukantsu)
  .build();
