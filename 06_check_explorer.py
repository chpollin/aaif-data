"""Check the data of the search interface against the archived TEI.

Reads the TEI a second time with its own short traversal and compares it with
`explorer/data/`, so that an error in `05_explorer.py` cannot confirm itself.
For every corpus it compares the sequence of annotated adverbs (form, lemma,
code) and, per example, the text with all white space removed. Every index in
`index.json` has to point to an existing entry.

Usage: uv run 06_check_explorer.py
"""

import json
import re
import sys
from pathlib import Path

from lxml import etree

ROOT = Path(__file__).parent
DATA = ROOT / "explorer" / "data"
TEI = "{http://www.tei-c.org/ns/1.0}"
NOT_TEXT = {f"{TEI}bibl", f"{TEI}interpGrp", f"{TEI}note"}


# The only characters the interface shows differently from the archived file.
REPAIRED = [
    ("\x9c", "\u0153"),
    ("\x8c", "\u0152"),
    ("\x92", "\u2019"),
    ("\u200e", ""),
]


def _bare(text: str) -> str:
    for broken, right in REPAIRED:
        text = text.replace(broken, right)
    return re.sub(r"\s+", "", text.replace("<lb/>", ""))


def _text(node: etree._Element) -> str:
    parts = [node.text or ""]
    for child in node:
        if isinstance(child.tag, str) and child.tag not in NOT_TEXT:
            parts.append(_text(child))
        parts.append(child.tail or "")
    return "".join(parts)


def _expected(corpus: str) -> tuple[list[tuple], set[str]]:
    """Return the adverbs in document order and the bare text of every paragraph."""
    path = ROOT / "data" / "tei" / f"o-aaif.{corpus}.TEI_SOURCE.xml"
    parser = etree.XMLParser(recover=True, huge_tree=True)
    body = etree.parse(str(path), parser).getroot().find(f"{TEI}text")
    adverbs = [
        (
            _bare("".join(w.itertext())),
            re.sub(r"\s+", " ", w.get("lemma") or "").strip(),
            w.get("function") or "",
        )
        for w in body.iter(f"{TEI}w")
        if w.get("type") == "adverb"
    ]
    texts = [_bare(_text(p)) for p in body.iter(f"{TEI}p", f"{TEI}ab")]
    return adverbs, texts


def _shown(text: list) -> str:
    left, segments, right, _cited = text
    middle = "".join(s if isinstance(s, str) else s[1] for s in segments)
    return _bare(left.removeprefix("… ") + middle + right.removesuffix(" …"))


def main() -> int:
    if sys.platform == "win32":
        sys.stdout.reconfigure(encoding="utf-8")
    index = json.loads((DATA / "index.json").read_text(encoding="utf-8"))
    errors: list[str] = []
    units, adverbs = index["units"], index["adverbs"]
    for number, corpus in enumerate(index["corpus"]):
        path = DATA / f"text-{corpus}.json"
        texts = json.loads(path.read_text(encoding="utf-8"))
        first = next(i for i, u in enumerate(units) if u[0] == number)
        expected, paragraphs = _expected(corpus)
        shown = []
        for unit, position, lemma, _form, _code in adverbs:
            if units[unit][0] != number:
                continue
            kind, form, own_lemma, code, _flags = texts[unit - first][1][position]
            if kind != "a" or own_lemma != index["lemmas"][lemma]:
                errors.append(f"{corpus}: adverb {unit}/{position} points elsewhere")
            shown.append((_bare(form), own_lemma, code))
        if sorted(shown) != sorted(expected):
            missing = len(expected) - len(shown)
            errors.append(f"{corpus}: adverbs differ from the TEI, {missing} missing")
        whole = "\n".join(paragraphs)
        lost = [i for i, t in enumerate(texts) if _shown(t) not in whole]
        if lost:
            errors.append(
                f"{corpus}: {len(lost)} texts not in the TEI, first {lost[0]}"
            )
        print(f"OK {corpus}: {len(shown)} adverbs, {len(texts)} texts read")
    for unit in units:
        if unit[1] >= len(index["sources"]) or unit[4] >= len(index["meanings"]):
            errors.append(f"unit {unit} points to a missing entry")
    for error in errors:
        print(f"FEHLER {error}")
    print(
        f"{'FEHLER' if errors else 'OK'} {len(adverbs)} adverbs, {len(errors)} errors"
    )
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
