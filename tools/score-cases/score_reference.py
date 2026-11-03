"""
参照実装 (Python mahjong) で和了形の点数を計算する。

入力 (stdin): ケースの JSON 配列。各要素は次のフィールドを持つ（牌は 136 形式の ID）。
  id, tiles136 (副露を含む全牌), winTile136, melds [{type, tiles136, opened}],
  dora136, isTsumo, bakaze, jikaze ("Ton" | "Nan" | "Sha" | "Pei")
出力 (stdout): 結果の JSON 配列。役は [名前, 翻] の組で返す（ドラを含む）。

ルールは本ライブラリの既定に揃える（喰いタンあり・赤なし・ダブル役満なし・
切り上げ満貫なし）。立直などスコープ外の役は渡さない。
"""

import json
import sys

from mahjong.constants import EAST, NORTH, SOUTH, WEST
from mahjong.hand_calculating.hand import HandCalculator
from mahjong.hand_calculating.hand_config import HandConfig, OptionalRules
from mahjong.meld import Meld

WINDS = {"Ton": EAST, "Nan": SOUTH, "Sha": WEST, "Pei": NORTH}
MELD_TYPES = {
    "chi": Meld.CHI,
    "pon": Meld.PON,
    "kan": Meld.KAN,
    "shouminkan": Meld.SHOUMINKAN,
}

OPTIONS = OptionalRules(
    has_open_tanyao=True,
    has_aka_dora=False,
    has_double_yakuman=False,
    kiriage=False,
    fu_for_open_pinfu=True,
    fu_for_pinfu_tsumo=False,
)


def calculate(calculator, case):
    melds = [
        Meld(
            meld_type=MELD_TYPES[m["type"]],
            tiles=m["tiles136"],
            opened=m["opened"],
        )
        for m in case["melds"]
    ]
    config = HandConfig(
        is_tsumo=case["isTsumo"],
        player_wind=WINDS[case["jikaze"]],
        round_wind=WINDS[case["bakaze"]],
        options=OPTIONS,
    )
    result = calculator.estimate_hand_value(
        case["tiles136"],
        case["winTile136"],
        melds=melds,
        dora_indicators=case["dora136"],
        config=config,
    )
    if result.error:
        return {"id": case["id"], "error": str(result.error)}

    is_open = any(m.opened for m in melds)
    yaku = []
    for y in result.yaku:
        han = y.han_open if is_open else y.han_closed
        yaku.append([y.name, han])
    return {
        "id": case["id"],
        "han": result.han,
        "fu": result.fu,
        "cost": {
            "main": result.cost["main"],
            "additional": result.cost["additional"],
        },
        "yaku": yaku,
        "error": None,
    }


def main():
    cases = json.load(sys.stdin)
    calculator = HandCalculator()
    results = []
    for case in cases:
        try:
            results.append(calculate(calculator, case))
        except Exception as e:  # 1 ケースの失敗で全体を止めない
            results.append({"id": case["id"], "error": f"exception: {e}"})
    json.dump(results, sys.stdout)


if __name__ == "__main__":
    main()
