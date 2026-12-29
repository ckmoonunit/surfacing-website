#!/usr/bin/env node
// Condition pages, conditions/<slug>.html: one page per condition, for people (and AI search) asking for
// "an app to track PTSD triggers" or "a PTSD symptom journal".
//   SURFACING_APP=~/Projects/personal/surfacing node scripts/build-conditions.mjs      English and every ready language
//   ... build-conditions.mjs --strings          the shared page text a translator fills in (i18n/conditions-chrome/<lang>.json)
//   ... build-conditions.mjs --strings <id>     one condition's own copy (i18n/conditions/<lang>/<id>.json)
//   ... build-conditions.mjs --strings --all    both, as { chrome: [...], own: { id: [...] } } (the translator reads this)
//   ... build-conditions.mjs --status           what each language still lacks
// scripts/build-lang.mjs runs this too (hreflang, globe, sitemap), the same way it runs build-feelings.mjs.
// Needs Node 22.6+ (it imports the app's TypeScript directly; nvm's Node 24 does).
//
// Where each part comes from:
//   the app (read at build time, never copied by hand): the condition's name, group and search names (src/types),
//     its own questions and options, the Trigger row and shared questions (src/config/conditionFields.ts),
//     its writing prompts (src/data/prompts/pools/<id>.json), the entry form's labels and starter chips
//     (src/screens/HomeScreen.tsx), the report's card titles (src/charts/reportCharts.ts). Labels this page names are
//     checked against the app source, so a rename in the app stops the build instead of leaving a stale page.
//   scripts/conditions/<id>.json: the hand-written copy for that one condition (title, lede, example entry, own FAQ).
//   this file: the text every condition page shares.
// Languages (NOTES/condition-pages-plan.md): app words come from the app's own catalog, src/i18n/<lang>.json, keyed by the
// English, so they read exactly as the app shows them. Shared page text: i18n/conditions-chrome/<lang>.json. A condition's
// own copy: i18n/conditions/<lang>/<id>.json. Both keyed by the English. A language publishes a page only when every
// string that page needs is there: no half-English pages. Never edit the output by hand.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP as APP_LD, APP_ID, ORG, APP_LANGS } from './identity.mjs'; // the one app entity and its publisher, shared with index.html

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SITE = 'https://surfacingapp.com', SUB = 'conditions';
const APP = resolve(process.env.SURFACING_APP || '');
if (!process.env.SURFACING_APP || !existsSync(join(APP, 'src/config/conditionFields.ts'))) { console.error('Set SURFACING_APP to the app repo.'); process.exit(2); }
const app = p => import(pathToFileURL(join(APP, p)).href);
const appText = p => readFileSync(join(APP, p), 'utf8');
const { CONDITION_GROUPS, CONDITION_ALIASES, FEELINGS, PHYSICAL_SYMPTOMS } = await app('src/types/index.ts');
const { builtInFieldsFor, TRIGGER_CONDITIONS, TRIGGER_SUGGESTIONS, SHARED_FIELD_KEYS, parentOn } = await app('src/config/conditionFields.ts');
const HOME = appText('src/screens/HomeScreen.tsx'), CHARTS = appText('src/charts/reportCharts.ts');
// The conditions the live sample report has (scripts/sample-data.json): their pages say the sample has their cards
const SAMPLE_CONDS = JSON.parse(readFileSync(join(ROOT, 'scripts/sample-data.json'), 'utf8')).selected_conditions;
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']'); // barred house-wide

// ── Text ─────────────────────────────────────────────────────────────────────
// t(): page text, keyed by its English (i18n/conditions-chrome/<lang>.json). a(): words that come from the app, shown
// exactly as the app shows them (the app's catalog, src/i18n/<lang>.json). fw(): feeling and body words (the app's
// feeling sense first, FEEL_CTX). p(): the condition's own copy (i18n/conditions/<lang>/<id>.json). In English all
// four return the English. A string a language lacks is noted in LG.miss and the page is not published in it.
const LANG_NAMES = JSON.parse(readFileSync(join(ROOT, 'i18n/languages.json'), 'utf8'));
const RTL = new Set(['ar', 'ur', 'fa', 'he', 'prs', 'ps']);
const FEEL_CTX = 'feel\u0004'; // the app's feeling-sense key (src/i18n/i18n.ts)
const norm = s => String(s).replace(/\s+/g, ' ').trim();
const readJson = f => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {});
const catCache = {};
const appCat = l => (catCache[l] ||= Object.fromEntries(Object.entries(readJson(join(APP, `src/i18n/${l}.json`))).filter(([, v]) => typeof v === 'string' && v.trim()).map(([k, v]) => [norm(k), v])));
const chromeCat = l => readJson(join(ROOT, `i18n/conditions-chrome/${l}.json`));
const condCat = (l, id) => readJson(join(ROOT, `i18n/conditions/${l}/${id}.json`));
let LG = { lang: 'en', en: true, chrome: {}, own: {}, miss: new Set(), keys: null, ownKeys: null };
const want = (dict, s, tag) => { if (LG.en) return s; const v = dict[s]; if (v) return v; LG.miss.add(tag + s); return s; };
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const t = (s, v = {}) => { LG.keys?.add(s); return fill(want(LG.chrome, s, 'page: '), v); };
// An app word with no catalog entry shows in English in the app too (tr() falls back), so the page shows it the same way.
// They are listed (appEnglish) so a catalog gap is seen, not hidden. 12/11: only ADHD, PMDD and ARFID, in every language.
const appEnglish = {};
const a = s => { if (LG.en) return s; const v = appCat(LG.lang)[norm(s)]; if (v) return v; (appEnglish[LG.lang] ||= new Set()).add(s); return s; };
const fw = s => (LG.en ? s : appCat(LG.lang)[norm(FEEL_CTX + s)] || a(s));
const p = s => { if (s == null || s === '') return s; LG.ownKeys?.add(s); return want(LG.own, s, 'own: '); };
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const h = (s, v) => esc(t(s, v));
/** Page text with inline links: <1>...</1> in the key becomes tags[0] around the translated words. */
const hl = (s, tags, v) => h(s, v).replace(/&lt;(\/?)(\d+)&gt;/g, (m, end, i) => (end ? `</${tags[i - 1].match(/^<(\w+)/)[1]}>` : tags[i - 1]));
const SEP = { ja: '、', 'zh-Hans': '、', 'zh-Hant': '、', ar: '، ', fa: '، ', ur: '، ' };
const list = xs => xs.join(SEP[LG.lang] || ', '); // plain text: escaped where it is printed
/** Fails the build when a label this page names is no longer in the app source. */
// The date the condition content was last reviewed. Change it only when the condition text is actually reviewed, so a
// rebuild does not restamp every condition page in every language.
const LAST_REVIEWED = '2026-12-13';
const mustHave = (src, s, where) => { if (!src.includes(s)) throw new Error(`the app changed: ${s} not found in ${where}`); return s; };
const homeLabel = s => mustHave(HOME, `"${s}"`, 'HomeScreen.tsx').slice(1, -1);
const chartTitle = s => mustHave(CHARTS, `T('${s}')`, 'reportCharts.ts').slice(3, -2);
const homeList = name => { const m = HOME.match(new RegExp(`const ${name}\\s*=\\s*\\[([^\\]]*)\\]`)); if (!m) throw new Error(`the app changed: ${name} not found`); return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]); };

// ── Site chrome, copied from download.html (as the feelings pages do); /<lang>/download.html for a language ──
const shells = {};
const chromeOf = l => (shells[l] ||= (() => {
  const shell = readFileSync(join(ROOT, l === 'en' ? '' : l, 'download.html'), 'utf8');
  const navHtml = shell.slice(shell.indexOf('<nav>'), shell.indexOf('</div>', shell.indexOf('<div class="mobile-menu">')) + 6).replace(/ class="active"/g, '');
  const footer = shell.slice(shell.indexOf('<footer>'), shell.indexOf('</footer>') + 9);
  const badges = footer.slice(footer.indexOf('<div class="footer-badges-row">'), footer.indexOf('<div class="footer-bottom">')).trim().replace(/<\/div>\s*<\/div>\s*$/, '</div>');
  if (!navHtml.includes('mobile-menu') || !footer.includes('footer-bottom') || !badges.includes('store-badge')) throw new Error(`site chrome not found in ${l}/download.html`);
  return { navHtml, footer, badges };
})());
const up = s => s.replace(/(href|src)="(?!https?:|\/|#|mailto:|tel:)([^"]+)"/g, '$1="../$2"');
// The screenshot strip under the store badges (12/22): scripts/build-condition-shots.py writes the WebPs and this list,
// { lang: { slug: [{ src, w, h, alt }] } }. A page whose language has no complete set shows no strip.
const SHOTS = readJson(join(ROOT, 'scripts/condition-shots.json'));
// ON 12/22 with real iPhone simulator captures (build-condition-shots.py reads <id>/ios/ only).
const SHOTS_ON = true;
const shotStrip = slug => {
  if (!SHOTS_ON) return '';
  const xs = SHOTS[LG.lang]?.[slug];
  if (!xs?.length) return '';
  return `\n    <div class="cp-shots">\n${xs.map(x => `      <img src="${x.src}"${x.full ? ` data-full="${x.full}"` : ''} width="${x.w}" height="${x.h}" loading="lazy" decoding="async" alt="${x.alt}">`).join('\n')}\n    </div>`;
};
const css = readFileSync(join(ROOT, 'css/conditions.css'), 'utf8');
const cssV = [...css].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 7).toString(16); // cache-buster that changes with the file

// ── One condition ────────────────────────────────────────────────────────────
function build(c) {
  const { navHtml, footer, badges } = chromeOf(LG.lang);
  const group = CONDITION_GROUPS.find(g => g.subtypes.some(s => s.id === c.id));
  if (!group) throw new Error(`${c.id}: not a condition in the app`);
  const name = group.subtypes.find(s => s.id === c.id).name, aliases = CONDITION_ALIASES[c.id] || [];
  const fields = builtInFieldsFor(c.id), hasTrigger = TRIGGER_CONDITIONS.has(c.id), suggest = TRIGGER_SUGGESTIONS[c.id] || [];
  const shared = fields.filter(f => SHARED_FIELD_KEYS.has(f.key));
  const pool = JSON.parse(appText(`src/data/prompts/pools/${c.id}.json`)), prompt = id => (pool.find(p => p.id === id) || { text: '' }).text;
  c.prompts ||= pool.slice(0, 8).map(p => p.id);
  for (const id of [...c.prompts, c.example.prompt]) if (!prompt(id)) throw new Error(`${c.id}: no prompt ${id} in the app`);
  // The example entry may only use words the app offers, and answers its questions can take
  const nope = (what, xs, ok) => { const bad = xs.filter(w => !ok.includes(w)); if (bad.length) throw new Error(`${c.id}: example ${what} not in the app: ${bad.join(', ')}`); };
  nope('feelings', c.example.feelings, FEELINGS); nope('symptoms', c.example.symptoms, PHYSICAL_SYMPTOMS);
  for (const [k, v] of Object.entries(c.example.answers)) {
    const f = fields.find(x => x.key === k); if (!f) throw new Error(`${c.id}: example answers ${k}, which ${c.id} does not ask`);
    if (f.options) nope(k, [v].flat(), f.options);
    if (f.type === 'checkbox' && typeof v !== 'boolean') throw new Error(`${c.id}: ${k} is yes/no`);
    if ((f.type === 'rating' && !(v >= 1 && v <= 10)) || ((f.type === 'number-wheel' || f.type === 'number-input') && !(v >= f.min && v <= f.max))) throw new Error(`${c.id}: ${k} out of range`);
    if (f.dependsOn && !parentOn(f, c.example.answers[f.dependsOn])) throw new Error(`${c.id}: ${k} is only asked when ${f.dependsOn} is on`);
  }
  if (c.example.trigger && !hasTrigger) throw new Error(`${c.id}: example has a trigger, but ${c.id} has no Trigger row`);
  const HOME_URL = LG.en ? `${SITE}/` : `${SITE}/${LG.lang}/`, url = `${HOME_URL}${SUB}/${c.slug}.html`, S = { name: p(c.short) };
  // Words the example entry invents (a trigger, place or skill the app does not offer) are the condition's own copy
  const appWords = new Set([...homeList('BASE_LOCATIONS'), ...homeList('BASE_NUMBINGS'), ...homeList('BASE_SKILLS'), ...Object.values(TRIGGER_SUGGESTIONS).flat()]);
  const ex = s => (appWords.has(s) ? a(s) : p(s));

  // The entry form, top to bottom, as the app lays it out for this condition
  const L = { trig: homeLabel('Triggered'), trigRow: homeLabel('Trigger'), int: homeLabel('Intensity level'), loc: homeLabel('General Location'),
    numQ: homeLabel('Numbing Behavior Used?'), num: homeLabel('Numbing Behavior'), sklQ: homeLabel('Skill Used?'), skl: homeLabel('Skills Used'), help: homeLabel('Did it help?') };
  for (const k in L) L[k] = a(L[k]);
  const own = s => t('{list}, or your own', { list: s });
  const every = [
    [t('Description'), t('What happened, in your words')],
    [t('Date and time'), t('Editable')],
    [L.int, t('1 to 10')],
    [t('Feelings'), t('From the feelings library')],
    [t('Symptoms'), t('Physical, such as {ex}', { ex: list(c.example.symptoms.map(fw).slice(0, 2)) })],
    [L.loc, own(list(homeList('BASE_LOCATIONS').map(a)))],
    [`${L.numQ} / ${L.num}`, own(list(homeList('BASE_NUMBINGS').map(a)))],
    [`${L.sklQ} / ${L.skl}`, own(list(homeList('BASE_SKILLS').map(a)))],
    [L.help, t('1 to 10')],
  ];
  const UNIT = { hrs: t('hours'), min: t('minutes'), meals: t('meals') };
  const parentOf = f => fields.find(x => x.key === f.dependsOn);
  // When a follow-up is asked, by the app's rule (conditionFields.ts parentOn, 1.6.29): a yes/no parent that is yes, chips
  // that include showIfOption, a wheel above 0 (it starts at 0), or any other answer (a rating, a typed number: 20 and up).
  const when = (f, yes, opt, above, any) => { const pf = parentOf(f), q = a(pf.label);
    return pf.type === 'checkbox' ? t(yes, { q }) : f.showIfOption ? t(opt, { q, o: a(f.showIfOption) }) : pf.type === 'number-wheel' ? t(above, { q }) : t(any, { q }); };
  const kind = f => kindOf(f) + (f.customOther ? t(', or your own') : '') + (f.dependsOn ? when(f, '. Asked only when "{q}" is yes.', '. Asked only when "{q}" includes "{o}".', '. Asked only when "{q}" is above 0.', '. Asked only when "{q}" has an answer.') : '');
  const opts = f => list(f.options.filter(o => !(f.customOther && o === 'Other')).map(a)); // "Other" with its own text box reads as "or your own"
  const kindOf = f => f.type === 'checkbox' ? t('Yes or no') : f.type === 'multi-select' ? t('Pick any: {o}', { o: opts(f) })
    : f.type === 'single-select' ? t('Pick one: {o}', { o: opts(f) }) : f.type === 'rating' ? t('1 to 10')
    : f.type === 'number-wheel' ? t('{min} to {max} {unit}', { min: f.min, max: f.max, unit: UNIT[f.unit] || f.unit || '' }).trim()
    : f.type === 'number-input' && f.unitSetting === 'glucose' ? t('A number, in mg/dL or mmol/L') // 1.6.29: the unit is a setting
    : f.type === 'number-input' ? t('{min} to {max} {unit}', { min: f.min, max: f.max, unit: UNIT[f.unit] || f.unit || '' }).trim() : t('Your own words');
  const mine = [
    ...(hasTrigger ? [[`${L.trig} / ${L.trigRow}`, suggest.length ? t('Yes or no, then what set it off. Suggestions: {s}', { s: list(suggest.map(a)) }) : t('Yes or no, then what set it off, in your words. Triggers you name are offered again next time.')]] : []),
    ...fields.map(f => [a(f.label), kind(f)]),
  ];
  const rows = r => r.map(([q, v]) => `<tr><th scope="row">${esc(q)}</th><td>${esc(v)}</td></tr>`).join('\n');

  // What the report shows for this condition's own questions (rules from reportCharts.ts rField)
  const perDay = f => /(^|[^a-z])today([^a-z]|$)|last night/i.test(f.label);
  const card = f => {
    const day = perDay(f) ? t(' One answer per day counts: the latest.') : '';
    if (f.type === 'multi-select' || f.type === 'single-select') return t('A bar for each answer, with how many entries picked it and the share of answers. Shown from 5 answers.') + day;
    if (f.type === 'checkbox') return t('Yes, no, and not answered, over time. Shown from 5 answers.') + day;
    return t('Each answer as a dot on the day it was logged, or the average for each period. Shown from 3 days of answers.') + day;
  };
  const reportMine = [
    ...(hasTrigger ? [[a(chartTitle('Triggers named')), t('The triggers you named most, and how many entries answered yes to "{trig}" without naming one ("{none}"). Shown from 5 entries with a trigger.', { trig: L.trig, none: a(chartTitle('Triggered, none named')) })]] : []),
    ...fields.filter(f => f.type !== 'text').map(f => [a(f.label), card(f) + (f.dependsOn ? when(f, ' Counts only entries that answered yes to "{q}".', ' Counts only entries where "{q}" includes "{o}".', ' Counts only entries where "{q}" is above 0.', ' Counts only entries that answered "{q}".') : '')]),
  ];
  const reportAll = ['Entries over time', 'Average Intensity over time', 'Highest Intensity over time', 'Entries by day (calendar)', 'Entries by hour of the day',
    'Entries by weekday and time of day', 'Feelings named', 'Body sensations by region', 'Skills used', 'Did it help, average', 'Numbing behaviors', 'Locations named',
    'Medication timeline', 'Intensity before and after each medication change', 'Caffeine per day', 'Alcohol per day', 'Intensity by cycle phase', 'The week before your period', 'Period length history'].map(s => a(chartTitle(s)));

  // The example entry: the app's own labels, the condition file's invented answers
  const x = c.example, ans = x.answers, chips = (xs, tr = a) => `<span class="cp-chips">${xs.map(s => `<span>${esc(tr(s))}</span>`).join('')}</span>`;
  const show = f => { const v = ans[f.key]; return v === true ? t('Yes') : v === false ? t('No') : Array.isArray(v) ? v : v == null ? '' : f.type === 'rating' ? `${v} / 10` : f.unit ? `${v} ${UNIT[f.unit] || f.unit}` : f.options ? a(v) : typeof v === 'string' ? p(v) : String(v); };
  const exRows = [
    [L.int, `<span class="cp-num">${x.intensity}</span> / 10`],
    [t('Feelings'), chips(x.feelings, fw)], ...(x.symptoms.length ? [[t('Symptoms'), chips(x.symptoms, fw)]] : []), [L.loc, chips([x.location], ex)],
    ...(hasTrigger ? (x.trigger ? [[L.trig, h('Yes')], [L.trigRow, chips([x.trigger], ex)]] : [[L.trig, h('No')]]) : []),
    [L.numQ, x.numbing ? chips([x.numbing], ex) : h('No')],
    ...(x.skill ? [[L.sklQ, h('Yes')], [L.skl, chips([x.skill], ex)], [L.help, `<span class="cp-num">${x.helped}</span> / 10`]] : [[L.sklQ, h('No')]]),
    ...fields.filter(f => f.key in ans).map(f => { const v = show(f); return [a(f.label), Array.isArray(v) ? chips(v) : esc(v)]; }),
  ];

  const sharedQ = shared.map(f => a(f.label));
  const quoted = sharedQ.map(q => t('"{q}"', { q }));
  const either = quoted.length > 1 ? quoted.reduce((x, y) => t('{a} or {b}', { a: x, b: y })) : quoted[0];
  const faq = [
    ...c.faq.map(f => ({ q: p(f.q), a: p(f.a) })),
    { q: t('Can I track {name} together with other conditions?', S), a: t('Yes. Turn on any of the 40+ conditions that apply, or add a custom condition with your own questions.') + (sharedQ.length ? ' ' + t('When two conditions ask the same question, such as {q}, the entry asks it once.', { q: either }) : '') },
  ];

  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'MedicalWebPage', '@id': url, url, name: p(c.title), description: p(c.description), inLanguage: LG.lang,
      about: { '@type': 'MedicalCondition', name: p(c.medicalName), alternateName: c.alternateNames }, audience: { '@type': 'Patient' },
      mainEntity: { '@id': APP_ID }, breadcrumb: { '@id': `${url}#crumbs` }, lastReviewed: LAST_REVIEWED },
    { '@type': 'BreadcrumbList', '@id': `${url}#crumbs`, itemListElement: [['Surfacing', HOME_URL], [t('Conditions'), `${HOME_URL}${SUB}/`], [p(c.short), url]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
    APP_LD, ORG,
    { '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ] };

  const others = group.subtypes.filter(x => x.id !== c.id && all.some(o => o.id === x.id)).map(x => `<li><a href="${all.find(o => o.id === x.id).slug}.html">${esc(a(x.name))}</a></li>`).join('');
  const html = `<!DOCTYPE html>
<html lang="${LG.lang}"${RTL.has(LG.lang) ? ' dir="rtl"' : ''}>
<head>
<meta charset="UTF-8">
<script>if(location.protocol!=='https:')location.replace('https:'+location.href.slice(location.protocol.length));</script>
<!-- GENERATED by scripts/build-conditions.mjs from the Surfacing app and scripts/conditions/${c.id}.json. Do not edit by hand. -->
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(p(c.title))}</title>
<meta name="description" content="${esc(p(c.description))}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${esc(p(c.title))}">
<meta property="og:description" content="${esc(p(c.description))}">
<meta property="og:image" content="${SITE}/assets/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Surfacing app icon with the words: Surfacing, private mental health symptom tracker. Offline, encrypted, no account.">
<meta property="og:site_name" content="Surfacing">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${SITE}/assets/og-image.png">
<meta name="twitter:image:alt" content="Surfacing app icon with the words: Surfacing, private mental health symptom tracker. Offline, encrypted, no account.">
<link rel="icon" href="../assets/favicon-32.png?v=4" sizes="32x32" type="image/png">
<link rel="icon" href="../assets/favicon.ico?v=4" sizes="any">
<link rel="icon" href="/assets/icon-48.png" sizes="48x48" type="image/png">
<link rel="icon" href="/assets/icon-96.png" sizes="96x96" type="image/png">
<link rel="icon" href="/assets/icon-192.png" sizes="192x192" type="image/png">
<meta name="theme-color" content="#050D1E">
<link rel="apple-touch-icon" href="../assets/icon-180.png?v=4">
<link rel="stylesheet" href="../css/style.css?v=22">
<link rel="stylesheet" href="../css/conditions.css?v=${cssV}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body class="cp-page">

${LG.en ? up(navHtml) : navHtml}

<main class="cp-wrap">
  <div class="cp-crumbs" role="navigation" aria-label="${h('Breadcrumb')}"><a href="../">Surfacing</a><span aria-hidden="true">/</span><a href="./">${h('Conditions')}</a><span aria-hidden="true">/</span><span aria-current="page">${esc(p(c.short))}</span></div>

  <header class="cp-top">
    <p class="cp-kicker">${h('Condition in the app: {cond}', { cond: a(name) })}<span>${esc(a(group.name))}</span></p>
    <h1>${esc(p(c.h1))}</h1>
    <p class="cp-lede">${esc(p(c.lede))}</p>
    <ul class="cp-facts">
      <li>${h('Free')}</li><li>${h('No ads')}</li><li>${h('No account')}</li><li>${h('No data collected')}</li><li>${h('HIPAA-aligned')}</li><li>${h('Works offline')}</li><li>${h('{n} languages', { n: APP_LANGS })}</li>
    </ul>
    <div class="cp-get">
      ${LG.en ? up(badges) : badges}
      <a class="btn btn-ghost" href="../sample-report.html">${h('See a sample report')}</a>
    </div>${shotStrip(c.slug)}
  </header>

  <section class="cp-sec" id="track">
    <h2>${h('What you can log for {name}', S)}</h2>
    <p>${h('Turn on {cond} and the entry form adds its questions to the ones every entry has. Every answer is optional.', { cond: a(name) })}</p>
    <div class="cp-tables">
      <div>
        <h3>${h('{cond} questions', { cond: a(name) })}</h3>
        <table class="cp-table"><tbody>
${rows(mine)}
        </tbody></table>
      </div>
      <div>
        <h3>${h('On every entry')}</h3>
        <table class="cp-table"><tbody>
${rows(every)}
        </tbody></table>
      </div>
    </div>
    <p class="cp-note">${LG.en ? h('In the app\'s condition search, these find it: {names}.', { names: list([name, ...aliases]) }) : h('The app\'s condition search matches the English names: {names}.', { names: list([name, ...aliases]) })} ${hl('Feelings come from the same library as the free <1>Feelings List</1>.', ['<a href="../feelings.html">'])}</p>
  </section>

  <section class="cp-sec cp-split" id="example">
    <div>
      <h2>${h('Interrupt the spiral')}</h2>
      <p>${h('Stop, name what is happening, choose a coping skill, and rate whether it helped. That is the entry form, and logging it is the pause. An entry takes under 30 seconds.')}</p>
      <p>${esc(p(c.over))}</p>
    </div>
    <figure class="cp-entry">
      <figcaption>${h('Example entry. Invented to show the fields, not a real person.')}</figcaption>
      <p class="cp-prompt">${esc(a(prompt(x.prompt)))}</p>
      <p class="cp-desc">${esc(p(x.description))}</p>
      <dl>
${exRows.map(([k, v]) => `        <div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join('\n')}
      </dl>
    </figure>
  </section>

  <section class="cp-sec" id="prompts">
    <h2>${h('{name} writing prompts', S)}</h2>
    <p>${h('Turn on writing prompts in Settings and an empty description shows a short question. The {cond} set has {n}. Some of them:', { cond: a(name), n: pool.length })}</p>
    <ul class="cp-prompts">
${c.prompts.map(id => `      <li>${esc(a(prompt(id)))}</li>`).join('\n')}
    </ul>
  </section>

  <section class="cp-sec" id="report">
    <h2>${h('What your clinician sees')}</h2>
    <p>${h('A report is one password-protected file that opens in any web browser, with charts, filters, the full entry history, and CSV and JSON downloads. Each has its own password. Free and unlimited.')}</p>
    <h3>${h('Cards for the {name} questions', S)}</h3>
    <table class="cp-table cp-wide"><tbody>
${rows(reportMine)}
    </tbody></table>
    <h3>${h('The rest of the report')}</h3>
    <p class="cp-note">${h('Each card shows when there are entries for it.')}</p>
    <ul class="cp-cards">${reportAll.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
    <p class="cp-note">${SAMPLE_CONDS.includes(c.id)
      ? h('The live sample report uses invented data: anxiety, panic and depression, three medications, caffeine, alcohol and logged periods. Its {name} cards are there to try.', S)
      : h('The live sample report uses invented data: anxiety, panic and depression, three medications, caffeine, alcohol and logged periods. It has no {name} cards. Every other part works the same.', S)} <a href="../sample-report.html">${h('Open the sample report')}</a></p>
  </section>

  <section class="cp-sec" id="privacy">
    <h2>${h('Privacy')}</h2>
    <dl class="cp-privacy">
      <div><dt>${h('HIPAA-aligned')}</dt><dd>${h('Security practices aligned with HIPAA. Surfacing is not a HIPAA covered entity: your entries never reach it.')} <a href="../hipaa.html">${h('How it works')}</a></dd></div>
      <div><dt>${h('No data collected')}</dt><dd>${h('No analytics and no tracking. The only network request asks the App Store or Google Play whether an update exists, and it sends none of your data.')}</dd></div>
      <div><dt>${h('Encrypted on your phone')}</dt><dd>${h('The database on the phone is AES-256 encrypted.')}</dd></div>
      <div><dt>${h('No account')}</dt><dd>${h('No login, no email, no username. No cloud backup either: a lost or reset phone means lost entries unless you saved an export.')}</dd></div>
      <div><dt>${h('You choose every share')}</dt><dd>${h('Nothing leaves the phone unless you export it. Each report has its own password.')}</dd></div>
    </dl>
  </section>

  <section class="cp-sec" id="faq">
    <h2>${h('Questions')}</h2>
${faq.map((f, i) => `    <details class="cp-faq"${i < 2 ? ' open' : ''}><summary>${esc(f.q).replace(/\S+-\S+/g, w => `<span class="cp-nw">${w}</span>`)}</summary><p>${esc(f.a)}</p></details>`).join('\n')}
  </section>

  <section class="cp-sec" id="conditions">
    <h2>${h('More in {group}', { group: a(group.name) })}</h2>
    <p>${h('Turn on only the conditions you track, as many as apply.')} <a href="./">${h('All {n} conditions', { n: all.length })}</a></p>
    <ul class="cp-cards cp-sib">
${others}
    </ul>
  </section>

  <aside class="cp-care">
    <p><strong>${h('Not a medical device.')}</strong> ${h('Surfacing is a personal tracking and self-monitoring tool. It does not provide diagnosis, treatment, or clinical advice. Always work with a qualified mental health professional for your care.')}</p>
    <p><strong>${h('In crisis?')}</strong> ${h('In the US, call or text 988. Elsewhere, contact local emergency services. Reach out to them, not the app.')}</p>
  </aside>
</main>

${LG.en ? up(footer) : footer}

<script src="../js/languages.js?v=5" defer></script>
<script src="../js/main.js?v=17" defer></script>
</body>
</html>
`;
  const bad = html.split('\n').filter(l => DASH.test(l) && !l.includes('<svg') && !l.includes('<path'));
  if (bad.length) throw new Error(`${c.id}: a dash in: ${bad[0].slice(0, 120)}`);
  if (/HIPAA[ -]complian/i.test(html)) throw new Error(`${c.id}: says HIPAA compliant (house rule: HIPAA-aligned only)`);
  return html;
}

const DATA = join(ROOT, 'scripts/conditions');
const all = readdirSync(DATA).filter(x => x.endsWith('.json')).sort().map(x => JSON.parse(readFileSync(join(DATA, x), 'utf8')));
const missingCopy = CONDITION_GROUPS.flatMap(g => g.subtypes).filter(s => !all.some(c => c.id === s.id)).map(s => s.id);
const HUB = `${SUB}/index.html`;
const pageOf = c => `${SUB}/${c.slug}.html`;
/** Every page this script writes, hub first (paths as build-lang.mjs keys them). */
export const conditionPages = [HUB, ...all.map(pageOf)];

/** Sets the language the text helpers speak. own = the condition's copy (null on the hub). */
const speak = (lang, c, opt = {}) => { LG = { lang, en: lang === 'en', chrome: lang === 'en' ? {} : chromeCat(lang), own: c && lang !== 'en' ? condCat(lang, c.id) : {}, miss: new Set(), keys: opt.keys || null, ownKeys: opt.ownKeys || null }; };

// ── The hub, conditions/index.html: every page by group, in the app's order ──
// Built from a condition page so head, nav and footer stay identical; only title, meta, JSON-LD and <main> change.
function buildHub(sample, linkable) {
  const hubUrl = LG.en ? `${SITE}/${SUB}/` : `${SITE}/${LG.lang}/${SUB}/`, home = LG.en ? `${SITE}/` : `${SITE}/${LG.lang}/`, bySlug = id => all.find(c => c.id === id);
  const hubTitle = t('Conditions You Can Track in Surfacing: {n} Symptom Journals', { n: all.length });
  const hubDesc = t('Free, private symptom tracking for {n} mental health conditions, from PTSD and panic to OCD, ADHD and grief. Each page lists the questions the app asks and what the clinician report shows.', { n: all.length });
  const groups = CONDITION_GROUPS.map(g => ({ g, cs: g.subtypes.map(s => bySlug(s.id)).filter(Boolean) })).filter(x => x.cs.length);
  const own = c => builtInFieldsFor(c.id).filter(f => f.key !== 'social_context' && f.key !== 'medication_taken').map(f => a(f.label));
  // a condition whose page this language lacks links to the English page, under its English h1
  const h1Of = c => (LG.en || !linkable(c) ? c.h1 : condCat(LG.lang, c.id)[c.h1] || c.h1);
  const hrefOf = c => (LG.en || linkable(c) ? `${c.slug}.html` : `/${SUB}/${c.slug}.html`);
  const hubLd = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', '@id': hubUrl, url: hubUrl, name: hubTitle, description: hubDesc, inLanguage: LG.lang, breadcrumb: { '@id': `${hubUrl}#crumbs` },
      mainEntity: { '@type': 'ItemList', itemListElement: groups.flatMap(x => x.cs).map((c, i) => ({ '@type': 'ListItem', position: i + 1, url: LG.en || linkable(c) ? `${hubUrl}${c.slug}.html` : `${SITE}/${SUB}/${c.slug}.html`, name: h1Of(c) })) } },
    { '@type': 'BreadcrumbList', '@id': `${hubUrl}#crumbs`, itemListElement: [['Surfacing', home], [t('Conditions'), hubUrl]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
    APP_LD, ORG,
  ] };
  const hubMain = `<main class="cp-wrap">
  <div class="cp-crumbs" role="navigation" aria-label="${h('Breadcrumb')}"><a href="../">Surfacing</a><span aria-hidden="true">/</span><span aria-current="page">${h('Conditions')}</span></div>
  <header class="cp-top">
    <h1>${h('Conditions you can track in Surfacing')}</h1>
    <p class="cp-lede">${h('Surfacing is a free symptom tracker and journal for iPhone and Android. Turn on the conditions you track and the entry form adds their own questions. Each page below lists those questions, writing prompts, and what the clinician report shows. Don\'t see yours? Add a custom condition with your own questions.')}</p>
    <ul class="cp-facts">
      <li>${h('Free')}</li><li>${h('No ads')}</li><li>${h('No account')}</li><li>${h('No data collected')}</li><li>${h('HIPAA-aligned')}</li><li>${h('Works offline')}</li><li>${h('{n} languages', { n: APP_LANGS })}</li>
    </ul>
  </header>
${groups.map(({ g, cs }) => `  <section class="cp-sec">
    <h2>${esc(a(g.name))}</h2>
    <ul class="cp-hub">
${cs.map(c => { const q = own(c); return `      <li><a href="${hrefOf(c)}"><strong>${esc(a(g.subtypes.find(s => s.id === c.id).name))}</strong><span>${esc(q.length ? q.slice(0, 3).join(' · ') : (TRIGGER_CONDITIONS.has(c.id) ? t('Trigger, intensity, feelings, symptoms, skills') : t('Intensity, feelings, symptoms, skills, writing prompts')))}</span></a></li>`; }).join('\n')}
    </ul>
  </section>`).join('\n')}
  <aside class="cp-care">
    <p><strong>${h('Not a medical device.')}</strong> ${h('Surfacing is a personal tracking and self-monitoring tool. It does not provide diagnosis, treatment, or clinical advice. Always work with a qualified mental health professional for your care.')}</p>
    <p><strong>${h('In crisis?')}</strong> ${h('In the US, call or text 988. Elsewhere, contact local emergency services. Reach out to them, not the app.')}</p>
  </aside>
</main>`;
  const swap = (html, re, to) => { if (!re.test(html)) throw new Error(`hub: ${re} not found in a condition page`); return html.replace(re, () => to); };
  let hub = sample;
  hub = swap(hub, /<title>[^<]*<\/title>/, `<title>${esc(hubTitle)}</title>`);
  hub = swap(hub, /<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(hubDesc)}">`);
  hub = swap(hub, /<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(hubTitle)}">`);
  hub = swap(hub, /<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(hubDesc)}">`);
  hub = swap(hub, /<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${hubUrl}">`);
  hub = swap(hub, /<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${hubUrl}">`);
  hub = swap(hub, /<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(hubLd).replace(/</g, '\\u003c')}</script>`);
  hub = swap(hub, /<main class="cp-wrap">[\s\S]*<\/main>/, hubMain);
  hub = hub.replace(/scripts\/conditions\/\w+\.json/, 'scripts/conditions/*.json');
  if (DASH.test(hub.replace(/<svg[\s\S]*?<\/svg>/g, ''))) throw new Error(`${LG.lang} hub: a dash`);
  if (/HIPAA[ -]complian/i.test(hub)) throw new Error(`${LG.lang} hub: says HIPAA compliant`);
  return hub;
}

/** Renders one language: { pages: { path: html }, miss: { path: [missing strings] } }. hubLinks: condition ids that have
 *  a page in this language (the hub links the rest to English). */
export function render(lang, opt = {}) {
  const pages = {}, miss = {};
  for (const c of all) {
    speak(lang, c, opt);
    pages[pageOf(c)] = build(c);
    if (LG.miss.size) miss[pageOf(c)] = [...LG.miss];
  }
  const ok = c => !miss[pageOf(c)];
  const sample = pages[pageOf(all.find(ok) || all[0])];
  speak(lang, null, opt);
  pages[HUB] = buildHub(sample, ok);
  if (LG.miss.size) miss[HUB] = [...LG.miss];
  return { pages, miss };
}

/** Which languages each condition page can be published in (needs /<lang>/download.html for the nav and footer).
 *  Returns { page: [lang, ...] } without 'en'. */
export function conditionLangs(codes, quiet = false) {
  const have = Object.fromEntries(conditionPages.map(x => [x, []]));
  for (const l of codes) {
    if (l === 'en') continue;
    if (!existsSync(join(ROOT, l, 'download.html'))) { if (!quiet) console.log(`${l} conditions: no ${l}/download.html, not published`); continue; }
    if (!existsSync(join(APP, `src/i18n/${l}.json`))) { if (!quiet) console.log(`${l} conditions: no app catalog, not published`); continue; }
    checkStrings(l);
    const { miss } = render(l);
    for (const x of conditionPages) if (!miss[x]) have[x].push(l);
    const n = Object.keys(miss).length;
    if (n && !quiet) console.log(`${l} conditions: ${conditionPages.length - n} of ${conditionPages.length} pages ready; missing e.g. ${Object.values(miss)[0].slice(0, 3).join(' | ').slice(0, 160)}`);
  }
  const eng = Object.entries(appEnglish).filter(([l]) => codes.includes(l));
  if (eng.length && !quiet) console.log(`app words the app itself shows in English (no catalog entry): ${[...new Set(eng.flatMap(([, v]) => [...v]))].join(', ')} in ${eng.length} languages`);
  return have;
}

/** Placeholders must survive translation; dashes and "compliant" never get in. */
const marks = x => (x.match(/\{\w+\}|<\/?\d+>/g) || []).sort().join('');
function checkStrings(l) {
  const files = [join(ROOT, `i18n/conditions-chrome/${l}.json`), ...all.map(c => join(ROOT, `i18n/conditions/${l}/${c.id}.json`))];
  for (const file of files) for (const [k, v] of Object.entries(readJson(file))) {
    if (!v) continue;
    if (marks(k) !== marks(v)) throw new Error(`${file}: placeholders differ in "${k.slice(0, 80)}"`);
    if (DASH.test(v)) throw new Error(`${file}: a dash in "${k.slice(0, 80)}"`);
  }
}

const hrefLang = (l, x) => `${SITE}/${l === 'en' ? '' : `${l}/`}${x.replace(/(^|\/)index\.html$/, '$1')}`;
/** A language's page links: root files and English-only pages from the root, pages this language has from /<lang>/. */
function localize(html, l, have) {
  const here = `/${SUB}/`;
  const has = x => (have[x] || []).includes(l) || (!x.startsWith(`${SUB}/`) && /\.html$/.test(x) && existsSync(join(ROOT, l, x)));
  return html.replace(/\b(href|src)="(?!https?:|\/|#|mailto:|tel:|data:)([^"]*)"/g, (m, attr, v) => {
    const [path, rest = ''] = v.split(/(?=[#?])/);
    const abs = new URL(path || './', `https://x${here}`).pathname.slice(1); // site path, no leading slash
    const key = !abs || abs.endsWith('/') ? `${abs}index.html` : abs;
    return `${attr}="/${has(key) ? `${l}/` : ''}${abs}${rest}"`;
  });
}

/** Writes English and every language in have; adds the hreflang block to every copy. */
export function writeConditions(have = Object.fromEntries(conditionPages.map(x => [x, []]))) {
  const langs = [...new Set(Object.values(have).flat())];
  // build-lang may have just rewritten /<lang>/download.html: read the nav and footer again, not the copy cached earlier
  for (const k of Object.keys(shells)) delete shells[k];
  const block = x => { const ls = ['en', ...have[x]]; return ls.length < 2 ? '' : `<!-- lang -->\n${ls.map(l => `<link rel="alternate" hreflang="${l}" href="${hrefLang(l, x)}">`).join('\n')}\n<link rel="alternate" hreflang="x-default" href="${hrefLang('en', x)}">\n<!-- /lang -->\n`; };
  const put = (file, x, html) => { const out = html.replace(/(<link rel="canonical"[^>]*>\n)/, m => m + block(x)); mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, out); };
  const en = render('en');
  for (const [x, html] of Object.entries(en.pages)) put(join(ROOT, x), x, html);
  for (const l of langs) {
    const r = render(l);
    let n = 0;
    for (const [x, html] of Object.entries(r.pages)) if (have[x].includes(l)) { put(join(ROOT, l, x), x, localize(html, l, have)); n++; }
    console.log(`${l} conditions: ${n} pages`);
  }
  console.log(`en conditions: ${conditionPages.length} pages (${all.length} conditions + hub)`);
}

/** The strings a translator fills in: the shared page text, or one condition's own copy. */
function stringsOf(id) {
  const keys = new Set(), ownKeys = new Set();
  speak('en', null, { keys, ownKeys });
  for (const c of all) { speak('en', c, { keys, ownKeys: c.id === id ? ownKeys : null }); build(c); }
  speak('en', null, { keys }); buildHub(build(all[0]), () => true);
  if (id) { if (!all.some(c => c.id === id)) throw new Error(`no condition ${id}`); return [...ownKeys]; }
  // text only a translated page uses
  keys.add('The app\'s condition search matches the English names: {names}.');
  return [...keys];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args[0] === '--strings' && args[1] === '--all') writeFileSync(1, JSON.stringify({ chrome: stringsOf(), own: Object.fromEntries(all.map(c => [c.id, stringsOf(c.id)])) }) + '\n');
  else if (args[0] === '--strings') writeFileSync(1, JSON.stringify(Object.fromEntries(stringsOf(args[1]).map(k => [k, ''])), null, 1) + '\n');
  else if (args[0] === '--status') {
    const have = conditionLangs(Object.keys(LANG_NAMES));
    for (const l of Object.keys(LANG_NAMES).filter(x => x !== 'en')) console.log(`${l}: ${conditionPages.filter(x => have[x].includes(l)).length} of ${conditionPages.length}`);
  } else {
    if (missingCopy.length) console.log(`no copy yet (no page, not in the hub): ${missingCopy.join(' ')}`);
    writeConditions(conditionLangs(Object.keys(LANG_NAMES)));
    console.log('hreflang, the globe and the sitemap: run scripts/build-lang.mjs (it runs this too)');
  }
}
