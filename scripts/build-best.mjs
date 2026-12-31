#!/usr/bin/env node
// best/<slug>.html: "Best <condition> apps" for every condition in the app, plus best/index.html linking them all.
// Short, scannable pages for the search "best <condition> app" / "<condition> tracker app". compare.html is the long
// version with every row; these pages are the quick picks.
//   SURFACING_APP=~/Projects/personal/surfacing node scripts/build-best.mjs
//   python3 scripts/build-best-og.py      then: one share image per page (best/img/og/<slug>.jpg)
// Needs Node 22.6+ (it imports the app's TypeScript directly, as build-compare.mjs does).
//
// Languages (operator 12/31: approved, translate and go live): every string of page text and every data line shown
// (verdicts, Good and Watch out lines, table cells, prices, notes) goes through t(), keyed by its English, from
// i18n/best/<lang>.json. node scripts/build-best.mjs --strings prints every key with an empty value (what a translator
// fills in). Kept in English on purpose and marked lang="en": app names, quotes from privacy policies and source titles.
// scripts/build-lang.mjs imports bestPages, bestLangs and writeBest (hreflang, globe, sitemap) like the condition pages.
// A language publishes the best pages once its catalog has every key; a page already published keeps publishing, with
// any key it lacks shown in English and listed by the build (the rule build-lang.mjs uses for the other pages).
//
// Where each part comes from:
//   Surfacing's questions per condition: the app (CONDITION_GROUPS, builtInFieldsFor, TRIGGER_CONDITIONS), at build time.
//   Surfacing's other facts: its store listings and its own pages, the same lines compare.html uses.
//   Every fact about another app: scripts/compare-data/competitors.json (sourced and dated per value). "named" picks the
//     apps per condition. A condition with fewer than two live named apps is filled from the general trackers.
//   "Best for": BEST_FOR below, two to five words per app, each one a restatement of that app's own sourced "type"
//     (what it is), and cited to the same sources. Never a rating, user count or price that is not in the JSON.
//   How to choose: scripts/best-data/choose.json, hand-written advice with no facts about other apps.
//   Account and clinician report cells competitors.json leaves Not confirmed, the Therapy or program column and display
//     names: scripts/best-data/facts.json (checked 2026-12-31, each with its source). No document = "Not listed by the
//     developer", and the entry's Sources says which documents were checked.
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
// The page's one "Updated" date: the day the store listings were read (table.json) and facts.json was checked. Byline,
// table note, JSON-LD dateModified and the sitemap's lastmod all use it.
const UPDATED = TABLE.checked;
// Best-page facts that fill what competitors.json leaves "Not confirmed" (account, clinician report), the "Therapy or
// program" column and the display names: scripts/best-data/facts.json, each value with its own source.
const FACTS = JSON.parse(readFileSync(join(HERE, 'best-data/facts.json'), 'utf8'));
const APP = resolve(process.env.SURFACING_APP || '');
if (!process.env.SURFACING_APP || !existsSync(join(APP, 'src/config/conditionFields.ts'))) { console.error('Set SURFACING_APP to the app repo.'); process.exit(2); }
const app = p => import(pathToFileURL(join(APP, p)).href);
const { CONDITION_GROUPS } = await app('src/types/index.ts');
const { builtInFieldsFor, TRIGGER_CONDITIONS } = await app('src/config/conditionFields.ts');
const VERSION = JSON.parse(readFileSync(join(APP, 'app.json'), 'utf8')).expo.version;
// The year in the H1: the build date's year, rolled forward in December so a year-end build does not ship last year.
// BEST_YEAR=2027 overrides.
// Title year (operator 12/31): the year the reader is in. Publishers roll evergreen "best X apps" titles in late December,
// so pages checked 2026-12-31 that go live in January say 2027. Every date ON the page is the one UPDATED date below.
const NOW = new Date();
const YEAR = Number(process.env.BEST_YEAR) || NOW.getFullYear() + (NOW.getMonth() === 11 ? 1 : 0);
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']'); // barred house-wide
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ── Text: t() looks each English string up in i18n/best/<lang>.json (see the top) ──
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
export const RTL = new Set(['ar', 'ur', 'fa', 'he', 'prs', 'ps']); // the same set as build-lang.mjs
const LANG_NAMES = JSON.parse(readFileSync(join(ROOT, 'i18n/languages.json'), 'utf8'));
const catOf = l => (existsSync(join(ROOT, `i18n/best/${l}.json`)) ? JSON.parse(readFileSync(join(ROOT, `i18n/best/${l}.json`), 'utf8')) : {});
let LANG = 'en', CAT = {}, MISS = new Set(), KEYS = null;
const hasWords = s => /\p{L}{2}/u.test(String(s).replace(/\{\w+\}/g, ''));
/** One string of page text: its translation (the English when the catalog lacks it, noted in MISS), then {x} filled. */
const t = (s, v = {}) => {
  if (s == null || s === '' || !hasWords(s)) return fill(String(s ?? ''), v);
  KEYS?.add(s);
  let x = s;
  if (LANG !== 'en') { if (CAT[s]) x = CAT[s]; else MISS.add(s); }
  return fill(x, v);
};
const h = (s, v) => esc(t(s, v));
/** Page text with HTML in its placeholders: the template is escaped, then each {x} gets the HTML given for it. */
const hx = (s, html = {}, v = {}) => esc(t(s, v)).replace(/\{(\w+)\}/g, (m, k) => (k in html ? html[k] : m));
/** Text kept in English on purpose (source titles, quotes, app names inside translated pages). */
const en = s => (LANG === 'en' ? esc(s) : `<span lang="en"${RTL.has(LANG) ? ' dir="ltr"' : ''}>${esc(s)}</span>`);
// The comma before "checked {d}" after a source title: the Arabic-script comma where the page uses one
// Sentence-case languages: a title-form name inside a sentence starts lowercase (acronyms stay)
const MIDCASE = new Set(['es', 'pt', 'ca', 'it']);
const inName = s => (MIDCASE.has(LANG) && !/^\p{Lu}{2}/u.test(s) ? s.charAt(0).toLocaleLowerCase(LANG) + s.slice(1) : s);
const COMMA = () => (SEP[LANG] === '، ' ? '، ' : ', ');
// Lists ("A, B and C"): the joiner from the catalog, the comma by script
const SEP = { ja: '、', 'zh-Hans': '、', 'zh-Hant': '、', ar: '، ', fa: '، ', ur: '، ', prs: '، ', ps: '، ' };
const listNames = xs => xs.length < 2 ? (xs[0] || '') : t('{a} and {b}', { a: xs.slice(0, -1).join(SEP[LANG] || ', '), b: xs[xs.length - 1] });
/** A page path in this language when the site has it there, else the English page (compare, privacy, hipaa are English). */
const L = path => {
  if (LANG === 'en') return `../${path}`;
  const f = path.split('#')[0] || 'index.html';
  return existsSync(join(ROOT, LANG, f.endsWith('/') ? f + 'index.html' : f)) ? `/${LANG}/${path}` : `/${path}`;
};
const HOME = () => (LANG === 'en' ? '../' : existsSync(join(ROOT, LANG, 'index.html')) ? `/${LANG}/` : '/');
// Long dates through the catalog ("December 31, 2026" is a key): every language writes its own, Intl lacks some of them
const LONG_DATE_EN = d => new Date(`${d}T12:00:00Z`).toLocaleString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
const LONG_DATE = d => t(LONG_DATE_EN(d));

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
// The full name for search intent (reviewers 12/31: gad.html never said "generalized anxiety disorder"): the title,
// the description and the subtitle use it. Sentence case; the title gets it title-cased, or the short name when the
// full one would push the title past 60 characters.
const FULL = {
  acute_stress: 'Acute stress disorder', adhd: 'Attention deficit hyperactivity disorder (ADHD)', adjustment: 'Adjustment disorder',
  agoraphobia: 'Agoraphobia', anorexia: 'Anorexia nervosa', arfid: 'Avoidant/restrictive food intake disorder (ARFID)',
  autism: 'Autism spectrum disorder', bdd: 'Body dysmorphic disorder (BDD)', bed: 'Binge eating disorder (BED)', bipolar: 'Bipolar disorder',
  bpd: 'Borderline personality disorder (BPD)', bulimia: 'Bulimia nervosa', chronic_pain: 'Chronic pain', contamination_ocd: 'Contamination OCD',
  cyclothymia: 'Cyclothymia (cyclothymic disorder)', dissociative: 'Dissociation and depersonalization', dysthymia: 'Persistent depressive disorder (dysthymia)',
  excoriation: 'Skin picking disorder (excoriation)', gad: 'Generalized anxiety disorder (GAD)', gambling: 'Gambling disorder (gambling addiction)',
  grief: 'Grief and bereavement', harm_ocd: 'Harm OCD (intrusive thoughts)', health_anxiety: 'Health anxiety (illness anxiety disorder)',
  ied: 'Intermittent explosive disorder (IED)', insomnia: 'Insomnia', mdd: 'Depression (major depressive disorder)', migraine: 'Migraine',
  nail_biting: 'Nail biting', ocd: 'Obsessive-compulsive disorder (OCD)', odd: 'Oppositional defiant disorder (ODD)', panic: 'Panic disorder',
  panic_attack: 'Panic attacks', pmdd: 'Premenstrual dysphoric disorder (PMDD)', ptsd: 'Post-traumatic stress disorder (PTSD) and complex PTSD',
  relationship_ocd: 'Relationship OCD (ROCD)', rsd: 'Rejection sensitive dysphoria (RSD)', sad: 'Seasonal affective disorder (SAD)',
  schizophrenia: 'Psychosis and schizophrenia', scrupulosity: 'Scrupulosity (religious OCD)', social_anxiety: 'Social anxiety disorder',
  specific_phobia: 'Specific phobia', substance_use: 'Substance use disorder (SUD)', symmetry_ocd: 'Symmetry and ordering OCD',
  tourette: 'Tourette syndrome and tic disorders', trich: 'Trichotillomania (hair pulling disorder)',
  type1_diabetes: 'Type 1 diabetes distress and mood', type2_diabetes: 'Type 2 diabetes distress and mood',
};
// Where the title-cased full name reads wrong or runs long, the title's own wording
const FULL_TITLE = { ptsd: 'PTSD and Complex PTSD', type1_diabetes: 'Type 1 Diabetes Mood and Distress', type2_diabetes: 'Type 2 Diabetes Mood and Distress' };
for (const c of conds) if (!FULL[c.id]) throw new Error(`${c.id}: no full name in FULL`);
const titleCase = s => s.split(' ').map(w => (/^[A-Z0-9(]{2,}/.test(w) || /^(and|or|of|for|the)$/.test(w) ? w : w.replace(/^\(?[a-z]/, m => m.toUpperCase()).replace(/-[a-z]/g, m => m.toUpperCase()))).join(' ');
// The condition's name inside a sentence: lower case unless it starts with an acronym (OCD, PTSD, ADHD, ROCD)
const mid = s => (/^[A-Z]{2,}/.test(s) || /^Type \d/.test(s) ? s : s[0].toLowerCase() + s.slice(1));
// English keys (catalog keys) and their translations
const nameEn = c => NAME[c.id] || titleCase(copy[c.id].short);
const midEn = c => mid(copy[c.id].short);
const fullEn = c => FULL[c.id], fullMidEn = c => mid(FULL[c.id]), fullTitleEn = c => FULL_TITLE[c.id] || titleCase(FULL[c.id]);
const nameOf = c => t(nameEn(c)), midOf = c => t(midEn(c)), fullOf = c => t(fullEn(c)), fullMidOf = c => t(fullMidEn(c)), fullTitleOf = c => t(fullTitleEn(c));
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
const NL = 'Not listed by the developer'; // the one wording for a fact no document settles (Sources says what was checked)
const PROGRAMS = ['Therapy', 'Care team link', 'Guided program', 'Self-help tools', 'No'];
for (const a of DATA.apps.filter(x => x.available)) if (!PROGRAMS.includes(FACTS.program[a.key])) throw new Error(`facts.json program has no value for ${a.key}`);
for (const [f, o] of [['account', FACTS.account], ['report', FACTS.report]]) for (const [k, x] of Object.entries(o)) {
  if (!BYKEY[k]?.available) throw new Error(`facts.json ${f} lists ${k}, not a live app`);
  if (x.v === NL ? !x.docs?.length : !/^https?:\/\//.test(x.src || '')) throw new Error(`facts.json ${f}.${k}: needs src (or docs for ${NL})`);
}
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
// Surfacing's own claims cite Surfacing's own pages, the way every other app's facts cite theirs (operator 12/31:
// "always source our sites"). Each label says which claim on the page the source backs. Only pages in this repo.
const SKEY = {
  's-dl': ['Surfacing: download page (free, no subscriptions or paywalls, no account, iPhone and Android)', `${SITE}/download.html`],
  's-home': ['Surfacing: home page (ad-free, paywall-free, no account)', `${SITE}/`],
  's-priv': ['Surfacing: privacy policy (collects no data, no account, entries stay on the phone, no cloud backup, a tracking tool that does not replace care)', `${SITE}/privacy.html`],
  's-as': ['Surfacing on the App Store (privacy label, price, rating)', APP_STORE],
  's-play': ['Surfacing on Google Play, Data safety (no data collected or shared)', 'https://play.google.com/store/apps/datasafety?id=com.surfacing.app&hl=en_US'],
  's-sample': ['Surfacing: a sample clinician report (charts, filters and a chart builder)', `${SITE}/sample-report.html`],
  's-clin': ['Surfacing for clinicians (the report is free and opens in any browser, nothing to install; not a medical device)', `${SITE}/clinicians.html`],
  's-hipaa': ['Surfacing: HIPAA-aligned design (AES-256 encryption on the phone, no servers)', `${SITE}/hipaa.html`],
};
// The order Surfacing's entry lists them, after its condition page
const SURF_SRC = ['s-dl', 's-home', 's-priv', 's-as', 's-play', 's-sample', 's-clin', 's-hipaa'];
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
/** The Account cell, the same in the table and the card: facts.json where it settles it, else competitors.json's line. */
const accountOf = a => FACTS.account[a.key]?.v || (/^Yes\b/.test(a.account.v) ? 'Required' : /^No\b/.test(a.account.v) ? (/\boptional\b/i.test(a.account.v) ? 'Optional' : 'Not needed') : NL);
const shortName = a => FACTS.names[a.key] || VOICE[a.key].short || (a.name.match(/\(([^)]+)\)$/)?.[1]) || a.name.replace(/:.*$/, '').replace(/ - .*$/, '');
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
const TILE_IMG = Object.fromEntries(DATA.apps.filter(a => existsSync(join(ROOT, 'best/img/icons', `${a.key}.webp`))).map(a => [a.key, `/best/img/icons/${a.key}.webp`]));
const tile = (a, size = '') => TILE_IMG[a.key]
  ? `<img class="bp-tile${size} bp-icon" src="${esc(TILE_IMG[a.key])}" width="64" height="64" alt="" loading="lazy" decoding="async">`
  : `<span class="bp-tile${size}" style="--h:${hue(a.key)}" aria-hidden="true">${esc(shortName(a).replace(/^The /, '')[0])}</span>`;
const usTile = (size = '') => `<img class="bp-tile${size} bp-icon" src="/assets/icon-180.png?v=4" width="180" height="180" alt="">`;
const ext = ' target="_blank" rel="noopener"';
const BYLINE = () => `<p class="bp-by"><span><strong>${h('By the Surfacing team')}</strong> · ${h('Updated')} <time datetime="${UPDATED}">${esc(LONG_DATE(UPDATED))}</time></span></p>`;
const lists = (good, watch) => `<div class="bp-gw">
        <div><h3>${h('Good')}</h3><ul class="bp-good">${good.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <div><h3>${h('Watch out')}</h3><ul class="bp-watch">${watch.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      </div>`;
const specs = rows => `<dl class="bp-spec">${rows.map(([k, v]) => `<div><dt>${h(k)}</dt><dd>${h(v)}</dd></div>`).join('')}</dl>`;
/** The per-entry sources toggle; each link also gets its number in the global list at the bottom. */
// Source titles stay English (lang="en"); notes are HTML already
const srcToggle = (items, name, notes = []) => `<details class="bp-esrc"><summary>${h('Sources')}</summary><ul>${items.map(([url, date, label]) => { const n = num(url, name, date, label); return `<li><a href="${esc(url)}"${ext}>${en(SRC[n - 1].label)}</a>${COMMA()}${h('checked {d}', { d: LONG_DATE(date) })}</li>`; }).join('')}</ul>${notes.map(x => `<p>${x}</p>`).join('')}</details>`;

// ── Surfacing ────────────────────────────────────────────────────────────────
const SKIP = new Set(['social_context', 'medication_taken']); // asked by most conditions; the condition page lists them
const nQuestions = id => (TRIGGER_CONDITIONS.has(id) ? 1 : 0) + builtInFieldsFor(id).filter(f => !SKIP.has(f.key)).length;
// Real phone screenshots, operator's rule (12/31): 1 = the condition's journal entry, 2 = its dashboard. From the
// condition's own set (scripts/condition-shots.json, built by build-condition-shots.py); best-data/shots.json says
// which position is which. A condition without its own set gets the generic store entry and dashboard shots
// (SHOT_GAPS lists them; capture theirs, then rerun build-condition-shots.py).
const ALL_SHOTS = JSON.parse(readFileSync(join(HERE, 'condition-shots.json'), 'utf8'));
// A language with its own captured set (de, es, fr, it, ja) shows its own screens; the rest show the English set, alt translated
const SHOT_KEYS = JSON.parse(readFileSync(join(HERE, 'best-data/shots.json'), 'utf8'));
export const SHOT_GAPS = [];
const shotsFor = (slug, c0) => {
  const own = ALL_SHOTS[LANG]?.[slug], xs = own || ALL_SHOTS.en?.[slug], k = SHOT_KEYS[slug];
  // Alt text: the captured set's own caption in English and in a language with its own set; elsewhere what the shot shows
  const alts = [t('Surfacing journal entry for {name}', { name: midOf(c0) }), t('Surfacing dashboard for {name}', { name: midOf(c0) })];
  if (xs && k && xs[k.entry] && xs[k.dashboard]) return [xs[k.entry], xs[k.dashboard]].map((x, i) => ({ src: x.src, full: x.full || x.src, w: x.w, h: x.h, alt: own || LANG === 'en' ? x.alt : alts[i] }));
  if (!SHOT_GAPS.includes(slug)) SHOT_GAPS.push(slug);
  return ['journal-entry', 'intensity-trend'].map(key => STORE_SHOTS.find(s => s.file.includes(`-${key}.`))).map((s, i) => ({ src: `/${s.file}`, full: `/${s.file}`, w: s.width, h: s.height, alt: LANG === 'en' ? s.caption : alts[i] }));
};
const surfLines = c => {
  const v = VOICE.surfacing, n = nQuestions(c.id), short = midOf(c);
  return { verdict: t(v.verdict, { name: short }), good: (n ? v.good : v.goodNone).map(x => t(x, { n, name: short })), watch: v.watch.map(x => t(x)) };
};
const surfEntry = (c, rank) => {
  const slug = slugOf(c), short = midOf(c), LN = surfLines(c), page = `${SITE}/conditions/${slug}.html`;
  return `    <article class="bp-entry bp-us" id="app-surfacing">
      <p class="bp-kick"><span class="bp-rank">${String(rank).padStart(2, '0')}</span>${h('Best free private tracker')}<span class="bp-ours">${h('Ours')}</span></p>
      <h2 class="bp-name"><a href="${L('download.html')}">${usTile('')}<span>Surfacing</span></a></h2>
      <p class="bp-verdict">${esc(LN.verdict)}</p>
      ${shotFigs(shotsFor(slug, c))}
      ${lists(LN.good, LN.watch)}
      ${specs([['Price', VOICE.surfacing.price], ['Account', 'Not needed'], ['Collects', 'Data Not Collected'], ['Platforms', VOICE.surfacing.platforms]])}
      <p class="bp-act"><a class="bp-btn" href="${L('download.html')}">${h('Get Surfacing free')}</a><span class="bp-also"><a href="${APP_STORE}"${ext}>App Store</a> · <a href="${PLAY_STORE}"${ext}>Google Play</a> · <a href="${L(`conditions/${slug}.html`)}">${h('What it asks for {name}', { name: short })}</a></span></p>
      ${srcToggle([[page, UPDATED, `Surfacing: the ${midEn(c)} page (the questions it asks, from the app, version ${VERSION})`], ...SURF_SRC.map(k => [SKEY[k][1], UPDATED])], 'Surfacing')}
    </article>`;
};

// ── One other app ────────────────────────────────────────────────────────────
const anchor = a => `app-${a.key}`;
// "Best for {x}" and "For {x}, look at ...": the lower-case form is its own catalog key
const verdictFor = a => t(BEST_FOR[a.key].replace(/^(A|An) /, m => m.toLowerCase()).replace(/^[A-Z](?![A-Z])/, m => m.toLowerCase()));
const entry = (a, general, c, rank) => {
  const v = VOICE[a.key], L = linksFor(a), main = L.site || L.apple || L.play;
  const facts = ['type', 'what', 'price', 'account', 'data', 'apple', 'platforms'].map(k => a[k]).filter(x => x?.src);
  const items = [...new Map(facts.flatMap(f => f.src.map(u => [u, [u, f.checked || CHECKED]]))).values()];
  for (const x of [FACTS.account[a.key], FACTS.report[a.key]]) if (x?.src && !items.some(i => i[0] === x.src)) items.push([x.src, x.checked]);
  for (const [u, label, d] of v.src || []) if (!items.some(i => i[0] === u)) items.push([u, d || UPDATED, label]);
  const unlisted = [['Account', FACTS.account[a.key]], ['Clinician report', FACTS.report[a.key]]].filter(([, x]) => x?.v === NL);
  for (const [, x] of unlisted) for (const [u, label] of x.docs) if (!items.some(i => i[0] === u)) items.push([u, x.checked, label]);
  return `    <article class="bp-entry" id="${anchor(a)}">
      <p class="bp-kick"><span class="bp-rank">${String(rank).padStart(2, '0')}</span>${h('Best for {x}', { x: verdictFor(a) })}</p>
      <h2 class="bp-name"><a href="${esc(main)}"${ext}>${tile(a)}<span>${esc(shortName(a))}</span></a></h2>${general ? `\n      <p class="bp-gen">${h('A general tracker, not made for {name}.', { name: midOf(c) })}</p>` : ''}
      <p class="bp-verdict">${h(v.verdict)}</p>${appShots(a)}
      ${lists(v.good.slice(0, 2).map(x => t(x)), v.watch.map(x => t(x)))}
      ${specs([['Price', v.price], ['Account', accountOf(a)], ['Collects', dataOf(a)], ['Platforms', v.platforms]])}${v.quote ? `\n      <blockquote class="bp-quote"><p>${h(v.quote.lead)} ${LANG === 'en' ? '' : `<span lang="en"${RTL.has(LANG) ? ' dir="ltr"' : ''}>`}\u201c${esc(v.quote.text)}\u201d${LANG === 'en' ? '' : '</span>'}</p><cite><a href="${esc(v.quote.url)}"${ext}>${en(v.quote.label)}</a>${COMMA()}${h('checked {d}', { d: LONG_DATE(v.quote.checked) })}</cite></blockquote>` : ''}
      <p class="bp-act"><a class="bp-btn bp-btn2" href="${esc(main)}"${ext}>${h('Visit {name}', { name: shortName(a) })}</a>${L.apple || L.play ? `<span class="bp-also">${[L.apple && `<a href="${esc(L.apple)}"${ext}>App Store</a>`, L.play && `<a href="${esc(L.play)}"${ext}>Google Play</a>`].filter(Boolean).join(' · ')}</span>` : ''}</p>
      ${srcToggle(items, a.name, unlisted.map(([k, x]) => hx('{k}: not listed by the developer. Checked {d}: {docs}.', { docs: en(x.docs.map(d => d[1]).join('; ')) }, { k: t(k), d: LONG_DATE(x.checked) })))}
    </article>`;
};

// ── The table at the top: one row per app on the page, every cell from table.json, competitors.json or facts.json ──
// table.json (scripts/fetch-best-store.py): App Store listing, rating, privacy label headings; Google Play listing and
// its "Contains ads" label. competitors.json: price (voice.json's short line of it). facts.json: account, clinician
// report where competitors.json has no answer, and the Therapy or program column. Unknown = NL. Never a guess.
const store = k => { const r = TABLE.apps[k]; if (!r) throw new Error(`best-data/table.json has no ${k} (rerun scripts/fetch-best-store.py)`); return r; };
/** Data collected, the same in the table and the card: the top heading of the App Store privacy label (table.json). */
const dataOf = a => {
  const as = store(a.key).appStore;
  if (!as) return 'No App Store listing';
  if (as.privacy?.[0]) return as.privacy[0];
  const s = appleShort(a.apple.v);
  return s === 'Not confirmed' ? NL : s;
};
const reportOf = a => FACTS.report[a.key]?.v || (v => /^Yes\b/.test(v) ? (/\bpaid\b/i.test(v) && !/\bfree\b/i.test(v) ? 'Yes, paid' : 'Yes') : /^Partly\b/.test(v) ? 'Partly' : NL)(a.report?.v || '');
const rating = as => !as ? 'No App Store listing' : as.country !== 'us' ? 'No US listing' : as.ratingCount ? `${as.rating.toFixed(1)} (${as.ratingCount.toLocaleString('en-US')})` : 'No ratings yet';
// The table's short wording (operator 12/31: "the table is a little wide"). Same facts as the cards, in fewer words;
// the store each column comes from, and what each short value means, is in the notes at the bottom of the page.
const SHORT_NL = 'Not listed';
const tPrice = v => v.replace(/ a month\b/g, '/mo').replace(/ a year\b/g, '/yr').replace(/ a week\b/g, '/wk');
const tData = v => v === NL ? SHORT_NL : v === 'No App Store listing' ? 'No listing' : (x => x[0] + x.slice(1).toLowerCase())(v.replace(/^Data /, ''));
const tShort = v => v === NL ? SHORT_NL : v;
const tRating = v => v === 'No App Store listing' ? 'No listing' : v === 'No ratings yet' ? 'No ratings' : v;
// Every column: [header, cell for Surfacing, cell for another app]. Platforms is added per page (see glance).
const COLS = [
  ['Price', () => 'Free, nothing to buy', a => tPrice(VOICE[a.key].price)],
  ['Account', () => 'Not needed', a => tShort(accountOf(a))],
  ['Ads', () => 'No', a => { const p = store(a.key).play; return p?.listed ? (p.containsAds ? 'Yes' : 'No') : 'No listing'; }],
  ['Data', () => 'Not collected', a => tData(dataOf(a))],
  ['Report', () => 'Yes, free', a => tShort(reportOf(a))],
  ['Program', () => FACTS.program.surfacing, a => FACTS.program[a.key]],
  ['Rating', () => rating(store('surfacing').appStore), a => tRating(rating(store(a.key).appStore))],
];
// Both store columns said Yes in nearly every row, so the table shows platforms only when they differ on the page,
// and then as one column with the card's own line (so the table and the card always agree).
const onBoth = a => { const r = store(a.key); return r.appStore?.country === 'us' && !!r.play?.listed; };
const GOOD = { Account: ['Not needed'], Ads: ['No'], Data: ['Not collected'] };
const cellClass = (col, v) => v === SHORT_NL ? ' class="bp-ns"'
  : (col === 'Report' && /^Yes/.test(v)) || (col === 'Program' && !['No', 'Self-help tools'].includes(v)) ? ' class="bp-y"'
  : GOOD[col]?.includes(v) ? ' class="bp-g"' : col === 'Price' ? ' class="bp-pr"' : col === 'Platforms' ? ' class="bp-pf"' : col === 'Rating' ? ' class="bp-rt"' : '';
export let NOT_STATED = 0;
const glance = shown => {
  const cols = shown.every(x => onBoth(x.app)) ? COLS : [...COLS.slice(0, 4), ['Platforms', () => VOICE.surfacing.platforms, a => VOICE[a.key].platforms], ...COLS.slice(4)];
  const rows = [['Surfacing', 'app-surfacing', true, cols.map(c => c[1]())], ...shown.map(({ app: a }) => [shortName(a), anchor(a), false, cols.map(c => c[2](a))])];
  for (const [n, , , cells] of rows) cells.forEach((x, i) => { if (!x) throw new Error(`${n}: empty ${cols[i][0]} cell`); });
  NOT_STATED += rows.reduce((n, r) => n + r[3].filter(x => x === SHORT_NL).length, 0);
  return `  <div class="bp-wide bp-glance">
    <h2 class="bp-h">${h('Side by side')}</h2>
    <p class="bp-swipe" aria-hidden="true">${h('Swipe the table for more columns')} <span>${RTL.has(LANG) ? '\u2190' : '\u2192'}</span></p>
    <div class="bp-tscroll">
    <div class="bp-tablewrap" tabindex="0" role="region" aria-label="${h('Comparison table, scrolls sideways')}">
    <table class="bp-table bp-gt${cols.length > COLS.length ? ' bp-gt9' : ''}">
      <thead><tr><th scope="col">${h('App')}</th>${cols.map(c => `<th scope="col">${h(c[0])}</th>`).join('')}</tr></thead>
      <tbody>
${rows.map(([n, id, ours, cells]) => `        <tr${ours ? ' class="bp-usrow"' : ''}><th scope="row"><a href="#${id}">${esc(n)}</a>${ours ? `<span class="bp-ours">${h('Ours')}</span>` : ''}</th>${cells.map((x, i) => `<td${cellClass(cols[i][0], x)}>${h(x)}</td>`).join('')}</tr>`).join('\n')}
      </tbody>
    </table>
    </div>
    </div>
    <p class="bp-tmark"><a href="#notes">${h('* What each column means, and when it was checked: notes at the bottom')}</a></p>
    <ul class="bp-jump" aria-label="${h('Jump to an app')}">${[['app-surfacing', usTile('-s'), 'Surfacing'], ...shown.map(({ app: a }) => [anchor(a), tile(a, '-s'), shortName(a)])].map(([id, img, n], i) => `<li><a href="#${id}"><b>${i + 1}</b>${img}${esc(n)}</a></li>`).join('')}</ul>
  </div>`;
};
// The notes at the bottom of a condition page (operator 12/31: disclaimers and the data checked and data collected
// labels go at the bottom): the table's column notes, then the treatment and crisis line.
const notesFor = c => {
  const cols = [
    ['Checked', t('Store details checked {d}. Prices and ratings change.', { d: LONG_DATE(UPDATED) })],
    ['Data', t('The top heading of each app\'s App Store privacy label, which is what the developer told Apple: Not collected, Not linked to you, Linked to you, or Used to track you. No listing: the app is not on the App Store.')],
    ['Ads', t('Google Play\'s "Contains ads" label, the only store that shows one. No listing: the app is not on Google Play.')],
    ['Rating', t('The US App Store rating, with the number of ratings in brackets.')],
    ['Account', t('Has sign-in: the developer describes signing in but not whether you must.')],
    ['Report', t('Partly: an export you can share, such as CSV or PDF, with no feature for a clinician stated.')],
    ['Program', t('What the listing says the app offers beyond tracking: therapy, a link to a care team, a guided program or self-help tools.')],
    ['Not listed', t('The developer\'s own documents do not say. Each app\'s Sources lists what was checked.')],
    ['Surfacing', t('Each fact about Surfacing cites Surfacing\'s own pages and store listings, in its Sources and in the list below.')],
  ];
  return `    <section class="bp-notes" id="notes">
      <h2 class="bp-h">${h('Notes')}</h2>
      <dl class="bp-ndl">${cols.map(([k, v]) => `<div><dt>${h(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <p class="bp-crisis">${h('Apps are not a substitute for treatment. In a crisis in the US, call or text 988; elsewhere, contact local emergency services.')}${ED.has(c.id) ? ` ${h('With an eating disorder, decide with your treatment team what, and whether, to track: for some people logging food works against recovery.')}` : ''}</p>
    </section>`;
};
// Each other app's first two App Store listing screenshots (best/img/apps, from table.json), shown like Surfacing's.
const shotFigs = (xs, cap = '') => `<div class="bp-shots">${xs.map(s => `<figure><button type="button" class="bp-zoom" data-full="${esc(s.full)}" aria-label="${h('Open full size')}"><img src="${esc(s.src)}"${s.full !== s.src ? ` srcset="${esc(s.src)} ${s.sw || 390}w, ${esc(s.full)} ${s.fw || 900}w" sizes="(max-width: 760px) 62vw, 260px"` : ''} width="${s.w}" height="${s.h}" loading="lazy" decoding="async" alt="${esc(s.alt)}"></button></figure>`).join('')}</div>${xs.length > 1 ? `<p class="bp-shotswipe" aria-hidden="true">${h('Swipe for the next screenshot')} ${RTL.has(LANG) ? '\u2190' : '\u2192'}</p>` : ''}${cap ? `<p class="bp-shotcap">${esc(cap)}</p>` : ''}`;
export const SHOTLESS = new Set();
const appShots = a => {
  const xs = (TABLE.apps[a.key]?.shots || []).filter(s => existsSync(join(ROOT, 'best', s.src)) && existsSync(join(ROOT, 'best', s.full)));
  if (xs.length < 2) { SHOTLESS.add(a.key); return ''; }
  return `\n      ${shotFigs(xs.slice(0, 2).map(s => ({ ...s, src: `/best/${s.src}`, full: `/best/${s.full}`, sw: 360, fw: 720, alt: t('{app} App Store screenshot', { app: shortName(a) }) })), t('Screenshot from the App Store listing'))}`;
};

// ── Site chrome, copied from download.html (as compare.html and the condition pages do) ──
// Each language's nav and footer from its own /<lang>/download.html (built first by build-lang.mjs)
const shells = {};
const chromeOf = l => (shells[l] ||= (() => {
  const shell = readFileSync(join(ROOT, l === 'en' ? '' : l, 'download.html'), 'utf8');
  const navHtml = shell.slice(shell.indexOf('<nav>'), shell.indexOf('</div>', shell.indexOf('<div class="mobile-menu">')) + 6).replace(/ class="active"/g, '').replace(/ class="nav-cta active"/g, ' class="nav-cta"');
  // Footer column titles are h5 site-wide; here they are h2 (styled the same) so the outline after the article skips no level
  const footer = shell.slice(shell.indexOf('<footer>'), shell.indexOf('</footer>') + 9).replace(/<h5>([^<]*)<\/h5>/g, '<h2 class="bp-fh">$1</h2>');
  const badges = footer.slice(footer.indexOf('<div class="footer-badges-row">'), footer.indexOf('<div class="footer-bottom">')).trim().replace(/<\/div>\s*<\/div>\s*$/, '</div>');
  if (!navHtml.includes('mobile-menu') || !footer.includes('footer-bottom') || !badges.includes('store-badge')) throw new Error(`site chrome not found in ${l}/download.html`);
  return { navHtml, footer, badges };
})());
const up = s => s.replace(/(href|src)="(?!https?:|\/|#|mailto:|tel:)([^"]+)"/g, '$1="../$2"');
const css = readFileSync(join(ROOT, 'css/conditions.css'), 'utf8');
const cssV = [...css].reduce((x, ch) => (x * 31 + ch.charCodeAt(0)) >>> 0, 7).toString(16);

const STYLE = `<style>
/* Light article body inside the dark site chrome. Swap these variables for a dark variant. */
.bp-paper { --p-bg: #FBFAF7; --p-ink: #1F2328; --p-mute: #5B6470; --p-line: #E4E1DA; --p-acc: #0E8A7E; --p-acc2: #1F6FEB; --p-soft: #F2F0EA; --p-warm: #FBF3EA;
  --serif: "Source Serif 4", Georgia, "Times New Roman", serif;
  background: radial-gradient(1100px 520px at 12% 0, rgba(78,205,196,.10), transparent 70%), radial-gradient(900px 480px at 92% 6%, rgba(31,111,235,.06), transparent 70%), linear-gradient(180deg, #F4F7F6 0, var(--p-bg) 900px), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .035 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"), var(--p-bg); color: var(--p-ink); font-size: 17px; line-height: 1.6; padding: calc(var(--nav-h) + 28px) 20px 80px; }
body:has(.bp-paper) nav { background: #050D1E; border-bottom-color: var(--border); }
.bp-paper section { padding: 0; }
.bp-paper section.bp-cta { padding: 32px; }
.bp-paper a { color: var(--p-acc2); }
.bp-col { max-width: 760px; margin: 0 auto; }
.bp-head { position: relative; }
.bp-head::before { content: ""; position: absolute; z-index: 0; inset: -60px -18% -30px; pointer-events: none;
  background: radial-gradient(30% 60% at 30% 50%, rgba(14,138,126,.11), transparent 70%), radial-gradient(26% 55% at 70% 40%, rgba(31,111,235,.07), transparent 70%); }
.bp-head > * { position: relative; }
.bp-name a { display: inline-flex; align-items: center; gap: 16px; color: inherit !important; text-decoration: none; }
.bp-name a:hover span { text-decoration: underline; text-decoration-thickness: 2px; text-underline-offset: 4px; }
/* Each app is its own card on the paper (operator 12/31: make it easy to tell when one app ends and the next begins) */
.bp-entries > .bp-entry:nth-child(even) { background: #FDFDFB; }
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
.bp-crumbs span[aria-current] { margin: 0; }
.bp-eyebrow { margin: 28px 0 8px; font-size: 13px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--p-acc); }
.bp-paper h1 { font-family: var(--serif); font-size: clamp(36px, 5vw, 50px); line-height: 1.08; letter-spacing: -0.02em; font-weight: 700; margin: 0; color: var(--p-ink); }
.bp-dek { font-size: 19px; color: #3D444D; margin: 14px 0 0; max-width: 62ch; }
.bp-by { display: flex; align-items: center; gap: 10px; margin: 20px 0 0; font-size: 14px; color: var(--p-mute); }
.bp-by strong { color: var(--p-ink); font-weight: 600; }
.bp-by-dark { color: var(--text3); } .bp-by-dark strong { color: var(--text); }
.bp-tile, .bp-tile-s { display: inline-flex; align-items: center; justify-content: center; flex: none; width: 64px; height: 64px; border-radius: 22%; color: #fff; font-weight: 800; font-size: 28px; font-family: var(--serif);
  background: linear-gradient(145deg, hsl(var(--h) 28% 52%), hsl(var(--h) 30% 36%)); }
.bp-tile-s { width: 40px; height: 40px; font-size: 18px; border-radius: 10px; }
img.bp-icon { background: none; object-fit: cover; }
.bp-ours { display: inline-block; margin-left: 8px; padding: 1px 8px; border-radius: 6px; background: var(--p-acc); color: #fff; font-size: 11px; font-weight: 700; letter-spacing: .06em; vertical-align: 2px; }
.bp-crisis { margin: 32px 0 0; padding: 18px 20px; background: var(--p-warm); border-radius: 12px; font-size: 15.5px; color: #4A3B2A; }
.bp-entry { position: relative; padding: 0 40px 32px; margin: 40px -40px 0; background: #fff; border: 1px solid var(--p-line); border-radius: 18px; box-shadow: 0 1px 2px rgba(20,30,40,.04), 0 10px 30px rgba(20,30,40,.06); scroll-margin-top: calc(var(--nav-h) + 12px); overflow: hidden; }
.bp-entries > .bp-entry:first-child { margin-top: 32px; }
.bp-entry > .bp-kick { margin: 0 -40px 24px; padding: 14px 40px; background: var(--p-soft); border-bottom: 1px solid var(--p-line); }
.bp-entry.bp-us { border-color: rgba(14,138,126,.45); box-shadow: 0 1px 2px rgba(20,30,40,.04), 0 12px 34px rgba(14,138,126,.12); }
.bp-entry.bp-us > .bp-kick { background: linear-gradient(90deg, rgba(14,138,126,.14), rgba(14,138,126,.05)); border-bottom-color: rgba(14,138,126,.25); }
.bp-entry .bp-rank { font-size: 34px; font-weight: 600; color: var(--p-acc); }
.bp-jump { display: flex; flex-wrap: wrap; gap: 8px; margin: 14px 0 0; padding: 0; list-style: none; }
.bp-jump a { display: inline-flex; align-items: center; gap: 8px; min-height: 36px; padding: 4px 12px 4px 5px; border-radius: 999px; background: #fff; border: 1px solid var(--p-line); color: var(--p-ink) !important; font-size: 14px; font-weight: 600; text-decoration: none; }
.bp-jump a:hover { border-color: var(--p-acc); }
.bp-jump b { font-family: var(--serif); font-weight: 600; color: var(--p-acc); font-size: 14px; min-width: 18px; text-align: right; }
.bp-jump img, .bp-jump .bp-tile-s { width: 26px; height: 26px; border-radius: 7px; font-size: 13px; }
.bp-kick { margin: 0 0 14px; display: flex; align-items: baseline; gap: 12px; font-size: 13px; font-weight: 700; letter-spacing: .08em; text-transform: uppercase; color: var(--p-acc); }
.bp-rank { font-family: var(--serif); font-size: 44px; font-weight: 300; letter-spacing: 0; color: rgba(14,138,126,.45); line-height: 1; }
.bp-name { display: flex; align-items: center; gap: 16px; font-family: var(--serif); font-size: 32px; line-height: 1.15; font-weight: 700; margin: 0; color: var(--p-ink); }
.bp-gen { margin: 10px 0 0; font-size: 15px; color: var(--p-mute); font-style: italic; }
.bp-verdict { font-size: 20px; line-height: 1.5; margin: 16px 0 0; color: #2B3138; }
.bp-gw { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin: 24px 0 0; }
.bp-gw h3 { margin: 0 0 6px; font-size: 13px; letter-spacing: .08em; text-transform: uppercase; color: var(--p-mute); }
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
.bp-glance { margin-top: 36px; max-width: 920px; }
.bp-glance .bp-h { font-size: 24px; margin: 0 0 12px; }
.bp-gt { font-size: 14px; min-width: 0; }
.bp-gt td { white-space: nowrap; }
/* With a Platforms column (nine columns) the short cells may wrap so the table still fits the 920px column */
.bp-gt.bp-gt9 td { white-space: normal; min-width: 72px; }
.bp-gt td.bp-rt { white-space: nowrap; }
.bp-gt td.bp-pr, .bp-gt td.bp-ns, .bp-gt td.bp-pf { white-space: normal; }
.bp-gt td.bp-pf { min-width: 80px; }
.bp-gt td.bp-pr { min-width: 120px; max-width: 170px; }
.bp-gt td.bp-ns { min-width: 0; }
.bp-gt td.bp-g { color: #0B6F65; font-weight: 600; }
.bp-gt th, .bp-gt td { padding: 10px 10px; }
.bp-gt thead th { font-size: 11px; line-height: 1.35; vertical-align: bottom; }
.bp-gt thead th:first-child { position: sticky; left: 0; z-index: 2; }
.bp-gt tbody th { z-index: 1; box-shadow: 1px 0 0 var(--p-line); white-space: normal; min-width: 110px; max-width: 170px; }
.bp-gt tbody th a { color: var(--p-ink); text-decoration: none; }
.bp-gt tbody th a:hover { text-decoration: underline; }
.bp-gt td.bp-y::before { content: "\\2713"; margin-right: 5px; color: var(--p-acc); font-weight: 800; }
.bp-gt td.bp-ns { color: var(--p-mute); font-style: italic; }
.bp-gnote { margin: 10px 2px 0; font-size: 13.5px; color: var(--p-mute); }
.bp-tmark { margin: 8px 2px 0; font-size: 13px; }
.bp-tmark a { color: var(--p-mute) !important; text-decoration: underline; text-decoration-color: var(--p-line); text-underline-offset: 3px; }
.bp-notes { margin-top: 56px; padding-top: 28px; border-top: 1px solid var(--p-line); scroll-margin-top: calc(var(--nav-h) + 16px); }
.bp-notes .bp-h { font-size: 20px; margin-bottom: 12px; }
.bp-ndl { margin: 0; font-size: 14px; line-height: 1.5; color: var(--p-mute); }
.bp-ndl > div { display: grid; grid-template-columns: 96px 1fr; gap: 12px; padding: 7px 0; border-bottom: 1px solid var(--p-line); }
.bp-ndl dt { font-size: 11.5px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--p-ink); padding-top: 2px; }
.bp-ndl dd { margin: 0; }
.bp-notes .bp-crisis { margin-top: 20px; font-size: 14.5px; }
.bp-picked { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; }
.bp-picked p { margin: 0; font-size: 15.5px; color: #3D444D; }
.bp-picked strong { display: block; color: var(--p-ink); margin-bottom: 4px; }
.bp-bottom { font-size: 18px; color: #2B3138; margin: 0; }
.bp-cta { margin-top: 56px; padding: 32px; border-radius: 16px; background: #0B1A30; color: #E6EEF9; text-align: center; }
.bp-cta h2 { font-family: var(--serif); font-size: 28px; margin: 0 0 6px; color: #fff; }
.bp-cta p { margin: 0 0 18px; color: #B8C9E6; }
.bp-cta .footer-badges-row { justify-content: center; }
.bp-gsrc { margin-top: 40px; font-size: 14px; color: var(--p-mute); }
.bp-gsrc summary { cursor: pointer; font-weight: 600; }
.bp-gsrc ol { margin: 10px 0 0; padding-left: 22px; }
.bp-gsrc li { margin: 0 0 6px; scroll-margin-top: calc(var(--nav-h) + 16px); }
.bp-gsrc a { overflow-wrap: anywhere; }
.bp-hub { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 12px; list-style: none; margin: 0; padding: 0; }
.bp-hub a { display: block; height: 100%; padding: 16px 18px; border-radius: 12px; background: #fff; border: 1px solid var(--p-line); color: var(--p-ink) !important; text-decoration: none; box-shadow: 0 1px 2px rgba(20,30,40,.04); }
.bp-hub a:hover { border-color: var(--p-acc); }
.bp-hub strong { display: block; font-family: var(--serif); font-size: 18px; line-height: 1.3; }
.bp-hub span { display: block; margin-top: 6px; font-size: 14.5px; line-height: 1.5; color: var(--p-mute); }
.bp-hubwrap { margin-top: 8px; }
.bp-hubsec { margin-top: 48px; }
.bp-hubnote { margin-top: 40px; font-size: 15px; }
.bp-quote { margin: 20px 0 0; padding: 14px 18px; border-left: 3px solid #C9C4B8; background: var(--p-soft); border-radius: 0 10px 10px 0; font-size: 15px; color: #3D444D; }
.bp-quote p { margin: 0; }
.bp-quote cite { display: block; margin-top: 6px; font-style: normal; font-size: 13.5px; color: var(--p-mute); }
.bp-esrc p { margin: 8px 0 0; }
.bp-swipe { display: none; margin: 0 0 8px; font-size: 13.5px; font-weight: 600; color: var(--p-acc); }
.bp-tscroll { position: relative; }
.bp-tscroll::after { content: ""; position: absolute; top: 1px; right: 1px; bottom: 1px; width: 36px; border-radius: 0 12px 12px 0; pointer-events: none; background: linear-gradient(to right, rgba(255,255,255,0), #fff); transition: opacity .2s; }
.bp-tscroll.bp-end::after { opacity: 0; }
.bp-gt tr.bp-usrow th, .bp-gt tr.bp-usrow td { background: #F3FAF8 !important; }
/* WCAG 2.5.8: every tap target at least 24px tall */
.bp-crumbs a, .bp-also a, .bp-gt tbody th a, .bp-esrc li a, .bp-gsrc a, .bp-quote a, .bp-hubnote a, .bp-tmark a, .bp-ndl a, .bp-paper ~ footer a { display: inline-block; min-height: 24px; min-width: 24px; line-height: 24px; }
.bp-paper ~ footer a:has(svg) { display: inline-flex; align-items: center; justify-content: center; }
.bp-esrc summary, .bp-gsrc summary { min-height: 24px; line-height: 24px; padding: 2px 0; }
.bp-shotswipe { display: none; }
.footer-col h2.bp-fh { font-family: inherit; font-size: 12px; line-height: inherit; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: var(--text3); margin: 0 0 16px; }
@media (max-width: 760px) { .footer-col h2.bp-fh { margin-bottom: 10px; } }
@media (max-width: 760px) {
  .bp-head::before { inset: -40px -18px -20px; }
  .bp-paper { padding: calc(var(--nav-h) + 20px) 18px 64px; }
  .bp-gw, .bp-spec, .bp-picked { grid-template-columns: 1fr; }
  .bp-gw { gap: 16px; }
  .bp-entry { padding: 0 18px 24px; margin: 28px -4px 0; border-radius: 14px; }
  .bp-entry > .bp-kick { margin: 0 -18px 18px; padding: 12px 18px; }
  .bp-entry .bp-rank { font-size: 28px; }
  .bp-jump { padding-inline: 18px; flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
  .bp-jump a { flex: none; }
  .bp-name { font-size: 27px; }
  .bp-tile { width: 52px; height: 52px; font-size: 23px; }
  .bp-gt tbody th { white-space: normal; min-width: 104px; max-width: 120px; }
  .bp-gt td.bp-pr { min-width: 130px; }
  .bp-shots { justify-content: flex-start; overflow-x: auto; scroll-snap-type: x mandatory; margin: 24px -18px 0; padding: 20px 18px 8px; gap: 14px; scroll-padding-inline: 18px; }
  .bp-shots figure { flex: 0 0 62vw; margin: 0; transform: none !important; scroll-snap-align: start; }
  .bp-shots figure:last-child { margin-right: 18px; }
  .bp-shotswipe { display: block; margin: 8px 0 0; font-size: 13.5px; font-weight: 600; color: var(--p-acc); text-align: center; }
  .bp-swipe { display: block; }
  .bp-gt { min-width: 720px; }
  .bp-ndl > div { grid-template-columns: 84px 1fr; }
  .bp-glance { margin-inline: -18px; }
  .bp-glance .bp-h, .bp-glance .bp-swipe, .bp-glance .bp-tmark { padding-inline: 18px; }
  .bp-tablewrap { border-radius: 0; border-left: 0; border-right: 0; }
  .bp-tscroll::after { border-radius: 0; }
  .bp-act .bp-btn { width: 100%; justify-content: center; }
}
/* Scripts Source Serif 4 does not cover read in the site's own sans (self-hosted Inter and Noto), not a system serif */
.bp-paper.bp-sans { --serif: inherit; }
/* Right to left: mirror the physical sides */
[dir="rtl"] .bp-table th, [dir="rtl"] .bp-table td { text-align: right; }
[dir="rtl"] .bp-table tbody th, [dir="rtl"] .bp-gt thead th:first-child { left: auto; right: 0; }
[dir="rtl"] .bp-gt tbody th { box-shadow: -1px 0 0 var(--p-line); }
[dir="rtl"] .bp-gw li { padding-left: 0; padding-right: 26px; }
[dir="rtl"] .bp-good li::before { left: auto; right: 2px; }
[dir="rtl"] .bp-watch li::before { left: auto; right: 3px; }
[dir="rtl"] .bp-ours { margin-left: 0; margin-right: 8px; }
[dir="rtl"] .bp-quote { border-left: 0; border-right: 3px solid #C9C4B8; border-radius: 10px 0 0 10px; }
[dir="rtl"] .bp-esrc ul { padding-left: 0; padding-right: 18px; }
[dir="rtl"] .bp-gsrc ol { padding-left: 0; padding-right: 22px; }
[dir="rtl"] .bp-tscroll::after { right: auto; left: 1px; border-radius: 12px 0 0 12px; background: linear-gradient(to left, rgba(255,255,255,0), #fff); }
[dir="rtl"] .bp-jump b { text-align: left; }
[dir="rtl"] .bp-gt td.bp-y::before { margin-right: 0; margin-left: 5px; }
[dir="rtl"] .bp-shots figure:first-child { transform: rotate(3deg); }
[dir="rtl"] .bp-shots figure:last-child { transform: rotate(-3deg) translateY(14px); }
@media (max-width: 760px) { [dir="rtl"] .bp-shots figure:last-child { margin-right: 0; margin-left: 18px; } }
</style>`;

/** The page shell: head (title, meta, preview tags, icons, JSON-LD), nav, <main>, footer. */
// Languages whose script Source Serif 4 has no glyphs for: headings use the site's sans there
const SANS = new Set(['am', 'ar', 'bn', 'fa', 'gu', 'he', 'hi', 'ja', 'kn', 'ko', 'ksw', 'ml', 'mr', 'my', 'ne', 'or', 'pa', 'prs', 'ps', 'ta', 'te', 'th', 'ur', 'zh-Hans', 'zh-Hant']);
const page = ({ url, title, desc, ld, main, source, og, ogAlt }) => { const { navHtml, footer } = chromeOf(LANG); return `<!DOCTYPE html>
<html lang="${LANG}"${RTL.has(LANG) ? ' dir="rtl"' : ''}>
<head>
<meta charset="UTF-8">
<script>if(location.protocol!=='https:')location.replace('https:'+location.href.slice(location.protocol.length));</script>
<!-- GENERATED by scripts/build-best.mjs from ${source}. Do not edit by hand. -->
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${og}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(ogAlt)}">
<meta property="og:site_name" content="Surfacing">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${og}">
<meta name="twitter:image:alt" content="${esc(ogAlt)}">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<link rel="icon" href="/assets/favicon-32.png?v=4" sizes="32x32" type="image/png">
<link rel="icon" href="/assets/favicon.ico?v=4" sizes="any">
<link rel="icon" href="/assets/icon-48.png" sizes="48x48" type="image/png">
<link rel="icon" href="/assets/icon-96.png" sizes="96x96" type="image/png">
<link rel="icon" href="/assets/icon-192.png" sizes="192x192" type="image/png">
<meta name="theme-color" content="#050D1E">
<link rel="apple-touch-icon" href="/assets/icon-180.png?v=4">
<link rel="preload" href="/assets/fonts/source-serif-4-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/css/style.css?v=24">
<link rel="stylesheet" href="/css/conditions.css?v=${cssV}">
${STYLE}
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body class="cp-page">

${up(navHtml)}

${main}

${up(footer)}

<script src="/js/languages.js?v=5" defer></script>
<script src="/js/main.js?v=17" defer></script>
</body>
</html>
`; };

const HUB_URL = `${SITE}/best/`;

// ── One condition page ───────────────────────────────────────────────────────
// Editorial layout (operator 12/31, from a study of Zapier, Wirecutter, CNET, Healthline, Forbes Health, Reflection and
// Life Note): light article body, byline, numbered entries that all share one
// anatomy, Surfacing first with a real watch-out, an honest table, how we picked, bottom line. No inline footnotes:
// each entry has its own Sources toggle, and the full numbered list sits folded at the bottom.
// Eating disorder pages: logging food can work against recovery, so they say to track with the treatment team
const ED = new Set(['anorexia', 'bulimia', 'arfid', 'bed']);
const ogImage = slug => `${SITE}/best/img/og/${slug}.jpg`; // scripts/build-best-og.py draws one per page
/** This page's URL in the current language. */
const pageUrl = p => `${SITE}/${LANG === 'en' ? '' : LANG + '/'}${p.replace(/index\.html$/, '')}`;
function buildCondition(c) {
  resetSources();
  const name = nameOf(c), sm = midOf(c), slug = slugOf(c), url = pageUrl(`best/${slug}.html`);
  const { shown, gone } = appsFor(c.id);
  const named = shown.filter(x => !x.general).map(x => x.app);
  // Title: the full name when it fits in 60 characters (search intent), else the short one
  const full = t('Best {name} Apps in {y}', { name: inName(fullTitleOf(c)), y: YEAR });
  const title = full.length <= 60 ? full : t('Best {name} Apps in {y}', { name: inName(name), y: YEAR });
  const desc = t('{name} apps compared for {y}: {apps}. Price, account, privacy label and what each one is best for, with sources. From the makers of Surfacing.', { name: fullOf(c), y: YEAR, apps: listNames(['Surfacing', ...shown.map(x => shortName(x.app))]) });
  const all = [{ us: true }, ...shown];
  // Render in page order so the global source numbers run from the top down
  const entries = [surfEntry(c, 1), ...shown.map(({ app: a, general }, i) => entry(a, general, c, i + 2))].join('\n');
  const goneLine = gone.length ? `\n    <p class="bp-gen">${hx('Also suggested elsewhere, but no longer in the stores: {x}.', { x: en(gone.map(a => a.name).join(', ')) })}</p>` : '';
  const [p1, p2] = named;
  const bottom = p1
    ? t('For {a}, look at {b}', { a: verdictFor(p1), b: shortName(p1) }) + (p2 ? t('; for {a}, {b}', { a: verdictFor(p2), b: shortName(p2) }) : '') + t('. For a free, private log you can hand your clinician, start with Surfacing.')
    : t('None of the other apps here were made for {name}. Surfacing is the one with questions for it, free and private.', { name: sm });
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'WebPage', '@id': url, url, name: title, description: desc, inLanguage: LANG, dateModified: UPDATED, primaryImageOfPage: { '@type': 'ImageObject', url: ogImage(slug), width: 1200, height: 630 },
      author: { '@id': ORG_ID }, about: { '@id': APP_ID }, publisher: { '@id': ORG_ID }, isPartOf: { '@id': `${SITE}/#website` }, breadcrumb: { '@id': `${url}#crumbs` },
      mainEntity: { '@type': 'ItemList', name: title, itemListElement: ['Surfacing', ...shown.map(x => x.app.name)].map((n, i) => ({ '@type': 'ListItem', position: i + 1, name: n, url: `${url}#${i ? anchor(shown[i - 1].app) : 'app-surfacing'}` })) } },
    { '@type': 'BreadcrumbList', '@id': `${url}#crumbs`, itemListElement: [['Surfacing', `${SITE}${HOME().replace(/^\.\.\//, '/')}`], [t('Best apps'), pageUrl('best/index.html')], [name, url]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
    APP_LD, ORG,
  ] };
  const sources = SRC.map((s, i) => `      <li id="src-${i + 1}"><a href="${esc(s.url)}"${ext}>${en(s.label)}</a>${COMMA()}${h('checked {d}', { d: listNames([...s.dates].sort().map(LONG_DATE)) })}</li>`).join('\n');
  const main = `<main class="bp-paper${SANS.has(LANG) ? ' bp-sans' : ''}">
  <div class="bp-col bp-head">
    <div class="bp-crumbs" role="navigation" aria-label="${h('Breadcrumb')}"><a href="${HOME()}">Surfacing</a><span aria-hidden="true">/</span><a href="./">${h('Best apps')}</a><span aria-hidden="true">/</span>${esc(name)}</div>
    <p class="bp-eyebrow">${h('Best apps {y}', { y: YEAR })}</p>
    <h1>${h('Best {name} Apps in {y}', { name: inName(name), y: YEAR })}</h1>
    <p class="bp-dek">${h('{n} apps for {name}, picked for what they track, what they cost and what they collect.', { n: all.length, name: fullMidOf(c) })}</p>
    ${BYLINE()}
  </div>
${glance(shown)}
  <div class="bp-col">
    <div class="bp-entries">
${entries}
    </div>${goneLine}
  </div>
  <div class="bp-col">
    <section class="bp-sec">
      <h2 class="bp-h">${h('How we picked')}</h2>
      <div class="bp-picked">
        <p><strong>${h('Made for {name}', { name: sm })}</strong>${h('Apps people are pointed to for it.')}</p>
        <p><strong>${h('Price')}</strong>${h('What is free, from each store listing.')}</p>
        <p><strong>${h('What it collects')}</strong>${h('The privacy label and where entries live.')}</p>
      </div>
    </section>
    <section class="bp-sec">
      <h2 class="bp-h">${h('Bottom line')}</h2>
      <p class="bp-bottom">${esc(bottom)}</p>
    </section>
    <section class="bp-cta">
      <h2>${h('Try Surfacing free')}</h2>
      <p>${h('No account, nothing to buy, and your entries stay on your phone.')}</p>
      ${up(chromeOf(LANG).badges)}
    </section>
${notesFor(c)}
    <details class="bp-gsrc" id="sources">
      <summary>${h('All sources ({n})', { n: SRC.length })}</summary>
      <p>${h('US App Store and Google Play listings and each app\'s own site. Privacy labels are what each developer told the store. Store listings, ratings and privacy labels checked {d}; every other fact on the date beside its source. Surfacing version {v}. The long version:', { d: LONG_DATE(UPDATED), v: VERSION })} <a href="${L(`compare.html#c-${c.id}`)}">${h('Surfacing compared')}</a>.</p>
      <ol>
${sources}
      </ol>
    </details>
  </div>
  <dialog class="bp-lb" id="bp-lb" aria-label="${h('Screenshot, full size')}"><button type="button" class="bp-lbx" aria-label="${h('Close')}">&times;</button></dialog>
  <script>
if(location.hash.startsWith('#src-'))document.getElementById('sources').open=true;
(()=>{const d=document.getElementById('bp-lb');let im=null,from=null;
document.querySelectorAll('.bp-zoom').forEach(b=>b.addEventListener('click',()=>{from=b;im=document.createElement('img');im.src=b.dataset.full;im.alt=b.querySelector('img').alt;d.appendChild(im);d.showModal();}));
d.addEventListener('click',e=>{if(e.target===d||e.target===im||e.target.closest('.bp-lbx'))d.close();});
d.addEventListener('close',()=>{if(im){im.remove();im=null;}if(from)from.focus();});
document.querySelectorAll('.bp-tscroll').forEach(w=>{const s=w.querySelector('.bp-tablewrap'),f=()=>w.classList.toggle('bp-end',Math.abs(s.scrollLeft)+s.clientWidth>=s.scrollWidth-4);s.addEventListener('scroll',f,{passive:true});addEventListener('resize',f);f();});})();
  </script>
</main>`;
  return page({ url, title, desc, ld, main, og: ogImage(slug), ogAlt: t('{t}, compared by the Surfacing team', { t: title }), source: `the Surfacing app ${VERSION}, compare-data/competitors.json, best-data/facts.json (checked ${CHECKED}), best-data/voice.json and best-data/choose.json` });
}

// ── The index, best/index.html ───────────────────────────────────────────────
function buildHub() {
  const HUB = pageUrl('best/index.html');
  const title = t('Best Mental Health Tracker Apps for Every Condition ({y})', { y: YEAR });
  const desc = t('Mental health tracker apps compared for {n} conditions, from OCD and PTSD to ADHD, depression and eating disorders. Price, account and privacy label for each, with sources. From the makers of Surfacing.', { n: conds.length });
  const groups = CONDITION_GROUPS.map(g => ({ g, cs: conds.filter(c => c.group === g.name) }));
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', '@id': HUB, url: HUB, name: title, description: desc, inLanguage: LANG, dateModified: UPDATED, primaryImageOfPage: { '@type': 'ImageObject', url: ogImage('index'), width: 1200, height: 630 },
      about: { '@id': APP_ID }, publisher: { '@id': ORG_ID }, isPartOf: { '@id': `${SITE}/#website` }, breadcrumb: { '@id': `${HUB}#crumbs` },
      mainEntity: { '@type': 'ItemList', itemListElement: conds.map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: `${HUB}${slugOf(c)}.html`, name: t('Best {name} Apps in {y}', { name: inName(nameOf(c)), y: YEAR }) })) } },
    { '@type': 'BreadcrumbList', '@id': `${HUB}#crumbs`, itemListElement: [['Surfacing', `${SITE}${HOME().replace(/^\.\.\//, '/')}`], [t('Best apps'), HUB]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
    APP_LD, ORG,
  ] };
  const a = (href, text, x = '') => `<a href="${href}"${x}>${h(text)}</a>`;
  // Same light article look as the condition pages; each card names the apps its page compares (display names)
  const main = `<main class="bp-paper${SANS.has(LANG) ? ' bp-sans' : ''}">
  <div class="bp-col bp-head bp-hubhead">
    <div class="bp-crumbs" role="navigation" aria-label="${h('Breadcrumb')}"><a href="${HOME()}">Surfacing</a><span aria-hidden="true">/</span><span aria-current="page">${h('Best apps')}</span></div>
    <p class="bp-eyebrow">${h('Best apps {y}', { y: YEAR })}</p>
    <h1>${h('Best mental health tracker apps for every condition')}</h1>
    <p class="bp-dek">${h('{n} conditions. Each page puts the apps side by side: price, account, privacy label, clinician report and whether it offers therapy or a program, with sources.', { n: conds.length })}</p>
    ${BYLINE()}
  </div>
  <div class="bp-wide bp-hubwrap">
${groups.map(({ g, cs }) => `    <section class="bp-sec bp-hubsec">
      <h2 class="bp-h">${h(g.name)}</h2>
      <ul class="bp-hub">
${cs.map(c => `        <li><a href="${slugOf(c)}.html"><strong>${h('Best {name} apps', { name: inName(nameOf(c)) })}</strong><span>${esc(listNames(['Surfacing', ...appsFor(c.id).shown.map(x => shortName(x.app))]))}</span></a></li>`).join('\n')}
      </ul>
    </section>`).join('\n')}
    <p class="bp-gnote bp-hubnote">${h('Want every row for every app?')} <a href="${L('compare.html')}">${h('The full comparison')}</a>. ${h('What Surfacing asks for each condition:')} <a href="${L('conditions/')}">${h('Conditions')}</a>.</p>
  </div>
  <div class="bp-col">
    <section class="bp-notes" id="notes">
      <h2 class="bp-h">${h('Notes')}</h2>
      <dl class="bp-ndl">
        <div><dt>${h('Checked')}</dt><dd>${h('Store details on every page checked {d}. Prices and ratings change.', { d: LONG_DATE(UPDATED) })}</dd></div>
        <div><dt>${h('Data')}</dt><dd>${h('Each page\'s Data column is the top heading of the App Store privacy label, what the developer told Apple. Ads is Google Play\'s "Contains ads" label.')}</dd></div>
        <div><dt>Surfacing</dt><dd>${hx('Free with no account: {dl}. Collects no data: {priv} and the {as} and {play} labels. Not a medical device: {clin}. Checked {d}.', { dl: a(L('download.html'), 'download page'), priv: a(L('privacy.html'), 'privacy policy'), as: `<a href="${APP_STORE}"${ext}>App Store</a>`, play: `<a href="${SKEY['s-play'][1]}"${ext}>Google Play</a>`, clin: a(L('clinicians.html'), 'for clinicians') }, { d: LONG_DATE(UPDATED) })}</dd></div>
      </dl>
      <p class="bp-crisis">${h('Surfacing is a tracking tool, not a medical device. In a crisis in the US, call or text 988; elsewhere, local emergency services.')}</p>
    </section>
  </div>
</main>`;
  return page({ url: HUB, title, desc, ld, main, og: ogImage('index'), ogAlt: t('{t}, compared by the Surfacing team', { t: title }), source: `the Surfacing app ${VERSION}, compare-data/competitors.json (checked ${CHECKED}) and best-data/facts.json` });
}

// ── Exports: the hook for build-lang.mjs ─────────────────────────────────────
export const bestPages = ['best/index.html', ...conds.map(c => `best/${slugOf(c)}.html`)];
/** Every best page in one language: { path: html }, and the English keys that language's catalog lacks. */
export function render(lang = 'en') {
  LANG = lang; CAT = lang === 'en' ? {} : catOf(lang); MISS = new Set();
  const pages = { 'best/index.html': buildHub() };
  for (const c of conds) pages[`best/${slugOf(c)}.html`] = buildCondition(c);
  return { pages, missing: [...MISS] };
}
/** Every key the pages use, in page order (English render with a collector). */
export function strings() { KEYS = new Set(); render('en'); const k = [...KEYS]; KEYS = null; return k; }
/** Languages that publish: a complete catalog, or pages already on disk (missing keys then show in English, listed). */
export function bestLangs(codes) {
  const keys = strings();
  return codes.filter(l => { const c = catOf(l); const miss = keys.filter(k => !c[k]); return !miss.length || existsSync(join(ROOT, l, 'best/index.html')); });
}
const hreflangOf = l => ({ prs: 'fa-AF' })[l] || l; // build-lang.mjs's HREFLANG
/** Writes English and every language in langs, each page with the hreflang block; returns { lang: missing keys }. */
export function writeBest(langs = []) {
  const all = ['en', ...langs], out = {}, missing = {};
  for (const l of all) { const r = render(l); out[l] = r.pages; if (r.missing.length) missing[l] = r.missing; }
  const block = p => `<!-- lang -->\n${all.map(l => `<link rel="alternate" hreflang="${hreflangOf(l)}" href="${SITE}/${l === 'en' ? '' : l + '/'}${p.replace(/index\.html$/, '')}">`).join('\n')}\n<link rel="alternate" hreflang="x-default" href="${SITE}/${p.replace(/index\.html$/, '')}">\n<!-- /lang -->\n`;
  for (const l of all) for (const [p, html0] of Object.entries(out[l])) {
    const html = all.length > 1 ? html0.replace(/(<link rel="canonical"[^>]*>\n)/, m => m + block(p)) : html0;
    lint(`${l}/${p}`, html, l);
    const f = join(ROOT, l === 'en' ? '' : l, p); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, html);
  }
  for (const [l, m] of Object.entries(missing)) console.log(`best/ ${l}: ${m.length} string(s) still English: ${m.slice(0, 3).map(x => JSON.stringify(x.slice(0, 50))).join(', ')}`);
  return missing;
}

/** House rules every page must pass; the build stops on the first miss. */
const BAN = [
  [/HIPAA[ -]complian/i, 'says HIPAA compliant (house rule: never)'],
  [/corrick|knightcorrick|@gmail\.com/i, 'names the operator or a personal gmail'],
  [/\b(game[ -]changer|delve|it's not just|unbiased|independent review)/i, 'hype or a claim of independence'],
  [/chatgpt|openai/i, 'names ChatGPT (the page never says where the app list came from)'],
];
const lint = (path, html, lang = 'en') => {
  const bad = html.split('\n').filter(l => DASH.test(l) && !l.includes('<svg') && !l.includes('<path'));
  if (bad.length) throw new Error(`${path}: a dash in: ${bad[0].slice(0, 160)}`);
  for (const [re, why] of BAN) if (re.test(html)) throw new Error(`${path}: ${why}`);
  // Operator 12/31: no disclosure strip; the byline says who wrote the page, on every page
  if (!html.includes('<p class="bp-by') || (lang === 'en' && !html.includes('By the Surfacing team'))) throw new Error(`${path}: no byline`);
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--strings')) { writeFileSync(1, JSON.stringify(Object.fromEntries(strings().map(k => [k, ''])), null, 1) + '\n'); process.exit(0); }
  // On its own this writes English and every language already published (build-lang.mjs adds new ones, the globe and hreflang)
  const langs = Object.keys(LANG_NAMES).filter(l => l !== 'en' && existsSync(join(ROOT, l, 'best/index.html')));
  writeBest(langs);
  // sitemap.xml: the English block; build-lang.mjs lists the other languages in its own block
  const f = join(ROOT, 'sitemap.xml');
  let sm = readFileSync(f, 'utf8');
  const block = `  <!-- best:start (generated by scripts/build-best.mjs; other languages in the lang block) -->\n${bestPages.map((p, i) => `  <url>\n    <loc>${SITE}/${p.replace(/index\.html$/, '')}</loc>\n    <lastmod>${UPDATED}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>${i ? '0.6' : '0.7'}</priority>\n  </url>`).join('\n')}\n  <!-- best:end -->\n`;
  const re = /  <!-- best:start[^\n]*-->\n[\s\S]*?<!-- best:end -->\n/;
  sm = re.test(sm) ? sm.replace(re, () => block) : sm.includes('  <!-- lang -->') ? sm.replace('  <!-- lang -->', () => block + '  <!-- lang -->') : sm.replace('</urlset>', () => block + '</urlset>');
  writeFileSync(f, sm);
  console.log(`best/: side-by-side tables, ${NOT_STATED} cells "Not listed by the developer"; no listing screenshots for ${[...SHOTLESS].join(", ") || "none"}`);
  if (SHOT_GAPS.length) console.log(`best/: generic store screenshots (no own entry + dashboard set): ${SHOT_GAPS.join(', ')}`);
  console.log(`best/: ${bestPages.length} pages (${conds.length} conditions + index) in ${langs.length + 1} languages, year ${YEAR}, Surfacing ${VERSION}, facts of ${CHECKED}`);
}
/** The English catalog keys of each condition's names (for translators and catalog fixes). */
export const conditionKeys = () => conds.map(c => ({ id: c.id, name: nameEn(c), mid: midEn(c), full: fullEn(c), fullMid: fullMidEn(c), fullTitle: fullTitleEn(c) }));
