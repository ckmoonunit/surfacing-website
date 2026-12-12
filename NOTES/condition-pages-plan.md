# Condition pages: plan

STATUS 2026-12-11 (branch condition-pages-i18n): all 45 other languages translated and built, 46 pages each
(45 + hub), 2,070 pages, hreflang on every copy, sitemap lang block. build-lang.mjs now runs build-conditions.mjs
and needs SURFACING_APP (it stops before deleting anything without it). Strings: 37 reused per language (site,
feelings, sample, app catalog), 633 translated per language (translate-new-lang.mjs <site> <lang> conditions).
Search terms in titles: es/pt TEPT TDAH TOC TAG, de PTBS ADHS Zwangsstörung, fr TSPT TDAH TOC TAG, ja PTSD ADHD
強迫性障害. The app's condition search matches English names only, so translated pages say so.
ADHD, PMDD, ARFID have no app catalog entry in any language: the app shows them in English, so the pages do too.

STATUS 2026-12-11: all 45 English pages + hub (conditions/index.html) built on branch condition-pages, not merged,
not pushed. Linked from patients.html (only already-translated strings, so build-lang.mjs still publishes it in
every language), llms.txt and sitemap.xml (hub + 45, hand-written block above the lang block). No hreflang yet.
Copy per condition: scripts/conditions/<id>.json. The build checks example feelings, symptoms and answers against
the app's own lists and question options, and refuses dashes and "HIPAA compliant".
Repeated text: the most similar pair shares about 68% of body words (61% counting only sentences of 5+ words). The
rest is the same facts and the app's identical entry-form labels on every page.
Thin conditions (no questions of their own): acute_stress, dysthymia, ocd, scrupulosity, contamination_ocd,
harm_ocd, symmetry_ocd, relationship_ocd. Each has its own intro, example and FAQ, and says plainly that the
condition adds only prompts (and the Trigger row where it has one).
Next: translations (below), then merge and deploy.

What: one page per condition, /conditions/<slug>.html, for searches like "app to track PTSD triggers" or
"PTSD symptom journal". Only conditions/ptsd.html (English) exists. Nothing links to it, it is not in the
sitemap and it has no hreflang block yet. Branch condition-pages, not on main.

Build:
  SURFACING_APP=~/Projects/personal/surfacing node scripts/build-conditions.mjs [ptsd ...]
Needs Node 22.6+ (imports the app's .ts files directly; nvm's Node 24 works, the system Node 18 does not).

## Where each section comes from

| Section | Source |
|---|---|
| Condition name, group, search names | app src/types/index.ts (CONDITION_GROUPS, CONDITION_ALIASES) |
| Condition questions and options | app src/config/conditionFields.ts (builtInFieldsFor) |
| Trigger row, trigger suggestions | conditionFields.ts (TRIGGER_CONDITIONS, TRIGGER_SUGGESTIONS) |
| "Asked once" shared questions (FAQ) | conditionFields.ts (SHARED_FIELD_KEYS) |
| Entry form rows and starter chips | app src/screens/HomeScreen.tsx (labels checked, BASE_LOCATIONS / BASE_NUMBINGS / BASE_SKILLS read) |
| Writing prompts and their count | app src/data/prompts/pools/<id>.json |
| Report cards for the condition | rules in app src/charts/reportCharts.ts rField (types, 5-answer and 3-day minimums, "today" = one per day); titles checked against T('...') |
| Title, lede, example entry, condition FAQ | scripts/conditions/<id>.json (hand written, one per condition) |
| Privacy, report, FAQ text shared by all | scripts/build-conditions.mjs |
| Nav, footer, store badges | download.html, as the feelings pages do |

If the app renames a label the page names, the build stops (mustHave). It also refuses any en or em dash and
any "HIPAA compliant".

## Languages

- App words (labels, options, condition and group names, prompts, report card titles): already translated in the
  app catalogs, src/i18n/<lang>.json, keyed by the English. a() in the script becomes a catalog lookup; nothing
  new to translate. Spot check: "Flashback type" is in every language catalog.
- Page text shared by every condition (about 80 strings): i18n/conditions-chrome/<lang>.json, keyed by English,
  same as i18n/feelings-chrome. Add --strings to print the keys; fill with scripts/translate-new-lang.mjs (add a
  "conditions" kind; it already enforces no dashes, keeps {placeholders}, and keeps "HIPAA-aligned" from
  becoming "compliant").
- Per-condition copy (title, description, h1, lede, example description, trigger and location chips the example
  invents, condition FAQ): i18n/conditions/<lang>/<id>.json, same translator, about 12 strings a condition.
- A language publishes a condition page only when every string is there (the build-lang.mjs rule). Then
  build-lang.mjs adds the pages to `have`, writes hreflang on every language's copy, and adds them to the sitemap,
  the way it handles feelingPages. Nav and footer come from /<lang>/download.html.
- Search terms do not translate literally: the title and description per language should be checked against
  what people type there (for example TEPT in Spanish and Portuguese, PTBS in German). That is a review step
  for the top languages, not a machine step.

## How many pages

45 built-in conditions x 46 languages = 2,070 pages (45 English, built), plus a hub per language.
Strings to translate: about 80 shared + about 12 x 45 per-condition = about 620 per language, about 28,000 for the 45 other languages.

Thin pages: by my count of conditionFields.ts, these have no questions of their own (only "Were you alone or
with others?", sometimes the Trigger row or "Medication taken today?"): acute_stress, dysthymia, ocd,
scrupulosity, contamination_ocd, harm_ocd, symmetry_ocd, relationship_ocd. Their pages would be near copies of
each other, which search engines treat as thin. Options: one page per group for those (an "OCD tracker" page
covering the 6 OCD subtypes), or hold them until the app gives them questions. His call.

## Before shipping any of it

- Hub page /conditions/ (or a section on patients.html) that links every condition page, and links from
  patients.html and llms.txt. Orphan pages get crawled slowly.
- sitemap.xml entries (build-lang.mjs can write them).
- A PTSD sample report would make "What your clinician sees" concrete; today the live sample is GAD, panic and
  depression and the page says so.
- "46 languages" is true from app 1.6.21 (in store review since 12/07). The live 1.6.19 has about 30. Ship after
  1.6.21 is live, or word it differently.
