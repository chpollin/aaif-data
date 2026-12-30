---
title: Interface design
project:
  name: AAIF data archive
  repository: https://github.com/chpollin/aaif-data
status: draft
language: en
created: 2026-12-28
updated: 2026-12-30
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

`explorer/` is a static research interface over all annotated examples. It is a named variant beside the published profile view in `docs/` and waits for the operator's review. It has no build step, loads packed JSON written by `05_explorer.py` from the TEI and keeps its whole state in the address, so that a selection can be linked and cited. Copied references and exports contain the address the interface is opened at, so they can be cited only once it has a public one. A copy is prepared for the pages of GAMS, whose stylesheets are in `ZIMLAB/aaif`, and is not deployed. On GAMS the files of a corpus link to the datastreams of its object, elsewhere to this archive. A navigation link with `data-view` is marked when its view is shown. The interface is developed only here, the copy is written by `local-test-build/sync_explorer.py` there.

## Views and their questions

| View | Question | Main element |
|---|---|---|
| Examples | Which annotated examples show this construction, and where were they collected? | Fields for verb, preposition, adverb, text and author, corpora by period, lines aligned at the adverb |
| Adverbs | With which verbs has this adverb been recorded, since when and in which meaning? | Verb by century, with the French meaning of the dictionary or an example |
| Compare | How do the corpora distribute over one category? | Table of shares per corpus, darker for larger shares |
| Corpora | What does each corpus cover, how is it cited and where are its files? | Description of one corpus with its periods, citation and files, beside the list of all |
| Annotation | What do the categories mean? | One example with its annotation in words, then one real example per value |

Counts of a value, a verb or a corpus with a period lead to the examples they count. Totals, unclear codes and examples without a verb are not linked. Every filter shows how many examples have this value under the filters of the other groups. A second value of the same group adds its examples, except that countries are contained in "Spanish America, all". A written form is dropped when another adverb is chosen, and a linked example when any filter is chosen, and the counts take this into account.

## Decisions

- Dark green marks what can be selected or is selected. Four further colours stand for word classes and keep their meaning in every view, red for the adverb, blue for the verb, purple for preposition, article and possessive, ochre for the subject. Each colour stands with a word that names the class.
- The dots show how many examples of the selection a corpus has in a period. A pale dot stands where the selection would have examples if the corpus or period were chosen too, a tiny pale dot where only other examples were collected. Rows without a result are left out and counted in the caption, which also says that the dots show the collection, because the corpora were not sampled for frequency. The area grows more slowly than the count, so that the small corpora stay visible.
- A ring instead of a full dot marks a period in which at least half of the years are doubtful, and the name of every dot gives their number. In the lines a question mark follows such a year. Doubtful are years marked as uncertain in the bibliography, contradicted by the year of the edition or, by a list of this archive, those of a modern edition ([data.md](data.md#known-properties)). Without the mark, 16th-century texts passed for the 20th.
- An empty result says why it is empty. Corpora that were searched and have nothing, corpora that never recorded a condition and corpora whose texts did not arrive are named apart, because only the first is a finding. In the evaluation both readers called the missing distinction the greatest danger of a wrong answer.
- Several words in the field for verb, preposition or adverb are read as conditions of several fields, `de veras` as preposition and adverb, `filer doux` as verb and adverb. One reading is taken with Enter, several are offered.
- Verb and adverb have to stand in the same example, not to belong together. Above the lines stands how many of them contain another verb.
- No single key works as a shortcut, because speech input would trigger it (WCAG 2.1.4).
- Every active condition stands as a button beside the number of examples and is removed by selecting it. Before, a condition chosen far down in the filters could be seen only there.
- A selection without a result names each condition with the number of examples that would remain without it, so that nobody has to start again.
- A comparison takes the selection along, except the choice of corpora, which are its rows. It opens with a category the selection leaves open. A condition on the compared category does not apply there, the view says so, and the condition returns with another category. A share leads to the examples it counts.
- Regions are a filter of their own. They come from the bibliographies in the language of the source and are shown in English. "Spanish America, all" combines every Spanish example from outside Spain, because these are spread over three corpora and many countries. Cities carry their country.
- An address with a value that does not exist is not answered with an empty list. The interface says which value it left out.
- The data files are packed with gzip and unpacked in the browser, because GAMS serves files without compression. A small file with the first examples is loaded before the others, so that the first lines stand early.
- A file that does not arrive is asked for up to three times. If it still fails, a notice names the corpora whose texts are missing and offers to try again, and everything else stays usable. Without JavaScript the page says that the search needs it and names the address of the data.
- The start order "Corpora in turn" takes one example from each corpus after the other, so that the first screen shows every language.
- The head of the list with the conditions stays in view while scrolling. A filter value that does not occur under the other filters is hidden.
- Going back restores the opened example and its place. Every example has an address made of its corpus and the number of its adverb there, which the export lists as well. The address holds as long as the archived TEI of the corpus does not change.
- On a phone the fields for verb and adverb, the order, the export and the comparison stand above the examples, and one button opens the other fields, the dots and the filters. On low windows, as after zooming in, this head scrolls away. The name of each corpus stands above its dots there, so that all periods fit the width. The navigation takes two rows when the pages of GAMS add a sixth entry.
- The heading of the start view speaks of adverbs based on adjectives, because the corpora also hold adverbs with a suffix. A few annotated nouns and other forms are the exception. Each annotated adverb counts as one example, so a passage with two coordinated adverbs counts twice.
- An example line names its corpus, because one language can come from up to three corpora, and for Spanish the region. With a single corpus selected it names only the region. The opened example always names the corpus.
- The Annotation view explains each value in one line, condensed from the annotation model, except derived forms and genders, which their names explain. The explanations and the chosen examples were written by an agent and are a proposal until a linguist has checked them (2026-12-28), which the view states.
- The Compare view says above the table that the corpora were collected in different ways and some with word lists from another corpus, because the shares cannot be read as findings on the language ([data.md](data.md#how-the-corpora-were-collected)). A reader had overlooked the sentence below the table. A dotted underline marks a value that the header of a corpus does not declare.
- Broken characters of Fr_A_DHAA appear repaired ([data.md](data.md#known-properties)), a search for `coeur` also finds `cœur`, and both forms of the apostrophe are equal in the search.
- An opened example shows its context and an interlinear annotation in words. On wide screens and phones it replaces its line, at widths between them the line stays above it. The context is cut to a window around the construction, because Pt_APM_DeG and Ro_ADP_aaif annotate whole texts. There most examples are cut, which an ellipsis marks. The export and the copied quotation contain the same window. The codes of the TEI do not appear, neither on the screen nor in the export.
- The date of a source stands as in the bibliography. Where the bibliography itself contradicts it, the year of the edition is added, as in "1976 (edition dated 1842)", a date marked there as uncertain is shown as uncertain, and one listed as the year of a modern edition says so. The export has the year, the doubt and the period in columns of their own. The order and the periods still use the first year, because which year is right is for the linguists to decide ([data.md](data.md#known-properties)).
- A range of years counts at its first year, and the year 1000 at the 10th century. Sources without a year form their own column.
- An example with two verbs counts for both, in the search and in the profile of an adverb.
- A verb with several dictionary meanings shows the most frequent one and says how many meanings there are and how many examples this one covers.
- "Not recorded" on grey marks a value that a corpus neither annotates anywhere nor declares in its header, and a category it never annotates. The whole corpus decides, not the selection. 0% marks a value without example in the selection that the corpus uses or declares. "None found" stands where the header declares no values, so that an absent value cannot be read as a finding. "Unclear code" is a character without meaning in the manual.
- The kind of text is a filter where the bibliography records it. In the Brazilian corpus the reports of the interviewers stand apart from the written texts of the speakers, although the bibliography counts both as written. In the Latin corpus the values are prose, poetry and drama.
- The interviews of the Brazilian corpus are cited by the details the bibliography gives on the speaker, such as sex and age. First names from the bibliography are left out of the source line, although single dialogues contain them.
- A reference of Fr_A_Web with a remnant behind its identifier is resolved by the identifier. An unknown reference is shown as it stands in the corpus, with the addition that it is not in the list of sources. An example without any reference says "Source not identified".
- The suggested citations of four corpora contain addresses that lead nowhere. The interface shows and exports them with the right address ([data.md](data.md#known-properties)).
- The verb code `x` of Fr_A_DHAA is undocumented, so these verbs are glossed only as verb.

## Measured limits

The density check of the repository `pruefansicht` (`node tools/check_ui_density.cjs --profile work --viewport wide <address>`), last run on 2026-12-28 before the corrections of the review on the same day, reports more text elements than allowed for Examples, Adverbs and Compare, more words for all views except Compare, more controls for Examples and more text styles for Annotation. The rebuild brought the text styles of Examples within the limit. The excess consists of the example lines, the table cells, the filter values, the word-class colours and the descriptions of the corpora, which are read as running text. Whether these limits suit a concordance is a decision of the operator.

## Not built

These wishes came up in the review of the views and were left out, because each needs a decision on what the reader should learn from it. Subject and agreement as filters, a search for a meaning across languages, a search for one preposition within combinations such as `de en`, two selections side by side, a page per verb, and a personal collection of examples.

## Checks

What the checks of data and interface cover is described in [testing.md](testing.md#acceptance). The interface has not been tried on a physical phone or by a linguist.

## Operator feedback

| Date | Wording | Rule | Status |
|---|---|---|---|
| 2026-12-28 | "eine deutlich optimeir udn frotnens machen udn es auch alels als statische webseite umsetzen [...] mti deutlich bessern udn aweseom UI design das wirklich die abreite utnersüttz!" | none | in review |
| 2026-12-28 | "defineire wirklich das perfekte udn exzuellnte aswesem ui das wirklich produktig ist! udn das will ich fertig sehen! visuell reicht aber!" | none | in review |
| 2026-12-28 | "geh das UI mit suabegtns durhc,. wo ist es ui ncht exzellent? mach die verbesserte versioN!" | none | rebuilt after a review of every view, in review |
| 2026-12-28 | "test ud alels durch! es soll exzcellent udn aweseom seiN!" | none | in review |
