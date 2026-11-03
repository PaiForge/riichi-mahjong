import { createYaku } from "../builder";
import type { HouraStructure, YakuDefinition } from "../../types";
import { extractKantsu } from "../helpers";

const checkSankantsu = (hand: HouraStructure): boolean =>
  // 槓子が3つ以上あれば成立
  extractKantsu(hand).length >= 3;

export const sankantsuDefinition: YakuDefinition = createYaku("Sankantsu", {
  open: 2,
  closed: 2,
})
  .require(checkSankantsu)
  .build();
