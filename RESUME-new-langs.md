# RESUME: new languages bn, ar, ur, fa (branch new-langs-1, 2026-12-05)

Operator: finish bn ar ur fa only, no other language, no build or emulator until he says.

## Done (committed here)
- RTL code: src/i18n/direction.ts (layout follows the app language, one reload on a direction change, never for
  existing left-to-right users), flipped back/forward icons, report `dir="rtl"`, picker shows RTL languages.
- bn: catalog complete, shipped in the picker, declared (app.json locales, locales/bn.json, values-b+bn).
- ar: catalog complete (5,916 lines), NOT shipped yet.
- Crisis lines BD, PK, IR (findahelpline.com, 12/05). Arabic countries: none listed there, fallback only.
- en.json password-line fix (also on lang-batch1 7ac764e).
- Report RTL checked in Chrome + Firefox headless (Arabic, Bengali): unlocks, mirrors, charts stay left to right.

## In progress when written
- ur, fa: pipeline running (scripts/i18n/run-lang.sh, then translate --prompts, then fill-from). Then plurals for ar, ur.
  Check: `python3 -c "import json;e=json.load(open('src/i18n/en.json'));c=json.load(open('src/i18n/ur.json'));print(len([k for k in e if k not in c and 'feel'+chr(4)+k not in c]))"`
  Resume a language (each step skips what is done):
    bash scripts/i18n/run-lang.sh ur && node scripts/i18n/translate.mjs --lang ur --prompts && APP=$PWD node scripts/i18n/fill-from.mjs ur hi
    (same for fa), then: node scripts/i18n/plurals.mjs --langs ar,ur
  Set crisis hotline names back to English in each new catalog (they display verbatim).

## Next
1. Commit ur, fa catalogs. Mark ar ur fa `shipped: true` in src/i18n/i18n.ts, then `node scripts/i18n/locales.mjs`,
   `node scripts/i18n/check.mjs --write` (catalogs.ts), audit `node scripts/i18n/audit.mjs`, tests scripts/test-*.mjs.
2. Website (worktree ~/Projects/personal/.worktrees/surfacing-website/new-langs-1, branch site-new-langs-1): RTL CSS,
   dir="rtl" in build-lang/build-feelings, languages.json, bn feelings words are committed or staged there. Translate with
   `APP=~/Projects/personal/.worktrees/surfacing/new-langs-1 node scripts/translate-new-lang.mjs . <lang> page|chrome|sample`,
   feelings words from the app catalog against the site's CURRENT word list (never run export-feelings-words.mjs against this
   branch: the 28 lack the new relief words and would lose their pages), then build-sample.mjs <lang> with
   SURFACING_APP=<this worktree>, build-lang.mjs, crawl.
3. Merge lang-batch1 into new-langs-1 at the end (symptom translations).
4. Not done: RTL never seen on a phone (no emulator allowed), Safari/WebKit report check (missing libavif on this PC).
