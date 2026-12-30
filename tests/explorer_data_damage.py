"""Show that 06_check_explorer.py reports damaged interface data.

Damages one kind of data at a time in memory and expects an error for each. The intact
data has to pass. Nothing is written.

Usage: uv run tests/explorer_data_damage.py
"""

import copy
import importlib
import sys
from collections.abc import Callable
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent.parent))
check = importlib.import_module("06_check_explorer")


def _rotate(values: list) -> None:
    values.append(values.pop(0))


def _swap_adverbs(index: dict, _texts: dict) -> None:
    index["adverbs"][5], index["adverbs"][6] = index["adverbs"][6], index["adverbs"][5]


def _each_unit(position: int, value: object) -> Callable[[dict, dict], None]:
    def damage(index: dict, _texts: dict) -> None:
        for unit in index["units"]:
            unit[position] = value

    return damage


def _years(index: dict, _texts: dict) -> None:
    for source in index["sources"]:
        source[3] = 1850


def _regions(index: dict, _texts: dict) -> None:
    for source in index["sources"]:
        source[4] = "Spain"


def _kinds(index: dict, _texts: dict) -> None:
    for source in index["sources"]:
        source[5] = source[5].replace("report", "written")


def _modern_years(index: dict, _texts: dict) -> None:
    for source in index["sources"]:
        source[2] = source[2].replace(" (probably the year of a modern edition)", "")


def _contexts(position: int) -> Callable[[dict, dict], None]:
    def damage(_index: dict, texts: dict) -> None:
        for text in texts["spacdh"]:
            text[position] = ""

    return damage


def _pages(_index: dict, texts: dict) -> None:
    for text in texts["ltpaaif"]:
        text[3] = ""


def _one_letter(_index: dict, texts: dict) -> None:
    left = texts["ltpaaif"][100][0]
    texts["ltpaaif"][100][0] = "x" + left


DAMAGES: dict[str, Callable[[dict, dict], None]] = {
    "lemmas rotated": lambda index, _: _rotate(index["lemmas"]),
    "written forms rotated": lambda index, _: _rotate(index["forms"]),
    "codes made equal": lambda index, _: index.update(
        codes=[index["codes"][0]] * len(index["codes"])
    ),
    "sources rotated": lambda index, _: _rotate(index["sources"]),
    "meanings rotated": lambda index, _: _rotate(index["meanings"]),
    "years set to 1850": _years,
    "one region for all": _regions,
    "reports counted as written": _kinds,
    "note on modern editions removed": _modern_years,
    "verbs removed": _each_unit(2, []),
    "prepositions made equal": _each_unit(3, 0),
    "one adverb removed": lambda index, _: index["adverbs"].pop(),
    "two adverbs exchanged": _swap_adverbs,
    "text before removed": _contexts(0),
    "text after removed": _contexts(2),
    "pages removed": _pages,
    "one letter added": _one_letter,
}


def main() -> int:
    index, texts, tei = check.load()
    failed = 0
    if errors := check.compare(index, texts, tei):
        failed += 1
        print(f"FEHLER intact data reported, {errors[0]}")
    for name, damage in DAMAGES.items():
        # Only the parts a damage touches are copied, the texts are large.
        bad_index = {
            k: copy.deepcopy(v) if k in ("units", "sources") else list(v)
            for k, v in index.items()
        }
        bad_texts = {k: [list(t) for t in v] for k, v in texts.items()}
        damage(bad_index, bad_texts)
        found = check.compare(bad_index, bad_texts, tei)
        failed += not found
        print(f"{'OK' if found else 'FEHLER'} {name}, {len(found)} errors reported")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
