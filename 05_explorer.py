"""Prepare every tagged adverb with its context for the explorer in explorer/.

Data flow: reads corpus and bibliography TEI listed in data/manifest.json and the value
tables of 04_export.py, writes explorer/data/index.json.gz (one entry per adverb, enough to
filter and count), explorer/data/text-<corpus>.json.gz (the contexts, loaded after the
index), explorer/data/text-start.json.gz (the contexts of the first lines of the start view,
loaded with the index) and explorer/data/corpora.json.gz. Stage 5 of the script pipeline.

Usage:
    uv run 05_explorer.py

Design decisions. The TEI is the source, so the target verb and subject and the three
corpora the GAMS search cannot reach are included. A unit is one syntagm with an adverb,
an annotated word outside a syntagm makes its sentence the unit. A context is cut to a
window around the unit, because whole texts of Pt_APM_DeG and Ro_ADP_aaif are single
paragraphs. Literal <lb/> remnants become spaces, everything else stays as annotated.
The files are packed, because GAMS serves files without
compression and the browser can unpack them. First names of the speakers of Pt_APM_DeG are left out of the source line. The run fails
when the adverbs per corpus differ from docs/data/profiles.json, so no adverb is lost.
"""

from __future__ import annotations

import gzip
import importlib
import json
import re
import sys
from pathlib import Path

from lxml import etree

ROOT = Path(__file__).parent
OUT = ROOT / "explorer" / "data"
PROFILES = ROOT / "docs" / "data" / "profiles.json"
TEI = "{http://www.tei-c.org/ns/1.0}"
XML_ID = "{http://www.w3.org/XML/1998/namespace}id"
WINDOW = 420
LATEST_YEAR = 2026
# Records of Fr_A_DHAA with one year only, at which the author had long been dead. Found by
# reading the list of authors and titles, so others may be missing (knowledge/data.md).
MODERN_EDITIONS = {
    f"Dico_fr{number}"
    for number in (
        *(596, 796, 827, 1044, 1054, 1271, 1431),
        *(1710, 1730, 1978, 1979, 2042, 2634),
    )
}
# Latin sources are dated by period only. Negative keys keep them before the centuries.
PERIODS = {"early": -3, "classical": -2, "imperial": -1}
SKIPPED = {f"{TEI}{name}" for name in ("bibl", "interpGrp", "note", "list")}
WORD_CLASSES = {
    "adverb": "a",
    "verb": "v",
    "subject": "s",
    "preposition": "p",
    "article": "t",
    "possessive": "o",
}
CODE_LENGTH = 7
# The start view takes one example of each corpus in turn and shows 60 lines.
START_PER_CORPUS = 8

# Fr_A_DHAA holds Windows-1252 bytes as control characters, "c\x9cur" for "c\u0153ur".
CONTROL_CHARACTERS = {
    0x8C: "\u0152",
    0x9C: "\u0153",
    0x92: "\u2019",
    0x200E: None,
    0x202C: None,
}
# The header of this corpus has no citation, this is the one of the GAMS home page.
CITATIONS = {
    "fradhaa": "Hummel, M. et al. (2019a). Corpus French Dictionnaire historique de "
    "l\N{RIGHT SINGLE QUOTATION MARK}adjectif-adverbe. 2nd version. AAIF-Database."
}

# Addresses in the suggested citations of four corpora that lead nowhere, with the right ones.
CITED_ADDRESSES = {
    "gams.unigraz.at": "gams.uni-graz.at",
    "o:aaif.roadpdaaif": "o:aaif.roadpaaif",
}

categories = importlib.import_module("04_export").CATEGORIES


class Table:
    """String table, so that repeated lemmas and codes are stored once."""

    def __init__(self) -> None:
        self.values: list[str] = []
        self._ids: dict[str, int] = {}

    def id(self, value: str) -> int:
        if value not in self._ids:
            self._ids[value] = len(self.values)
            self.values.append(value)
        return self._ids[value]


def _clean(text: str) -> str:
    """Normalise white space and repair characters for display, never in `data/`."""
    text = text.replace("<lb/>", " ").translate(CONTROL_CHARACTERS)
    # One title carries the ligature twice, once broken and once repaired.
    return re.sub(r"\s+", " ", text.replace("\u0152\u0152", "\u0152"))


def _text(node: etree._Element | None) -> str:
    return "" if node is None else _clean("".join(node.itertext())).strip()


def _parse(path: Path) -> etree._Element:
    return etree.parse(
        str(path), etree.XMLParser(recover=True, huge_tree=True)
    ).getroot()


def _year(date: str) -> int | None:
    if date.lower() in PERIODS:
        return PERIODS[date.lower()]
    match = re.search(r"\d{4}", date)
    year = int(match.group()) if match else None
    return year if year and 100 < year <= LATEST_YEAR else None


def _date_note(bibl: etree._Element, year: int | None) -> str:
    """What speaks against the date of a source.

    The date is shown as it stands, because only the linguists can correct it.
    explorer/js/data.js finds the doubtful years by the wording of these notes.
    """
    if bibl.get(XML_ID) in MODERN_EDITIONS:
        return " (probably the year of a modern edition)"
    edition = _year(_text(bibl.find(f"{TEI}edition/{TEI}date")))
    if year and edition and year > edition:
        return f" (edition dated {edition})"
    dates = bibl.findall(f"{TEI}date")
    return " (uncertain)" if dates and dates[-1].get("cert") == "low" else ""


def _sources(path: Path, corpus: str) -> dict[str, list]:
    sources = {}
    for bibl in _parse(path).iter(f"{TEI}bibl"):
        key = bibl.get(XML_ID)
        if not key:
            continue
        field = {
            child.tag.removeprefix(TEI): _text(child)
            for child in bibl
            if isinstance(child.tag, str)
        }
        author = field.get("author", "")
        if corpus == "ptapmdeg":
            details = (
                field.get("name", "").partition("),")[2]
                or field.get("name", "").partition(",")[2]
            )
            author = "Speaker" + (f", {details.strip()}" if details else "")
        date = field.get("date", "")
        kind = field.get("term", "")
        # The interviewers wrote these reports. The bibliography counts them as written.
        if corpus == "ptapmdeg" and field.get("title") == "Relato de interação":
            kind = "report"
        sources[key] = [
            author,
            field.get("title", ""),
            date + _date_note(bibl, _year(date)) if date else "",
            _year(date),
            field.get("settlement") or field.get("country", ""),
            kind,
            # Some addresses of Fr_A_Web follow a remnant of the example text.
            re.sub(r"^.*?(?=https?://)", "", field.get("idno", ""), count=1),
        ]
    return sources


def _identifier(sources: dict[str, list], key: str) -> str:
    """Identifier of the record a reference means, or the reference as it stands.

    Some references of Fr_A_Web have remnants after the identifier, and two of Lt_P_aaif
    differ from it in a capital letter.
    """
    for candidate in (key, key.partition(" ")[0]):
        if candidate in sources:
            return candidate
    same = [known for known in sources if known.lower() == key.lower()]
    return same[0] if len(same) == 1 else key


def _source(sources: dict[str, list], key: str) -> list:
    return sources.get(key) or [
        "",
        f"{key}, not in the list of sources" if key else "",
        "",
        None,
        "",
        "",
        "",
    ]


def _tokens(node: etree._Element, unit: etree._Element | None = None) -> list[tuple]:
    """Flatten a paragraph to (text, word element or None, enclosing syntagm or None)."""
    if node.tag == f"{TEI}w":
        return [(_clean("".join(node.itertext())), node, unit)]
    if node.tag == f"{TEI}phr":
        unit = node
    tokens = [(_clean(node.text or ""), None, unit)]
    for child in node:
        if isinstance(child.tag, str) and child.tag not in SKIPPED:
            tokens += _tokens(child, unit)
            if child.tag == f"{TEI}s":
                tokens.append((" ", None, unit))
        tokens.append((_clean(child.tail or ""), None, unit))
    return tokens


def _join(tokens: list[tuple]) -> str:
    return re.sub(r"\s+", " ", "".join(t[0] for t in tokens))


def _segments(tokens: list[tuple]) -> list:
    """Alternate plain strings and annotated words [class, form, lemma, code, flags]."""
    segments: list = []
    for text, word, _unit in tokens:
        if word is None:
            if segments and isinstance(segments[-1], str):
                segments[-1] = re.sub(r"\s+", " ", segments[-1] + text)
            elif text:
                # Between two spaces stands a word that is annotated but not written.
                if (
                    len(segments) > 1
                    and not segments[-1][1]
                    and segments[-2][-1:] == " "
                ):
                    text = text.lstrip()
                # The tool leaves a space between a word and the following comma.
                segments.append(re.sub(r"^\s+(?=[,.](?!\.))", "", text))
            continue
        flags = "h" * (word.get("rend") == "hidden") + "c" * (
            word.get("subtype") == "coordination"
        )
        segments.append(
            [
                WORD_CLASSES[word.get("type")],
                text.strip(),
                _clean(word.get("lemma") or "").strip(),
                word.get("function") or "",
                flags,
            ]
        )
    return [s for s in segments if s != ""]


def _window(text: str, *, before: bool) -> str:
    if len(text) <= WINDOW:
        return text
    if before:
        return "… " + text[-WINDOW:].partition(" ")[2]
    return text[:WINDOW].rpartition(" ")[0] + " …"


def _units(paragraph: etree._Element) -> list[tuple]:
    """Return (left context, segments, right context, meaning) per unit with an adverb."""
    tokens = _tokens(paragraph)
    # Words annotated outside a syntagm belong to the sentence around them.
    for _text_part, word, unit in list(tokens):
        if word is not None and unit is None:
            sentence = next(word.iterancestors(f"{TEI}s"), paragraph)
            inside = {id(w) for w in sentence.iter(f"{TEI}w")}
            members = [
                i
                for i, t in enumerate(tokens)
                if t[1] is not None and id(t[1]) in inside
            ]
            for i in range(members[0], members[-1] + 1):
                tokens[i] = (tokens[i][0], tokens[i][1], sentence)
    units = []
    order = list(dict.fromkeys(id(t[2]) for t in tokens if t[2] is not None))
    for key in order:
        members = [
            i for i, t in enumerate(tokens) if t[2] is not None and id(t[2]) == key
        ]
        first, last = members[0], members[-1] + 1
        segments = _segments(tokens[first:last])
        if not any(s[0] == "a" for s in segments if isinstance(s, list)):
            continue
        before, after = _join(tokens[:first]).lstrip(), _join(tokens[last:])
        # The tool pads every word, which leaves doubled spaces and one before a full stop.
        if isinstance(segments[0], str) and before[-1:] in ("", " "):
            segments[0] = segments[0].lstrip()
        if re.match(r"\s*[.,)](?!\.)", after):
            after = after.lstrip()
            if isinstance(segments[-1], str):
                segments[-1] = segments[-1].rstrip()
        elif isinstance(segments[-1], str) and segments[-1].endswith(" "):
            after = after.lstrip()
        interp = tokens[first][2].find(f"{TEI}interpGrp/{TEI}interp")
        units.append(
            (
                _window(before, before=True),
                segments,
                _window(after.rstrip(), before=False),
                _text(interp),
            )
        )
    return units


def _code(segment: list) -> str:
    """Seven positions of the manual plus coordination, `_` where nothing is annotated."""
    return segment[3].ljust(CODE_LENGTH, "_")[:CODE_LENGTH] + (
        "c" if "c" in segment[4] else "n"
    )


def _rank(i: int) -> int:
    """Shuffled rank of an example, the same function as `rank` in explorer/js/data.js."""
    r = ((i ^ (i >> 15)) * 2246822507) & 0xFFFFFFFF
    return ((r ^ (r >> 13)) * 3266489909) & 0xFFFFFFFF


def _write(name: str, payload: object) -> None:
    """Write packed JSON. Without a time stamp the same data give the same bytes."""
    text = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    (OUT / f"{name}.gz").write_bytes(gzip.compress(text.encode("utf-8"), mtime=0))


def _corpus_meta(root: etree._Element, profile: dict) -> dict:
    header = root.find(f"{TEI}teiHeader")
    refs = [r for r in header.iter(f"{TEI}ref") if r.get("type") == "citation"]
    citation = _text(refs[0]) if refs else CITATIONS.get(profile["key"], "")
    for wrong, right in CITED_ADDRESSES.items():
        citation = citation.replace(wrong, right)
    return {
        "key": profile["key"],
        "abbreviation": profile["abbreviation"],
        "title": profile["title"],
        "language": profile["language"],
        "note": _text(header.find(f".//{TEI}notesStmt/{TEI}note")),
        "citation": citation,
        "declared": profile["declared"],
        "modern": sorted(MODERN_EDITIONS) if profile["key"] == "fradhaa" else [],
    }


def main() -> int:
    if sys.platform == "win32":
        sys.stdout.reconfigure(encoding="utf-8")
    if not PROFILES.exists():
        print("FEHLER docs/data/profiles.json missing, run 04_export.py first")
        return 1
    profiles = json.loads(PROFILES.read_text(encoding="utf-8"))
    OUT.mkdir(parents=True, exist_ok=True)
    lemmas, forms, codes, verbs, preps, meanings = (Table() for _ in range(6))
    index: dict = {"corpus": [], "sources": [], "units": [], "adverbs": []}
    corpora, start, errors = [], [], []
    for number, profile in enumerate(profiles["corpora"]):
        name = profile["key"]
        base = ROOT / "data" / "tei" / f"o-aaif.{name}"
        root = _parse(Path(f"{base}.TEI_SOURCE.xml"))
        sources = _sources(Path(f"{base}.bibl.TEI_SOURCE.xml"), name)
        source_ids: dict[str, int] = {}
        texts, source, adverbs = [], "", 0
        first_unit, first_adverb = len(index["units"]), len(index["adverbs"])
        for node in root.find(f"{TEI}text").iter(f"{TEI}ab", f"{TEI}p"):
            if node.tag == f"{TEI}ab":
                if node.get("type") != "bibliography":
                    continue
                if node.find(f".//{TEI}w") is None:
                    source = _identifier(sources, _text(node))
                    continue
                # One example stands where its reference should be, so its source is unknown.
                source = ""
            cited = _text(node.find(f"{TEI}bibl/{TEI}citedRange"))
            for left, segments, right, meaning in _units(node):
                if source not in source_ids:
                    source_ids[source] = len(index["sources"])
                    index["sources"].append(_source(sources, source))
                words = [s for s in segments if isinstance(s, list)]
                unit = len(index["units"])
                index["units"].append(
                    [
                        number,
                        source_ids[source],
                        [verbs.id(w[2]) for w in words if w[0] == "v" and w[2]],
                        preps.id(" ".join(w[2] for w in words if w[0] == "p" and w[2])),
                        meanings.id(meaning),
                    ]
                )
                texts.append([left, segments, right, cited])
                for position, segment in enumerate(segments):
                    if isinstance(segment, list) and segment[0] == "a":
                        adverbs += 1
                        index["adverbs"].append(
                            [
                                unit,
                                position,
                                lemmas.id(segment[2]),
                                forms.id(segment[1].lower().strip(" .,:;!?*")),
                                codes.id(_code(segment)),
                            ]
                        )
        ranked = sorted(range(first_adverb, len(index["adverbs"])), key=_rank)
        for i in ranked[:START_PER_CORPUS]:
            unit = index["adverbs"][i][0]
            start.append([unit, texts[unit - first_unit]])
        expected = sum(profile["counts"]["structure"]["all"].values())
        if adverbs != expected:
            errors.append(f"{name}: {adverbs} adverbs, profiles.json has {expected}")
        _write(f"text-{name}.json", texts)
        corpora.append(_corpus_meta(root, profile))
        print(f"OK {profile['abbreviation']}, {len(texts)} contexts, {adverbs} adverbs")
    index["corpus"] = [c["key"] for c in corpora]
    for key, table in {
        "lemmas": lemmas,
        "forms": forms,
        "codes": codes,
        "verbs": verbs,
        "preps": preps,
        "meanings": meanings,
    }.items():
        index[key] = table.values
    model = [
        {"key": key, "label": label, "position": position, "values": table}
        for key, label, position, table in categories
    ]
    for file, payload in {
        "index.json": index,
        "text-start.json": start,
        "corpora.json": {"corpora": corpora, "categories": model},
    }.items():
        _write(file, payload)
    for error in errors:
        print(f"FEHLER {error}")
    print(f"OK explorer/data, {len(corpora)} corpora, {len(errors)} errors")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
