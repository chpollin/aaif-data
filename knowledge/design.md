---
title: Interface design
project:
  name: AAIF data archive
  repository: https://github.com/chpollin/aaif-data
status: draft
language: en
created: 2026-12-28
updated: 2026-12-28
authors: [Christopher Pollin]
generated-with: Claude Code (Claude Opus 5.6)
method:
  name: Promptotyping
  url: https://dhcraft.org/Promptotyping/
template:
  name: Design template
  version: 0.3
  url: https://dhcraft.org/Promptotyping/templates/design.md
related: [specification.md, data.md, annotation-model.md, testing.md, journal.md]
---

# Interface design

`explorer/` is a static research interface over all annotated examples. It is a named variant beside the published profile view in `docs/` and waits for the operator's review. It has no build step, loads JSON written by `05_explorer.py` from the TEI and keeps its whole state in the address, so that a selection can be linked and cited.

## Views and their questions

| View | Question | Main element |
|---|---|---|
| Examples | Which annotated examples show this construction, and where were they collected? | Fields for verb, preposition, adverb and text, corpora by period, lines aligned at the adverb |
| Adverbs | With which verbs has this adverb been recorded, since when and in which meaning? | Verb by century, with the French meaning of the dictionary or an example |
| Compare | How do the corpora distribute over one category? | Table of shares per corpus |
| Corpora | What does each corpus cover, how is it cited and where are its files? | Corpora by period, with description on selection |
| Annotation | What do the categories mean? | One example in full annotation, then one real example per value |

Every number leads to the examples it counts. Every filter shows the count that choosing it would give under the other filters.

## Decisions

- Dark green marks what can be selected or is selected. Four further colours stand for word classes and keep their meaning in every view, red for the adverb, blue for the verb, purple for preposition, article and possessive, ochre for the subject. Each colour stands with a word that names the class.
- The dots show the size of the collection per corpus and period. Pale discs are the whole collection, dark discs the current selection. The caption says that this is the make-up of the corpora, because the corpora were not sampled for frequency.
- The start order takes one example from each corpus in turn, so that the first screen shows every language.
- The head of the list stays in view while scrolling and then says in words what is selected. A filter value that does not occur under the other filters is hidden.
- Going back restores the opened example and its place. Every example has an address made of its corpus and the number of its adverb there, which the export lists as well. The address holds as long as the archived TEI of the corpus does not change.
- On a phone one button switches between the examples and all fields, dots and filters. The name of each corpus stands above its dots there, so that all periods fit the width.
- Every example line names its corpus, because one language can come from up to three corpora.
- The Annotation view explains each value in one line, condensed from the annotation model, except derived forms and genders, which their names explain.
- The Compare view says that some corpora collected only adverbs that go with a verb, because their shares cannot be read as findings on the language.
- Broken characters of Fr_A_DHAA appear repaired ([data.md](data.md#known-properties)), and a search for `coeur` also finds `cœur`.
- An opened example replaces its line with its context and an interlinear annotation in words. The context is cut to a window around the construction, because Pt_APM_DeG and Ro_ADP_aaif annotate whole texts. There most examples are cut, which an ellipsis marks. The export and the copied quotation contain the same window. The codes of the TEI do not appear.
- A range of years counts at its first year. Sources without a year form their own column.
- An example with two verbs counts for both, in the search and in the profile of an adverb.
- A verb with several dictionary meanings shows the most frequent one and says how many meanings there are and how many examples this one covers.
- "None found" stands in the Compare view where a corpus has no declared values, so that an absent value cannot be read as a finding.
- "Not recorded" marks a category that a corpus does not annotate, "not coded" a value outside the declaration in its header, "Unclear code" a character without meaning in the manual.
- The interviews of the Brazilian corpus are cited by the details the bibliography gives on the speaker, such as sex and age. First names from the bibliography are left out of the source line.

## Measured limits

The density check of the repository `pruefansicht` passes for Corpora. It reports more text elements than allowed for Examples, Adverbs and Compare, more controls and words for Examples and more text styles for Examples and Annotation. The excess consists of the example lines, the table cells, the filter values and the word-class colours. Whether these limits suit a concordance is a decision of the operator.

## Checks

What the checks of data and interface cover is described in [testing.md](testing.md#acceptance). It has not been tried on a physical phone or by a linguist.

## Operator feedback

| Date | Wording | Rule | Status |
|---|---|---|---|
| 2026-12-28 | "eine deutlich optimeir udn frotnens machen udn es auch alels als statische webseite umsetzen [...] mti deutlich bessern udn aweseom UI design das wirklich die abreite utnersüttz!" | none | in review |
| 2026-12-28 | "defineire wirklich das perfekte udn exzuellnte aswesem ui das wirklich produktig ist! udn das will ich fertig sehen! visuell reicht aber!" | none | in review |
| 2026-12-28 | "test ud alels durch! es soll exzcellent udn aweseom seiN!" | none | in review |
