import { createYaku } from "../builder";
import type { HouraStructure, YakuDefinition } from "../../types";
import { extractTriplets } from "../helpers";

const checkToitoi = (hand: HouraStructure): boolean =>
  // 全ての面子が刻子（Koutsu）または槓子（Kantsu）であること
  extractTriplets(hand).length === 4;

export const toitoiDefinition: YakuDefinition = createYaku("Toitoi", {
  open: 2,
  closed: 2,
})
  .require(checkToitoi)
  .build();
