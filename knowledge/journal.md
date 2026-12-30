---
title: Journal
project:
  name: AAIF data archive
  repository: https://github.com/chpollin/aaif-data
method:
  name: Promptotyping
  url: https://dhcraft.org/Promptotyping/
status: active
language: en
created: 2026-09-24
updated: 2026-12-30
authors: [Christopher Pollin]
generated-with: Claude Code (Claude Opus 5.6)
template:
  name: Vorlage Journal
  version: 0.4
  url: https://dhcraft.org/Promptotyping/templates/journal.md
related: [project.md, specification.md]
---

# Journal

This journal is the curated backward-looking provenance index of the archive. Current content lives in the documents it points to, open inputs in the section Open below.

## Open

Open points of the archive and its interface. Delivery to GAMS, the rights of the example texts, the questions to the Department of Romance Studies and the next steps are in `knowledge/plan.md` of `ZIMLAB/aaif`.

- The operator has not decided whether the interface in `explorer/` is accepted and where it is published. On GitHub Pages it would offer the example texts in prepared form, which goes beyond [ADR-9](specification.md#adr-9-derived-counts-and-a-profile-view-on-github-pages) and would need `explorer/data/` in Git or in a build.
- Requirements 6 to 9 in [specification.md](specification.md#search-interface) are a proposal and wait for the operator.
- The defects of the TEI have not been reported to the data owners, among them the exchanged years and the wrong addresses in four suggested citations.
- No linguist has worked with the interface or read the assessment in [data.md](data.md#what-the-data-support).
- The interface numbers the examples itself and does not name the entry in the published RDF, so a citation cannot be matched with it.

## Entries

### 2026-12-30 Independent review and evaluation by agents

- Trigger: a review by an uninvolved agent and an evaluation in which two others answered ten withheld questions ([testing.md](testing.md#evaluation-by-agents)).
- Found: the interface could say "nothing found" where nothing had been searched or recorded. The comparison counted a word search before the texts had arrived and called a value unrecorded that the corpus uses. Years of modern editions passed for those of the works. Two text fields filled quickly lost one condition, and accents written as separate characters were not found.
- Corrected: empty results give their reason, doubtful years are marked in list, periods and export, several words in one field are read as several conditions, and the kind of text is a filter ([design.md](design.md#decisions)). Ten more records with the year of a modern edition are in [data.md](data.md#known-properties).
- Left open: agreement of the subject as a filter and a search for a meaning across languages.
- Evidence: `06_check_explorer.py`, `tests/explorer_data_damage.py`, `tests/explorer_ui.cjs` and the new `tests/explorer_questions.cjs`.

### 2026-12-30 Lost requests, narrow screens and the pages of GAMS

- Trigger: a review of all views together with the pages of GAMS that embed them.
- Found: the browser test had failed at times because a single lost request left the texts of a corpus missing for good, without a message. The test server drops requests when many arrive at once, and a real connection can do the same.
- Corrected: files are asked for again, missing texts are named with a button to try again, the file links of a corpus are large enough to be touched, and six navigation entries fit a phone ([design.md](design.md#decisions)).
- Corrected as well: the two references of Lt_P_aaif that differ from their record in a capital letter were shown as unknown and undated. They are resolved now, so every Latin example has author, title and period. `06_check_explorer.py` reported the six examples against the changed data before it was given the same rule.
- Confirmed: examples, lemmas and used sources per corpus, counted again from the TEI by a separate script, equal the numbers on the pages.
- Found in the bibliographies and recorded in [data.md](data.md#known-properties): exchanged years, old texts dated by a modern edition and syntagms that stand in two corpora. The interface shows the first beside the date and warns of the second at the periods.
- Evidence: `03_verify.py`, `06_check_explorer.py`, `tests/explorer_data_damage.py` and `tests/explorer_ui.cjs` in Chromium, Firefox and WebKit.

### 2026-12-28 Curation of all documents with an independent review

- Kind: against the project (main agent), review (a subagent with fresh context, read-only), and grounding of web addresses only.
- Found by the review: the comparison dropped a condition on the compared category without saying so and could show a choice that was not applied, the start heading called adverbs with a suffix adjectives, the opened example did not name its corpus, the export held two TEI codes, the Annotation view did not say that its explanations are unchecked, and four suggested citations have wrong addresses. Several sentences in [design.md](design.md), [testing.md](testing.md) and [specification.md](specification.md) promised more than the code did.
- Found by a new test: the key `/` did not reach the search field after a click on a filter.
- Found by the main agent: the addresses of the templates and of the research group's website had moved, and one of the two FWF projects named as contributing is completed.
- Corrected: interface, tests and the statements in question. The tests now fail without axe-core, compare two numbers as shown and cover the resting condition.
- Left open: the points marked for linguists and operator under Open.
- Evidence: `06_check_explorer.py`, `tests/explorer_data_damage.py`, `03_verify.py` and `tests/explorer_ui.cjs` in Chromium, Firefox and WebKit passed after the corrections.

### 2026-12-28 Rebuild of the interface after a review of every view

- Trigger: the operator asked for a review with subagents, for a better version and for the same quality on GAMS with its XSLT stack.
- Found: active conditions could be seen only inside the filters, an empty result gave no way on, a comparison lost the selection, regions could not be searched, and the data was large for a server without compression.
- Decided: conditions as buttons, results without each condition, region and author as search criteria, comparison of a selection, packed data and shorter corpus names ([design.md](design.md#decisions)).
- Corrected: a fresh reader understood every view and found contradictions in the comparison, where an empty column was called "not recorded" and empty cells looked larger than small shares, and a number in the Annotation view that could be read as that of one corpus. Both are corrected. A second reader understood the corrected comparison and asked for the meaning of "not recorded", which now stands below the table.
- Rejected: the wishes under [Not built](design.md#not-built).
- Changed: `05_explorer.py`, `06_check_explorer.py`, `explorer/`, `tests/`, [testing.md](testing.md) and [specification.md](specification.md).
- Evidence: the data check passes for all adverbs and reports every damage of `tests/explorer_data_damage.py`, now also in the region. The browser test passed in Chromium, Firefox and WebKit.

### 2026-12-28 Independent review of knowledge base and interface

- Trigger: an agent with a fresh context reviewed documents, code and data without knowing the assessment of the building agent. The readers of the earlier entries of this day were agents as well.
- Found: one American Spanish example was shown and cited with the source of the example before it. `06_check_explorer.py` did not notice damaged codes, sources, years, verbs or meanings. Counts were wrong beside a written form and a linked example. Four Italian notes appeared as meanings of the French dictionary. Several properties of the TEI were not documented, among them that no file is valid against the archived schema. All findings that were followed up were confirmed by a check of their own.
- Corrected: the interface, both of its checks, [data.md](data.md), [annotation-model.md](annotation-model.md), [specification.md](specification.md), [design.md](design.md) and [testing.md](testing.md). `01_fetch.py` no longer gives a changed local file a new checksum, and `04_export.py` reports unknown category names.
- Rejected: a data version in the footer of the interface, since the address of an example already names the condition under which it holds.
- Evidence: the new data check found shortened web addresses in the correction itself before they were kept. It passes for all adverbs and reports each of the damages in `tests/explorer_data_damage.py`. A run of `01_fetch.py` on a copy without network reported a damaged file and left the manifest unchanged.

### 2026-12-28 Curation of the knowledge base against data and code

- Trigger: the operator asked for the knowledge documents to be curated and the project to be closed cleanly, and agreed with an assessment of the data ("ich stimme dir bei allem zu").
- Found: the documents described three or four scripts and no search interface. The design document promised the full context, while most contexts of Pt_APM_DeG and Ro_ADP_aaif are cut to a window. Twelve examples dated to the year 1000 were shown without a date. Fr_A_DHAA did not pass through the stylesheet that completes header and word counts.
- Decided: [data.md](data.md#what-the-data-support) and [project.md](project.md#value) hold the assessment that the database is a collection of attestations for finding and reading examples and does not show frequencies. The operator shares it, a judgement of the linguists is not recorded.
- Corrected: [project.md](project.md), [data.md](data.md), [design.md](design.md), [testing.md](testing.md), `README.md` and `CLAUDE.md`. The interface has a column for the 10th century. The added column first shifted the overview of the start page while all tests passed, so the browser test now compares the position of every dot with the name of its period. It fails on the shifted layout.
- Changed: requirements 6 to 9 and [ADR-10](specification.md#adr-10-search-interface-from-the-tei-as-an-unpublished-variant) are new, the requirements as a proposal.
- Evidence: `03_verify.py`, `02_analyze.py`, `04_export.py` and `06_check_explorer.py` ran without errors and `docs/` stayed unchanged. The browser test passed in Chromium, Firefox and WebKit. All internal links and anchors resolve.

### 2026-12-28 korrigiert search interface after a full test

Source. The operator's request to test everything. Target. `explorer/`, `06_check_explorer.py`, `tests/explorer_ui.cjs`, [design.md](design.md), [testing.md](testing.md) and [data.md](data.md#known-properties). Result. A second, independent reading of the TEI found every adverb, code and text of the interface in the archive, and it reported three deliberately damaged data files. The browser test passed in Chromium, Firefox and WebKit and in Chromium also under a subpath as on GitHub Pages. The character scan found broken ligatures in Fr_A_DHAA, which the interface repairs for display. Two further readers who saw only screenshots understood every view. Their findings on missing cautions in Compare and Adverbs, undefined values, unnamed corpora in the example lines and several dictionary meanings of one verb were corrected. No reader has seen the corrections that followed the last reading.

### 2026-12-28 integriert search interface as a variant beside the profile view

Source. The operator's request for a static frontend that supports the research work. Target. `05_explorer.py`, `explorer/` and [design.md](design.md). Result. Five views search and compare all annotated examples in the browser, built from the TEI, so that the three corpora missing from the GAMS search and the target verb and subject can be found. The number of adverbs per corpus equals `docs/data/profiles.json` for all nine corpora. Filter counts, profile counts and the number of examples they lead to agreed in every case tested, by pointer and keyboard. A first reader who saw only screenshots understood the purpose of every view. Their findings on contradictory wording, the missing legend for pale and dark dots and the double use of "meaning" were corrected, and no second reader has checked the corrections.

### 2026-11-14 integriert handoff dissolved into the journal

Source. The operator's decision of 2026-11-14 that a Promptotyping repository no longer keeps `knowledge/handoff.md` and that the journal opens with what is open. Target. This journal, `CLAUDE.md` and [INDEX.md](INDEX.md). Result. The handoff held no open point, so nothing was carried over. Its process rule, to check source and target, integrate durable content, record the result here and then remove the point, now applies to the points under Open.

### 2026-11-10 korrigiert script count and recorded the checks

Source. A maintenance pass against Git, the scripts and the published page. Target. [specification.md](specification.md). Result. The specification summary named three scripts where the scope lists four. `03_verify.py` verified every manifest file, `02_analyze.py` parsed every corpus without errors, ruff check and format check passed, and `04_export.py`, run on a copy outside the repository, reproduced the published `docs/data/profiles.json` byte for byte. The page serves only `docs/`, with aggregated counts and links to this repository.

### 2026-09-24 integriert archive, analysis and knowledge base

Source. The AAIF objects on `gams.uni-graz.at`, found through the Fedora object search, and the presentation-layer baseline in `ZIMLAB/aaif`, built the same day from the developer folder and production. Target. This repository with `data/`, three scripts and this knowledge base. Result. Every TEI, RDF, ontology, schema and documentation datastream is archived byte for byte with checksums, and the first analysis found the properties listed in [data.md](data.md#known-properties). The data knowledge of `ZIMLAB/aaif` moved here, where it is canonical ([specification.md](specification.md#adr-2-data-knowledge-is-canonical-here)).

### 2026-09-24 korrigiert header extent and paragraphs without syntagm

The first analysis compared the header's example count with the number of paragraphs and flagged paragraphs without syntagm as defects. The HOWTO page of the website counts one example per tagged adverb, and the annotation manual allows context paragraphs without syntagm. The check now compares with the adverb count and reports such paragraphs without a warning ([specification.md](specification.md#adr-8-header-example-count-means-tagged-adverbs)).

### 2026-09-24 integriert annotation model and traced RDF gaps

Source. The model description, ontology, annotation manual and `aaif-TORDF.xsl`, distilled by a delegated extraction and checked against the archived RDF and TEI. Target. [annotation-model.md](annotation-model.md). Result. The `@function` codes are decoded per word type, and RDF and ontology names are aligned. The missing RDF words of Lt_P_aaif and Sp_AP_Cordiam are traced to words outside a syntagm and to one example in the bibliography style. The target verb and subject is lost in the RDF.

### 2026-09-24 integriert publications, manual and live checks

Source. The three project papers and both versions of the annotation model on Zenodo, read by a delegated research pass, the category list of the annotation manual, single queries against the public triple store and a local run of `aaif-TORDF.xsl`. Target. [data.md](data.md#known-properties), [annotation-model.md](annotation-model.md), [project.md](project.md) and [testing.md](testing.md). Result. The missing corpus link makes three corpora unfindable in the search, and the lost target verb and subject is a defect of the transformation, both confirmed on the live triple store. The transformation in `ZIMLAB/aaif` reproduces the published RDF of Sp_AP_SH3 exactly. The publications give the TEI schema the normative role and the ontology the role of a reference model.

### 2026-09-24 korrigiert lemma IRIs and publication pages

The shared lemma node across languages had been listed as a defect. The publications define lemmas within one language and let the search match lemma text, so the shared node is a side effect of the IRI pattern that does not affect the search. The LREC paper, cited from the website with pages 946–950, carries pages 953–957.

### 2026-09-24 integriert reproduction of all corpora

Source. The handoff point on the larger corpora. Target. [data.md](data.md#rdf), [testing.md](testing.md) and [annotation-model.md](annotation-model.md#unresolved-phenomena). Result. With SaxonC the check in `ZIMLAB/aaif` reproduces all nine corpora and their bibliographies, Lt_P_aaif with entry numbers shifted by one because the entry number counts header paragraphs. The same check shows that the repaired transformation changes exactly the intended triples. The repository is published as `chpollin/aaif-data`.

### 2026-09-24 integriert profile view on GitHub Pages

Source. The operator decision to try a data visualisation on the GitHub Pages of this repository. Target. `04_export.py`, `docs/` and [specification.md](specification.md#adr-9-derived-counts-and-a-profile-view-on-github-pages). Result. A static page shows per category how the adverbs of the corpora distribute, counted from the TEI, with values outside a header declaration hatched and declarations shown where they explain a gap. Checked in a browser at desktop and phone width.
