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
// Disclosure: every page says right under the H1 that we make Surfacing (FTC rules on company-run review content).
// Never edit best/*.html by hand.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP as APP_LD, APP_ID, ORG, ORG_ID, SITE, APP_STORE, PLAY_STORE, SHOTS as STORE_SHOTS } from './identity.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const DATA = JSON.parse(readFileSync(join(HERE, 'compare-data/competitors.json'), 'utf8'));
const CHOOSE = JSON.parse(readFileSync(join(HERE, 'best-data/choose.json'), 'utf8'));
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

// ── Short facts, read with exact tests on each sourced value (the build stops on a value no test reads) ──
const DEVICE_FIRST = /^(On (the )?(device|phone|iPhone)|On device|In the browser's local storage|Listing says entries stay on device)/;
const SERVER_FIRST = /^(Cloud|Company servers|Uploaded to the program|On Bearable's servers)/;
const priceChip = (v, key) => /needs a prescription/.test(v) ? 'Needs a prescription'
  : /need a subscription/.test(v) ? 'Subscription to log'
  : /^Paid: (\$[\d.]+)/.test(v) ? v.match(/^Paid: (\$[\d.]+)/)[1]
  : /Therapy paid|Therapist program/.test(v) ? 'App free, therapy paid'
  : /\$\d/.test(v) ? 'Free, paid upgrades'
  : /^Free\b/.test(v) ? 'Free'
  : (() => { throw new Error(`${key}: no price chip for "${v}"`); })();
const appleBullet = v => ({ 'Data Not Collected': 'App Store label: Data Not Collected', 'Some data used to track you': 'App Store label: some data used to track you',
  'Some data linked to you': 'App Store label: some data linked to you', 'Data not linked to you': 'App Store label: data not linked to you', 'No App Store listing': 'Not on the App Store' })[appleShort(v)];
/** 2 or 3 bullets: what it is (its own "what"), its App Store label, then where entries live or the account rule. */
const bulletsFor = a => {
  const out = [];
  const what = a.what?.v?.replace(/^[^:]*:\s*/, '').replace(/\.$/, '');
  if (what) out.push([what[0].toUpperCase() + what.slice(1), a.what]);
  const ab = appleBullet(a.apple.v); if (ab) out.push([ab, a.apple]);
  if (SERVER_FIRST.test(a.data.v)) out.push(['Entries stored on company servers', a.data]);
  else if (DEVICE_FIRST.test(a.data.v)) out.push([/backup|sync|cloud|drive/i.test(a.data.v) ? 'Entries on the device, cloud optional' : 'Entries stay on the device', a.data]);
  else if (/^No\b/.test(a.account.v)) out.push(['No account needed', a.account]);
  else if (/^Yes\b/.test(a.account.v)) out.push(['Account required', a.account]);
  return out.slice(0, 3);
};
/** Store and website links, from the app's own source URLs in competitors.json. */
const linksFor = a => {
  const urls = [...new Set(Object.values(a).flatMap(v => v && typeof v === 'object' ? [...(v.src || []), ...Object.values(v).flatMap(x => x?.src || [])] : []))];
  const apple = urls.map(u => u.match(/^https:\/\/apps\.apple\.com\/.*?(id\d+)/)).find(Boolean);
  const play = urls.map(u => u.match(/^https:\/\/play\.google\.com\/store\/apps\/(?:details|datasafety)\?id=([\w.]+)/)).find(Boolean);
  const OTHER = /apple\.com|google\.com|wikipedia|healthify|ncbi|ftc\.gov|substack|reddit|youtube/;
  const site = urls.find(u => !OTHER.test(new URL(u).hostname));
  return [apple && ['App Store', `https://apps.apple.com/us/app/${apple[1]}`], play && ['Google Play', `https://play.google.com/store/apps/details?id=${play[1]}`], site && ['Website', `${new URL(site).origin}/`]].filter(Boolean);
};
const linkRow = xs => `<p class="bp-links">${xs.map(([l, u]) => `<a href="${esc(u)}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ''}>${h(l)}</a>`).join('')}</p>`;
const chip = (s, refs, name, date) => `<span class="bp-chip">${esc(s)}</span>${sup(refs, name, date)}`;
const ul = xs => `<ul class="bp-pts">${xs.map(x => `<li>${x}</li>`).join('')}</ul>`;

// ── Surfacing ────────────────────────────────────────────────────────────────
const SKIP = new Set(['social_context', 'medication_taken']); // asked by most conditions; the condition page lists them
const nQuestions = id => (TRIGGER_CONDITIONS.has(id) ? 1 : 0) + builtInFieldsFor(id).filter(f => !SKIP.has(f.key)).length;
// Real phone screenshots: the condition's own set (scripts/condition-shots.json, from build-condition-shots.py), the
// 2nd and 3rd (the 1st is the title card); the store screenshots for a condition without a set.
const COND_SHOTS = JSON.parse(readFileSync(join(HERE, 'condition-shots.json'), 'utf8')).en || {};
const shotsFor = slug => {
  const xs = COND_SHOTS[slug];
  if (xs?.length >= 3) return xs.slice(1, 3).map(x => ({ src: x.src, w: x.w, h: x.h, alt: x.alt }));
  return STORE_SHOTS.filter(s => /journal-entry|condition-charts/.test(s.file)).map(s => ({ src: `/${s.file}`, w: s.width, h: s.height, alt: s.caption }));
};
const surfCard = c => {
  const slug = slugOf(c), page = `${SITE}/conditions/${slug}.html`, short = copy[c.id].short, n = nQuestions(c.id);
  num(page, 'Surfacing', CHECKED, `Surfacing: the ${short} page (its questions come from the app, version ${VERSION})`);
  const pts = [
    `${n ? h('{n} questions made for {name}', { n, name: short }) : h('Trigger, intensity, feelings and skills on every entry')}${sup([page])}`,
    `${h('Free clinician report with charts')}${sup(['s-report'])}`,
    `${h('No account. App Store label: Data Not Collected')}${sup(['s-hipaa', 's-as'])}`,
  ];
  return `    <article class="bp-card bp-us" id="app-surfacing">
      <p class="bp-for">${h('Best free private tracker')}</p>
      <h3>Surfacing ${chip(t('Free, nothing to buy'), ['s-as', 's-play'])}</h3>
      <div class="bp-shots">${shotsFor(slug).map(s => `<img src="${esc(s.src)}" width="${s.w}" height="${s.h}" loading="lazy" decoding="async" alt="${esc(s.alt)}">`).join('')}</div>
      ${ul(pts)}
      ${linkRow([['App Store', APP_STORE], ['Google Play', PLAY_STORE], [t('What it tracks for {name}', { name: short }), `../conditions/${slug}.html`]])}
    </article>`;
};

// ── One app's card ───────────────────────────────────────────────────────────
const anchor = a => `app-${a.key}`;
const card = (a, general, c) => `    <article class="bp-card" id="${anchor(a)}">
      <p class="bp-for">${h('Best for {x}', { x: BEST_FOR[a.key].replace(/^(A|An) /, m => m.toLowerCase()).replace(/^[A-Z](?![A-Z])/, m => m.toLowerCase()) })}${sup(a.type.src, a.name, a.type.checked)}</p>
      <h3>${esc(a.name)} ${chip(priceChip(a.price.v, a.key), a.price.src, a.name, a.price.checked)}</h3>${general ? `\n      <p class="bp-gen">${h('A general tracker, not made for {name}.', { name: copy[c.id].short })}</p>` : ''}
      ${ul(bulletsFor(a).map(([s, v]) => `${esc(s)}${sup(v.src || [], a.name, v.checked)}`))}
      ${linkRow(linksFor(a))}
    </article>`;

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
.bp-disclose { margin: 10px 0 0; font-size: 14px; color: var(--text3); }
.bp-picks { list-style: none; margin: 14px 0 0; padding: 0; border: 1px solid var(--border); border-radius: var(--radius); overflow: hidden; max-width: 680px; }
.bp-picks li { border-top: 1px solid var(--border2); }
.bp-picks li:first-child { border-top: 0; background: #07172c; }
.bp-picks a { display: flex; gap: 14px; justify-content: space-between; align-items: baseline; padding: 10px 16px; color: var(--text); text-decoration: none; }
.bp-picks a:hover { background: var(--surface2); }
.bp-picks span { color: var(--text2); font-size: 14px; text-align: right; }
.bp-cards { display: grid; gap: 16px; margin-top: 18px; max-width: 760px; }
.bp-card { border: 1px solid var(--border); border-radius: var(--radius); padding: 16px 20px; background: var(--surface); scroll-margin-top: calc(var(--nav-h) + 16px); }
.bp-card.bp-us { background: #07172c; border-color: var(--teal); }
.bp-card h3 { margin: 2px 0 8px; font-size: 22px; color: var(--text); display: flex; flex-wrap: wrap; align-items: center; gap: 4px 10px; }
.bp-for { margin: 0; font-size: 14px; font-weight: 700; color: var(--teal); }
.bp-chip { display: inline-block; font-size: 12.5px; font-weight: 600; color: var(--text); background: var(--surface2); border: 1px solid var(--border); border-radius: 999px; padding: 2px 10px; }
.bp-gen { margin: 0 0 6px; color: var(--text3); font-size: 13.5px; font-style: italic; }
.bp-pts { margin: 0; padding-left: 18px; color: var(--text2); font-size: 15px; line-height: 1.6; }
.bp-shots { display: flex; gap: 12px; margin: 6px 0 12px; }
.bp-shots img { width: 150px; height: auto; border-radius: 14px; border: 1px solid var(--border); }
.bp-links { margin: 12px 0 0; display: flex; flex-wrap: wrap; gap: 8px 16px; font-size: 14.5px; font-weight: 600; }
.bp-links a::after { content: " \\2192"; }
.bp-look { margin: 10px 0 0; padding-left: 18px; color: var(--text2); font-size: 15px; line-height: 1.7; }
.bp-gone { color: var(--text3); font-size: 13px; margin: 12px 0 0; }
.bp-src { font-size: 10px; line-height: 0; white-space: nowrap; }
.bp-src a { color: var(--text3); text-decoration: none; }
.bp-nc { color: var(--text3); }
.bp-srcbox { margin-top: 28px; font-size: 13px; color: var(--text3); }
.bp-srcbox summary { cursor: pointer; font-weight: 600; color: var(--text2); }
.bp-sources { margin: 10px 0 0; padding-left: 22px; line-height: 1.55; }
.bp-sources li { margin-bottom: 6px; scroll-margin-top: calc(var(--nav-h) + 16px); }
.bp-sources li:target { background: var(--blue-dim); border-radius: 6px; }
.bp-sources a { overflow-wrap: anywhere; }
.bp-hub span { display: block; }
@media (max-width: 560px) {
  .bp-picks a { flex-direction: column; gap: 2px; }
  .bp-picks span { text-align: left; }
  .bp-shots img { width: calc(50% - 6px); }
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

const DISCLOSE = 'We make Surfacing. Facts about other apps are sourced below.';
const CARE = `  <aside class="cp-care">
    <p>${h('Surfacing is a tracking tool, not a medical device. In a crisis in the US, call or text 988; elsewhere, local emergency services.')}</p>
  </aside>`;
const HUB_URL = `${SITE}/best/`;
const listNames = xs => xs.length < 3 ? xs.join(' and ') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

// ── One condition page ───────────────────────────────────────────────────────
// Short on purpose (operator 12/31: punchy, readable in under 30 seconds): verdict, 2 or 3 points, a price chip and
// links per app; screenshots for Surfacing only (never another app's art); sources folded at the bottom.
function buildCondition(c) {
  resetSources();
  const name = nameOf(c), short = copy[c.id].short, slug = slugOf(c), url = `${SITE}/best/${slug}.html`;
  const { shown, gone } = appsFor(c.id);
  // The search term twice ("best X apps", "X tracker apps") when it fits in a search result, the H1 alone when not
  const long = t('Best {name} Apps in {y}: {name} Tracker Apps Compared', { name, y: YEAR });
  const title = long.length <= 65 ? long : t('Best {name} Apps in {y}', { name, y: YEAR });
  const desc = t('{name} apps compared for {y}: {apps}. Price, account, privacy label and what each one is best for, with dated sources. From the makers of Surfacing.', { name, y: YEAR, apps: listNames(['Surfacing', ...shown.map(x => x.app.name.replace(/:.*$/, '').replace(/ - .*$/, ''))]) });
  const verdict = a => BEST_FOR[a.key].replace(/^(A|An) /, m => m.toLowerCase()).replace(/^[A-Z](?![A-Z])/, m => m.toLowerCase());
  const picks = [`      <li><a href="#app-surfacing"><strong>Surfacing</strong><span>${h('Best free private tracker')}</span></a></li>`,
    ...shown.map(({ app: a }) => `      <li><a href="#${anchor(a)}"><strong>${esc(a.name.replace(/:.*$/, ''))}</strong><span>${h('Best for {x}', { x: verdict(a) })}</span></a></li>`)].join('\n');
  // Render in page order so sources number from the top down
  const cards = [surfCard(c), ...shown.map(({ app: a, general }) => card(a, general, c))].join('\n');
  const goneLine = gone.length ? `\n    <p class="bp-gone">${h('No longer in the stores:')} ${gone.map(a => `${esc(a.name)}${sup(a.conditions[c.id].src, a.name, a.conditions[c.id].checked)}`).join(', ')}.</p>` : '';
  const look = CHOOSE[c.id].slice(0, 3).map(([q]) => `      <li>${esc(q)}</li>`).join('\n');
  const sources = SRC.map((s, i) => `      <li id="src-${i + 1}"><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>. ${h('Checked {d}.', { d: [...s.dates].sort().join(' and ') })}</li>`).join('\n');
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': url, url, name: title, description: desc, inLanguage: LANG, dateModified: CHECKED,
      about: { '@id': APP_ID }, publisher: { '@id': ORG_ID }, isPartOf: { '@id': `${SITE}/#website` }, breadcrumb: { '@id': `${url}#crumbs` },
      mainEntity: { '@type': 'ItemList', name: title, itemListElement: ['Surfacing', ...shown.map(x => x.app.name)].map((n, i) => ({ '@type': 'ListItem', position: i + 1, name: n, url: `${url}#${i ? anchor(shown[i - 1].app) : 'app-surfacing'}` })) } },
    { '@type': 'BreadcrumbList', '@id': `${url}#crumbs`, itemListElement: [['Surfacing', `${SITE}/`], [t('Best apps'), HUB_URL], [name, url]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
    APP_LD, ORG,
  ] };
  const main = `<main class="cp-wrap">
  <div class="cp-crumbs" role="navigation" aria-label="${h('Breadcrumb')}"><a href="../">Surfacing</a><span aria-hidden="true">/</span><a href="./">${h('Best apps')}</a><span aria-hidden="true">/</span><span aria-current="page">${esc(short)}</span></div>

  <header class="cp-top">
    <h1>${h('Best {name} Apps in {y}', { name, y: YEAR })}</h1>
    <p class="bp-disclose">${h(DISCLOSE)}</p>
    <ol class="bp-picks">
${picks}
    </ol>
  </header>

  <section class="cp-sec" id="apps">
    <div class="bp-cards">
${cards}
    </div>${goneLine}
  </section>

  <section class="cp-sec" id="look">
    <h2>${h('What to look for')}</h2>
    <ul class="bp-look">
${look}
    </ul>
  </section>

  <section class="cp-sec" id="get">
    <h2>${h('Try Surfacing free')}</h2>
    <div class="cp-get">
      ${up(badges)}
    </div>
    <details class="bp-srcbox" id="sources">
      <summary>${h('Sources ({n})', { n: SRC.length })}</summary>
      <p>${h('US App Store and Google Play listings and each app\'s own site. Privacy labels are what each developer told the store. Surfacing version {v}. Full table:', { v: VERSION })} <a href="../compare.html#c-${c.id}">${h('Surfacing compared')}</a>.</p>
      <ol class="bp-sources">
${sources}
      </ol>
    </details>
  </section>

${CARE}
  <script>addEventListener('click',e=>{if(e.target.closest('a[href^="#src-"]'))document.getElementById('sources').open=true});if(location.hash.startsWith('#src-'))document.getElementById('sources').open=true;</script>
</main>`;
  return page({ url, title, desc, ld, main, source: `the Surfacing app ${VERSION}, compare-data/competitors.json (checked ${CHECKED}) and best-data/choose.json` });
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
    <p class="bp-disclose">${h('We make Surfacing. Facts about other apps are sourced on each page.')}</p>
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
  if (!html.includes('We make Surfacing')) throw new Error(`${path}: no disclosure`);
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
  console.log(`best/: ${Object.keys(pages).length} pages (${conds.length} conditions + index), year ${YEAR}, Surfacing ${VERSION}, facts of ${CHECKED}`);
}
