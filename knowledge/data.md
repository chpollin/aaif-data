---
title: Data
project:
  name: AAIF data archive
  repository: https://github.com/chpollin/aaif-data
status: draft
language: en
created: 2026-09-24
updated: 2026-12-30
authors: [Christopher Pollin]
generated-with: Claude Code (Claude Opus 5.5)
method:
  name: Promptotyping
  url: https://dhcraft.org/Promptotyping/
template:
  name: Vorlage Datengrundlage
  version: 0.3
  url: https://dhcraft.org/Promptotyping/templates/data.md
knowledge-sources:
  institutions:
    Institut für Romanistik, Universität Graz: https://romanistik.uni-graz.at
    Zentrum für Informationsmodellierung, Universität Graz: https://informationsmodellierung.uni-graz.at
    GAMS: https://gams.uni-graz.at
  standards:
    TEI P5: https://tei-c.org/guidelines/p5/
    RDF 1.1 XML Syntax: https://www.w3.org/TR/rdf-syntax-grammar/
    OWL 2: https://www.w3.org/TR/owl2-overview/
related: [project.md, annotation-model.md, testing.md]
---

# Data

The archive holds the annotated corpora of the AAIF database as TEI, their bibliographies, the RDF that GAMS generated from both, and the schema, ontology and documentation of the annotation model, all as retrieved from `gams.uni-graz.at`. The linguistic categories behind the annotation are described in [annotation-model.md](annotation-model.md).

## Subject

Romance adjectives in adverbial function (French `voler haut`, Spanish `hablar quedo`), derived adverbs such as the Romance `mente` adverbs, and adverbial prepositional phrases with an adjectival core (Portuguese `de novo`, Spanish `a ciegas`), each attested in a short context from a dated and located source. The corpora cover French, Southern Italian varieties, Latin, Brazilian Portuguese, Old Romanian and Spanish of Spain and the Americas, from Latin literature of the 4th century BC to web texts of the 21st century.

## Sources

Each corpus was compiled by linguists of the Research Group on Adjective-Adverb Interfaces in Romance or its cooperation partners, annotated in Microsoft Word with the project's annotation tool and converted to TEI. The TEI header of each corpus names compilation and annotation responsibilities with years, the source corpora and a suggested citation. The HOWTO page of the website states that every dataset is complete and will not be enlarged.

| PID | Abbreviation | Language | Material |
|---|---|---|---|
| `o:aaif.fradhaa` | Fr_A_DHAA | French | Examples from about 1000 to the 20th century collected for the Dictionnaire historique de l'adjectif-adverbe, drawn from Frantext, the Dictionnaire du Moyen Français and earlier studies |
| `o:aaif.fraweb` | Fr_A_Web | French | Colloquial "verb + adjective-adverb" phrases of the 21st century from blogs and forums |
| `o:aaif.itaaaif` | It_A_aaif | Italian varieties | Dialect literature from Naples (14th to 21st century), Sicily, Calabria and Salento |
| `o:aaif.ltpaaif` | Lt_P_aaif | Latin | Prepositional adverbials with adjectival core from the 4th century BC to the 3rd century AD, from the Thesaurus Linguae Latinae |
| `o:aaif.ptapmdeg` | Pt_APM_DeG | Portuguese | Spoken and written Brazilian Portuguese of the 20th century from the corpus Discurso & Gramática, as whole texts |
| `o:aaif.roadpaaif` | Ro_ADP_aaif | Romanian | Old Romanian texts of the 16th to 18th century, up to 30 pages of each |
| `o:aaif.spacdh` | Sp_A_CDH | Spanish | "Verb + adjective-adverb" phrases from the 13th to the 21st century, from the CDH corpus of the Real Academia Española |
| `o:aaif.spapcordiam` | Sp_AP_Cordiam | Spanish | American Spanish of the 16th to 19th century from CORDIAM, with single letters of 1902 to 1905 |
| `o:aaif.spapsh3` | Sp_AP_SH3 | Spanish | Spain and Mexico from the 13th to the 21st century, the reading corpus of Sintaxis histórica de la lengua española III |

The abbreviation names language, systematically tagged types (`A` adjective-adverbs, `P` prepositional phrases, `M` `mente` adverbs, `D` derived adverbs) and source. Each corpus has a bibliography object `<PID>.bibl` with the full records of its sources.

## Model

Files are named `<PID>.<datastream id>.<extension>` with `:` replaced by `-`. `data/manifest.json` is the source of truth for what the archive contains.

| Folder | Content |
|---|---|
| `data/tei/` | Corpus TEI, bibliography TEI, the ODD (`o:aaif.odd`), the empty TEI template of GAMS (`cirilo:TEI.aaif`) and the TEI description of the annotation model (`o:aaif.ontology.DESCRIPTION`) |
| `data/rdf/` | RDF of every corpus and bibliography object, and the OWL ontology (`o:aaif.ontology.ONTOLOGY`) |
| `data/schema/` | RelaxNG schema generated from the ODD |
| `data/docs/` | User manual of the annotation tool and the printed description of the annotation model, both PDF |

### Corpus TEI

The TEI header holds titles and abbreviation, responsibilities, funder, `extent` with the number of tagged adverbs (`num[@type='examples']`) and of words (`num[@type='tokens']`), licence, PID, a reference to the CMDI context `corpus:aaif.<corpus>` and a citation. `profileDesc` gives language, region and period.

The body is a sequence of `div`. Each opens with a `list` of `ab` values taken from the paragraph styles of the Word template. `corpus` is the corpus identifier, `resp` the annotator's initials, `status` the editing cycle, `bibliography` the `xml:id` of the source in the bibliography object and `all_words` the size of the source text. Fr_A_DHAA carries `ref` instead of `all_words`. A `bibliography` value holds for all following examples until the next one, so a `div` groups the examples of one source, and in Fr_A_DHAA it holds a single example.

A `p` is one context paragraph, with `bibl/citedRange` for page or verse when given, the sentences as `s`, and the annotated construction as `phr[@type='syntagm']`. The manual allows paragraphs without an annotated syntagm, and the corpora that contain whole texts (Pt_APM_DeG, Ro_ADP_aaif) have many of them. Inside a syntagm, `w` elements carry `@type` (`adverb`, `verb`, `subject`, `preposition`, `article`, `possessive`), `@lemma` and `@function`, a compact code in which each character stands for one category ([annotation-model.md](annotation-model.md)). A subject that is not overt is an empty `w` with `rend="hidden"`. In Fr_A_DHAA `w/@n` also gives the number of syllables of the adverb, and `interpGrp/interp` in the syntagm the meaning of the combination.

`note` elements in the text hold remarks of the annotators and context. In Pt_APM_DeG they describe interviewee, part and text type, in other corpora some record doubts about a categorisation. The search interface does not show them.

### Bibliography TEI

`<PID>.bibl` holds one `listBibl` of `bibl` records addressed by `xml:id`, with `author`, `title`, `date`, `editor`, `publisher`, `pubPlace`, `edition`, `country` and, where given, `term` for the text type (written or spoken).

### RDF

The RDF was generated at ingest by the stylesheet `aaif-TORDF.xsl` of the website, whose production state is kept in the presentation-layer repository `ZIMLAB/aaif`. Run locally with SaxonC on the archived TEI (`local-test-build/tordf_check.py` in `ZIMLAB/aaif`), that stylesheet reproduces the published RDF of all nine corpora and their bibliographies triple for triple, and the public triple store at `https://gams.uni-graz.at/sesame/sparqlendpoint` holds the same numbers of entries and adverbs per corpus as the archived RDF (checked 2026-09-24).

- Every `p` becomes an `aaif:Entry` `https://gams.uni-graz.at/<PID>#En<n>`, `n` counting the preceding `p` elements, including those of the TEI header. It links to its source with `aaif:source` (`<PID>.bibl#<id>`), carries the paragraph text as `gams:textualContent` and belongs to the corpus object through `rel:isPartOf` (`rel:` is `http://gams.uni-graz.at#`).
- Every syntagm becomes an `aaif:Phrase` (`…#En<n>Ph<m>`) with `aaif:text` and `aaif:annoText`, the syntagm with its annotations in a bracket notation (`[a|quedo|quedo|…]`).
- Every `w` becomes a node of class `aaif:Adverb`, `aaif:Verb`, `aaif:Subject`, `aaif:Preposition`, `aaif:Article` or `aaif:Possessive`, linked from the phrase, with `aaif:text`, `aaif:position`, `aaif:lemma` and the categories decoded from `@function`.
- Lemmas are nodes `https://gams.uni-graz.at/o:aaif.lemma#<lemma>` of class `aaif:Lemma` with `aaif:text`. The object `o:aaif.lemma` does not exist in GAMS.
- A bibliography object becomes `dcterms:BibliographicResource` records with Dublin Core and RDA properties, `country` mapped to `dcterms:coverage` and the text type to `dc:type`.
- The corpus object is linked to its CMDI context with `rel:isPartOf` and carries the summed `all_words` as `dcterms:extent`, when its header has `publicationStmt/ref[@type='corpus']`.

## What the data support

The database is a collection of annotated attestations. It was not sampled for frequency, although its parts are called corpora. This assessment was derived from the data and the documentation by an agent and shared by the operator on 2026-12-28. A judgement by the linguists is not recorded.

The data are suited to finding, reading and citing attestations of a construction, to recording with which verbs an adverb occurs and since when it is attested, and to studying what the adverb relates to. The attribution target separates adverbs that relate to the verb alone from those that also relate to subject, object or the whole sentence, and it applies the same distinction to all languages of the database. Fr_A_DHAA also gives the meaning of the combinations of verb and adverb, which makes it the most useful part for lexicography.

The data do not show whether a usage became more frequent over time or is more common in one language than in another, for three reasons.

- Each corpus follows its own question. Fr_A_DHAA alone supplies more than a third of all tagged adverbs, and its examples increase towards the 19th and 20th century. In It_A_aaif more than half of the adverbs belong to the lemma `buono`.
- Fr_A_Web was compiled by searching for combinations already recorded in Fr_A_DHAA, as its header states. It therefore documents mainly the continued use of known combinations and gives little evidence of new ones.
- Fr_A_DHAA, Fr_A_Web and Sp_A_CDH collected adverbs that go with a verb, while Pt_APM_DeG and Ro_ADP_aaif annotate continuous text, so the shares of the attribution targets reflect the collection as well as the language.

The model description says that some categories may be vague and may have been used slightly differently by the annotators. Neither the description nor the manual reports a measurement of agreement between annotators, so differences of a few percent between corpora should not be interpreted.

Two uses beyond linguistics are proposals and have not been tried. The attribution target could serve as a test of whether an LLM recognises what an adverb relates to, and the losses between model, TEI, RDF and search could serve as teaching material on data modelling.

### How the corpora were collected

The headers of the TEI describe the collection. A corpus that was searched with a list of adverbs can only contain adverbs of that list, and three lists come from other corpora of the database. The adverbs found in these corpora are therefore not independent of each other (inference).

| Corpus | Collection |
|---|---|
| Fr_A_DHAA | Search in Frantext and the corpus of the Dictionnaire du Moyen Français, with a list of verb and adverb combinations from two earlier studies (Heise 1912, Grundt 1972) |
| Fr_A_Web | Google search in blogs and forums for the combinations of Fr_A_DHAA |
| Sp_A_CDH | Search in the CDH for verbs with the most frequent Spanish adjectives, without copula verbs |
| Sp_AP_Cordiam | Search in CORDIAM with the adverbs of Sp_A_CDH and Sp_AP_SH3 and older spellings, selected by hand |
| Sp_AP_SH3 | Reading of texts from five centuries, limited to an equal number of words per text |
| Pt_APM_DeG | Reading of all texts of an existing interview corpus |
| Ro_ADP_aaif | Reading of ten texts, up to 30 pages each |
| It_A_aaif | Reading of texts, most examples from Naples |
| Lt_P_aaif | Reading of the works in the index of the Thesaurus Linguae Latinae, only prepositional phrases |

## Limits

- The archive holds what GAMS delivered on the retrieval date in the manifest. Excel exports, CMDI records, Dublin Core records and the search interface are not archived. The query texts and stylesheets live in `ZIMLAB/aaif`.
- The Word documents from which the TEI was converted are not in the archive. The TEI is the earliest form of the data it holds.
- Annotation criteria were applied by different linguists per corpus, and the project notes that categorisations may differ slightly between corpora.

## Relation to the external data source

GAMS remains the publishing repository and the source of truth, with the handle `hdl:11471/513.30` for the database and `hdl:11471/513.30.<n>` for its objects. The archive copies the datastreams byte for byte and changes nothing. A new retrieval with `01_fetch.py --force` replaces files and checksums in one commit, so a change on the GAMS side shows as a diff.

## Workflow

1. Linguists paste source text into a Word document based on `aaif.dotm`, mark corpus, annotator, source and context paragraphs with paragraph styles, delimit each syntagm and tag its words through dialogues. The Word text then carries the bracket notation, for example `[a::feo::feo::auvnmnn]`.
2. The tool converts the document to TEI. The header of each corpus is kept as a separate file in the presentation layer (`header/<corpus>_header.xml`), which `aaif-TOTEI.xsl` inserts, and at ingest into GAMS `TORDF` writes the `RDF` datastream.
3. `01_fetch.py` finds every object whose PID contains `aaif` and saves the TEI, RDF, schema and documentation datastreams with their checksums.
4. `02_analyze.py` checks TEI, RDF and ontology against each other ([testing.md](testing.md)).

## Examples

A syntagm of Sp_AP_SH3 in TEI, with a hidden subject, the verb and the adjective-adverb:

```xml
<phr type="syntagm"> <w function="fs" rend="hidden" type="subject"></w>  <w function="is" lemma="hablar" type="verb">Fabla</w> <w function="auvnmnn" lemma="quedo" type="adverb">quedo</w> , que yo he sentido ladrones</phr>
```

The same adverb in the RDF, abbreviated:

```xml
<aaif:Adverb rdf:about="https://gams.uni-graz.at/o:aaif.spapsh3#En3Ph1Ad1">
  <aaif:text>quedo</aaif:text>
  <aaif:lemma rdf:resource="https://gams.uni-graz.at/o:aaif.lemma#quedo"/>
  <aaif:morphosyntacticStructure rdf:resource="https://gams.uni-graz.at/o:aaif.ontology#Adjective"/>
  <aaif:inflection rdf:resource="https://gams.uni-graz.at/o:aaif.ontology#Uninflected"/>
  <aaif:attributionTarget rdf:resource="https://gams.uni-graz.at/o:aaif.ontology#Verb"/>
  <aaif:semanticClassification rdf:resource="https://gams.uni-graz.at/o:aaif.ontology#Manner"/>
</aaif:Adverb>
```

## Known properties

These properties were found by `02_analyze.py` or by the check named with the property, traced to their passages and, where they concern the website, checked against the public triple store. They are left unchanged in the archive. A repaired transformation in `ZIMLAB/aaif` corrects the corpus link, the target verb and subject, the structure other, the preposition contraction and the lemma IRIs once the operator deploys it and the corpora are re-ingested, the TEI properties need corrections of the TEI itself.

- The RDF uses names of the `aaif:` namespace that the ontology does not declare, the ontology declares related names for the same concepts ([annotation-model.md](annotation-model.md)). The search form of the website uses the names of the RDF.
- The headers of Fr_A_DHAA, Ro_ADP_aaif and Sp_AP_SH3 name their CMDI context with `ref[@type='context']`, the others with `ref[@type='corpus']`. The RDF of these three corpora therefore lacks the link from the corpus object to its context. The database search of the website always restricts by corpus and joins on that link, so the core of its query returns nothing for Fr_A_DHAA, Ro_ADP_aaif and Sp_AP_SH3 on the live triple store. These three corpora cannot be found through the search interface, only read as full text.
- Fr_A_DHAA holds characters of the Windows-1252 encoding as control characters, mostly U+009C in place of `œ` (`c\x9cur` for `cœur`), in single cases U+008C for `Œ` and U+0092 for the apostrophe. The same corpus also contains many correctly written `œ`, so a search for `cœur` finds only part of the passages. The RDF of the corpus carries the same characters, and single titles of the bibliography are affected. Fr_A_Web contains invisible direction marks (U+200E and U+202C). Found by a character scan of TEI and RDF on 2026-12-28.
- None of the archived TEI files is valid against the archived RelaxNG schema. Among others the schema does not know `interp` and `interpGrp`, and header and metadata lists differ from it. The publications describe a validation of the TEI from the Word tool, which the archived files do not confirm. Found by validating with `lxml` on 2026-12-28.
- Single syntagms contain no tagged adverb, in Fr_A_DHAA, Pt_APM_DeG, Ro_ADP_aaif, Lt_P_aaif and It_A_aaif, although the model makes this tag obligatory. The search interface leaves them out.
- Line breaks of the sources stand as the literal text `<lb/>` in Sp_A_CDH, Sp_AP_SH3, Fr_A_Web and It_A_aaif.
- One word each in Pt_APM_DeG and Sp_AP_Cordiam was not converted and stands in the text in the bracket notation of the Word tool.
- About one in seven Fr_A_DHAA examples has no meaning (counted in the interface data on 2026-12-28). Four examples of It_A_aaif have a note in Standard Italian that is marked as German.
- The RDF states `reduplicated` and `prepositionalPhrase` as false for every adverb of Fr_A_DHAA, although this corpus does not annotate either category. These values must not be read as findings.
- The suggested citations in the headers of Fr_A_Web, Lt_P_aaif, Ro_ADP_aaif and Sp_AP_Cordiam name the host `gams.unigraz.at` instead of `gams.uni-graz.at`, and that of Ro_ADP_aaif also names the object `o:aaif.roadpdaaif` instead of `o:aaif.roadpaaif`. A request to one of these addresses was answered with 403 on 2026-12-28. The search interface shows them corrected.
- Single examples are identical in text, annotation and source.
- Single sources have no usable date. The Fr_A_Web bibliography contains empty dates and typing errors such as `17.6.014`, `18.8.82015` and `12.10.2105`, and the bibliographies of Fr_A_DHAA and Lt_P_aaif contain empty dates. Found while preparing the search interface on 2026-12-28.
- Thirteen records have a first `date` later than the date in `edition`, twelve of them in the bibliography of Fr_A_DHAA (`Dico_fr1803`, `2096`, `2741`, `2829`, `2882`, `2883`, `2887`, `2898`, `2906`, `2911`, `2914`, `2918`) and `Cnde451` in that of Sp_A_CDH. In other records `date` is the year of the work and `edition` that of the edition used, so the two are probably exchanged here (inference). Balzac's *Ursule Mirouët* (`Dico_fr2918`) has 1976 and the edition 1842. In `Dico_fr2741` neither year can be that of the work, if the author is the satirist of the 17th century (inference). 46 examples depend on these records. Ten of the twelve are works of Balzac, `Dico_fr1803` and `Dico_fr2741` have to be checked one by one. Counted on 2026-12-30.
- Some records of older texts give only the year of a modern edition, among them Montaigne's *Essais* (`Dico_fr827`, 1965) with 22 examples. A search for records dated 1900 or later without `edition`, whose author has another record dated 1830 or earlier, finds three in Fr_A_DHAA (`Dico_fr596`, `Dico_fr796`, `Dico_fr827`) and none in the Italian, Romanian and Spanish corpora. Authors with a single record escape this search. Reading the authors and titles of all records dated 1890 or later without `edition` found ten more on 2026-12-30: `Dico_fr1978`, `1979` and `2042` (Cyrano de Bergerac), `1044` (Chênedollé), `1054` (Amiel), `1271` (Philippe d'Alcripe), `1431` (Chénier, whose *L'Amérique* stands a second time with 1794), `1710` and `2634` (Maynard) and `1730` (Marie de Gournay). 70 examples depend on the thirteen records. That the author had long been dead is general knowledge and not in the data (inference), and lesser known authors may be missing.
- Both properties place examples in the wrong century when they are ordered or filtered by time, mostly in the 20th instead of the 16th or 19th. The search interface leaves the year as it is, adds the reason for the doubt to the date and marks the year in the list and at the periods. The thirteen records are listed in `05_explorer.py`.
- Dates that the bibliographies mark as uncertain have `cert="low"`, in Fr_A_DHAA, It_A_aaif and Ro_ADP_aaif, among them nearly all records with the years 1100 and 1200. The pages and the search show them as uncertain.
- Five syntagms stand in both Sp_A_CDH and Sp_AP_SH3, and four of them have a different attribution target. In `usted ha cenado fuerte` the adverb relates to verb and object in Sp_A_CDH and to the verb in Sp_AP_SH3, in `tres son los que responden çierto` both have the verb. The others are `ese desaire te costará caro`, `las aues e andan altas contra el çielo` and `vístelos cierto o habláronte`. A search over both corpora counts them twice. Compared by the words of the syntagm without punctuation on 2026-12-30.
- Lemma IRIs carry no language, so lemmas of equal spelling in different languages share one node, for example Spanish and Portuguese `alto`. The project publications define a lemma as a normalised form within one language and describe cross-language lemma search only for identically spelled prepositions such as `de`, so the shared node is a side effect of the IRI pattern. The search matches lemma text and is not affected. Lemmas with spaces give invalid IRIs, among them multi-word verb lemmas in Ro_ADP_aaif and trailing spaces in Fr_A_DHAA. One Romanian lemma contains a remnant of the Word bracket notation.
- In the Fr_A_Web bibliography some `xml:id` values carry trailing URLs, dates or text, so they are not valid XML names and do not match the references in the corpus. Lt_P_aaif contains two undefined references to Latin works, which differ from their records only in a capital letter (`Cic.Catil.` for `Cic.catil.`, `Suet.Galba.` for `Suet.galba.`). The search interface resolves them.
- The attribution target verb and subject, a distinct and searchable value according to the annotation model and the manual, is written to the RDF as `aaif:Verb`. The search form offers `aaif:VerbSubject`, which neither the archived RDF nor the live triple store contains, so a search for it finds nothing, and a search for the target verb also returns every verb-and-subject case, in all corpora ([annotation-model.md](annotation-model.md#unresolved-phenomena)).
- In Lt_P_aaif some annotated words, among them adverbs, prepositions and overt and hidden verbs, stand outside the syntagm and are missing from the RDF. In Sp_AP_Cordiam one example was entered in the bibliography paragraph style, so its text and syntagm stand in `ab[@type='bibliography']`, its reference is undefined and it has no RDF.
- The stated number of tagged adverbs in the header matches the TEI only in Sp_A_CDH and differs strongly in Fr_A_DHAA, Lt_P_aaif and Ro_ADP_aaif. The stated token count is a round placeholder in most headers and does not match the `all_words` sums.
- The published TEI of Fr_A_DHAA did not pass through `aaif-TOTEI.xsl`, the stylesheet that completes header and metadata lists. Its lists still have `type="metadata"` and no `all_words`, whereas the lists of the other eight corpora have the form this stylesheet produces. This explains the word count of zero. Found by comparing the TEI with the stylesheet on 2026-12-28.
- `body/@xml:lang` uses `sp` for Spanish and `lt` for Latin, where BCP 47 has `es` and `la` (`lt` is Lithuanian).
- The Sp_A_CDH bibliography carries the main title of the Sp_AP_SH3 bibliography, and the Ro_ADP_aaif bibliography says Rumanian where the corpus says Romanian.
- The published entry IRIs of Lt_P_aaif are numbered one higher than its archived TEI yields, with otherwise identical triples. Since the entry number counts the header paragraphs as well, the RDF was most likely written from a TEI with one more header paragraph (inference). The header file of the presentation layer has exactly one more than the archived TEI. A re-ingest renumbers every entry of this corpus.
- Four corpus objects declare their membership to `context:aaif` in a different PID form (`info:fedora/gams.uni-graz.at/context:aaif`) than the other five.
