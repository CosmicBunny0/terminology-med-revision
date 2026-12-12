> **2026-12-12 resume:** the overnight stop is resolved. Fix 5509dcd (phone `main.wrap` bottom padding, so the
> fixed bottom tab bar no longer covers the practice Start button / last glossary rows); L12 re-applied from
> `.render/L12/wip.patch` and committed after a green step F. Shots: `StudyPack/.render/header/`.

# HANDOFF: adding L06–L12 (branch `feat/l06-l12`)

The plan's prompt sets the work in stopped checkpoints. The audit is in `C:\Users\freef\Desktop\medterm-L06-L12\REPO_REPORT.md`.

## Branch
- `feat/l06-l12` was created from `origin/main` @ `2475c88`. Its upstream is unset on purpose, so a bare `git push` cannot reach main.
- `security-hardening` is unchanged @ `576acda`.
- Scratch folder: `StudyPack/.render/`, listed in `.git/info/exclude` and never committed.

## Baseline (2026-12-11, untouched branch)
- `python -I StudyPack/tools/check_content.py`: ALL CHECKS PASSED (exit 0), with 1 WARN: L3–L5 share 91% outside 70–90%.
- Questions per lecture:

  | Lecture | Questions | Typed |
  |---|---:|---:|
  | L1 | 27 | 10 |
  | L2 | 43 | 28 |
  | L3 | 305 | 274 |
  | L4 | 215 | 186 |
  | L5 | 149 | 127 |
  | **Total** | **739** | **625** |

  - Ids run q001–q739.
- Section rows: L3 88 · L4 43 · L5 32. Analysis terms: L1 5 · L2 10 · L3 15 · L4 23 · L5 20.
- Parity: `python -I -X utf8 qa/grader_parity.py && node qa/grader_parity.js` (run from StudyPack) gives 75/75.
- `node StudyPack/pdf/build_pdf.js`: OK, 33 pages.
- `node StudyPack/site/build.js`: OK, 1232 KB.
- `npx playwright test` (run from StudyPack/qa): 23/23 passed in 2.8 min.
- The rebuilt content.json equals the committed one except `meta.generated`. A copy is at `StudyPack/.render/baseline_content.json`.

## Decisions (Phase 0, approved 2026-12-11)
- Proposal A: ids and progress stay stable. L1–L5 are built in a frozen first pass. Each new lecture is built in its own pass with its own seed, and its ids are appended from q740. `content/frozen_ids.json` + `tools/freeze_ids.py`.
- Proposal B: balance warnings only. L1+L2 ≤ 15%; each L3+ lecture at 0.5–2× the median questions per row; each L3+ lecture ≥ 8 questions per level. Print the actual values in every STOP report.
- Slide typos: `SLIDE_TYPOS` / `ACCEPT_BOTH` / `TYPO_WORDS`, exactly as L1–L5 use them. `acceptNotSlide` only for "built correctly, but not the slide's word".
- L1–L5 stay frozen. When an L6+ slide prints a word that an L1–L5 question accepts as "not on the slide", list it in the STOP report (check_content WARN); do not change L1–L5.
- Transcriptions go in `StudyPack/content/transcripts/L06.md…L12.md`. They are used only for L6+ (`corpus_for`).
- Exam info stays unchanged; ask again in Phase 3.
- `lectureWeights` in `build_content.py` is left exactly as it is (L1–L5 only, read by nothing). Do not extend it.

## Phase 1 (done, committed: "generalise lecture count (no content change)")
- Code:
  - `bank.qfp`; two-pass `bank_for()` + `corpus_for()` in `build_content.py`; `\d+` lecture regexes.
  - `check_content.py`: frozen-id check, per-lecture corpus, LECS from meta, balance warnings.
  - `app.html`: LECS from meta. `build_pdf.js`: TABLE_LECS.
  - `site.spec.js`: LECS + `expectLecs()` + saved-progress test (`qa/fixtures/saved-progress-v1.json`, expected values recorded on main @ 2475c88).
- Checks:
  - check_content PASS; parity 75/75; PDF and site builds OK.
  - content.json = baseline except `meta.generated`; print.html identical.
  - Fake-L6 simulation: L1–L5 identical, ids from q740, stable across reruns.
  - A tampered fingerprint makes the check FAIL, as intended.
- Playwright was run offline (no network on 2026-12-11 evening). Every failure was an external-resource load error (Google Fonts / cdnjs), except the known issue below. The saved-progress test passed whenever its page loaded.

## Known issue (pre-existing, NOT fixed; list it in the Phase 3 PR)
- `layout … › horizontal overflow on practice` (e.g. 444 px at 400 px, 594 px at 390 px).
- It happens sometimes, and only when the web fonts fail to load (offline). It was seen on main's own build too (`HEAD` index.html: 463 px at 400 px), so it is not caused by this branch. Likely cause: the wider fallback font on the practice screen.

## Phase 2 · L06 "Physicians' Specialty" (done, committed: "add L06 Physicians' Specialty")
- New type `SPECIALTIES` (`slide_data.py` `SP()` → `content.json` `specialties[]`, id `l6sp:<Specialty>`, `quote` = slide row). L4's `spec` section type can't hold these rows: every section row is a word part.
- 27 rows (pages 2–8), transcription in `content/transcripts/L06.md`. Two-name cells accept either name.
- 6 questions per row, 162 in total (q740–q901):
  - easy: MCQ specialty → specialist
  - medium: MCQ scope → specialty; T/F; typed specialist
  - hard: typed scope → specialty (P7)
  - max: two blanks, scope → specialty + specialist (P9; P7 is never max)
- Scope stems mask the specialty's own name (3 rows: Internal medicine, General surgery, Cardiac surgery).
- `SP_BROAD` (Family practice, Internal medicine, General surgery) are never distractors in a scope → specialty MCQ. `SP_WIDER`: Neurology never gets Neurological surgery as a distractor.
- Site: Study table (`specialtyBlock`), "Specialties" flashcards (both directions), bank mistakes link to the specialty card. PDF: table under Lecture 6 in part 2. New Playwright test "specialties: …".
- Fix (approved): a scope stem masks the specialty name as "[specialty]" so it can't be mistaken for an answer blank "……". L06 ids q740–q901 are frozen in `frozen_ids.json` (901 ids).
- Known overflow issue seen again ONLINE (463 px at 400 px, practice screen, `layout 400x850 dark`). It passed 8/8 on rerun, so it is intermittent and not only a font-loading problem. Still pre-existing (same width on main).
- Checks: check_content PASS; L1–L5 questions = baseline; parity 77/77 plus a full L6 sweep (945/945); PDF 34 pages; Playwright online 25/25.

## Phase 2 · L07 "Disease terms · Pharmacy abbreviations · Medical idioms" (done, committed: "add L07 glossary tables")
- New type `GLOSSARY` (`slide_data.py` `GL()` → `content.json` `glossary[]` + `glossaryTables`, id `l7gl:<table>:<term>`). Tables: disease (p3–6, 27 rows), abbrev (p8, 15), idiom (p10–21, 12). Transcription: `content/transcripts/L07.md`. p21 "To" restored (user decision). The 2 idioms named only in the p9 cover art are left out; CLAUDE.md idiom rule narrowed to L07 pp10–21.
- A dotted abbreviation also accepts its dot-free form (b.i.d. = bid); the slide form is the shown answer.
- 169 questions (q902–q1070, NOT frozen yet: run `tools/freeze_ids.py` once approved):
  - disease: typed meaning → term (hard P13), MCQ (easy), T/F (medium; false swaps never use `GL_CLOSE` near-synonyms)
  - abbrev: MCQ meaning (easy), typed meaning → abbreviation (medium P6), MCQ blanked slide example (medium)
  - idiom: MCQ meaning → idiom (easy), idiom → medical term and medical term → idiom (medium; "Go viral" has no medical term)
  - max: 9 two-blank questions (P9), only for `GL_PAIRS` rows that sit next to each other on one slide page (bank.py asserts it). Neutral stem ("Two neighbouring rows…"), each blank graded like the one-blank typed question.
- Wrong typed answer that is another row's term: errorMap names that row (as L06). Meanings lose their trailing period inside stems/notes.
- `app.html` BIDI_RX now includes ";" (approved): a meaning like "Sharp; having…" stays one LTR run. Display only. Affected notes: L3 q086, q166 + T/F corrections q157–q160, q428, q432, q628, q631; L7 notes with ";" (list in `.render/L07/semicolon_notes.txt`).
- check_content R7: an "idiom" question is allowed only with evidence from L07 pp10–21.
- Site: Study tables per glossary table (`glossaryBlock`), flashcard kinds Disease terms / Abbreviations / Idioms, bank mistakes link to the card. PDF: three tables under Lecture 7. New Playwright test "glossary: …".

- Spot-check (step H): `StudyPack/.render/L07/spotcheck.md`, seed 20261212, 10/10 PASS (4 disease, 3 abbrev,
  3 idiom vs full-page renders). L06 spot-check: seed 20261211, 10/10 PASS.
- L07 ids q902–q1070 frozen (1070 ids).
- (a) approved, commit "site: label E1 on L06/L07 table rows…": on sp:/gl: questions the E1 chip reads
  "لخبطة مع صف تاني في الجدول". Display only; code stays E1, grader untouched.
- (b) approved, commit "L06: show the slide's capitals…": the 54 typed L06 questions q821–q874 (SP7, SPp) show the
  slide form as key ("Internist", "Allergist/ Immunologist"). Only key/answer case changed; accept lists, grading
  (1161/1161 L6 answers identical before/after) and ids unchanged. frozen_ids.json: only those 54 `fp` values
  re-pointed so the ids stay. Readable diff: `StudyPack/.render/L06/frozen_ids_diff.md`.

## Rules for every lecture's STOP report (user, 2026-12-11)
- Include the path of `StudyPack/.render/L0N/spotcheck.md` (seeded, 10 items, ≥3 per table, PASS/FAIL).
  Any FAIL: STOP and show the user before fixing.
- Lines under 80 characters; lists, not tables.

## OVERNIGHT RUN (2026-12-12): rules in `StudyPack/.render/OVERNIGHT_RULES.md`, decisions in
## `StudyPack/.render/DECISIONS.md`. On resume: re-read both + this file + `git log`, then continue at "Next step".

## Phase 2 · L08 "Roots: cells & tissues, nervous system, endocrine system" (done, committed: "add L08 Roots: cells & tissues, nervous system, endocrine system")
- Word-part sections (same schema as L3–L5, lower-cased rows): `l8cell` p3 (9), `l8nerv` p5–7 (15), `l8nsuf` p8 (7),
  `l8endo` p10 (9) = 40 rows. aden/o is on p3 and p10: one row in each section (ids differ), as L3's num/numchart.
- 30 analysis terms from the colour-split examples (p3, p5–p8); colour splits are read from the transcript's
  "## Colour splits" section (build_content.py now also reads content/transcripts/L*.md; only new terms added).
- One look-alike group "Cerebr/o · Cerebell/o" (tip "") → 1 T/F + 1 typed2 (DECISIONS L08-3).
- bank.py: P4 skips keys that some analysis takes only from a definition (DECISIONS L08-4); a one-letter slide part
  (a- in Aphasia, -y in Anencephaly) is now accepted as itself in analyze fields (it had no accepted form).
- 146 questions q1071–q1216 (frozen). Counts: `.render/L08/counts.md`. Spot-check: `.render/L08/spotcheck.md`
  (seed 20261213, 10/10 PASS). Sample review: `.render/L08/sample_review.md`.
- Flagged: p3 Fibroma colour split Fib|roma vs Fibr/o (left out of analysis; crop `.render/L08/crop_p03_fibroma.png`);
  p10 "Adenoectomy", "Pituitar", "Crine", "Adrenocortico/o", p3 "Myx or Muco" kept as printed.
- Checks: check_content PASS; L1–L7 identical to the previous commit (`.render/diff_l17.py`); parity 74/74 +
  L8 sweep 1150/1150 (`.render/parity_lec.py 8` + `.render/gp_lec.js 8`); PDF + site build OK; Playwright 26/26 online.

## Phase 2 · L09 "Eye and vision; the respiratory system" (done, committed: "add L09 Eye and vision; the respiratory system")
- Word-part sections: `l9eye` p3 (3), `l9esuf` p3 (2), `l9tear` p4 (3), `l9struct` p5–6 (12), `l9lung` p10 (4),
  `l9resp` p11 (7), `l9pnea` p12 (1 row, -pnea with its 8 example terms) = 32 rows.
- Glossary tables (new names, questions like L07 "disease"): `eyediag` p8 (4), `respsym` p13 (5), `respdiag` p14 (5).
  bank.py: every table other than abbrev/idiom is treated like "disease"; app.html/build_pdf.js fall back to the
  "disease" columns; flashcards use the "Disease terms" kind. L07 renders as before.
- Analysis: only p7 Miosis, Mydriasis (worked on the slide); other examples have no colour split (DECISIONS L09-2).
- Slide typo "Pharng/o" (p11): accepted with pharyng/o; bank.py TYPO_PARTS keeps typo parts out of MCQ wrong options.
- Look-alike group "Pharng/o · Laryng/o". scler/o has its own L9 row (sclera) beside L3's (hard), with a note.
- 126 questions q1217–q1342 (frozen). max = 4 (WARN, rule B). Counts `.render/L09/counts.md`; spot-check
  `.render/L09/spotcheck.md` (seed 20261214, 10/10 PASS).
- Checks: check_content PASS; L1–L7 identical; parity 76/76 + L9 sweep 1164/1164; builds OK; Playwright 26/26 online.

## Phase 2 · L10 "Lymphatic system; blood and immunity" (done, committed: "add L10 Lymphatic system; blood and immunity")
- Word-part sections: `l10lymph` p5 (6), `l10blood` p8–9 (7), `l10bsuf` p10 (4) = 17 rows. No colour splits →
  no analysis terms, no P1/P11 (DECISIONS L10-2). Concept slides p2–p4 left out (L10-1).
- lymph/o (p5 lymph, p8 lymphocyte), myel/o (L8), erythr/o (L3): own rows with notes (L10-3).
- Look-alike groups "Lymphaden/o · Lymphangi/o", "Thromb/o · Thrombocyte/o".
- 45 questions q1343–q1387 (frozen). Hard 9 / max 2 (WARN, rule B). Counts `.render/L10/counts.md`;
  spot-check `.render/L10/spotcheck.md` (seed 20261215, 10/10 PASS).
- Checks: check_content PASS; L1–L7 identical; parity 77/77 + L10 sweep 391/391; builds OK; Playwright 26/26 online.

## Phase 2 · L11 "Cardiovascular system" (done, committed: "add L11 Cardiovascular system")
- Word-part section `l11heart` p3–4 (9 rows). Glossary tables `heartwall` p5 (3), `cvsterms` p6–9 (14),
  `bpterms` p10 (5). No splits → no analysis. Prose slides p6 bullets, p10 panel, p11–p12 left out (L11-1).
- bank.py MK(): a stem that asks for a term masks that term inside its meaning ("[term] = a stopper").
- 85 questions q1388–q1472 (frozen). max 3 (WARN, rule B). Counts `.render/L11/counts.md`;
  spot-check `.render/L11/spotcheck.md` (seed 20261216, 10/10 PASS).
- Checks: check_content PASS; L1–L7 identical; parity 77/77 + L11 sweep 668/668; builds OK; Playwright 26/26 online.

## Phase 2 · L12 "Integumentary system (skin)" (done, committed: "add L12 Integumentary system (skin)")
- Word-part section `l12skin` p7–11 (11 rows). Glossary tables `skinlayers` p3 (3), `skinsym` p12–18 (15),
  `epitumor` p20 (2), `skindiag` p24–28 (11), `skindrug` p31–32 (5). No colour-code splits → no analysis.
- p14 small-print chart and prose slides left out (DECISIONS L12-1, L12-2). "Buring" fixed silently; "vesiicles" kept.
- 136 questions, frozen (ids now in q1610–q1875 after 0d1e6f1, see below). max 2 (WARN, rule B). Counts `.render/L12/counts.md`;
  spot-check `.render/L12/spotcheck.md` (seed 20261217, 10/10 PASS).
- Checks: check_content PASS; L1–L7 identical; parity 74/74 + L12 sweep 1031/1031; builds OK; Playwright 26/26
  online (after the tab-bar fix 5509dcd). Content identical to wip.patch, so the seed-20261217 spot-check stands.

## After the overnight run (2026-12-12, user-approved steps)
- 5509dcd: phone `main.wrap` bottom padding. The fixed bottom tab bar (not a sticky header) covered the practice
  Start button at 360px and the last glossary rows at 360/375/390. Shots + geometry: `.render/header/`.
- b20d1a9: L12 re-applied from `wip.patch` (PDF hunks rebuilt), all checks green.
- Proposal 3 (per-word masking of the term in L08–L12 stems): REJECTED by the user (it changed slide meanings,
  "the fluid [term] inside the eye"). Reverted to b20d1a9; whole-term masking (`MK`) unchanged. No id ever moved
  for it (q1609–q1617 seen in notes were a pre-freeze build only, never committed).
- d659cd8: R3 narrow exception, L8+ only. A key printed as a row cell on a slide of the question's own lecture
  ("(…)" note dropped) is slide text (`ROW_CELLS` in bank.py P4 and check_content.py). Re-enables q1609 L08
  "Paraplegia means …… of the legs." (key paralysis, L08 p8 "-plegia | Paralysis (Complete paralysis)").
  It takes the row's medium slot (`P4(r, i) or P2m(r, i)`), so the P2m fallback q1125 is retired (id stays frozen).
- 0d1e6f1: Arabic notes of L10–L12 repeated their slide ref ("… (L12·s9). (L12·s9)"), and the RTL paragraph put the
  stray period between them (the "jumbled" L12 note). Cause: `add()` checked `L\d·s\d` (one-digit lecture);
  now `L\d+·s\d+`. explain_ar is in the fingerprint, so all 266 L10–L12 questions got new ids
  (q1343–q1608 → q1610–q1875; only explain_ar differs). Nothing on this branch was deployed, so no saved progress
  points at the old ids. app.html unchanged. Shots: `.render/L12/shot-arabic-375{-before,}.png`.
- 1eed1e2: PDF answer key, L6+ items only: "also accepted" drops case-only repeats (items 63, 64, 68).
  Item 67 (q1257 "respiration, lung, air, gas") is not a repeat: four separate accepted words.
- Still open: PDF term-column widths vary per table ("Anti-/inflammatory" wraps, p30); pp48 and 50 mostly blank
  before the answer key; p40 L5 Arabic "small = الأربعة" order and L3 look-alike colours (frozen, existing).

- a7e9616: step-7 Playwright failed once (layout 400x850 dark: practice 506px wide). The spelling diff shows the
  normalized key without spaces ("instrumentforviewingorforexamining") and could not wrap; `.diff` now wraps.
  Pre-existing since L8 (random spell question). Re-run 26/26. Spot-check seed 20261218: `.render/step7/spotcheck.md` 10/10.
- Phase 3 renames: "L1–Lx" is generated from meta.lectures (site title/description/header via `/*__LEC_RANGE__*/` in
  build.js; PDF cover, contents line 2 and footer in build_pdf.js; meta.title in build_content.py), so L13 needs no
  label edits. PDF is `pdf/MedTerm-Study-Pack.pdf`; site serves `MedTerm-Study-Pack.pdf` plus an identical copy at the
  old `MedTerm_L1-L5_StudyPack.pdf` (build.js writes both; new Playwright test checks both). meta.exam lost
  date/day/covers (home countdown removed); name, place and grading stay. Repo, Vercel project and domain unchanged.

## Next step
- Overnight run finished: read `StudyPack/.render/MORNING_REPORT.md`. Nothing is pushed.
- Phase 3: renames and exam info done; PR to main opened by the user-approved step 9.
- Rename list for Phase 3 (REPO_REPORT item 4): 4.11, 4.12, 4.18–4.23, 4.27, 4.29.

---

# (Archive) HANDOFF: Medical Terminology Study Pack, Stage 1 (content)

## Goal
Stage 1 of 5: `StudyPack\content\content.json` becomes the single verified source for the PDF and the website. The user's spec asks for:
- page images and `inventory.md`
- `content.json` in the exact schema
- ≥150 questions, ≥40 of them typed
- an independent verifier subagent
- a script that runs the self-checks
- `verification-report.md`

**Stop after Stage 1** and show the user the summary table and the list of uncertain items.
Project rules are in `CLAUDE.md`, which also holds the decisions. The exam is **Sunday 25 Oct 2026**; today is 24 Oct, so time matters.

## Done
- `StudyPack\content\pages\L{1-5}_pNN.png`, `TS_p01.png`: all 114 pages, 110 dpi; dense image tables at 150 dpi (`tools\rasterize.py`).
- `StudyPack\content\inventory.md`: one line per page with a USE / ADMIN / DECOR / EXCLUDE tag.
- `StudyPack\content\slide-transcription.md`: my page-by-page transcription of what each slide says.
- `StudyPack\tools\slide_data.py`: all slide data (META, CONCEPTS, RULES, PRON, PLURALS, SECTIONS, ANALYSIS via `A()`, CONFUSE, QUIZ, SLIDE_TYPOS, EXCLUDED).
- `StudyPack\tools\build_content.py`: converts that data to the user's schema and adds the extra analyses, spelling traps (with `say`, marked extra) and generated questions. The seed is fixed, so output is deterministic.
- `StudyPack\tools\check_content.py`: checks schema, lec/slide, duplicate parts, answer-in-options, synonym distractors, false T/F corrections and accepted alternatives, then prints the summary table. It imports `build_content`, so running it also rebuilds `content.json`.
- `StudyPack\content\content.json`: built and **ALL CHECKS PASSED**.
  - 23 sections, 163 rows, 73 analyses, 56 traps, 25 look-alikes
  - 484 questions, 157 typed; 82% from L3–L5
- `StudyPack\qa\independent-verification.md`: the verifier subagent's findings: **0 ERROR, 0 MISSING, 5 QUESTION, 14 MINOR**.

## Current state
- The verifier's findings are **not applied yet**.
- `StudyPack\content\verification-report.md` is **outdated**: it's from the first pass, which used the old schema. It must be rewritten.

## Next steps (in order)
1. Apply the verifier's fixes in `slide_data.py` / `build_content.py`:
   - **q400 Hemorrhage analyze:** also accept the slide split `hemor / rhage`. Make `analyze` answers a list of accepted splits, or add an `accept` field.
   - **q403 Diarrhea analyze:** explain why the slide split "diarr = through / hea = flow" isn't used; the slide also misprints "Diarrrhea".
   - **q407 / q409 / q415:** reword to "According to the slide (Latin plural)…", or drop lumens / indexes / ganglions as distractors (they are valid English plurals).
   - **q189 hint:** analgesia uses `an-` (not `a-`). Fix the spell-question hint for multi-form rows, e.g. show `a-, an-`.
   - **Analysis notes:** Hyperlipoproteinemia parts are marked "slide" but L2 p7 gives no part meanings; mark them `table`. Cardiograph `medical` should get the full slide definition ("…to check for different heart conditions"). The note saying "Rule 5" should say "rule 4b".
   - **Page numbers:** the `Ch` pronunciation row → slide 18 (`PRON_PAGE` in `build_content.py`). The phys section slide → "4–9".
   - **Spelling traps:** don't list valid British spellings as misspellings (diarrhoea, paediatrics, amoebiasis, haem-, tachypnoea, hyponatraemia, hyperkalaemia, coeliocentesis, leucoplakia). Label them "British spelling — use American (slide) spelling", or replace them.
   - Small wording fixes: ferrous "reduced form" (the slide has no "form"; add a note or drop it); oliguria "out put" (slide wording).
2. Rebuild and recheck: `python -I StudyPack/tools/check_content.py` must print ALL CHECKS PASSED.
3. Rewrite `StudyPack\content\verification-report.md` with:
   - counts per lecture (rows and questions, from the check output)
   - the verifier's findings and how each was fixed
   - uncertain items (see below)
   - every (extra) item: `say` pronunciations, look-alike tips with `tipIsExtra`, the meaning "against" for anti-, analysis parts with `meaning: null` (`-ion`, `-ia` in analgesia, `-a` in primigravida), and invented quiz distractors
   - excluded content
4. Report to the user: what was made and where, the summary table, and the uncertain list. Then **stop**: Stage 2 (PDF) only starts on the user's go.

## Uncertain items to report
- Diarrhea split slip (L4 p14).
- Hemorrhage slide split "hemor + rhage".
- "-Dysnia" kept as an alt of -dynia (probably a slide slip).
- "Sinistro/o" shown as sinistr/o.
- `def`-inferred part meanings (cutane = skin, encephal = brain, pnea = breathing, …).
- Anti- has no written meaning on its slide.
- L5 p3 table titled "Suffix pertaining to disease" but its content is instruments.
- Medical idioms: no slide covers it, so no content was written.
- The old Anki files in `Revision\` were never verified and probably carry v1 errors (radi/o, kal/i, icter/o).

## Decisions & why
- `slide` = PDF page number(s) as a string, e.g. "7–9", so students can find the page.
- Rules use ids 1, 2, 3, 4, 4b: the slides number two rules "4", and the user asked for 1–4 (+4b).
- Analysis parts carry an extra `from` key (slide / table / def / extra) so inferred meanings stay honest. Meanings that can't be derived are `null`.
- Some non-schema keys are added (`ar`, `note`, `subtitle`, `lowPriority`, `workedOnSlide`, `alsoSee`, `sayIsExtra`, `correction`); all schema keys are kept as named. Extra meta (credit, disclaimer, colors, slideTypos, excluded, homework) lives under `meta`.
- Questions are generated two per table row (types rotate). Distractors must have distinct meanings and must not come from `SYN_GROUPS`. A "Which X means…" question is skipped when its meaning is shared by several parts (e.g. "condition of", "pertaining to").
- Python is run with `-I`. PyMuPDF was installed with the user's approval (option "A"). There is no git repo.

## Failed approaches (do not retry)
- `sed`-replacing a docstring in `slide_data.py` broke the triple quotes once; it's fixed now. Edit with Python or the Edit tool instead.
- Writing `build_content.py` with the Write tool without reading it first failed. The old file was moved aside, then deleted.
- Early distractor picking allowed duplicate or synonymous options (di/bi both "two, twice"). It is fixed by the mutual `clash()` check in `distractors()`.

## How to verify
- `python -I StudyPack/tools/check_content.py` should end with ALL CHECKS PASSED, with ≥150 questions, ≥40 typed and an L3–L5 share of 70–90%.
- Spot-check rows against `StudyPack\content\pages\*.png` using the `slide` field.

## Update 2026-10-24
Steps 1–3 done: verifier fixes applied, check_content.py ALL CHECKS PASSED (484 q / 157 typed / 82% L3–L5), verification-report.md rewritten. Next: Stage 2 (PDF) on the user's go.
