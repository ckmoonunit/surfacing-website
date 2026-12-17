#!/usr/bin/env node
// compare.html: Surfacing next to Bearable, Daylio, eMoods and How We Feel, then every condition with the other apps checked for it.
// English only on purpose: not in js/languages.js, no hreflang alternates, not built by build-lang.mjs.
//   SURFACING_APP=~/Projects/personal/surfacing node scripts/build-compare.mjs
// Needs Node 22.6+ (it imports the app's TypeScript directly, as build-conditions.mjs does).
//
// Where each part comes from:
//   Surfacing's per-condition questions: the app (src/types CONDITION_GROUPS, src/config/conditionFields.ts), read at
//     build time. Each row links to that condition's page (conditions/<slug>.html), which is generated from the same code.
//   Surfacing's customization claims: checked against the app source below (custom conditions, field types, Chart Builder);
//     a rename in the app stops the build instead of leaving a stale claim.
//   The version: the app's app.json. Point SURFACING_APP at the code that is live in the stores.
//   Every competitor fact: scripts/compare-data/competitors.json, made from surfacing/marketing/competitors/research
//     (apps/*.md and comparison-facts-<checked>.md). Every value there carries its source URLs and the date checked;
//     anything not confirmed reads "Not confirmed". "named" lists the apps each condition block shows. Per condition,
//     an app's "features" say for each one whether Surfacing has it (match, partly, no); "edge" says where Surfacing
//     differs in its favor (only from confirmed values). Re-check the facts and the JSON together.
//   Sources are numbered in the order they first appear on the page.
// Never edit compare.html by hand.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP as APP_LD, APP_ID, ORG, ORG_ID, SITE, APP_STORE } from './identity.mjs';

const DATA = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'compare-data/competitors.json'), 'utf8'));
const CHECKED = DATA.checked; // the date every fact on the page was checked
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = resolve(process.env.SURFACING_APP || '');
if (!process.env.SURFACING_APP || !existsSync(join(APP, 'src/config/conditionFields.ts'))) { console.error('Set SURFACING_APP to the app repo.'); process.exit(2); }
const app = p => import(pathToFileURL(join(APP, p)).href);
const appText = p => readFileSync(join(APP, p), 'utf8');
const { CONDITION_GROUPS } = await app('src/types/index.ts');
const { builtInFieldsFor, TRIGGER_CONDITIONS } = await app('src/config/conditionFields.ts');
const VERSION = JSON.parse(appText('app.json')).expo.version;
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']'); // barred house-wide
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const mustHave = (file, s) => { if (!appText(file).includes(s)) throw new Error(`the app changed: ${s} not found in ${file}`); };

// ── Surfacing's customization, proven against the app source ─────────────────
// Custom conditions: a name plus questions of four kinds (CustomConditionBuilder.tsx)
for (const s of ["type: 'checkbox',", "type: 'single-select',", "type: 'number-wheel',", "type: 'rating',"]) mustHave('src/components/CustomConditionBuilder.tsx', s);
mustHave('src/database/db.ts', 'CREATE TABLE IF NOT EXISTS custom_conditions');
mustHave('src/database/db.ts', 'CREATE TABLE IF NOT EXISTS custom_fields');
// Your own triggers, numbing behaviors, locations, skills (settings screens)
mustHave('src/screens/settings/LocationsSection.tsx', 'label="Common Locations"');
mustHave('src/screens/settings/SkillsSection.tsx', 'label="Common Skills"');
mustHave('src/screens/settings/TriggerNumbingSections.tsx', 'label={label}');
// Chart Builder: line, bar or pie; any condition question (built-in or custom) as a grouping or a value; the report draws them
mustHave('src/components/ChartBuilder.tsx', "chart_type: 'line' | 'bar' | 'pie'");
mustHave('src/components/ChartBuilder.tsx', "fields = getCustomFieldDefs(numId)");
mustHave('src/charts/custom.ts', "xField.startsWith('cdata:')");
mustHave('src/database/db.ts', "label: 'Time of day'");
mustHave('src/charts/reportCharts.ts', 'charts made in the app (Chart Builder)');

// ── Sources: numbered in the order they first appear on the page ─────────────
// Surfacing's own sources by key; the labels the old hand-typed list gave some competitor pages.
const SKEY = {
  's-as': ['Surfacing on the App Store (privacy label, languages, version)', APP_STORE],
  's-play': ['Surfacing on Google Play, Data safety', 'https://play.google.com/store/apps/datasafety?id=com.surfacing.app&hl=en_US'],
  's-hipaa': ['Surfacing: privacy and data handling', `${SITE}/hipaa.html`],
  's-report': ['Surfacing: the clinician report', `${SITE}/reporting.html`],
  's-cond': ['Surfacing: conditions you can track', `${SITE}/conditions/`],
};
const LABEL = {
  'https://bearable.app/pricing': 'Bearable pricing',
  'https://bearable.app/support/common-questions/why-do-i-need-to-create-an-account/': 'Bearable support: why do I need to create an account?',
  'https://bearable.app/support/common-questions/how-to-share-data-with-a-doctor-therapist-or-other-medical-team-member/': 'Bearable support: how to share data with a doctor or therapist',
  'https://bearable.app/support-archive/page/4/': 'Bearable support archive (platforms)',
  'https://bearable.app/support/howto/configure-and-enter-data-into-bearable/': 'Bearable how-to: configure and enter data',
  'https://daylio.net/faq/docs/daylio-faq/about/how-secure-is-my-data/': 'Daylio FAQ: how secure is my data?',
  'https://daylio.net/privacy-policy': 'Daylio privacy policy',
  'https://daylio.net/faq/docs/daylio-faq/tutorials/create-and-manage-moods/': 'Daylio FAQ: create and manage moods',
  'https://en.wikipedia.org/wiki/Daylio': 'Daylio on Wikipedia (activities)',
  'https://emoodtracker.com/privacy-policy': 'eMoods privacy policy',
  'https://emoodtracker.com/': 'eMoods developer site',
  'https://emoodtracker.com/additional-apps/classic': 'eMoods Classic (the offline app)',
  'https://howwefeel.org/privacy-policy/': 'How We Feel privacy policy',
  'https://howwefeel.substack.com/p/finding-the-patterns': 'How We Feel: Finding the patterns (PDF export)',
  'https://healthify.nz/apps/h/how-we-feel-app': 'Healthify: How We Feel app review',
  'https://pmc.ncbi.nlm.nih.gov/articles/PMC4795288': 'Kuhn et al., CBT-i Coach study, J Clin Sleep Med 2016',
};
for (const [label, url] of Object.values(SKEY)) LABEL[url] = label;
const SRC = []; // [url, label], in page order
const NUM = {};
const labelFor = (url, app) => {
  if (LABEL[url]) return LABEL[url];
  const u = new URL(url);
  if (u.hostname === 'apps.apple.com') return `${app} on the App Store`;
  if (u.hostname === 'itunes.apple.com') return `App Store ${u.pathname.includes('lookup') ? 'lookup' : 'search'} (${app})`;
  if (u.hostname === 'play.google.com' && u.pathname.includes('datasafety')) return `${app} on Google Play, Data safety`;
  if (u.hostname === 'play.google.com') return `${app} on Google Play`;
  return `${app}: ${u.hostname.replace(/^www\./, '')}${u.pathname.length > 1 ? decodeURIComponent(u.pathname).replace(/\/$/, '') : ''}`;
};
/** The number of a source (a URL, or a Surfacing key), given on first use. */
const num = (ref, app = 'Surfacing') => {
  const url = SKEY[ref] ? SKEY[ref][1] : ref;
  if (!/^https?:\/\/\S+$/.test(url)) throw new Error(`not a source: ${ref}`);
  if (!NUM[url]) { SRC.push([url, labelFor(url, app)]); NUM[url] = SRC.length; }
  return NUM[url];
};
const sup = (refs, app) => [...new Set(refs.map(r => num(r, app)))].sort((x, y) => x - y).map(n => `<a href="#src-${n}">${n}</a>`).join(' ');
/** "Not confirmed" reads in the normal muted text color: neutral, not a warning. */
const NC = 'Not confirmed';
const text = t => esc(t).replace(new RegExp(NC, 'g'), `<span class="cmp-nc">${NC}</span>`);
const cell = (t, refs = [], app) => `${text(t)}${refs.length ? ` <sup class="cmp-src">${sup(refs, app)}</sup>` : ''}`;

// ── The apps ─────────────────────────────────────────────────────────────────
const conds = CONDITION_GROUPS.flatMap(g => g.subtypes);
const slugOf = Object.fromEntries(readdirSync(join(ROOT, 'scripts/conditions')).filter(f => f.endsWith('.json')).map(f => { const j = JSON.parse(readFileSync(join(ROOT, 'scripts/conditions', f), 'utf8')); return [j.id, j.slug]; }));
// A condition without its own page yet shows its name without a link (build-conditions.mjs makes the pages).
const noPage = conds.filter(c => !slugOf[c.id]).map(c => c.id);
if (noPage.length) console.warn(`no condition page yet (name shown unlinked): ${noPage.join(', ')}`);

const BYKEY = Object.fromEntries(DATA.apps.map(a => [a.key, a]));
const OV = ['bearable', 'daylio', 'emoods', 'how-we-feel'].map(k => BYKEY[k]);
if (OV.some(a => !a)) throw new Error('an overview app is missing from competitors.json');
for (const [id, keys] of Object.entries(DATA.named)) {
  if (!conds.some(c => c.id === id)) throw new Error(`competitors.json names apps for ${id}, which is not a condition in the app`);
  for (const k of keys) if (!BYKEY[k]?.conditions?.[id]) throw new Error(`${k} is named for ${id} but has no entry for it`);
}
// Overview rows: label, Surfacing's cell (from its own store listings and site), the competitors' field in competitors.json.
const OVERVIEW = [
  ['Price', ['Free. No in-app purchases, ads or subscriptions. No data collection. Unlimited reports with detailed, clinically-informed charts.', ['s-as', 's-play', 's-report']], 'price'],
  ['Account required', ['No. No login, email or username.', ['s-hipaa']], 'account'],
  ['Where data is stored', ['On the phone, in an encrypted database. No server and no cloud backup.', ['s-hipaa']], 'data'],
  ['Works offline', ['Yes.', ['s-hipaa']], 'offline'],
  ['Export for clinicians', ['A password-protected report file with charts, filters and the full entry history, which opens in any browser. CSV and JSON downloads inside. Free and unlimited.', ['s-report']], 'export'],
  ['Apple privacy label', ['Data Not Collected.', ['s-as']], 'apple'],
  ['Google Play data safety', ['No data collected. No data shared with third parties.', ['s-play']], 'play'],
  ['Platforms', ['iPhone and iPad (iOS 16 or later; on iPad it runs the iPhone app), Android phones and tablets.', ['s-as', 's-play']], 'platforms'],
  ['Languages (App Store count)', ['46', ['s-as']], 'languages'],
  ['Condition-specific question sets', [`Yes: ${conds.length} conditions, each with its own questions (below), plus custom conditions.`, ['s-cond']], 'conditionSets'],
  ['Build your own trackers or charts', ['Custom conditions with your own questions (yes or no, a pick list, a number wheel with your own unit, or a 1 to 10 level). Your own triggers, locations, skills and numbing behaviors. Chart Builder: line, bar or pie charts from most fields, your own questions included; they also show in the clinician report.', ['s-cond']], 'custom'],
];
const overviewRows = () => OVERVIEW.map(([label, [st, sk], field]) => `      <tr>
        <th scope="row">${esc(label)}</th>
        <td class="cmp-us">${cell(st, sk)}</td>
${OV.map(a => `        <td>${cell(a[field].v, a[field].src, a.name)}</td>`).join('\n')}
      </tr>`).join('\n');

// Surfacing's own questions for one condition: what its page lists, minus the two most conditions share
const SKIP = new Set(['social_context', 'medication_taken']);
const surfacing = id => {
  const qs = [...(TRIGGER_CONDITIONS.has(id) ? ['Trigger'] : []), ...builtInFieldsFor(id).filter(f => !SKIP.has(f.key)).map(f => f.label)];
  return qs.length ? `<ul class="cmp-q">${qs.map(q => `<li>${esc(q)}</li>`).join('')}</ul>` : '<span class="cmp-muted">No questions of its own. Uses the entry every condition has.</span>';
};

// One app's row in a condition block
const SURF_SRC = { price: ['s-as', 's-play'], account: ['s-hipaa'], data: ['s-hipaa'], apple: ['s-as'], play: ['s-play'], export: ['s-report'], platforms: ['s-as', 's-play'], languages: ['s-as'] };
const S_LABEL = { match: 'Surfacing has it', partly: 'Partly', no: 'Not in Surfacing' };
const appRow = (key, id, cond) => {
  const a = BYKEY[key], c = a.conditions[id];
  const refs = [];
  const take = x => { refs.push(...(x?.src || [])); };
  const svc = /Therapy service|Prescription program/.test(a.type.kind);
  const name = `<strong>${esc(a.name)}</strong><span class="cmp-kind${svc ? ' cmp-kind-svc' : ''}">${esc(a.type.kind)}</span>`;
  take(c); take(a.type);
  if (!a.available) return `<tr class="cmp-gone">
          <th scope="row"><strong>${esc(a.name)}</strong></th>
          <td colspan="4" data-label="Status">${text(c.v)}</td>
          <td data-label="Sources" class="cmp-src">${sup(refs, a.name)}</td>
        </tr>`;
  const feats = (c.features || []).map(f => {
    if (!S_LABEL[f.s]) throw new Error(`${key}/${id}: feature status ${f.s}`);
    take(f);
    return `<li class="cmp-${f.s}"><span class="cmp-f">${text(f.f)}</span><span class="cmp-pill">${S_LABEL[f.s]}</span>${(n => n ? `<span class="cmp-snote">${text(n)}</span>` : '')(snote(f.note))}</li>`;
  }).join('');
  const edges = (a.edge || []).map(e => {
    if (!SURF_SRC[e.field] || !a[e.field]) throw new Error(`${key}: edge field ${e.field}`);
    if (/^Not confirmed/.test(a[e.field].v)) throw new Error(`${key}: edge on an unconfirmed ${e.field}`);
    take(a[e.field]); refs.push(...SURF_SRC[e.field]);
    return `<li>${text(e.v)}</li>`;
  }).join('');
  for (const f of ['platforms', 'price', 'account', 'apple', 'play']) take(a[f]);
  refs.push(SKEY['s-cond'][1]);
  return `<tr>
          <th scope="row">${name}<span class="cmp-type">${text(a.type.v)}</span><span class="cmp-plat">${text(a.platforms.v)}</span></th>
          <td data-label="For ${esc(cond)}"><p class="cmp-offer">${text(c.v)}</p>${feats ? `<ul class="cmp-feats">${feats}</ul>` : ''}${c.lacks ? `<p class="cmp-lacks">${text(c.lacks)}</p>` : ''}${edges ? `<div class="cmp-edge"><span>Where Surfacing differs</span><ul>${edges}</ul></div>` : ''}</td>
          <td data-label="Price">${text(a.price.v)}</td>
          <td data-label="Account">${text(a.account.v)}</td>
          <td data-label="Privacy labels"><span class="cmp-lbl">App Store:</span> ${text(a.apple.v)}<br><span class="cmp-lbl">Google Play:</span> ${text(a.play.v)}</td>
          <td data-label="Sources" class="cmp-src">${sup(refs, a.name)}</td>
        </tr>`;
};
/** The feature note without what the pill already says: "Surfacing: partly. X" reads "X"; "does not have this." goes. */
const snote = n => {
  const t = n.replace(/^Surfacing:\s*/, '').replace(/^partly[.,:;]?\s*/i, '').replace(/^(does not have this|not in Surfacing)( for this condition)?\.?\s*/i, '').trim();
  return t ? t[0].toUpperCase() + t.slice(1) : '';
};
const appOrder = (x, y) => BYKEY[x].name.localeCompare(BYKEY[y].name, 'en', { sensitivity: 'base' });
const condBlock = c => {
  const slug = slugOf[c.id];
  const keys = [...(DATA.named[c.id] || [])].sort(appOrder);
  return `    <article class="cmp-cond" id="c-${c.id}">
      <h4>${slug ? `<a href="conditions/${slug}.html">${esc(c.name)}</a>` : esc(c.name)}</h4>
      <div class="cmp-surf"><span class="cmp-surf-h">Surfacing: ready-made questions</span>${surfacing(c.id)}</div>
${keys.length ? `      <table class="cmp-table cmp-apps">
        <thead><tr><th scope="col">App</th><th scope="col">For ${esc(c.name)}, and how Surfacing compares</th><th scope="col">Price</th><th scope="col">Account</th><th scope="col">Privacy labels</th><th scope="col">Sources</th></tr></thead>
        <tbody>
        ${keys.map(k => appRow(k, c.id, c.name)).join('\n        ')}
        </tbody>
      </table>` : '      <p class="cmp-none">No other apps were checked for this condition.</p>'}
    </article>`;
};
const condBlocks = () => CONDITION_GROUPS.map(g => `    <h3 class="cmp-gh">${esc(g.name)}</h3>\n${g.subtypes.map(condBlock).join('\n')}`).join('\n');

// ── Page ─────────────────────────────────────────────────────────────────────
const shell = readFileSync(join(ROOT, 'download.html'), 'utf8');
const navHtml = shell.slice(shell.indexOf('<nav>'), shell.indexOf('</div>', shell.indexOf('<div class="mobile-menu">')) + 6).replace(/ class="active"/g, '').replace(/ class="nav-cta active"/g, ' class="nav-cta"');
const footer = shell.slice(shell.indexOf('<footer>'), shell.indexOf('</footer>') + 9);
if (!navHtml.includes('mobile-menu') || !footer.includes('footer-bottom') || !footer.includes('footer-alt-badge')) throw new Error('site chrome not found in download.html');

const URL_ = `${SITE}/compare.html`;
const NAPPS = DATA.apps.length;
const TITLE = 'Surfacing vs Bearable, Daylio, eMoods and How We Feel: Mental Health Tracker Comparison';
const DESC = `Surfacing next to Bearable, Daylio, eMoods and How We Feel: price, accounts, where data is stored, store privacy labels, clinician export, and, for each of ${conds.length} conditions, the other apps checked for it and how Surfacing compares. Every fact is sourced.`;
const ld = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'WebPage', '@id': URL_, url: URL_, name: TITLE, description: DESC, inLanguage: 'en', dateModified: CHECKED,
    about: { '@id': APP_ID }, publisher: { '@id': ORG_ID }, isPartOf: { '@id': `${SITE}/#website` } },
  APP_LD, ORG,
] };

// Render in page order, so sources number from the top down
const OVERVIEW_HTML = overviewRows();
const CONDS_HTML = condBlocks();
const sourcesHtml = SRC.map(([url, label], i) => `      <li id="src-${i + 1}"><a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a><span class="cmp-url">${esc(url)}</span> Checked ${CHECKED}.</li>`).join('\n');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<script>if(location.protocol!=='https:')location.replace('https:'+location.href.slice(location.protocol.length));</script>
<!-- GENERATED by scripts/build-compare.mjs from the Surfacing app ${VERSION} and the competitor facts checked ${CHECKED}. Do not edit by hand. -->
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(TITLE)}</title>
<meta name="description" content="${esc(DESC)}">
<link rel="canonical" href="${URL_}">
<meta property="og:type" content="article">
<meta property="og:url" content="${URL_}">
<meta property="og:title" content="${esc(TITLE)}">
<meta property="og:description" content="${esc(DESC)}">
<meta property="og:image" content="${SITE}/assets/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Surfacing app icon with the words: Surfacing, private mental health symptom tracker. Offline, encrypted, no account.">
<meta property="og:site_name" content="Surfacing">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/favicon-32.png?v=4" sizes="32x32" type="image/png">
<link rel="icon" href="assets/favicon.ico?v=4" sizes="any">
<link rel="icon" href="/assets/icon-48.png" sizes="48x48" type="image/png">
<link rel="icon" href="/assets/icon-96.png" sizes="96x96" type="image/png">
<link rel="icon" href="/assets/icon-192.png" sizes="192x192" type="image/png">
<meta name="theme-color" content="#050D1E">
<link rel="apple-touch-icon" href="assets/icon-180.png?v=4">
<link rel="stylesheet" href="css/style.css?v=20">
<noscript><style>.fade-up{opacity:1!important;transform:none!important}</style></noscript>
<style>
.cmp-stamp { margin-top: 18px; font-size: 14px; color: var(--text3); }
.cmp-stamp strong { color: var(--text2); font-weight: 600; }
.cmp-sec { padding: 56px 0; }
.cmp-sec h2 { margin-bottom: 12px; }
.cmp-sec > .container > p { color: var(--text2); font-size: 15px; line-height: 1.7; max-width: 820px; margin-bottom: 14px; }
.cmp-scroll { overflow-x: auto; -webkit-overflow-scrolling: touch; border: 1px solid var(--border); border-radius: var(--radius); margin-top: 20px; }
.cmp-scroll:focus { outline: 2px solid var(--blue); outline-offset: 2px; }
.cmp-table { border-collapse: separate; border-spacing: 0; width: 100%; font-size: 13.5px; line-height: 1.55; }
.cmp-overview { min-width: 1040px; }
.cmp-wide { max-width: 1440px; }
.cmp-table th, .cmp-table td { padding: 12px 14px; vertical-align: top; text-align: left; border-bottom: 1px solid var(--border2); border-right: 1px solid var(--border2); color: var(--text2); }
.cmp-table thead th { position: sticky; top: 0; background: var(--surface2); color: var(--text); font-weight: 700; font-size: 13px; z-index: 2; }
.cmp-table tbody th[scope="row"] { position: sticky; left: 0; background: var(--surface); color: var(--text); font-weight: 600; z-index: 1; min-width: 150px; }
.cmp-table thead th:first-child { position: sticky; left: 0; z-index: 3; }
.cmp-table td { background: var(--bg); }
.cmp-table td.cmp-us { background: #07172c; }
.cmp-overview th[scope="row"] { width: 150px; }
.cmp-overview td { width: 18%; }
.cmp-gh { margin: 44px 0 4px; color: var(--teal); font-size: 13px; letter-spacing: .6px; text-transform: uppercase; }
.cmp-cond { margin: 18px 0 30px; border: 1px solid var(--border); border-radius: var(--radius); background: var(--bg); padding: 18px 18px 6px; scroll-margin-top: calc(var(--nav-h) + 16px); }
.cmp-cond h4 { font-size: 19px; margin: 0 0 12px; }
.cmp-cond h4 a { color: var(--text); }
.cmp-surf { background: #07172c; border: 1px solid var(--border2); border-radius: 8px; padding: 12px 14px; font-size: 13.5px; color: var(--text2); }
.cmp-surf-h { display: block; font-weight: 700; color: var(--text); margin-bottom: 6px; }
.cmp-surf .cmp-q { columns: 2 260px; column-gap: 28px; }
.cmp-apps { margin: 14px 0 12px; font-size: 13px; }
.cmp-apps thead th { position: static; }
.cmp-apps tbody th[scope="row"] { position: static; width: 170px; }
.cmp-apps td:nth-child(2) { width: 42%; }
.cmp-apps td:nth-child(3) { width: 15%; }
.cmp-apps td:nth-child(4) { width: 10%; }
.cmp-apps td:nth-child(5) { width: 20%; }
.cmp-kind { display: block; margin-top: 4px; font-size: 11.5px; font-weight: 600; color: var(--teal); }
.cmp-kind-svc { color: var(--blue); }
.cmp-type, .cmp-plat { display: block; margin-top: 4px; font-size: 12px; font-weight: 400; color: var(--text3); }
.cmp-offer { margin: 0 0 8px; }
.cmp-feats { list-style: none; margin: 0 0 8px; padding: 0; }
.cmp-feats li { padding: 6px 0; border-top: 1px dashed var(--border2); }
.cmp-f { display: block; color: var(--text); }
.cmp-pill { display: inline-block; margin: 3px 8px 0 0; padding: 1px 8px; border-radius: 10px; font-size: 11px; font-weight: 700; border: 1px solid var(--border); color: var(--text2); }
.cmp-match .cmp-pill { color: var(--teal); border-color: var(--teal); }
.cmp-partly .cmp-pill { color: var(--text); }
.cmp-no .cmp-pill { color: var(--text3); }
.cmp-snote { color: var(--text2); }
.cmp-lacks { margin: 4px 0 8px; color: var(--text2); }
.cmp-edge { margin: 6px 0 4px; padding: 8px 10px; border-radius: 6px; background: #07172c; }
.cmp-edge > span { font-weight: 700; color: var(--text); font-size: 12px; }
.cmp-edge ul { margin: 4px 0 0; padding-left: 16px; }
.cmp-lbl { font-weight: 600; color: var(--text); }
.cmp-gone td { color: var(--text3); }
.cmp-none { color: var(--text3); font-size: 13.5px; margin: 12px 0; }
.cmp-q { margin: 0; padding-left: 16px; }
.cmp-q li { margin: 0 0 3px; }
.cmp-src { font-size: 10.5px; line-height: 0; white-space: nowrap; }
td.cmp-src { font-size: 12px; line-height: 1.7; white-space: normal; }
.cmp-src a { color: var(--blue); text-decoration: none; }
.cmp-src a:hover { text-decoration: underline; }
.cmp-nc { color: var(--text3); }
.cmp-muted { color: var(--text3); font-style: italic; }
.cmp-hint { display: none; font-size: 13px; color: var(--text3); margin-top: 10px; }
.cmp-sources { margin: 18px 0 0; padding-left: 22px; font-size: 13.5px; line-height: 1.6; color: var(--text2); }
.cmp-sources li { margin-bottom: 8px; scroll-margin-top: calc(var(--nav-h) + 16px); }
.cmp-sources li:target { background: var(--blue-dim); border-radius: 6px; }
.cmp-sources a { overflow-wrap: anywhere; }
.cmp-index { margin: 18px 0 8px; font-size: 13.5px; line-height: 1.9; color: var(--text3); }
.cmp-index a { color: var(--text2); white-space: nowrap; }
.cmp-index strong { color: var(--text); font-weight: 600; }
.cmp-url { display: block; color: var(--text3); font-size: 12px; word-break: break-all; }
.cmp-care { color: var(--text3); font-size: 13.5px; line-height: 1.7; border-top: 1px solid var(--border); padding-top: 24px; margin-top: 8px; }
@media (max-width: 760px) {
  .cmp-hint { display: block; }
  .cmp-table tbody th[scope="row"] { min-width: 120px; max-width: 140px; }
  .cmp-cond { padding: 14px 12px 4px; }
  .cmp-apps, .cmp-apps tbody, .cmp-apps tr, .cmp-apps th, .cmp-apps td { display: block; width: auto !important; max-width: none !important; }
  .cmp-apps thead { display: none; }
  .cmp-apps tr { border: 1px solid var(--border); border-radius: 8px; margin: 0 0 14px; overflow: hidden; }
  .cmp-apps tbody th[scope="row"] { min-width: 0; background: var(--surface2); border-right: 0; }
  .cmp-apps td { border-right: 0; padding: 10px 12px; }
  .cmp-apps td[data-label]::before { content: attr(data-label); display: block; font-size: 11px; font-weight: 700; letter-spacing: .4px; text-transform: uppercase; color: var(--text3); margin-bottom: 4px; }
}
</style>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body>

${navHtml}

<div class="page-hero">
  <div class="container-sm">
    <span class="badge badge-teal" style="margin-bottom:20px;">Comparison</span>
    <h1 class="h1">Surfacing, Bearable, Daylio, eMoods and How We Feel, side by side</h1>
    <p class="lead" style="margin-top:16px;">What each app costs, where it keeps your data and what its store privacy labels say. Then, condition by condition, the other apps we checked for it, feature by feature, next to what Surfacing has. From each app's own store listings and pages.</p>
    <p class="cmp-stamp"><strong>Facts checked on ${CHECKED}. Surfacing version ${VERSION}.</strong> We make Surfacing. Every fact about another app has a numbered source below; where no official source said it plainly, the cell says "Not confirmed". Store privacy labels are what each developer told the store, not an audit.</p>
  </div>
</div>

<section class="cmp-sec" id="overview">
  <div class="container">
    <h2 class="h2">Overview</h2>
    <p>US store listings, prices in US dollars. Bearable and Daylio let you build your own trackers; eMoods is built for mood disorders; How We Feel is built around naming emotions.</p>
    <p class="cmp-hint">Swipe the table sideways to see every app.</p>
    <div class="cmp-scroll" tabindex="0" role="region" aria-label="Overview table, scrolls sideways">
    <table class="cmp-table cmp-overview">
      <thead><tr><th scope="col">&nbsp;</th><th scope="col">Surfacing</th>${OV.map(a => `<th scope="col">${esc(a.name)}</th>`).join('')}</tr></thead>
      <tbody>
${OVERVIEW_HTML}
      </tbody>
    </table>
    </div>
    <p style="margin-top:14px;font-size:13.5px;">Custom charts in the other apps were not part of this check.</p>
  </div>
</section>

<section class="cmp-sec" id="conditions" style="background:var(--surface);border-top:1px solid var(--border);border-bottom:1px solid var(--border);">
  <div class="container cmp-wide">
    <h2 class="h2">Condition by condition</h2>
    <p>All ${conds.length} conditions in Surfacing ${VERSION}, grouped as the app groups them. Each block starts with the questions Surfacing asks for that condition; the source is the condition's own page, linked in its name. Every entry also has a description, intensity from 1 to 10, feelings, body sensations, location, numbing behavior, and the coping skill used with how well it helped. Most conditions also ask "Medication taken today?" and "Were you alone or with others?"; those two are left out of the lists.</p>
    <p>Then come the other apps we checked for that condition (${NAPPS} apps in all), each with its features for it. Next to each feature: "Surfacing has it", "Partly" (with what part), or "Not in Surfacing". "Where Surfacing differs" names points where Surfacing's own facts differ from the app's, such as price, account or privacy label. "Customizable: user can add it" means the app's source shows you can build a tracker for it yourself. Some apps are therapy services or need a clinician; their type says so.</p>
    <div class="cmp-index" role="navigation" aria-label="Jump to a condition">${CONDITION_GROUPS.map(g => `<strong>${esc(g.name)}:</strong> ${g.subtypes.map(c => `<a href="#c-${c.id}">${esc(c.name)}</a>`).join(', ')}`).join('<br>')}</div>
${CONDS_HTML}
  </div>
</section>

<section class="cmp-sec" id="sources">
  <div class="container">
    <h2 class="h2">Sources</h2>
    <p>Store listings are the US App Store and Google Play (English, US). Surfacing's per-condition questions come from the app's code (version ${VERSION}) through each condition page.</p>
    <ol class="cmp-sources">
${sourcesHtml}
    </ol>
    <p class="cmp-care">Surfacing is a personal tracking and self-monitoring tool, not a medical device. It does not diagnose or treat. In the US, call or text 988 in a crisis; elsewhere, contact local emergency services.</p>
  </div>
</section>

${footer}

<script src="js/languages.js?v=5" defer></script>
<script src="js/main.js?v=12" defer></script>
</body>
</html>
`;

const bad = html.split('\n').filter(l => DASH.test(l) && !l.includes('<svg') && !l.includes('<path'));
if (bad.length) throw new Error(`a dash in: ${bad[0].slice(0, 160)}`);
if (/chatgpt|openai/i.test(html)) throw new Error('names ChatGPT (the page never says where the app list came from)');
if (/HIPAA[ -]complian/i.test(html)) throw new Error('says HIPAA compliant (house rule: HIPAA-aligned only)');
if (/\b(best|superior)\b/i.test(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ''))) throw new Error('a superlative crept in');
writeFileSync(join(ROOT, 'compare.html'), html);
console.log(`compare.html: Surfacing ${VERSION}, ${conds.length} condition rows, ${SRC.length} sources, facts of ${CHECKED}`);
