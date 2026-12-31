#!/usr/bin/env node
// Translated pages: /<lang>/<page> from the English page plus i18n/<lang>.json (English segment -> translation).
//   node scripts/build-lang.mjs --extract index.html   prints the page's segments as JSON (what a translator fills in)
//   node scripts/build-lang.mjs                        writes every page a language fully covers, the hreflang tags on both
//                                                      sides, js/languages.js (what the globe lists) and the sitemap block
// A NEW page is published in a language only when EVERY segment is translated. A page that is already published in a
// language is never dropped (operator's rule, 12/29): a segment its catalog lacks, such as a sentence just added or
// reworded in English, shows in English inside that page until the translation lands, and the build lists those segments.
// The build stops before deleting anything if a page on disk would not be written again (--allow-drop overrides).
// English pages stay hand-written; only their <!-- lang --> block is generated. Never edit /<lang>/ by hand. Zero dependencies.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { feelingPages, feelingLangs, writeFeelings } from './build-feelings.mjs';
import { localizeBadges } from './badges.mjs'; // each language's official App Store and Google Play badge files
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SITE = 'https://surfacingapp.com';
const RTL = new Set(['ar', 'ur', 'fa', 'he', 'prs', 'ps']); // right-to-left pages get dir="rtl" (12/05)
const LANGS = JSON.parse(readFileSync(join(ROOT, 'i18n/languages.json'), 'utf8')); // code -> own name
// Legal text stays English (house rule); the sample report has its own generator; the feelings pages
// come from build-feelings.mjs, which this script runs: their words from i18n/feelings/, their text from i18n/feelings-chrome/.
// The condition pages come from build-conditions.mjs, which this script runs too: app words from the app catalog, their
// text from i18n/conditions-chrome/ and i18n/conditions/<lang>/.
const PAGES = ['index.html', 'patients.html', 'clinicians.html', 'research.html', 'reporting.html', 'ai-analytics.html', 'download.html', 'mcp.html'];
// Built by scripts/build-sample.mjs, one finished file per language: listed and linked here, never rewritten or deleted.
const SAMPLE = 'sample-report.html';
// Pages held in English for now.
const HOLD = new Set([]);
const INLINE = new Set(['a', 'span', 'strong', 'em', 'b', 'i', 'u', 'br', 'code', 'sup', 'sub', 'small', 'kbd', 'abbr']);
const ATTRS = /\b(alt|aria-label|placeholder|title)="([^"]*\p{L}{2}[^"]*)"/gu;
const META = /<meta (?:name|property)="(?:description|og:title|og:description|twitter:title|twitter:description)" content="([^"]*)"/g;
const ws = s => s.replace(/\s+/g, ' ').trim();
const words = s => /\p{L}{2,}/u.test(s.replace(/<[^>]*>/g, '').replace(/&[a-z#0-9]+;/gi, ''));

/** Walks the page; calls tr(segment) for each piece of visible text and puts back what it returns. */
function mapPage(html, tr) {
  const tok = html.split(/(<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>|<svg\b[\s\S]*?<\/svg>|<[^>]+>)/);
  const out = []; let run = [];
  const flush = () => {
    if (!run.length) return;
    const raw = run.join(''); run = [];
    // inline tags become <1>, </1>, <2/>: the translator sees order, never attributes
    const tags = [], stack = []; let n = 0;
    const key = ws(raw.replace(/<[^>]+>|<svg\b[\s\S]*?<\/svg>/g, t => {
      if (/^<svg|^<br|\/>$/.test(t)) { const id = ++n; tags.push([`<${id}/>`, t]); return `<${id}/>`; }
      if (t.startsWith('</')) { const id = stack.pop(); if (!id) { const k = ++n; tags.push([`<${k}/>`, t]); return `<${k}/>`; } tags.push([`</${id}>`, t]); return `</${id}>`; }
      const id = ++n; stack.push(id); tags.push([`<${id}>`, t]); return `<${id}>`;
    }));
    if (!words(key)) { out.push(raw); return; }
    const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
    let v = tr(key);
    for (const [p, t] of tags) v = v.replace(p, () => t);
    out.push(lead + v + trail);
  };
  for (const t of tok) {
    if (!t) continue;
    const m = t.match(/^<\/?([a-z0-9]+)/i);
    if (t.startsWith('<') && !(m && (INLINE.has(m[1].toLowerCase()) || (/^<svg/.test(t) && run.length)))) { flush(); out.push(t); }
    else run.push(t);
  }
  flush();
  return out.join('').replace(ATTRS, (s, a, v) => `${a}="${tr(v)}"`).replace(META, (s, v) => s.replace(`content="${v}"`, () => `content="${tr(v)}"`));
}
const strip = h => h.replace(/<!-- lang -->[\s\S]*?<!-- \/lang -->\n?/g, '');
const segments = page => { const s = new Set(); mapPage(strip(readFileSync(join(ROOT, page), 'utf8')), k => (s.add(k), k)); return [...s]; };

const ex = process.argv.indexOf('--extract');
if (ex > 0) { writeFileSync(1, JSON.stringify(Object.fromEntries(segments(process.argv[ex + 1]).map(k => [k, ''])), null, 1) + '\n'); process.exit(0); }

// The condition pages read the app (SURFACING_APP); without it this script stops before it deletes anything.
if (!process.env.SURFACING_APP) { console.error('Set SURFACING_APP to the app repo (the condition pages read it).'); process.exit(2); }
const { conditionPages, conditionLangs, writeConditions } = await import('./build-conditions.mjs');
// The best/ pages (scripts/build-best.mjs): text from i18n/best/<lang>.json, nav and footer from /<lang>/download.html
const { bestPages, bestLangs, writeBest } = await import('./build-best.mjs');
// The app identity JSON-LD (scripts/identity.mjs) goes into the English pages first, so every language copies the same one.
(await import('./identity.mjs')).writeIdentity();
const url = (l, p) => `${SITE}/${l === 'en' ? '' : l + '/'}${p.replace(/(^|\/)index\.html$/, '$1')}`;
const cats = Object.fromEntries(Object.keys(LANGS).filter(l => l !== 'en').map(l => [l, existsSync(join(ROOT, `i18n/${l}.json`)) ? JSON.parse(readFileSync(join(ROOT, `i18n/${l}.json`), 'utf8')) : {}]));
const tagsOf = s => (s.match(/<\/?\d+\/?>/g) || []).sort().join('');
const have = {}; // page -> languages
const fallback = []; // [lang, page, missing segments]: published pages that show some English
for (const p of PAGES) {
  const segs = segments(p); have[p] = ['en']; if (HOLD.has(p)) continue;
  for (const [l, c] of Object.entries(cats)) {
    const miss = segs.filter(k => !c[k]), bad = segs.filter(k => c[k] && tagsOf(c[k]) !== tagsOf(k));
    if (bad.length) { console.error(`${l} ${p}: ${bad.length} segment(s) lost a tag, e.g. ${bad[0].slice(0, 80)}`); process.exit(1); }
    if (!miss.length) have[p].push(l);
    else if (existsSync(join(ROOT, l, p))) { have[p].push(l); fallback.push([l, p, miss]); }
    else if (miss.length < segs.length) console.log(`${l} ${p}: ${miss.length} of ${segs.length} segments missing, not published (new page)`);
  }
}
// Pages kept with English segments: one line per page, then the English text a translator still owes, once each.
if (fallback.length) {
  for (const [l, p, miss] of fallback) console.log(`${l} ${p}: ${miss.length} segment(s) still English (kept published)`);
  const owed = [...new Set(fallback.flatMap(([, , miss]) => miss))];
  console.log(`untranslated segments (${owed.length}), English shown until translated:\n` + owed.map(k => `  ${JSON.stringify(k)}`).join('\n'));
}
have[SAMPLE] = ['en', ...Object.keys(cats).filter(l => existsSync(join(ROOT, l, SAMPLE)))];
// feelings pages borrow the nav and footer of /<lang>/download.html, so that page must be there too
const feelLangs = feelingLangs(Object.keys(cats)).filter(l => have['download.html'].includes(l));
for (const p of feelingPages) have[p] = ['en', ...feelLangs];
// condition pages also borrow /<lang>/download.html's nav and footer
const condHave = conditionLangs(Object.keys(cats).filter(l => have['download.html'].includes(l)));
for (const p of conditionPages) have[p] = ['en', ...condHave[p]];
const bestHave = bestLangs(Object.keys(cats).filter(l => have['download.html'].includes(l)));
for (const p of bestPages) have[p] = ['en', ...bestHave];
const ALL = [...PAGES, ...feelingPages, ...conditionPages, ...bestPages];
// hreflang wants ISO 639-1 where one exists: Dari is Persian as written in Afghanistan (12/23)
const HREFLANG = { prs: 'fa-AF' };
const block = p => `<!-- lang -->\n${have[p].map(l => `<link rel="alternate" hreflang="${HREFLANG[l] || l}" href="${url(l, p)}">`).join('\n')}\n<link rel="alternate" hreflang="x-default" href="${url('en', p)}">\n<!-- /lang -->\n`;
const withBlock = (h, p) => (have[p].length > 1 ? h.replace(/(<link rel="canonical"[^>]*>\n)/, (m) => m + block(p)) : h);
// Never drop a page: every file under /<lang>/ must be one this run writes again, or nothing is deleted.
const willWrite = new Set(ALL.flatMap(p => have[p].slice(1).map(l => `${l}/${p}`)));
const onDisk = d => existsSync(join(ROOT, d)) ? readdirSync(join(ROOT, d), { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => join(e.parentPath ?? e.path, e.name).slice(ROOT.length + 1)) : [];
const dropped = Object.keys(cats).flatMap(l => onDisk(l)).filter(f => !f.endsWith('/' + SAMPLE) && !willWrite.has(f));
if (dropped.length && !process.argv.includes('--allow-drop')) { console.error(`Stopped before deleting anything: ${dropped.length} published page(s) would be dropped, e.g. ${dropped.slice(0, 8).join(', ')}. Fix the cause, or pass --allow-drop if that is really wanted.`); process.exit(1); }
for (const l of Object.keys(cats)) for (const f of existsSync(join(ROOT, l)) ? readdirSync(join(ROOT, l)) : []) if (f !== SAMPLE) rmSync(join(ROOT, l, f), { recursive: true, force: true });
for (const p of PAGES) {
  const en = strip(readFileSync(join(ROOT, p), 'utf8'));
  const next = withBlock(en, p); if (next !== readFileSync(join(ROOT, p), 'utf8')) writeFileSync(join(ROOT, p), next);
  for (const l of have[p].slice(1)) {
    let h = mapPage(en, k => cats[l][k] || k); // a missing segment stays English (pages already published only)
    h = h.replace('<html lang="en">', `<html lang="${l}"${RTL.has(l) ? ' dir="rtl"' : ''}>`).replace(/(<link rel="canonical" href=")[^"]*/, (m, a) => a + url(l, p)).replace(/(<meta property="og:url" content=")[^"]*/, (m, a) => a + url(l, p));
    // /es/ pages: files come from the root, links go to the same language when that page exists in it
    h = h.replace(/\b(href|src)="(?!https?:|\/|#|mailto:|data:)([^"]+)"/g, (m, a, v) => { const f = v.split(/[#?]/)[0].replace(/(^|\/)$/, '$1index.html'); return `${a}="/${have[f]?.includes(l) ? l + '/' : ''}${v}"`; })
      .replace(/href="\/(#[^"]*)?"/g, (m, a = '') => (have['index.html'].includes(l) ? `href="/${l}/${a}"` : m)).replace(/\b(srcset)="(?!https?:|\/)([^"]+)"/g, (m, a, v) => `${a}="${v.replace(/(^|,\s*)(?=[a-z])/g, '$1/')}"`);
    h = localizeBadges(h, l); // the feelings and condition pages copy these badges from /<lang>/download.html
    const f = join(ROOT, l, p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, withBlock(h, p));
  }
}
writeFeelings(feelLangs);
writeConditions(condHave);
writeBest(bestHave); // after the condition pages, so its links find /<lang>/conditions/
writeFileSync(join(ROOT, 'js/languages.js'), `// Written by scripts/build-lang.mjs: the languages each page exists in (the globe in js/main.js lists these).\nwindow.SURFACING_LANGS = ${JSON.stringify({ names: LANGS, pages: have })};\n`);
let sm = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8').replace(/\s*<!-- lang -->[\s\S]*?<!-- \/lang -->/g, '');
const extra = ALL.flatMap(p => have[p].slice(1).map(l => `  <url>\n    <loc>${url(l, p)}</loc>\n  </url>`));
if (extra.length) sm = sm.replace('</urlset>', `  <!-- lang -->\n${extra.join('\n')}\n  <!-- /lang -->\n</urlset>`);
writeFileSync(join(ROOT, 'sitemap.xml'), sm);
console.log(`conditions/: ${conditionPages.map(p => have[p].length - 1).join(' ').replace(/^(\d+)( \1)*$/, (m, n) => `${n} languages on every page`)}`);
console.log(`best/: ${bestHave.length} languages on every page`);
console.log(Object.entries(have).filter(([p]) => !p.startsWith('feelings/') && !p.startsWith('conditions/') && !p.startsWith('best/')).map(([p, l]) => `${p}: ${l.join(' ')}`).join('\n'));
// The AI catalog for MCP directories, then the site checks: icon and preview tags on every page, and every stated count
await import('./build-ai-catalog.mjs');
await import('./check-site.mjs');
