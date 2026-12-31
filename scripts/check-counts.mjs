#!/usr/bin/env node
// Fails when a page states a count that differs from the real one (scripts/counts.mjs: the MCP data, made from the app).
//   node scripts/check-counts.mjs
// What it reads:
//   - every English page (root, conditions/, feelings/, go/, compare, best/, legal), llms.txt and .well-known/ai-catalog.json,
//     as text: "859 feeling words", "544 body sensations", "60 languages", "47 conditions" and their spellings below
//   - every translated catalog (i18n/<lang>.json): a translation of an English sentence that states a count must carry
//     the same number (in any digit system), so a count fixed in English can't stay stale in another language
// Not read: translated feelings pages (they count their own language's words, by design), the sample report (invented data).
// Small numbers are not counts of these things: "40+ conditions" or another app's "17 conditions" are fine.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { counts, ROOT } from './counts.mjs';

const C = counts();
const RULES = [
  ['feeling words', C.words, /\b(\d{3,})(?:-word\b|\s+(?:curated\s+)?(?:feeling words|feelings|emotion words|words)\b)/gi, 300],
  ['body sensations', C.sensations, /\b(\d{3,})\s+(?:body\s+|physical\s+)?sensations\b/gi, 300],
  ['languages', C.languages, /\b(\d{2,})\s+languages\b/gi, 10],
  ['conditions', C.conditions, /\b(\d{2,})\s+(?:built-in\s+)?conditions\b/gi, 41],
];
const LANG = new Set(Object.keys(JSON.parse(readFileSync(join(ROOT, 'i18n/languages.json'), 'utf8'))).filter(l => l !== 'en'));
const SKIP = new Set(['.git', '.claude', 'node_modules', 'scripts', 'NOTES', 'i18n', 'review', ...LANG]);
// Inline tags read as a space; a cell, a block or a footnote mark ends the phrase, so a source number next to a
// "Languages" row label is not read as "17 Languages".
const text = h => h.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<sup\b[\s\S]*?<\/sup>/gi, ' | ')
  .replace(/<\/?(?:td|th|tr|li|p|div|h\d|br|section|table|ul|ol|header|footer|nav|button|option|title)\b[^>]*>/gi, ' | ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#160;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

const files = [];
const walk = d => { for (const e of readdirSync(d, { withFileTypes: true })) { if (SKIP.has(e.name)) continue; const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html') && e.name !== 'sample-report.html') files.push(p); } };
walk(ROOT);
for (const f of ['llms.txt', '.well-known/ai-catalog.json']) if (existsSync(join(ROOT, f))) files.push(join(ROOT, f));

const bad = [];
const scan = (where, s) => {
  for (const [what, want, re, min] of RULES) for (const m of s.matchAll(re)) {
    const n = Number(m[1]);
    if (n >= min && n !== want) bad.push(`${where}: "${m[0]}" (${what} is ${want})`);
  }
};
const ATTR = /\b(?:content|alt|aria-label|title|placeholder)="([^"]*)"/g; // meta descriptions, link previews, labels
for (const f of files) {
  const raw = readFileSync(f, 'utf8'), where = relative(ROOT, f);
  if (!f.endsWith('.html')) { scan(where, raw); continue; }
  scan(where, text(raw));
  for (const m of raw.matchAll(ATTR)) scan(`${where} (attribute)`, m[1].replace(/&amp;/g, '&'));
}

// Catalogs: English key states a count -> the translation must hold the same number
const digits = s => s.replace(/\p{Nd}/gu, c => { const cp = c.codePointAt(0); let z = cp; while (/\p{Nd}/u.test(String.fromCodePoint(z - 1)) && cp - z < 9) z--; return String(cp - z); });
let keysChecked = 0, orphans = 0;
for (const l of [...LANG].sort()) {
  const f = join(ROOT, `i18n/${l}.json`); if (!existsSync(f)) continue;
  const cat = JSON.parse(readFileSync(f, 'utf8'));
  for (const [k, v] of Object.entries(cat)) {
    // keys hold <1>-style placeholders, never real tags. A key whose English number is wrong is an old sentence no page
    // uses any more (a page stating it fails the English check above), so it is skipped.
    const plain = k.replace(/<\/?\d+\/?>/g, ' ');
    const found = RULES.flatMap(([, want, re, min]) => [...plain.matchAll(re)].map(m => [m[1], want]).filter(([n]) => Number(n) >= min));
    if (!found.length || !v) continue;
    if (found.some(([n, want]) => Number(n) !== want)) { orphans++; continue; }
    const nums = found.map(([n]) => n);
    keysChecked++;
    const have = digits(v);
    for (const n of nums) if (!new RegExp(`(^|\\D)${n}(\\D|$)`).test(have)) bad.push(`i18n/${l}.json: translation of "${k.slice(0, 60)}..." lacks ${n}`);
  }
}
if (bad.length) {
  console.error(`check-counts: ${bad.length} stale count(s). Real: ${C.words} words, ${C.sensations} sensations, ${C.languages} languages, ${C.conditions} conditions (MCP data from app ${C.appCommit}).`);
  console.error([...new Set(bad)].slice(0, 60).join('\n'));
  process.exit(1);
}
console.log(`check-counts: ${files.length} English files and ${keysChecked} translated count sentences match ${C.words} words, ${C.sensations} sensations, ${C.languages} languages, ${C.conditions} conditions` + (orphans ? ` (${orphans} unused old catalog keys with old counts skipped)` : ''));
