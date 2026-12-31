#!/usr/bin/env node
// best/<slug>.html: "Best <condition> apps" for every condition in the app, plus best/index.html linking them all.
// Short, scannable pages for the search "best <condition> app" / "<condition> tracker app". compare.html is the long
// version with every row; these pages are the quick picks.
//   SURFACING_APP=~/Projects/personal/surfacing node scripts/build-best.mjs
// Needs Node 22.6+ (it imports the app's TypeScript directly, as build-compare.mjs does).
//
// English only for now (operator's call 12/31: translate once the look is approved). Like compare.html these pages are
// not in js/languages.js and carry no hreflang alternates. Hook for later: this file exports bestPages (every path it
// writes) and render(lang) (path -> html). Every sentence of page text goes through t(), keyed by its English, the way
// build-conditions.mjs does it; to translate, give t() a catalog (i18n/best-chrome/<lang>.json), then let build-lang.mjs
// import bestPages and render like it imports conditionPages.
//
// Where each part comes from:
//   Surfacing's questions per condition: the app (CONDITION_GROUPS, builtInFieldsFor, TRIGGER_CONDITIONS), at build time.
//   Surfacing's other facts: its store listings and its own pages, the same lines compare.html uses.
//   Every fact about another app: scripts/compare-data/competitors.json (sourced and dated per value). "named" picks the
//     apps per condition. A condition with fewer than two live named apps is filled from the general trackers.
//   "Best for": BEST_FOR below, two to five words per app, each one a restatement of that app's own sourced "type"
//     (what it is), and cited to the same sources. Never a rating, user count or price that is not in the JSON.
//   How to choose: scripts/best-data/choose.json, hand-written advice with no facts about other apps.
// Byline: every page says under the H1 that the Surfacing team wrote it (operator 12/31: no separate disclosure strip).
// Never edit best/*.html by hand.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP as APP_LD, APP_ID, ORG, ORG_ID, SITE, APP_STORE, PLAY_STORE, SHOTS as STORE_SHOTS } from './identity.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const DATA = JSON.parse(readFileSync(join(HERE, 'compare-data/competitors.json'), 'utf8'));
const CHOOSE = JSON.parse(readFileSync(join(HERE, 'best-data/choose.json'), 'utf8'));
// Store facts for the table at the top and each app's listing screenshots: scripts/fetch-best-store.py writes it
const TABLE = JSON.parse(readFileSync(join(HERE, 'best-data/table.json'), 'utf8'));
const CHECKED = DATA.checked;
const APP = resolve(process.env.SURFACING_APP || '');
if (!process.env.SURFACING_APP || !existsSync(join(APP, 'src/config/conditionFields.ts'))) { console.error('Set SURFACING_APP to the app repo.'); process.exit(2); }
const app = p => import(pathToFileURL(join(APP, p)).href);
const { CONDITION_GROUPS } = await app('src/types/index.ts');
const { builtInFieldsFor, TRIGGER_CONDITIONS } = await app('src/config/conditionFields.ts');
const VERSION = JSON.parse(readFileSync(join(APP, 'app.json'), 'utf8')).expo.version;
// The year in the H1: the build date's year, rolled forward in December so a year-end build does not ship last year.
// BEST_YEAR=2027 overrides.
const NOW = new Date();
const YEAR = Number(process.env.BEST_YEAR) || NOW.getFullYear() + (NOW.getMonth() === 11 ? 1 : 0);
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']'); // barred house-wide
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ── Text: English now; the translation hook (see the top) ────────────────────
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
let LANG = 'en';
const t = (s, v = {}) => fill(s, v);
const h = (s, v) => esc(t(s, v));

// ── Conditions ───────────────────────────────────────────────────────────────
const conds = CONDITION_GROUPS.flatMap(g => g.subtypes.map(s => ({ ...s, group: g.name })));
const copy = Object.fromEntries(readdirSync(join(HERE, 'conditions')).filter(f => f.endsWith('.json')).map(f => { const j = JSON.parse(readFileSync(join(HERE, 'conditions', f), 'utf8')); return [j.id, j]; }));
for (const c of conds) {
  if (!copy[c.id]) throw new Error(`${c.id}: no scripts/conditions/${c.id}.json (its slug names the page)`);
  const rows = CHOOSE[c.id];
  if (!Array.isArray(rows) || rows.length < 3 || rows.length > 5) throw new Error(`${c.id}: best-data/choose.json needs 3 to 5 rows`);
}
for (const id of Object.keys(CHOOSE)) if (id !== '_about' && !conds.some(c => c.id === id)) throw new Error(`choose.json has ${id}, not a condition in the app`);
// The name in "Best <name> Apps": the condition page's short name, title-cased, unless a search term reads better.
const NAME = {
  ied: 'Anger and IED', panic_attack: 'Panic Attack', gambling: 'Gambling Recovery', substance_use: 'Substance Use Recovery', tourette: 'Tic and Tourette', schizophrenia: 'Schizophrenia', specific_phobia: 'Phobia',
  relationship_ocd: 'Relationship OCD', mdd: 'Depression', trich: 'Trichotillomania', excoriation: 'Skin Picking',
  // Surfacing tracks the mental health side of diabetes, and only mood apps are compared: the name says so
  type1_diabetes: 'Type 1 Diabetes Mood and Distress', type2_diabetes: 'Type 2 Diabetes Mood and Distress',
};
const titleCase = s => s.split(' ').map(w => (/^[A-Z0-9]{2,}$/.test(w) ? w : w[0].toUpperCase() + w.slice(1))).join(' ');
const nameOf = c => NAME[c.id] || titleCase(copy[c.id].short);
const slugOf = c => copy[c.id].slug;

// ── Other apps ───────────────────────────────────────────────────────────────
const BYKEY = Object.fromEntries(DATA.apps.map(a => [a.key, a]));
const GENERAL = ['bearable', 'daylio', 'how-we-feel', 'emoods']; // the general trackers compare.html's overview uses
// What each app is best for: from its own sourced "type" (cited with type.src). Fair, short, no ratings.
const BEST_FOR = {
  bearable: 'Customizing what you track', daylio: 'A quick mood and activity diary', emoods: 'Daily mood charting',
  'how-we-feel': 'Naming your emotions', addictionstopper: 'Cravings and a days-clean count', 'adhd-tracker': 'ADHD skills and a focus timer',
  'anandly-anxiety-tracker': 'CBT and exposure tools', 'anxiety-tracker': 'Breathing and grounding tools', balm: 'CBT thought records',
  'behavior-tracker-abc': 'Parents logging a child', 'clarity-cbt': 'CBT journaling and courses', evive: 'Lessons and a peer community',
  'exclaim-recovery': 'An urge journal with peers', flare: 'A pain timeline for appointments', gamblingless: 'A structured research-based program',
  gentleskin: 'Urge tools and therapy reports', 'ground-me': 'Grounding tools and a weekly self-check', 'hair-pulling-tracker': 'Habit Reversal Training tools',
  'manage-my-pain': 'Pain reports and education programs', 'migraine-insight': 'Automatic pattern finding', 'mindshift-cbt': 'A CBT program for anxiety',
  moodfit: 'Mood tools and PHQ-9, GAD-7 checks', moodflow: 'A mood diary with habits', mypmdd: 'DRSP-based PMDD tracking',
  nello: 'Parents, with an AAC board', neurotrace: 'A simple daily ADHD log', nocd: 'Live ERP therapy',
  'nourish-arfid-support': 'Safe foods and an exposure log', 'nourish-eating-disorder-help': 'DBT diary cards', nourishly: 'Meal plans and coping skills',
  'ocd-app': 'CBT exercises and training games', 'ocd-tracker': 'Offline ERP and CBT exercises', ocetra: 'Logging ERP exposures',
  paniclog: 'Panic records with CBT', patterns: 'Guided ERP and compulsion delay', pitaya: 'A food checklist for selective eaters',
  'pmdd-tracker': 'Custom cycle and symptom tracking', 'ptsd-tracker': 'Guided plans and a PCL-5 self-test', 'pursuecare-reset': 'Prescribed CBT with a care team',
  rootd: 'Help in the middle of a panic attack', skinaware: 'A habit reversal course', 'sleep-diary-cbt4you': 'A CBT-I sleep diary',
  sobrietybuddy: 'Sobriety streaks', solace: 'Guided grief programs', 'spectrum-unlocked-meltdown-tracker': 'A free browser meltdown log',
  steady: 'Habit reversal for nail biting', ticflow: 'Quick daily tic check-ins', 'tic-journal': 'Tic pattern reports',
  tictracker: 'Kids, with calming exercises', 'trace-health': 'Preset forms for many conditions', 'trich-and-pick': 'In-the-moment urge tools',
  trichstop: 'Therapist-led CBT and ACT', vindra: 'Parents sharing with caregivers', 'migraine-buddy': 'Weather and doctor reports',
  'cbt-i-coach': 'CBT-I alongside a provider', 'recovery-record': 'Working with a treatment team', 'ptsd-coach': 'PTSD coping tools and education',
  'frida-neuro': 'Care that starts with your clinician',
};
for (const a of DATA.apps.filter(x => x.available)) if (!BEST_FOR[a.key]) throw new Error(`BEST_FOR has no line for ${a.key}`);
for (const k of Object.keys(BEST_FOR)) if (!BYKEY[k]?.available) throw new Error(`BEST_FOR lists ${k}, not a live app in competitors.json`);
for (const k of GENERAL) if (!BYKEY[k]?.available) throw new Error(`general tracker ${k} is not live`);
for (const [id, keys] of Object.entries(DATA.named)) {
  if (!conds.some(c => c.id === id)) throw new Error(`competitors.json names apps for ${id}, which is not a condition in the app`);
  for (const k of keys) if (!BYKEY[k]?.conditions?.[id]) throw new Error(`${k} is named for ${id} but has no entry for it`);
}
/** The apps a condition page shows: the named ones still in the stores, filled to two from the general trackers
 *  (all four when none is named). Returns { shown: [{ app, general }], gone: [app] }. */
const appsFor = id => {
  const named = DATA.named[id] || [];
  const shown = named.filter(k => BYKEY[k].available).map(k => ({ app: BYKEY[k], general: false }));
  const want = shown.length ? 2 : GENERAL.length;
  for (const k of GENERAL) if (shown.length < want && !shown.some(x => x.app.key === k)) shown.push({ app: BYKEY[k], general: true });
  return { shown: shown.slice(0, 5), gone: named.filter(k => !BYKEY[k].available).map(k => BYKEY[k]) };
};

// The App Store label in a few words, read with exact tests on the stated value; the full value prints under it.
const appleShort = v => /^No App Store listing/.test(v) ? 'No App Store listing'
  : /^Data Not Collected\./.test(v) ? 'Data Not Collected'
  : /Data Used to Track You:/.test(v) ? 'Some data used to track you'
  : /Data Linked to You:/.test(v) ? 'Some data linked to you'
  : /^Data Not Linked to You/.test(v) ? 'Data not linked to you'
  : 'Not confirmed';

// ── Sources: numbered per page, in the order they first appear ───────────────
const SKEY = {
  's-as': ['Surfacing on the App Store (privacy label, price)', APP_STORE],
  's-play': ['Surfacing on Google Play, Data safety', 'https://play.google.com/store/apps/datasafety?id=com.surfacing.app&hl=en_US'],
  's-hipaa': ['Surfacing: privacy and data handling', `${SITE}/hipaa.html`],
  's-report': ['Surfacing: the clinician report', `${SITE}/reporting.html`],
};
const labelFor = (url, name) => {
  const k = Object.values(SKEY).find(([, u]) => u === url); if (k) return k[0];
  const u = new URL(url);
  if (u.hostname === 'apps.apple.com') return `${name} on the App Store`;
  if (u.hostname === 'itunes.apple.com') return `App Store ${u.pathname.includes('lookup') ? 'lookup' : 'search'} (${name})`;
  if (u.hostname === 'play.google.com' && u.pathname.includes('datasafety')) return `${name} on Google Play, Data safety`;
  if (u.hostname === 'play.google.com') return `${name} on Google Play`;
  return `${name}: ${u.hostname.replace(/^www\./, '')}${u.pathname.length > 1 ? decodeURIComponent(u.pathname).replace(/\/$/, '') : ''}`;
};
let SRC, NUM;
const resetSources = () => { SRC = []; NUM = {}; };
/** The number of a source, given on first use. ref: a Surfacing key or a URL; label overrides; date: when it was checked. */
const num = (ref, name = 'Surfacing', date = CHECKED, label) => {
  const url = SKEY[ref] ? SKEY[ref][1] : ref;
  if (!/^https?:\/\/\S+$/.test(url)) throw new Error(`not a source: ${ref}`);
  if (!NUM[url]) { SRC.push({ url, label: label || labelFor(url, name), dates: new Set() }); NUM[url] = SRC.length; }
  SRC[NUM[url] - 1].dates.add(date);
  return NUM[url];
};
const sup = (refs, name, date) => refs.length ? ` <sup class="bp-src">${[...new Set(refs.map(r => num(r, name, date)))].sort((x, y) => x - y).map(n => `<a href="#src-${n}">${n}</a>`).join(' ')}</sup>` : '';
const NC = 'Not confirmed';
const text = s => esc(s).replace(new RegExp(NC, 'g'), `<span class="bp-nc">${NC}</span>`);
/** A sourced value from competitors.json: its text plus its source numbers, dated by its own check date. */
const fact = (v, name) => `${text(v.v)}${sup(v.src || [], name, v.checked || CHECKED)}`;

// ── What the page says about each app: scripts/best-data/voice.json, written once per app ──
const VOICE = JSON.parse(readFileSync(join(HERE, 'best-data/voice.json'), 'utf8'));
for (const a of DATA.apps.filter(x => x.available)) {
  const v = VOICE[a.key];
  if (!v) throw new Error(`voice.json has no entry for ${a.key}`);
  if (typeof v.verdict !== 'string' || !(v.good?.length >= 2 && v.good.length <= 3) || !(v.watch?.length >= 1 && v.watch.length <= 2) || !v.price || !v.platforms) throw new Error(`voice.json ${a.key}: needs verdict, 2 or 3 good, 1 or 2 watch, price, platforms`);
}
const accountShort = v => /^No\b/.test(v) ? 'No' : /^Yes\b/.test(v) ? 'Yes' : 'Not confirmed';
const dataShort = v => ({ 'Data Not Collected': 'Data Not Collected', 'Some data used to track you': 'Some, used to track you', 'Some data linked to you': 'Some, linked to you',
  'Data not linked to you': 'Some, not linked to you', 'No App Store listing': 'No App Store listing', 'Not confirmed': 'Not confirmed' })[appleShort(v)];
const shortName = a => VOICE[a.key].short || (a.name.match(/\(([^)]+)\)$/)?.[1]) || a.name.replace(/:.*$/, '').replace(/ - .*$/, '');
/** Store and website links, from the app's own source URLs in competitors.json. */
const srcUrls = a => [...new Set(Object.values(a).flatMap(v => v && typeof v === 'object' ? [...(v.src || []), ...Object.values(v).flatMap(x => x?.src || [])] : []))];
const linksFor = a => {
  const urls = srcUrls(a);
  const apple = urls.map(u => u.match(/^https:\/\/apps\.apple\.com\/.*?(id\d+)/)).find(Boolean);
  const play = urls.map(u => u.match(/^https:\/\/play\.google\.com\/store\/apps\/(?:details|datasafety)\?id=([\w.]+)/)).find(Boolean);
  const OTHER = /apple\.com|google\.com|wikipedia|healthify|ncbi|ftc\.gov|substack|reddit|youtube/;
  const site = urls.find(u => !OTHER.test(new URL(u).hostname));
  return { apple: apple && `https://apps.apple.com/us/app/${apple[1]}`, play: play && `https://play.google.com/store/apps/details?id=${play[1]}`, site: site && `${new URL(site).origin}/` };
};
// A monogram tile for each other app: a muted color from the app's key, its initial. The fallback when the app has
// no icon on disk.
const hue = k => [...k].reduce((x, ch) => (x * 31 + ch.charCodeAt(0)) % 360, 7);
// Each other app's own App Store icon (operator approved 12/31), 128px WebP at best/img/icons/<key>.webp, fetched
// from Apple's iTunes Lookup API by the App Store id in competitors.json. No file = the monogram tile.
const TILE_IMG = Object.fromEntries(DATA.apps.filter(a => existsSync(join(ROOT, 'best/img/icons', `${a.key}.webp`))).map(a => [a.key, `img/icons/${a.key}.webp`]));
const tile = (a, size = '') => TILE_IMG[a.key]
  ? `<img class="bp-tile${size} bp-icon" src="${esc(TILE_IMG[a.key])}" width="64" height="64" alt="" loading="lazy" decoding="async">`
  : `<span class="bp-tile${size}" style="--h:${hue(a.key)}" aria-hidden="true">${esc(shortName(a).replace(/^The /, '')[0])}</span>`;
const usTile = (size = '') => `<img class="bp-tile${size} bp-icon" src="../assets/icon-180.png?v=4" width="180" height="180" alt="">`;
const ext = ' target="_blank" rel="noopener"';
const BYLINE = () => `<p class="bp-by"><img src="../assets/icon-180.png?v=4" width="180" height="180" alt=""><span><strong>${h('By the Surfacing team')}</strong> · ${h('Updated {d}', { d: MONTH(NOW.toISOString().slice(0, 10)) })} · ${h('Prices checked {d}', { d: MONTH(CHECKED) })}</span></p>`;
const lists = (good, watch) => `<div class="bp-gw">
        <div><h4>${h('Good')}</h4><ul class="bp-good">${good.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div><h4>${h('Watch out')}</h4><ul class="bp-watch">${watch.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      </div>`;
const specs = rows => `<dl class="bp-spec">${rows.map(([k, v]) => `<div><dt>${h(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
/** The per-entry sources toggle; each link also gets its number in the global list at the bottom. */
const srcToggle = (items, name) => `<details class="bp-esrc"><summary>${h('Sources')}</summary><ul>${items.map(([url, date, label]) => { const n = num(url, name, date, label); return `<li><a href="${esc(url)}"${ext}>${esc(SRC[n - 1].label)}</a>, ${h('checked {d}', { d: date })}</li>`; }).join('')}</ul></details>`;

// ── Surfacing ────────────────────────────────────────────────────────────────
const SKIP = new Set(['social_context', 'medication_taken']); // asked by most conditions; the condition page lists them
const nQuestions = id => (TRIGGER_CONDITIONS.has(id) ? 1 : 0) + builtInFieldsFor(id).filter(f => !SKIP.has(f.key)).length;
// Real phone screenshots, operator's rule (12/31): 1 = the condition's journal entry, 2 = its dashboard. From the
// condition's own set (scripts/condition-shots.json, built by build-condition-shots.py); best-data/shots.json says
// which position is which. A condition without its own set gets the generic store entry and dashboard shots
// (SHOT_GAPS lists them; capture theirs, then rerun build-condition-shots.py).
const COND_SHOTS = JSON.parse(readFileSync(join(HERE, 'condition-shots.json'), 'utf8')).en || {};
const SHOT_KEYS = JSON.parse(readFileSync(join(HERE, 'best-data/shots.json'), 'utf8'));
export const SHOT_GAPS = [];
const shotsFor = slug => {
  const xs = COND_SHOTS[slug], k = SHOT_KEYS[slug];
  if (xs && k && xs[k.entry] && xs[k.dashboard]) return [xs[k.entry], xs[k.dashboard]].map(x => ({ src: x.src, full: x.full || x.src, w: x.w, h: x.h, alt: x.alt }));
  if (!SHOT_GAPS.includes(slug)) SHOT_GAPS.push(slug);
  return ['journal-entry', 'intensity-trend'].map(key => STORE_SHOTS.find(s => s.file.includes(`-${key}.`))).map(s => ({ src: `/${s.file}`, full: `/${s.file}`, w: s.width, h: s.height, alt: s.caption }));
};
const surfLines = c => {
  const v = VOICE.surfacing, n = nQuestions(c.id), short = copy[c.id].short;
  return { verdict: t(v.verdict, { name: short }), good: (n ? v.good : v.goodNone).map(x => t(x, { n, name: short })), watch: v.watch };
};
const surfEntry = (c, rank) => {
  const slug = slugOf(c), short = copy[c.id].short, L = surfLines(c), page = `${SITE}/conditions/${slug}.html`;
  return `    <article class="bp-entry bp-us" id="app-surfacing">
      <p class="bp-kick"><span class="bp-rank">${String(rank).padStart(2, '0')}</span>${h('Best free private tracker')}<span class="bp-ours">${h('Ours')}</span></p>
      <h2 class="bp-name"><a href="../download.html">${usTile('')}<span>Surfacing</span></a></h2>
      <p class="bp-verdict">${esc(L.verdict)}</p>
      ${shotFigs(shotsFor(slug))}
      ${lists(L.good, L.watch)}
      ${specs([['Price', VOICE.surfacing.price], ['Account', 'No'], ['Collects', 'Data Not Collected'], ['Platforms', VOICE.surfacing.platforms]])}
      <p class="bp-act"><a class="bp-btn" href="../download.html">${h('Get Surfacing free')}</a><span class="bp-also"><a href="${APP_STORE}"${ext}>App Store</a> · <a href="${PLAY_STORE}"${ext}>Google Play</a> · <a href="../conditions/${slug}.html">${h('What it asks for {name}', { name: short })}</a></span></p>
      ${srcToggle([[page, CHECKED, `Surfacing: the ${short} page (its questions come from the app, version ${VERSION})`], [SKEY['s-as'][1], CHECKED], [SKEY['s-play'][1], CHECKED], [SKEY['s-hipaa'][1], CHECKED], [SKEY['s-report'][1], CHECKED]], 'Surfacing')}
    </article>`;
};

// ── One other app ────────────────────────────────────────────────────────────
const anchor = a => `app-${a.key}`;
const verdictFor = a => BEST_FOR[a.key].replace(/^(A|An) /, m => m.toLowerCase()).replace(/^[A-Z](?![A-Z])/, m => m.toLowerCase());
const entry = (a, general, c, rank) => {
  const v = VOICE[a.key], L = linksFor(a), main = L.site || L.apple || L.play;
  const facts = ['type', 'what', 'price', 'account', 'data', 'apple', 'platforms'].map(k => a[k]).filter(x => x?.src);
  const items = [...new Map(facts.flatMap(f => f.src.map(u => [u, [u, f.checked || CHECKED]]))).values()];
  return `    <article class="bp-entry" id="${anchor(a)}">
      <p class="bp-kick"><span class="bp-rank">${String(rank).padStart(2, '0')}</span>${h('Best for {x}', { x: verdictFor(a) })}</p>
      <h2 class="bp-name"><a href="${esc(main)}"${ext}>${tile(a)}<span>${esc(a.name)}</span></a></h2>${general ? `\n      <p class="bp-gen">${h('A general tracker, not made for {name}.', { name: copy[c.id].short })}</p>` : ''}
      <p class="bp-verdict">${esc(v.verdict)}</p>${appShots(a)}
      ${lists(v.good.slice(0, 2), v.watch)}
      ${specs([['Price', v.price], ['Account', accountShort(a.account.v)], ['Collects', dataShort(a.apple.v)], ['Platforms', v.platforms]])}
      <p class="bp-act"><a class="bp-btn bp-btn2" href="${esc(main)}"${ext}>${h('Visit {name}', { name: shortName(a) })}</a>${L.apple || L.play ? `<span class="bp-also">${[L.apple && `<a href="${esc(L.apple)}"${ext}>App Store</a>`, L.play && `<a href="${esc(L.play)}"${ext}>Google Play</a>`].filter(Boolean).join(' · ')}</span>` : ''}</p>
      ${srcToggle(items, a.name)}
    </article>`;
};

// ── The table at the top: one row per app on the page, every cell from table.json or competitors.json ──
// table.json (scripts/fetch-best-store.py): App Store listing, rating, privacy label headings; Google Play listing and
// its "Contains ads" label. competitors.json: price (voice.json's short line of it), account, clinician report.
// Unknown = "Not stated". Never a guess.
const NS = 'Not stated';
const LONG_DATE = d => new Date(`${d}T12:00:00Z`).toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const store = k => { const r = TABLE.apps[k]; if (!r) throw new Error(`best-data/table.json has no ${k} (rerun scripts/fetch-best-store.py)`); return r; };
const reportShort = v => /^Yes\b/.test(v) ? (/\bfree\b/i.test(v) ? 'Yes' : /\bpaid\b/i.test(v) ? 'Yes, paid' : 'Yes') : /^Partly\b/.test(v) ? 'Partly' : NS;
const glanceRow = (a, platforms) => {
  const r = store(a.key), as = r.appStore, us = as?.country === 'us';
  const ios = /iPhone|iOS/.test(platforms), droid = /Android/.test(platforms);
  return [
    VOICE[a.key].price,
    accountShort(a.account.v) === 'Not confirmed' ? NS : accountShort(a.account.v),
    r.play?.listed ? (r.play.containsAds ? 'Yes' : 'No') : NS,
    as ? (as.privacy?.[0] || NS) : 'No App Store listing',
    as ? (us ? 'Yes' : as.country === 'au' ? 'Australia only' : NS) : (ios ? NS : 'No'),
    r.play?.listed ? 'Yes' : r.play?.listed === false || !droid ? 'No' : NS,
    reportShort(a.report?.v || ''),
    !as ? 'No App Store listing' : !us ? 'No US listing' : as.ratingCount ? `${as.rating.toFixed(1)} (${as.ratingCount.toLocaleString('en-US')})` : 'No ratings yet',
  ];
};
const surfRow = () => {
  const as = store('surfacing').appStore;
  // Price, account, ads, data, platforms and report: marketing/facts.md in the app repo. Rating: the store, as for the rest.
  return ['Free, nothing to buy', 'No', 'No', 'Data Not Collected', 'Yes', 'Yes', 'Yes, free',
    as?.ratingCount ? `${as.rating.toFixed(1)} (${as.ratingCount.toLocaleString('en-US')})` : 'No ratings yet'];
};
const GLANCE_COLS = ['Price', 'Account required', 'Ads', 'Data collected', 'iPhone', 'Android', 'Clinician report', 'App Store rating'];
const cellClass = (col, v) => v === NS ? ' class="bp-ns"' : ['iPhone', 'Android', 'Clinician report'].includes(col) && /^Yes/.test(v) ? ' class="bp-y"' : (['Account required', 'Ads'].includes(col) && v === 'No') || (col === 'Data collected' && v === 'Data Not Collected') ? ' class="bp-g"' : col === 'Price' ? ' class="bp-pr"' : '';
export let NOT_STATED = 0;
const glance = shown => {
  const rows = [['Surfacing', 'app-surfacing', true, surfRow()], ...shown.map(({ app: a }) => [shortName(a), anchor(a), false, glanceRow(a, VOICE[a.key].platforms)])];
  NOT_STATED += rows.reduce((n, r) => n + r[3].filter(x => x === NS).length, 0);
  return `  <div class="bp-wide bp-glance">
    <h2 class="bp-h">${h('Side by side')}</h2>
    <div class="bp-tablewrap" tabindex="0" role="region" aria-label="${h('Comparison table, scrolls sideways')}">
    <table class="bp-table bp-gt">
      <thead><tr><th scope="col">${h('App')}</th>${GLANCE_COLS.map(c => `<th scope="col">${h(c)}</th>`).join('')}</tr></thead>
      <tbody>
${rows.map(([n, id, ours, cells]) => `        <tr><th scope="row"><a href="#${id}">${esc(n)}</a>${ours ? `<span class="bp-ours">${h('Ours')}</span>` : ''}</th>${cells.map((x, i) => `<td${cellClass(GLANCE_COLS[i], x)}>${esc(x)}</td>`).join('')}</tr>`).join('\n')}
      </tbody>
    </table>
    </div>
    <p class="bp-gnote">${h('Store details checked {d}; prices from the listings checked {p}. Prices and ratings change.', { d: LONG_DATE(TABLE.checked), p: LONG_DATE(CHECKED) })} ${h('Data collected is the most a developer told the App Store; ads are Google Play\'s label.')}</p>
  </div>`;
};
// Each other app's first two App Store listing screenshots (best/img/apps, from table.json), shown like Surfacing's.
const shotFigs = (xs, cap = '') => `<div class="bp-shots">${xs.map(s => `<figure><button type="button" class="bp-zoom" data-full="${esc(s.full)}" aria-label="${h('Open full size')}"><img src="${esc(s.src)}"${s.full !== s.src ? ` srcset="${esc(s.src)} ${s.sw || 390}w, ${esc(s.full)} ${s.fw || 900}w" sizes="(max-width: 760px) 70vw, 260px"` : ''} width="${s.w}" height="${s.h}" loading="lazy" decoding="async" alt="${esc(s.alt)}"></button></figure>`).join('')}</div>${cap ? `<p class="bp-shotcap">${esc(cap)}</p>` : ''}`;
export const SHOTLESS = new Set();
const appShots = a => {
  const xs = (TABLE.apps[a.key]?.shots || []).filter(s => existsSync(join(ROOT, 'best', s.src)) && existsSync(join(ROOT, 'best', s.full)));
  if (xs.length < 2) { SHOTLESS.add(a.key); return ''; }
  return `\n      ${shotFigs(xs.slice(0, 2).map(s => ({ ...s, sw: 360, fw: 720, alt: t('{app} App Store screenshot', { app: shortName(a) }) })), t('Screenshot from the App Store listing'))}`;
};

// ── Site chrome, copied from download.html (as compare.html and the condition pages do) ──
const shell = readFileSync(join(ROOT, 'download.html'), 'utf8');
const navHtml = shell.slice(shell.indexOf('<nav>'), shell.indexOf('</div>', shell.indexOf('<div class="mobile-menu">')) + 6).replace(/ class="active"/g, '').replace(/ class="nav-cta active"/g, ' class="nav-cta"');
const footer = shell.slice(shell.indexOf('<footer>'), shell.indexOf('</footer>') + 9);
const badges = footer.slice(footer.indexOf('<div class="footer-badges-row">'), footer.indexOf('<div class="footer-bottom">')).trim().replace(/<\/div>\s*<\/div>\s*$/, '</div>');
if (!navHtml.includes('mobile-menu') || !footer.includes('footer-bottom') || !badges.includes('store-badge')) throw new Error('site chrome not found in download.html');
const up = s => s.replace(/(href|src)="(?!https?:|\/|#|mailto:|tel:)([^"]+)"/g, '$1="../$2"');
const css = readFileSync(join(ROOT, 'css/conditions.css'), 'utf8');
const cssV = [...css].reduce((x, ch) => (x * 31 + ch.charCodeAt(0)) >>> 0, 7).toString(16);

const STYLE = `<style>
/* Light article body inside the dark site chrome. Swap these variables for a dark variant. */
.bp-paper { --p-bg: #FBFAF7; --p-ink: #1F2328; --p-mute: #5B6470; --p-line: #E4E1DA; --p-acc: #0E8A7E; --p-acc2: #1F6FEB; --p-soft: #F2F0EA; --p-warm: #FBF3EA;
  --serif: "Iowan Old Style", "Source Serif 4", "Source Serif Pro", Georgia, "Times New Roman", serif;
  background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .035 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"), var(--p-bg); color: var(--p-ink); font-size: 17px; line-height: 1.6; padding: calc(var(--nav-h) + 28px) 20px 80px; }
body:has(.bp-paper) nav { background: #050D1E; border-bottom-color: var(--border); }
.bp-paper section { padding: 0; }
.bp-paper a { color: var(--p-acc2); }
.bp-col { max-width: 760px; margin: 0 auto; }
.bp-head { position: relative; }
.bp-head::before { content: ""; position: absolute; z-index: 0; inset: -60px -18% -30px; pointer-events: none;
  background: radial-gradient(30% 60% at 30% 50%, rgba(14,138,126,.11), transparent 70%), radial-gradient(26% 55% at 70% 40%, rgba(31,111,235,.07), transparent 70%); }
.bp-head > * { position: relative; }
.bp-name a { display: inline-flex; align-items: center; gap: 16px; color: inherit !important; text-decoration: none; }
.bp-name a:hover span { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 4px; }
.bp-entries > .bp-entry:nth-child(even) { background: radial-gradient(70% 420px at 50% 0, rgba(14,138,126,.045), transparent); }
.bp-zoom { display: block; width: 100%; padding: 0; border: 0; background: none; cursor: zoom-in; border-radius: 26px; }
.bp-zoom:focus-visible { outline: 3px solid var(--p-acc2); outline-offset: 4px; }
.bp-lb { position: fixed; inset: 0; margin: auto; padding: 0; border: 0; background: transparent; max-width: 96vw; max-height: 96vh; overflow: visible; }
.bp-lb::backdrop { background: rgba(5,13,30,.86); }
.bp-lb img { display: block; max-width: 96vw; max-height: 92vh; width: auto; height: auto; border-radius: 18px; cursor: zoom-out; }
.bp-lbx { position: absolute; top: -14px; right: -14px; width: 40px; height: 40px; border-radius: 50%; border: 0; background: #fff; color: #1F2328; font-size: 26px; line-height: 1; cursor: pointer; box-shadow: 0 4px 14px rgba(0,0,0,.3); }
@media (prefers-reduced-motion: no-preference) { .bp-lb[open] { animation: bp-in .18s ease-out; } }
@keyframes bp-in { from { opacity: 0; transform: scale(.97); } }
.bp-wide { max-width: 960px; margin: 0 auto; }
.bp-crumbs { font-size: 14px; color: var(--p-mute); }
.bp-crumbs a { color: var(--p-mute); text-decoration: none; }
.bp-crumbs span { margin: 0 6px; }
.bp-eyebrow { margin: 28px 0 8px; font-size: 13px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--p-acc); }
.bp-paper h1 { font-family: var(--serif); font-size: clamp(36px, 5vw, 50px); line-height: 1.08; letter-spacing: -0.02em; font-weight: 700; margin: 0; color: var(--p-ink); }
.bp-dek { font-size: 19px; color: #3D444D; margin: 14px 0 0; max-width: 62ch; }
.bp-by { display: flex; align-items: center; gap: 10px; margin: 20px 0 0; font-size: 14px; color: var(--p-mute); }
.bp-by img { width: 32px; height: 32px; border-radius: 50%; }
.bp-by strong { color: var(--p-ink); font-weight: 600; }
.bp-by-dark { color: var(--text3); } .bp-by-dark strong { color: var(--text); }
.bp-tile, .bp-tile-s { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 64px; height: 64px; border-radius: 22%; color: #fff; font-weight: 800; font-size: 28px; font-family: var(--serif);
  background: linear-gradient(145deg, hsl(var(--h) 28% 52%), hsl(var(--h) 30% 36%)); }
.bp-tile-s { width: 40px; height: 40px; font-size: 18px; border-radius: 10px; }
img.bp-icon { background: none; object-fit: cover; }
.bp-ours { display: inline-block; margin-left: 8px; padding: 1px 8px; border-radius: 6px; background: var(--p-acc); color: #fff; font-size: 11px; font-weight: 700; letter-spacing: .06em; vertical-align: 2px; }
.bp-crisis { margin: 32px 0 0; padding: 18px 20px; background: var(--p-warm); border-radius: 12px; font-size: 15.5px; color: #4A3B2A; }
.bp-entry { padding: 56px 0 0; margin-top: 56px; border-top: 1px solid var(--p-line); scroll-margin-top: calc(var(--nav-h) + 12px); }
.bp-entries > .bp-entry:first-child { border-top: 0; margin-top: 24px; padding-top: 0; }
.bp-kick { margin: 0 0 14px; display: flex; align-items: baseline; gap: 12px; font-size: 13px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--p-acc); }
.bp-rank { font-family: var(--serif); font-size: 44px; font-weight: 300; letter-spacing: 0; color: rgba(14,138,126,.45); line-height: 1; }
.bp-name { display: flex; align-items: center; gap: 16px; font-family: var(--serif); font-size: 32px; line-height: 1.15; font-weight: 700; margin: 0; color: var(--p-ink); }
.bp-gen { margin: 10px 0 0; font-size: 15px; color: var(--p-mute); font-style: italic; }
.bp-verdict { font-size: 20px; line-height: 1.5; margin: 16px 0 0; color: #2B3138; }
.bp-gw { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin: 24px 0 0; }
.bp-gw h4 { margin: 0 0 6px; font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: var(--p-mute); }
.bp-gw ul { list-style: none; margin: 0; padding: 0; }
.bp-gw li { position: relative; padding-left: 26px; margin: 0 0 6px; font-size: 16px; line-height: 1.45; }
.bp-good li::before { content: "\\2713"; position: absolute; left: 2px; top: 0; color: var(--p-acc); font-weight: 800; }
.bp-watch li::before { content: "\\2715"; position: absolute; left: 3px; top: 0; color: #B4542F; font-weight: 800; font-size: 14px; }
.bp-spec { display: grid; grid-template-columns: 1fr 1fr; gap: 0 24px; margin: 24px 0 0; border-top: 1px solid var(--p-line); }
.bp-spec > div { display: grid; grid-template-columns: 110px 1fr; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--p-line); font-size: 15px; }
.bp-spec dt { font-size: 12px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--p-mute); padding-top: 2px; }
.bp-spec dd { margin: 0; }
.bp-act { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 18px; margin: 24px 0 0; }
.bp-btn { display: inline-flex; align-items: center; height: 44px; padding: 0 20px; border-radius: 8px; background: var(--p-acc2); color: #fff !important; font-weight: 700; font-size: 15.5px; text-decoration: none; }
.bp-btn2 { background: #fff; color: var(--p-ink) !important; border: 1.5px solid #C9C4B8; }
.bp-also { font-size: 14px; color: var(--p-mute); }
.bp-esrc { margin: 16px 0 0; font-size: 14px; color: var(--p-mute); }
.bp-esrc summary { cursor: pointer; }
.bp-esrc ul { margin: 8px 0 0; padding-left: 18px; }
.bp-esrc a { overflow-wrap: anywhere; }
.bp-shots { position: relative; display: flex; justify-content: center; gap: 0; margin: 32px 0 8px; padding: 28px 0 8px; }
.bp-shots::before { content: ""; position: absolute; inset: 0 6%; z-index: 0; background: radial-gradient(closest-side, rgba(14,138,126,.16), transparent), radial-gradient(rgba(31,35,40,.16) 1px, transparent 1.5px) 0 0 / 18px 18px;
  -webkit-mask: radial-gradient(closest-side, #000 50%, transparent); mask: radial-gradient(closest-side, #000 50%, transparent); }
.bp-shots figure { position: relative; z-index: 1; margin: 0 -8px; width: 260px; }
.bp-shots figure:first-child { transform: rotate(-3deg); }
.bp-shots figure:last-child { transform: rotate(3deg) translateY(14px); }
.bp-shots img { display: block; width: 100%; height: auto; border-radius: 26px; border: 6px solid #fff; box-shadow: 0 18px 40px rgba(20,30,40,.18), 0 2px 6px rgba(20,30,40,.1); background: #fff; }
.bp-shots figcaption { margin: 12px 8px 0; font-size: 14px; line-height: 1.4; color: var(--p-mute); text-align: center; }
.bp-shotcap { margin: 18px 0 0; font-size: 13.5px; color: var(--p-mute); text-align: center; }
.bp-sec { margin-top: 64px; }
.bp-paper .bp-h { font-family: var(--serif); font-size: 28px; line-height: 1.2; margin: 0 0 16px; color: var(--p-ink); }
.bp-tablewrap { overflow-x: auto; -webkit-overflow-scrolling: touch; border: 1px solid var(--p-line); border-radius: 12px; background: #fff; }
.bp-table { width: 100%; border-collapse: collapse; font-size: 15px; min-width: 600px; }
.bp-table th, .bp-table td { text-align: left; padding: 12px 14px; border-bottom: 1px solid var(--p-line); vertical-align: top; }
.bp-table thead th { font-size: 12px; letter-spacing: .06em; text-transform: uppercase; color: var(--p-mute); background: var(--p-soft); }
.bp-table tbody tr:nth-child(even) td, .bp-table tbody tr:nth-child(even) th { background: #FAF9F5; }
.bp-table tbody th { position: sticky; left: 0; background: #fff; font-weight: 700; white-space: nowrap; }
.bp-glance { margin-top: 36px; max-width: 1120px; }
.bp-glance .bp-h { font-size: 24px; margin: 0 0 12px; }
.bp-gt { font-size: 14px; min-width: 1040px; }
.bp-gt td.bp-pr { min-width: 190px; }
.bp-gt td.bp-g { color: #0B6F65; font-weight: 600; }
.bp-gt th, .bp-gt td { padding: 10px 12px; }
.bp-gt thead th { font-size: 11px; white-space: nowrap; }
.bp-gt thead th:first-child { position: sticky; left: 0; z-index: 2; }
.bp-gt tbody th { z-index: 1; box-shadow: 1px 0 0 var(--p-line); }
.bp-gt tbody th a { color: var(--p-ink); text-decoration: none; }
.bp-gt tbody th a:hover { text-decoration: underline; }
.bp-gt td.bp-y::before { content: "\\2713"; margin-right: 5px; color: var(--p-acc); font-weight: 800; }
.bp-gt td.bp-ns { color: var(--p-mute); font-style: italic; }
.bp-gnote { margin: 10px 2px 0; font-size: 13.5px; color: var(--p-mute); }
.bp-picked { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
.bp-picked p { margin: 0; font-size: 15.5px; color: #3D444D; }
.bp-picked strong { display: block; color: var(--p-ink); margin-bottom: 4px; }
.bp-bottom { font-size: 18px; color: #2B3138; margin: 0; }
.bp-cta { margin-top: 56px; padding: 32px; border-radius: 16px; background: #0B1A30; color: #E6EEF9; text-align: center; }
.bp-cta h3 { font-family: var(--serif); font-size: 28px; margin: 0 0 6px; color: #fff; }
.bp-cta p { margin: 0 0 18px; color: #B8C9E6; }
.bp-cta .footer-badges-row { justify-content: center; }
.bp-gsrc { margin-top: 40px; font-size: 14px; color: var(--p-mute); }
.bp-gsrc summary { cursor: pointer; font-weight: 600; }
.bp-gsrc ol { margin: 10px 0 0; padding-left: 22px; }
.bp-gsrc li { margin: 0 0 6px; scroll-margin-top: calc(var(--nav-h) + 16px); }
.bp-gsrc a { overflow-wrap: anywhere; }
.bp-hub span { display: block; }
@media (max-width: 760px) {
  .bp-head::before { inset: -40px -18px -20px; }
  .bp-paper { padding: calc(var(--nav-h) + 20px) 18px 64px; }
  .bp-gw, .bp-spec, .bp-picked { grid-template-columns: 1fr; }
  .bp-gw { gap: 16px; }
  .bp-name { font-size: 27px; }
  .bp-tile { width: 52px; height: 52px; font-size: 23px; }
  .bp-gt tbody th { white-space: normal; min-width: 104px; max-width: 120px; }
  .bp-gt td.bp-pr { min-width: 150px; }
  .bp-shots { justify-content: flex-start; overflow-x: auto; scroll-snap-type: x mandatory; margin: 24px -18px 8px; padding: 20px 18px 8px; gap: 14px; }
  .bp-shots figure { flex: 0 0 70vw; margin: 0; transform: none !important; scroll-snap-align: center; }
  .bp-act .bp-btn { width: 100%; justify-content: center; }
}
</style>`;

/** The page shell: head (title, meta, preview tags, icons, JSON-LD), nav, <main>, footer. */
const page = ({ url, title, desc, ld, main, source }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<script>if(location.protocol!=='https:')location.replace('https:'+location.href.slice(location.protocol.length));</script>
<!-- GENERATED by scripts/build-best.mjs from ${source}. Do not edit by hand. English only for now (no hreflang). -->
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${SITE}/assets/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Surfacing app icon with the words: Surfacing, private mental health symptom tracker. Offline, encrypted, no account.">
<meta property="og:site_name" content="Surfacing">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}/assets/og-image.png">
<meta name="twitter:image:alt" content="Surfacing app icon with the words: Surfacing, private mental health symptom tracker. Offline, encrypted, no account.">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<link rel="icon" href="../assets/favicon-32.png?v=4" sizes="32x32" type="image/png">
<link rel="icon" href="../assets/favicon.ico?v=4" sizes="any">
<link rel="icon" href="/assets/icon-48.png" sizes="48x48" type="image/png">
<link rel="icon" href="/assets/icon-96.png" sizes="96x96" type="image/png">
<link rel="icon" href="/assets/icon-192.png" sizes="192x192" type="image/png">
<meta name="theme-color" content="#050D1E">
<link rel="apple-touch-icon" href="../assets/icon-180.png?v=4">
<link rel="stylesheet" href="../css/style.css?v=22">
<link rel="stylesheet" href="../css/conditions.css?v=${cssV}">
${STYLE}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body class="cp-page">

${up(navHtml)}

${main}

${up(footer)}

<script src="../js/languages.js?v=5" defer></script>
<script src="../js/main.js?v=17" defer></script>
</body>
</html>
`;

const CARE = `  <aside class="cp-care">
    <p>${h('Surfacing is a tracking tool, not a medical device. In a crisis in the US, call or text 988; elsewhere, local emergency services.')}</p>
  </aside>`;
const HUB_URL = `${SITE}/best/`;
const listNames = xs => xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

// ── One condition page ───────────────────────────────────────────────────────
// Editorial layout (operator 12/31, from a study of Zapier, Wirecutter, CNET, Healthline, Forbes Health, Reflection and
// Life Note): light article body, byline, numbered entries that all share one
// anatomy, Surfacing first with a real watch-out, an honest table, how we picked, bottom line. No inline footnotes:
// each entry has its own Sources toggle, and the full numbered list sits folded at the bottom.
const MONTH = d => new Date(`${d}T12:00:00Z`).toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
function buildCondition(c) {
  resetSources();
  const name = nameOf(c), short = copy[c.id].short, slug = slugOf(c), url = `${SITE}/best/${slug}.html`;
  const { shown, gone } = appsFor(c.id);
  const named = shown.filter(x => !x.general).map(x => x.app);
  const long = t('Best {name} Apps in {y}: {name} Tracker Apps Compared', { name, y: YEAR });
  const title = long.length <= 65 ? long : t('Best {name} Apps in {y}', { name, y: YEAR });
  const desc = t('{name} apps compared for {y}: {apps}. Price, account, privacy label and what each one is best for, with sources. From the makers of Surfacing.', { name, y: YEAR, apps: listNames(['Surfacing', ...shown.map(x => shortName(x.app))]) });
  const all = [{ us: true }, ...shown];
  // Render in page order so the global source numbers run from the top down
  const entries = [surfEntry(c, 1), ...shown.map(({ app: a, general }, i) => entry(a, general, c, i + 2))].join('\n');
  const goneLine = gone.length ? `\n    <p class="bp-gen">${h('Also suggested elsewhere, but no longer in the stores: {x}.', { x: gone.map(a => a.name).join(', ') })}</p>` : '';
  const [p1, p2] = named;
  const bottom = p1
    ? t('For {a}, look at {b}', { a: verdictFor(p1), b: shortName(p1) }) + (p2 ? t('; for {a}, {b}', { a: verdictFor(p2), b: shortName(p2) }) : '') + t('. For a free, private log you can hand your clinician, start with Surfacing.')
    : t('None of the other apps here were made for {name}. Surfacing is the one with questions for it, free and private.', { name: short });
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': url, url, name: title, description: desc, inLanguage: LANG, dateModified: CHECKED,
      author: { '@id': ORG_ID }, about: { '@id': APP_ID }, publisher: { '@id': ORG_ID }, isPartOf: { '@id': `${SITE}/#website` }, breadcrumb: { '@id': `${url}#crumbs` },
      mainEntity: { '@type': 'ItemList', name: title, itemListElement: ['Surfacing', ...shown.map(x => x.app.name)].map((n, i) => ({ '@type': 'ListItem', position: i + 1, name: n, url: `${url}#${i ? anchor(shown[i - 1].app) : 'app-surfacing'}` })) } },
    { '@type': 'BreadcrumbList', '@id': `${url}#crumbs`, itemListElement: [['Surfacing', `${SITE}/`], [t('Best apps'), HUB_URL], [name, url]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
    APP_LD, ORG,
  ] };
  const sources = SRC.map((s, i) => `      <li id="src-${i + 1}"><a href="${esc(s.url)}"${ext}>${esc(s.label)}</a>, ${h('checked {d}', { d: [...s.dates].sort().join(' and ') })}</li>`).join('\n');
  const main = `<main class="bp-paper">
  <div class="bp-col bp-head">
    <div class="bp-crumbs" role="navigation" aria-label="${h('Breadcrumb')}"><a href="../">Surfacing</a><span aria-hidden="true">/</span><a href="./">${h('Best apps')}</a><span aria-hidden="true">/</span>${esc(short)}</div>
    <p class="bp-eyebrow">${h('Best apps {y}', { y: YEAR })}</p>
    <h1>${h('Best {name} Apps in {y}', { name, y: YEAR })}</h1>
    <p class="bp-dek">${h('{n} apps for {name}, picked for what they track, what they cost and what they collect.', { n: all.length, name: short })}</p>
    ${BYLINE()}
  </div>
${glance(shown)}
  <div class="bp-col">
    <p class="bp-crisis">${h('Apps are not a substitute for treatment. In a crisis in the US, call or text 988; elsewhere, contact local emergency services.')}</p>
    <div class="bp-entries">
${entries}
    </div>${goneLine}
  </div>
  <div class="bp-col">
    <section class="bp-sec">
      <h3 class="bp-h">${h('How we picked')}</h3>
      <div class="bp-picked">
        <p><strong>${h('Made for {name}', { name: short })}</strong>${h('Apps people are pointed to for it.')}</p>
        <p><strong>${h('Honest price')}</strong>${h('What is free, from each store listing.')}</p>
        <p><strong>${h('What it collects')}</strong>${h('The privacy label and where entries live.')}</p>
      </div>
    </section>
    <section class="bp-sec">
      <h3 class="bp-h">${h('Bottom line')}</h3>
      <p class="bp-bottom">${esc(bottom)}</p>
    </section>
    <section class="bp-cta">
      <h3>${h('Try Surfacing free')}</h3>
      <p>${h('No account, nothing to buy, and your entries stay on your phone.')}</p>
      ${up(badges)}
    </section>
    <details class="bp-gsrc" id="sources">
      <summary>${h('All sources ({n})', { n: SRC.length })}</summary>
      <p>${h('US App Store and Google Play listings and each app\'s own site. Privacy labels are what each developer told the store. Surfacing version {v}. The long version:', { v: VERSION })} <a href="../compare.html#c-${c.id}">${h('Surfacing compared')}</a>.</p>
      <ol>
${sources}
      </ol>
    </details>
  </div>
  <dialog class="bp-lb" id="bp-lb" aria-label="${h('Screenshot, full size')}"><button type="button" class="bp-lbx" aria-label="${h('Close')}">&times;</button><img alt=""></dialog>
  <script>
if(location.hash.startsWith('#src-'))document.getElementById('sources').open=true;
(()=>{const d=document.getElementById('bp-lb'),im=d.querySelector('img');let from=null;
document.querySelectorAll('.bp-zoom').forEach(b=>b.addEventListener('click',()=>{from=b;const t=b.querySelector('img');im.src=b.dataset.full;im.alt=t.alt;d.showModal();}));
d.addEventListener('click',e=>{if(e.target===d||e.target===im||e.target.closest('.bp-lbx'))d.close();});
d.addEventListener('close',()=>{im.removeAttribute('src');if(from)from.focus();});})();
  </script>
</main>`;
  return page({ url, title, desc, ld, main, source: `the Surfacing app ${VERSION}, compare-data/competitors.json (checked ${CHECKED}), best-data/voice.json and best-data/choose.json` });
}

// ── The index, best/index.html ───────────────────────────────────────────────
function buildHub() {
  const title = t('Best Mental Health Tracker Apps for Every Condition ({y})', { y: YEAR });
  const desc = t('Our picks of mental health tracker apps for {n} conditions, from OCD and PTSD to ADHD, depression and eating disorders. Price, account and privacy label for each, with sources. From the makers of Surfacing.', { n: conds.length });
  const groups = CONDITION_GROUPS.map(g => ({ g, cs: conds.filter(c => c.group === g.name) }));
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', '@id': HUB_URL, url: HUB_URL, name: title, description: desc, inLanguage: LANG, dateModified: CHECKED,
      about: { '@id': APP_ID }, publisher: { '@id': ORG_ID }, isPartOf: { '@id': `${SITE}/#website` }, breadcrumb: { '@id': `${HUB_URL}#crumbs` },
      mainEntity: { '@type': 'ItemList', itemListElement: conds.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: `${HUB_URL}${slugOf(c)}.html`, name: t('Best {name} Apps in {y}', { name: nameOf(c), y: YEAR }) })) } },
    { '@type': 'BreadcrumbList', '@id': `${HUB_URL}#crumbs`, itemListElement: [['Surfacing', `${SITE}/`], [t('Best apps'), HUB_URL]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
    APP_LD, ORG,
  ] };
  const main = `<main class="cp-wrap">
  <div class="cp-crumbs" role="navigation" aria-label="${h('Breadcrumb')}"><a href="../">Surfacing</a><span aria-hidden="true">/</span><span aria-current="page">${h('Best apps')}</span></div>
  <header class="cp-top">
    <h1>${h('Best mental health tracker apps for every condition')}</h1>
    ${BYLINE().replace('class="bp-by"', 'class="bp-by bp-by-dark"')}
    <p class="cp-lede">${h('Our quick picks for {n} conditions: price, privacy and links.', { n: conds.length })}</p>
  </header>
${groups.map(({ g, cs }) => `  <section class="cp-sec">
    <h2>${esc(g.name)}</h2>
    <ul class="cp-hub bp-hub">
${cs.map(c => `      <li><a href="${slugOf(c)}.html"><strong>${h('Best {name} apps', { name: nameOf(c) })}</strong><span>${esc(listNames(['Surfacing', ...appsFor(c.id).shown.map(x => x.app.name.replace(/:.*$/, '').replace(/ - .*$/, ''))]))}</span></a></li>`).join('\n')}
    </ul>
  </section>`).join('\n')}
  <section class="cp-sec">
    <p class="cp-note">${h('Want every row for every app?')} <a href="../compare.html">${h('The full comparison')}</a>. ${h('What Surfacing asks for each condition:')} <a href="../conditions/">${h('Conditions')}</a>.</p>
  </section>
${CARE}
</main>`;
  return page({ url: HUB_URL, title, desc, ld, main, source: `the Surfacing app ${VERSION} and compare-data/competitors.json (checked ${CHECKED})` });
}

// ── Exports: the hook for build-lang.mjs ─────────────────────────────────────
export const bestPages = ['best/index.html', ...conds.map(c => `best/${slugOf(c)}.html`)];
/** Every best page in one language: { path: html }. English only until the catalogs exist. */
export function render(lang = 'en') {
  if (lang !== 'en') throw new Error(`best pages: no ${lang} catalog yet (English only, see the top of build-best.mjs)`);
  LANG = lang;
  const pages = { 'best/index.html': buildHub() };
  for (const c of conds) pages[`best/${slugOf(c)}.html`] = buildCondition(c);
  return pages;
}

/** House rules every page must pass; the build stops on the first miss. */
const BAN = [
  [/HIPAA[ -]complian/i, 'says HIPAA compliant (house rule: never)'],
  [/corrick|knightcorrick|@gmail\.com/i, 'names the operator or a personal gmail'],
  [/\b(game[ -]changer|delve|it's not just|unbiased|independent review)/i, 'hype or a claim of independence'],
  [/chatgpt|openai/i, 'names ChatGPT (the page never says where the app list came from)'],
];
const lint = (path, html) => {
  const bad = html.split('\n').filter(l => DASH.test(l) && !l.includes('<svg') && !l.includes('<path'));
  if (bad.length) throw new Error(`${path}: a dash in: ${bad[0].slice(0, 160)}`);
  for (const [re, why] of BAN) if (re.test(html)) throw new Error(`${path}: ${why}`);
  // Operator 12/31: no disclosure strip; the byline says who wrote the page, on every page
  if (!html.includes('<p class="bp-by') || !html.includes('By the Surfacing team')) throw new Error(`${path}: no byline`);
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const pages = render('en');
  for (const [p, html] of Object.entries(pages)) lint(p, html);
  mkdirSync(join(ROOT, 'best'), { recursive: true });
  for (const [p, html] of Object.entries(pages)) writeFileSync(join(ROOT, p), html);
  // sitemap.xml: one generated block; every page's lastmod is the date the competitor facts were checked
  const f = join(ROOT, 'sitemap.xml');
  let sm = readFileSync(f, 'utf8');
  const block = `  <!-- best:start (generated by scripts/build-best.mjs; English only) -->\n${bestPages.map((p, i) => `  <url>\n    <loc>${SITE}/${p.replace(/index\.html$/, '')}</loc>\n    <lastmod>${CHECKED}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${i ? '0.6' : '0.7'}</priority>\n  </url>`).join('\n')}\n  <!-- best:end -->\n`;
  const re = /  <!-- best:start[^\n]*-->\n[\s\S]*?<!-- best:end -->\n/;
  sm = re.test(sm) ? sm.replace(re, () => block) : sm.includes('  <!-- lang -->') ? sm.replace('  <!-- lang -->', () => block + '  <!-- lang -->') : sm.replace('</urlset>', () => block + '</urlset>');
  writeFileSync(f, sm);
  console.log(`best/: side-by-side tables, ${NOT_STATED} cells Not stated; no listing screenshots for ${[...SHOTLESS].join(", ") || "none"}`);
  if (SHOT_GAPS.length) console.log(`best/: generic store screenshots (no own entry + dashboard set): ${SHOT_GAPS.join(', ')}`);
  console.log(`best/: ${Object.keys(pages).length} pages (${conds.length} conditions + index), year ${YEAR}, Surfacing ${VERSION}, facts of ${CHECKED}`);
}
