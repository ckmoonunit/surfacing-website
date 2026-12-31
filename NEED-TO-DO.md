# Surfacing website: need to do

## Best apps pages (best/, /<lang>/best/): reviewer items not done yet (12/31 review, 05-AESTHETIC-MARKETING)
Done on 12/31: the CTA box padding, full condition names in title/description/subtitle, Source Serif 4 self-hosted,
footer line linked to the privacy policy, all 53 languages. Still open, in the reviewers' order:
1. Surfacing's Good list: swap "N questions made for X" for 1 or 2 real questions from the app config, sourced to the
   condition page. On ocd, rethink Ocetra's "Best for logging ERP exposures" (Surfacing logs exposures too).
2. Even the styling: one button style for every app, drop the teal shadow and border on Surfacing's card (keep the band
   and OURS), unnumbered jump chips, neutral Data coloring with a status dot for every app.
3. A one-line hero pick under the byline with inline store links ("Our pick for a private log: Surfacing, free with no
   account and no data collected"), every claim already sourced.
4. Mobile table: Data as the second column, or stacked row cards under 600px; wrap the chip row; bleed the screenshot
   strip on both sides.
5. Screenshots flatter and smaller (about 200px wide on desktop, capped near 360px tall on mobile), a caption on
   Surfacing's pair, one caption line on mobile.
6. "How we picked": a real method paragraph (what was checked, the dates, that Surfacing is ours and ranked first for
   private tracking while others win on therapy and programs), or fold it into Notes. A visible "See a sample report"
   link on Surfacing's card.
7. Hub rework: a pitch plus CTA band, a category jump row, featured guides (OCD, ADHD, PTSD, depression), competitor
   icons on each card; align table and chips to the 840px card width with a 5-column table.
8. Smaller: same casing in card and table ("Data Not Collected" vs "Not collected"); explain Patterns' "nothing syncs"
   against its "Linked to you" label; mobile kicker wrap; Sources toggles too faint; refresh the Updated date monthly
   so "2027" does not age.
Any wording change above means new keys: run `node scripts/build-best.mjs --strings`, translate the new keys into
i18n/best/<lang>.json, then `node scripts/build-lang.mjs`.

## Web demo (demo/)
- Deployed from surfacing web-demo cdc2071 (demo/DEPLOYED-FROM.txt). Redeploy: build in the app repo
  (scripts/web-demo/build.sh in a clean worktree at the commit), then `bash scripts/deploy-demo.sh <worktree> <commit>`.
- The demo pages are noindex by design, so they are linked from the nav and footer but not listed in sitemap.xml.
- Owner question 12/31: the demo dashboard's "Current cycle: estimated" label (what it means with 4 cycles logged).

## Languages
- sw, sr, bg, lt, lv, et have only the sample report (no nav pages), so they have no best/ pages either.
- privacy.html and terms.html stay English (house rule) and have no site footer.
