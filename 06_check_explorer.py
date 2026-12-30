"""Check the data of the search interface against the archived TEI.

Reads the TEI a second time with its own traversal and compares it with `explorer/data/`,
so that an error in `05_explorer.py` cannot confirm itself. For every tagged adverb, in the
order of the TEI, it compares written form, lemma, code, the verbs and prepositions of its
construction, the noted meaning, the record of the source with its year and region and the
page. The shown context has to be part of the paragraph the adverb stands in and may be shortened
only where it says so. `tests/explorer_data_damage.py` shows that the check can fail.

Usage: uv run 06_check_explorer.py
"""

import gzip
import json
import re
import sys
from pathlib import Path

from lxml import etree

ROOT = Path(__file__).parent
DATA = ROOT / "explorer" / "data"
TEI = "{http://www.tei-c.org/ns/1.0}"
NS = {"t": "http://www.tei-c.org/ns/1.0"}
XML_ID = "{http://www.w3.org/XML/1998/namespace}id"
NOT_TEXT = {f"{TEI}{name}" for name in ("bibl", "interpGrp", "note", "list")}
LATIN_PERIODS = {"early": -3, "classical": -2, "imperial": -1}
SHORTEST_CUT = 250  # letters that have to remain on a side marked as shortened

# The only characters the interface shows differently from the archived file.
REPAIRED = [
    ("\x9c", "\u0153"),
    ("\x8c", "\u0152"),
    ("\x92", "\u2019"),
    ("\u200e", ""),
    ("\u202c", ""),
    ("\u0152\u0152", "\u0152"),
]
FIELDS = (
    "form",
    "lemma",
    "code",
    "verbs",
    "preposition",
    "meaning",
    "source",
    "year",
    "region",
    "page",
    "kind of text",
)
# Written out a second time, so that a slip in 05_explorer.py is noticed.
MODERN_YEARS = [
    "Dico_fr596",
    "Dico_fr796",
    "Dico_fr827",
    "Dico_fr1044",
    "Dico_fr1054",
    "Dico_fr1271",
    "Dico_fr1431",
    "Dico_fr1710",
    "Dico_fr1730",
    "Dico_fr1978",
    "Dico_fr1979",
    "Dico_fr2042",
    "Dico_fr2634",
]


def _line(text: str) -> str:
    for broken, right in REPAIRED:
        text = text.replace(broken, right)
    return re.sub(r"\s+", " ", text.replace("<lb/>", " ")).strip()


def _bare(text: str) -> str:
    return _line(text).replace(" ", "")


def _text(node: etree._Element) -> str:
    parts = [node.text or ""]
    for child in node:
        if isinstance(child.tag, str) and child.tag not in NOT_TEXT:
            parts.append(_text(child))
        parts.append(child.tail or "")
    return "".join(parts)


def _root(name: str) -> etree._Element:
    parser = etree.XMLParser(recover=True, huge_tree=True)
    path = ROOT / "data" / "tei" / f"o-aaif.{name}.TEI_SOURCE.xml"
    return etree.parse(str(path), parser).getroot()


def _bibliography(corpus: str) -> dict[str, tuple]:
    """Title, date, address, region and kind of text per identifier. The author is left out, see `_source`."""
    records = {}
    for bibl in _root(f"{corpus}.bibl").iter(f"{TEI}bibl"):
        # Of a repeated field the last one counts, as in the interface.
        values = [
            ([""] + [_line("".join(e.itertext())) for e in bibl.findall(TEI + tag)])[-1]
            for tag in ("title", "date", "idno", "settlement", "country", "term")
        ]
        if bibl.get(XML_ID):
            title, date, address, city, country, kind = values
            start = re.search("https?://", address)
            # What speaks against a date in the bibliography has to stand beside it.
            of_edition = _year(
                "".join(bibl.xpath("string(t:edition/t:date)", namespaces=NS))
            )
            certain = bibl.xpath("not(t:date[last()]/@cert = 'low')", namespaces=NS)
            if bibl.get(XML_ID) in MODERN_YEARS:
                date += " (probably the year of a modern edition)"
            elif of_edition and (_year(date) or 0) > of_edition:
                date += f" (edition dated {of_edition})"
            elif date and not certain:
                date += " (uncertain)"
            records[bibl.get(XML_ID)] = (
                title,
                date,
                address[start.start() :] if start else address,
                city or country,
                "report" if title.startswith("Relato de intera") else kind,
            )
    return records


def _source(records: dict[str, tuple], key: str) -> tuple:
    unknown = key and key + ", not in the list of sources"
    # Two references of Lt_P_aaif differ from the identifier in a capital letter.
    folded = {known.lower(): record for known, record in records.items()}
    return (
        records.get(key)
        or records.get(key.split(" ")[0])
        or folded.get(key.lower())
        or (unknown, "", "", "", "")
    )


def _year(date: str) -> int | None:
    if date.lower() in LATIN_PERIODS:
        return LATIN_PERIODS[date.lower()]
    digits = re.search("[0-9]{4}", date)
    return int(digits[0]) if digits and 100 < int(digits[0]) < 2027 else None


def _construction(word: etree._Element) -> etree._Element:
    """The syntagm of a word, or its sentence when a word in it has no syntagm."""

    def syntagm(w: etree._Element) -> etree._Element | None:
        return next(w.iterancestors(f"{TEI}phr"), None)

    around = next(word.iterancestors(f"{TEI}s"), None)
    if around is None:
        around = next(word.iterancestors(f"{TEI}p", f"{TEI}ab"))
    if any(syntagm(w) is None for w in around.iter(f"{TEI}w")):
        return around
    return syntagm(word)


def expected(corpus: str) -> list[tuple[dict, str]]:
    """Return what the TEI says about every adverb, with the bare text of its paragraph."""
    records = _bibliography(corpus)
    found = []
    key = ""
    for node in _root(corpus).find(f"{TEI}text").iter(f"{TEI}ab", f"{TEI}p"):
        words = list(node.iter(f"{TEI}w"))
        if node.tag == f"{TEI}ab":
            if node.get("type") != "bibliography":
                continue
            key = "" if words else _line("".join(node.itertext()))
        if not words:
            continue
        source = _source(records, key)
        paragraph = _bare(_text(node))
        page = node.find(f"{TEI}bibl/{TEI}citedRange")
        constructions = [_construction(w) for w in words]
        for word, construction in zip(words, constructions, strict=True):
            if word.get("type") != "adverb":
                continue
            near = [
                (w.get("type"), _line(w.get("lemma") or ""))
                for w, c in zip(words, constructions, strict=True)
                if c is construction and _line(w.get("lemma") or "")
            ]
            meaning = construction.find(f"{TEI}interpGrp/{TEI}interp")
            coordinated = word.get("subtype") == "coordination"
            code = (word.get("function") or "") + "_______"
            facts = {
                "form": _line("".join(word.itertext())).lower().strip(" .,:;!?*"),
                "lemma": _line(word.get("lemma") or ""),
                "code": code[:7] + ("c" if coordinated else "n"),
                "verbs": [lemma for kind, lemma in near if kind == "verb"],
                "preposition": " ".join(x for kind, x in near if kind == "preposition"),
                "meaning": ""
                if meaning is None
                else _line("".join(meaning.itertext())),
                "source": source[:3],
                "year": _year(source[1]),
                "region": source[3],
                "page": "" if page is None else _line("".join(page.itertext())),
                "kind of text": source[4],
            }
            found.append((facts, paragraph))
    return found


def _context_error(text: list, position: int, form: str, paragraph: str) -> str:
    left, segments, right, _page = text
    word = segments[position]
    if word[0] != "a" or word[1].lower().strip(" .,:;!?*") != form:
        return "marks another word"
    middle = "".join(s if isinstance(s, str) else s[1] for s in segments)
    # An ellipsis can also belong to the text. Then the side is complete and may be short.
    begins = paragraph.startswith(_bare(left + middle))
    ends = paragraph.endswith(_bare(middle + right))
    if not begins and not left.startswith("\u2026 "):
        return "is shortened at the beginning without a mark"
    if not ends and not right.endswith(" \u2026"):
        return "is shortened at the end without a mark"
    if (not begins and len(left) < SHORTEST_CUT) or (
        not ends and len(right) < SHORTEST_CUT
    ):
        return "is shortened too much"
    left = left if begins else left.removeprefix("\u2026 ")
    right = right if ends else right.removesuffix(" \u2026")
    return (
        "" if _bare(left + middle + right) in paragraph else "is not in its paragraph"
    )


def compare(
    index: dict, texts: dict[str, list], tei: dict[str, list[tuple[dict, str]]]
) -> list[str]:
    """Compare the interface data with the TEI and return one message per kind of error."""
    errors = []
    units = index["units"]
    for number, corpus in enumerate(index["corpus"]):
        first = next(i for i, u in enumerate(units) if u[0] == number)
        shown = [a for a in index["adverbs"] if units[a[0]][0] == number]
        if len(shown) != len(tei[corpus]):
            errors.append(f"{corpus}: {len(shown)} adverbs, TEI has {len(tei[corpus])}")
            continue
        wrong: dict[str, list[int]] = {}
        for i, (adverb, (facts, paragraph)) in enumerate(
            zip(shown, tei[corpus], strict=True), start=1
        ):
            unit, position, lemma, form, code = adverb
            _corpus, source, verbs, preposition, meaning = units[unit]
            _author, title, date, year, region, kind, address = index["sources"][source]
            text = texts[corpus][unit - first]
            shows = {
                "form": index["forms"][form],
                "lemma": index["lemmas"][lemma],
                "code": index["codes"][code],
                "verbs": [index["verbs"][v] for v in verbs],
                "preposition": index["preps"][preposition],
                "meaning": index["meanings"][meaning],
                "source": (title, date, address),
                "year": year,
                "region": region,
                "page": text[3],
                "kind of text": kind,
            }
            for field in FIELDS:
                if shows[field] != facts[field]:
                    wrong.setdefault(f"{field} differs", []).append(i)
            problem = _context_error(text, position, facts["form"], paragraph)
            if problem:
                wrong.setdefault(f"context {problem}", []).append(i)
        for problem, numbers in wrong.items():
            errors.append(
                f"{corpus}: {problem} in {len(numbers)} examples, first {corpus}-{numbers[0]}"
            )
    return errors


def _read(name: str) -> object:
    return json.loads(gzip.decompress((DATA / f"{name}.json.gz").read_bytes()))


def load() -> tuple[dict, dict[str, list], dict[str, list[tuple[dict, str]]]]:
    index = _read("index")
    texts = {c: _read(f"text-{c}") for c in index["corpus"]}
    return index, texts, {c: expected(c) for c in index["corpus"]}


def main() -> int:
    if sys.platform == "win32":
        sys.stdout.reconfigure(encoding="utf-8")
    index, texts, tei = load()
    errors = compare(index, texts, tei)
    for error in errors:
        print(f"FEHLER {error}")
    print(
        f"{'FEHLER' if errors else 'OK'} {len(index['adverbs'])} adverbs in "
        f"{len(tei)} corpora, {len(errors)} errors"
    )
    return 1 if errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
