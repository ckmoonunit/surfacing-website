#!/usr/bin/env node
// Run before every push to main (a push goes live): exits 1 on the first failed check.
//   node scripts/check-site.mjs
//   check-heads.mjs   icon, apple-touch-icon and link preview tags on every page
//   check-counts.mjs  feeling words, sensations, languages and conditions stated anywhere match the real counts
//   check-best.mjs    the best/ pages: one per condition, disclosure, sitemap, English only
// build-lang.mjs runs this at its end.
await import('./check-heads.mjs');
await import('./check-counts.mjs');
await import('./check-best.mjs');
