import { isYaochu } from "../../../../core/hai";
import { createYaku } from "../builder";
import { getHaiBlocks } from "../helpers";
import type { HouraStructure, YakuDefinition } from "../../types";

/**
 * 断幺九は牌の構成だけで決まる役なので、面子手と七対子のどちらでも成立する。
 * 国士無双は幺九牌だけの形なので対象外（ブロック構造を持たない）。
 */
const checkTanyao = (hand: HouraStructure): boolean => {
  const blocks = getHaiBlocks(hand);
  if (blocks === undefined) return false;

  return blocks.every((block) => !block.hais.some(isYaochu));
};

export const tanyaoDefinition: YakuDefinition = createYaku("Tanyao", {
  open: 1,
  closed: 1,
})
  .require(checkTanyao)
  .build();
