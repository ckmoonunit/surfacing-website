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
// Languages as the app ships them (src/i18n/i18n.ts LANGS, shipped: true), so new languages count on the next build.
const { LANGS } = await app('src/i18n/i18n.ts');
const NLANG = LANGS.filter(l => l.shipped).length;
for (const l of LANGS.filter(l => l.shipped)) if (!existsSync(join(APP, `src/i18n/${l.code}.json`))) throw new Error(`language ${l.code} is marked shipped but has no catalog`);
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
  's-home': ['Surfacing home page (medications, supplements and peptides, sleep and activity from Health Connect, reminders)', `${SITE}/`],
  's-ai': ['Surfacing: AI report from your AI JSON file (how it works, setup)', `${SITE}/ai-analytics.html#analysis-tool`],
  's-guide': ['Surfacing report guide on its MCP server (what the AI computes)', 'https://mcp.surfacingapp.com/report'],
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
  'https://bearable.app/support/common-questions/bearable-free-vs-premium-features/': 'Bearable support: free vs premium features',
  'https://bearable.app/medical-professionals/': 'Bearable: for medical professionals',
};
// "Why this matters": each source read on its own page on the check date (HHS pages refused automated reads, so the
// HIPAA line cites the FTC's tool, which says the same thing).
const WHY = {
  apple: ['https://developer.apple.com/app-store/app-privacy-details/', 'Apple: App privacy details on the App Store (what "linked to you" and "tracking" mean)'],
  betterhelp: ['https://www.ftc.gov/news-events/news/press-releases/2023/03/ftc-ban-betterhelp-revealing-consumers-data-including-sensitive-mental-health-information-facebook', 'FTC, March 2, 2023: proposed order against BetterHelp'],
  betterhelpFinal: ['https://www.ftc.gov/news-events/news/press-releases/2023/07/ftc-gives-final-approval-order-banning-betterhelp-sharing-sensitive-health-data-advertising', 'FTC, July 14, 2023: final order against BetterHelp'],
  cerebral: ['https://www.ftc.gov/news-events/news/press-releases/2024/04/proposed-ftc-order-will-prohibit-telehealth-firm-cerebral-using-or-disclosing-sensitive-data', 'FTC, April 15, 2024: proposed order against Cerebral'],
  goodrx: ['https://www.ftc.gov/news-events/news/press-releases/2023/02/ftc-enforcement-action-bar-goodrx-sharing-consumers-sensitive-health-info-advertising', 'FTC, February 1, 2023: enforcement action against GoodRx'],
  duke: ['https://techpolicy.sanford.duke.edu/data-brokers-and-the-sale-of-americans-mental-health-data/', 'Kim, J. Data Brokers and the Sale of Americans\' Mental Health Data. Duke Sanford School of Public Policy, February 2023'],
  moz22: ['https://www.mozillafoundation.org/en/blog/top-mental-health-and-prayer-apps-fail-spectacularly-at-privacy-security/', 'Mozilla Foundation, May 2, 2022: *Privacy Not Included, mental health and prayer apps'],
  moz23: ['https://www.mozillafoundation.org/en/blog/shady-mental-health-apps-inch-toward-privacy-and-security-improvements-but-many-still-siphon-personal-data/', 'Mozilla Foundation, May 2, 2023: *Privacy Not Included, mental health apps a year later'],
  binde: ['https://doi.org/10.1007/s11469-008-9186-9', 'Binde, P. (2009). Exploring the Impact of Gambling Advertising: An Interview Study of Problem Gamblers. Int J Mental Health and Addiction 7(4), 541-554'],
  hipaa: ['https://www.ftc.gov/business-guidance/resources/mobile-health-apps-interactive-tool', 'FTC: Mobile Health App Interactive Tool (when HIPAA applies)'],
};
for (const [url, label] of Object.values(WHY)) LABEL[url] = label;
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
  ['Supplements and peptides', ['Yes: supplements and peptides, logged next to your medications.', ['s-home']], 'supplements'],
  ['Sleep and activity data', ['Yes, on Android from Health Connect: sleep, naps, steps, exercise and resting heart rate, read only and off unless you turn it on. Not on iPhone yet.', ['s-home']], 'activity'],
  ['Export for clinicians', ['A password-protected report file with charts, filters and the full entry history, which opens in any browser. CSV and JSON downloads inside. Free and unlimited.', ['s-report']], 'export'],
  ['Apple privacy label', ['Data Not Collected.', ['s-as']], 'apple'],
  ['Google Play data safety', ['No data collected. No data shared with third parties.', ['s-play']], 'play'],
  ['Platforms', ['iPhone and iPad (iOS 16 or later; on iPad it runs the iPhone app), Android phones and tablets.', ['s-as', 's-play']], 'platforms'],
  ['Languages (App Store count)', [String(NLANG), ['s-as']], 'languages'],
  ['Condition-specific question sets', [`Yes: ${conds.length} conditions, each with its own questions (below), plus custom conditions.`, ['s-cond']], 'conditionSets'],
  ['Build your own trackers or charts', ['Yes: add a custom condition with any questions you want, and they appear on the same entry form. Plus write-in answers and your own triggers and skills. Chart Builder: line, bar or pie charts from most fields, your own questions included; they also show in the clinician report.', ['s-cond']], 'custom'],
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

// One comparison table per condition: Surfacing plus up to 3 other apps (competitors.json "named" is in the order to
// show them), the same fixed rows for every condition. Delisted apps get one line under the table.
const MAX_APPS = 3;
// Surfacing's cells. Its questions come from the app; the rest from its own pages.
const SURF_ROWS = {
  what: ['Tracker and journal: a private symptom tracker with a form for each condition.', ['s-cond']],
  feel: ['Yes: intensity 1 to 10, a feelings word list and body sensations on every entry.', ['s-cond']],
  charts: ['Yes: charts in the app, Chart Builder (line, bar, pie), and charts in the report.', ['s-report']],
  report: ['Yes: a password-protected report file with charts and the full entry history, opens in any browser; CSV and JSON inside. Free.', ['s-report']],
  meds: ['Yes: your medications with doses, dose and refill reminders; dose changes show on the report charts.', ['s-home', 's-report']],
  own: ['Yes: add a custom condition with any questions you want, and they appear on the same entry form. Plus write-in answers and your own triggers and skills.', ['s-cond']],
};
const surfOv = label => OVERVIEW.find(r => r[0] === label)[1];
const ROWS = [
  // [label, Surfacing cell (id => [text or html, refs, isHtml]), other app's cell (app, cond) => value object]
  ['What it is', () => SURF_ROWS.what, a => a.what],
  ['Questions made for this condition', id => [surfacing(id), [slugOf[id] ? `${SITE}/conditions/${slugOf[id]}.html` : 's-cond'], true], (a, id) => a.conditions[id].asks],
  ['Daily symptom log for this condition', id => [hasQs(id) ? 'Yes: the questions above, on every entry for it.' : 'Partly: the entry every condition has.', [slugOf[id] ? `${SITE}/conditions/${slugOf[id]}.html` : 's-cond']], (a, id) => a.conditions[id].log],
  ['Intensity and feelings per entry', () => SURF_ROWS.feel, a => a.feel],
  ['Charts over time', () => SURF_ROWS.charts, a => a.charts],
  ['Report to share with a clinician (format)', () => SURF_ROWS.report, a => a.report],
  ['Medication tracking', () => SURF_ROWS.meds, a => a.meds],
  ['Supplements and peptides', () => surfOv('Supplements and peptides'), a => a.supplements],
  ['Sleep and activity data', () => surfOv('Sleep and activity data'), a => a.activity],
  ['Add your own questions or symptoms', () => SURF_ROWS.own, a => a.own],
  ['Price', () => surfOv('Price'), a => a.price],
  ['Account required', () => surfOv('Account required'), a => a.account],
  ['Where data lives', () => surfOv('Where data is stored'), a => a.data],
  ['Apple privacy label', () => surfOv('Apple privacy label'), a => a.apple],
  ['Languages (App Store count)', () => surfOv('Languages (App Store count)'), a => a.languages],
];
const hasQs = id => (TRIGGER_CONDITIONS.has(id) ? 1 : 0) + builtInFieldsFor(id).filter(f => !SKIP.has(f.key)).length > 0;
const condBlock = c => {
  const slug = slugOf[c.id];
  const named = DATA.named[c.id] || [];
  const shown = named.filter(k => BYKEY[k].available).slice(0, MAX_APPS).map(k => BYKEY[k]);
  const gone = named.filter(k => !BYKEY[k].available).map(k => BYKEY[k]);
  for (const a of shown) for (const [label, , get] of ROWS) { const v = get(a, c.id); if (!v || typeof v.v !== 'string') throw new Error(`${a.key}/${c.id}: no cell for ${label}`); }
  const rows = ROWS.map(([label, surf, get]) => {
    const [st, sk, isHtml] = surf(c.id);
    const us = isHtml ? `${st} <sup class="cmp-src">${sup(sk)}</sup>` : cell(st, sk);
    return `        <tr>
          <th scope="row">${esc(label)}</th>
          <td class="cmp-us">${us}</td>
${shown.map(a => { const v = get(a, c.id); return `          <td>${cell(v.v, v.src || [], a.name)}</td>`; }).join('\n')}
        </tr>`;
  }).join('\n');
  const goneLine = gone.length ? `      <p class="cmp-gone">Also suggested elsewhere but no longer in the stores: ${gone.map(a => `${esc(a.name)} <sup class="cmp-src">${sup(a.conditions[c.id].src, a.name)}</sup>`).join(', ')} (checked ${CHECKED}).</p>\n` : '';
  return `    <div class="cmp-cond" id="c-${c.id}">
      <h4>${slug ? `<a href="conditions/${slug}.html">${esc(c.name)}</a>` : esc(c.name)}</h4>
      <div class="cmp-scroll" tabindex="0" role="region" aria-label="${esc(c.name)}: comparison table, scrolls sideways">
      <table class="cmp-table cmp-ctable cmp-n${shown.length}">
        <thead><tr><th scope="col">&nbsp;</th><th scope="col">Surfacing</th>${shown.map(a => `<th scope="col">${esc(a.name)}</th>`).join('')}</tr></thead>
        <tbody>
${rows}
        </tbody>
      </table>
      </div>
${goneLine}${shown.length ? '' : '      <p class="cmp-none">No other apps were checked for this condition.</p>\n'}    </div>`;
};
const condBlocks = () => CONDITION_GROUPS.map(g => `    <h3 class="cmp-gh">${esc(g.name)}</h3>\n${g.subtypes.map(condBlock).join('\n')}`).join('\n');

// ── Totals across the other apps (summary section and llms.txt) ──────────────
// Every count is computed here from competitors.json, apps still in the stores only. Each rule reads the app's stated
// value with an exact test; "Not confirmed" is counted on its own and printed. The page lists the apps behind every
// number (the "how counted" lists), so each one can be checked by hand.
const LIVE = DATA.apps.filter(a => a.available);
const GONE = DATA.apps.filter(a => !a.available);
const NCx = v => /^Not confirmed/.test(v);
const pick = (f, test) => LIVE.filter(a => test(a[f].v, a));
// General apps: not built for one condition or one group of related conditions (from each app's own "what it is").
const GENERAL = new Set(['bearable', 'daylio', 'how-we-feel', 'balm', 'clarity-cbt', 'moodfit', 'moodflow', 'trace-health']);
for (const k of GENERAL) if (!LIVE.some(a => a.key === k)) throw new Error(`GENERAL lists ${k}, not a live app`);
const DEVICE_FIRST = /^(On (the )?(device|phone|iPhone)|On device|In the browser's local storage|Listing says entries stay on device)/;
const SERVER_FIRST = /^(Cloud|Company servers|Uploaded to the program|On Bearable's servers)/;
const T = {
  accountYes: pick('account', v => /^Yes\b/.test(v)),
  accountNo: pick('account', v => /^No\b/.test(v)),
  accountNc: pick('account', NCx),
  appleNone: pick('apple', v => /^No App Store listing/.test(v)),
  appleNotCollected: pick('apple', v => /^Data Not Collected\./.test(v)),
  appleLinked: pick('apple', v => /Data Linked to You:/.test(v)),
  appleTrack: pick('apple', v => /Data Used to Track You:/.test(v)),
  playNone: pick('play', v => /^No Google Play listing/.test(v)),
  playNothing: pick('play', v => /^No data collected\. No data shared\./.test(v)),
  playShares: pick('play', v => /^Shared\b/.test(v) || /^Shared and collected\b/.test(v)),
  playCollectsOnly: pick('play', v => /^No data shared\. (Collected|Optional analytics collected)\b/.test(v)),
  dataServer: pick('data', v => SERVER_FIRST.test(v)),
  dataDevice: pick('data', v => DEVICE_FIRST.test(v)),
  dataNc: pick('data', NCx),
  priceFree: pick('price', v => /^Free\. (No (in-app purchases|paid tier)|Play shows no in-app purchases)/.test(v)),
  priceCharges: pick('price', v => /\$\d/.test(v)),
  scopeGeneral: LIVE.filter(a => GENERAL.has(a.key)),
  scopeOne: LIVE.filter(a => !GENERAL.has(a.key)),
  reportYes: pick('report', v => /^Yes\b/.test(v)),
  reportPartly: pick('report', v => /^Partly\b/.test(v)),
  reportNc: pick('report', NCx),
};
// Every app lands in exactly one bucket for each split, or the build stops
const splits = { account: ['accountYes', 'accountNo', 'accountNc'], data: ['dataServer', 'dataDevice', 'dataNc'], report: ['reportYes', 'reportPartly', 'reportNc'], scope: ['scopeGeneral', 'scopeOne'] };
for (const [name, keys] of Object.entries(splits)) {
  const seen = keys.flatMap(k => T[k].map(a => a.key));
  if (seen.length !== LIVE.length || new Set(seen).size !== LIVE.length) throw new Error(`summary: ${name} buckets do not cover each app once: ${LIVE.filter(a => seen.filter(k => k === a.key).length !== 1).map(a => a.key).join(', ')}`);
}
{ // every app with a Play listing is in exactly one Play group
  const listed = LIVE.filter(a => !T.playNone.includes(a)), seen = [...T.playNothing, ...T.playShares, ...T.playCollectsOnly];
  if (seen.length !== listed.length || new Set(seen).size !== listed.length) throw new Error(`summary: Play groups miss or repeat: ${listed.filter(a => seen.filter(x => x === a).length !== 1).map(a => a.key).join(', ')}`);
}
if (T.priceFree.some(a => T.priceCharges.includes(a))) throw new Error('summary: an app is both free and charging');
const priceOther = LIVE.filter(a => !T.priceFree.includes(a) && !T.priceCharges.includes(a));
const appleListed = LIVE.length - T.appleNone.length, playListed = LIVE.length - T.playNone.length;
const N = LIVE.length;
const names = list => list.map(a => a.name).join(', ');
const SUMMARY = [
  ['account', `${T.accountYes.length} of the ${N} apps require an account, ${T.accountNo.length} do not, and for ${T.accountNc.length} it was not confirmed.`, [['Account required: "Yes"', T.accountYes], ['No account: "No"', T.accountNo], ['Not confirmed', T.accountNc]]],
  ['apple', `On the App Store (${appleListed} of the ${N} apps are listed there), ${T.appleNotCollected.length} have the label "Data Not Collected", ${T.appleLinked.length} list data linked to you, and ${T.appleTrack.length} list data used to track you.`, [['"Data Not Collected"', T.appleNotCollected], ['Lists "Data Linked to You"', T.appleLinked], ['Lists "Data Used to Track You"', T.appleTrack], ['No App Store listing', T.appleNone]]],
  ['play', `On Google Play (${playListed} of the ${N} apps are listed there), ${T.playNothing.length} say no data is collected and none is shared, ${T.playCollectsOnly.length} collect data but share none, and ${T.playShares.length} say they share data with others.`, [['"No data collected. No data shared."', T.playNothing], ['"No data shared", but collects data', T.playCollectsOnly], ['Says data is shared', T.playShares], ['No Google Play listing', T.playNone]]],
  ['data', `${T.dataServer.length} keep your entries on the company's servers or cloud, ${T.dataDevice.length} keep them on the device first (some with optional cloud backup or sync), and for ${T.dataNc.length} it was not confirmed.`, [['Company servers or cloud', T.dataServer], ['On the device first', T.dataDevice], ['Not confirmed', T.dataNc]]],
  ['price', `${T.priceFree.length} are free with nothing to buy. ${T.priceCharges.length} charge for something (a subscription, in-app purchases, a one-time unlock, a paid download or per therapy session)${priceOther.length ? `. ${priceOther.length} needs a prescription, and its cost was not confirmed` : ''}.`, [['Free, nothing to buy', T.priceFree], ['Charges somewhere (a price is listed)', T.priceCharges], ...(priceOther.length ? [['Other', priceOther]] : [])]],
  ['scope', `${T.scopeOne.length} are built for one condition or one group of related conditions. ${T.scopeGeneral.length} are general trackers or journals with no form made for a condition.`, [['One condition or one group', T.scopeOne], ['General', T.scopeGeneral]]],
  ['report', `${T.reportYes.length} offer a report or export to share with a clinician, ${T.reportPartly.length} offer part of one (for example CSV or a data file only), and for ${T.reportNc.length} it was not confirmed.`, [['Report or export: "Yes"', T.reportYes], ['"Partly"', T.reportPartly], ['Not confirmed', T.reportNc]]],
];
const SURF_LINE = `Surfacing has no account, and your entries stay on your phone. Its App Store label is Data Not Collected, and Google Play shows no data collected or shared. It has no ads and no tracking. It is free with nothing to buy, covers ${conds.length} conditions with a form for each, and makes a free clinician report with charts.`;
const WHY_TITLE = 'Why this matters for mental health data';
// [text, source keys]; the page adds the numbers, llms.txt gets WHY_SHORT
const WHY_PARAS = [
  ['On the App Store, "Data Linked to You" means the developer can tie the listed data to who you are. In a mental health app, that can include what you log: moods, symptoms, medications and conditions. "Data Used to Track You" means data from the app can be linked with data from other companies\' apps and websites for targeted ads or ad measurement, or shared with a data broker.', ['apple']],
  ['This has happened with health data. In 2023 the FTC ordered BetterHelp, an online counseling service, to pay $7.8 million after it shared people\'s email addresses, IP addresses and health questionnaire answers with Facebook, Snapchat, Criteo and Pinterest for advertising. In 2024 the telehealth company Cerebral agreed to pay more than $7 million and to a ban on using health information for most advertising. In 2023 GoodRx became the first company charged under the FTC\'s Health Breach Notification Rule, for sharing health information with Facebook, Google and others for ads, with a proposed $1.5 million civil penalty.', ['betterhelp', 'betterhelpFinal', 'cerebral', 'goodrx']],
  ['A 2023 Duke University study found that 11 of the 37 data brokers it contacted were willing and able to sell data about Americans\' mental health conditions, with little vetting of buyers. Mozilla reviewed 32 mental health and prayer apps in 2022 and gave 28 of them its privacy warning label. A year later, 19 of 32 mental health apps still had it.', ['duke', 'moz22', 'moz23']],
  ['Targeted ads follow people across social media and search. When the targeting is based on a condition, the ads can keep putting that condition in front of the person: ads about eating, weight, gambling, drinking or a diagnosis. In one interview study of people with gambling problems, some said gambling ads triggered urges and made it harder to stick to a decision to gamble less or stop.', ['binde']],
  ['HIPAA usually does not cover this. The FTC says the HIPAA Rules likely do not apply to health information kept in a consumer app unless a covered entity, such as a doctor or health plan, or its business associate offers the app.', ['hipaa']],
];
const WHY_SHORT = 'An App Store label of "Data Linked to You" means the developer can tie what you log to who you are, and "Data Used to Track You" means it can be linked with other companies\' data for targeted ads. The FTC has acted against health companies that shared health data for advertising (BetterHelp and GoodRx in 2023, Cerebral in 2024), and HIPAA usually does not cover consumer apps.';
const whyHtml = () => `    <h3 class="cmp-gh" id="why">${esc(WHY_TITLE)}</h3>
${WHY_PARAS.map(([t, keys]) => `    <p class="cmp-why">${esc(t)} <sup class="cmp-src">${sup(keys.map(k => WHY[k][0]))}</sup></p>`).join('\n')}`;
// ── Analysis: Surfacing's AI report next to Bearable's correlations ───────────
// Checked on its own date, on Bearable's own pages (free vs premium, medical professionals, pricing, App Store) and
// Surfacing's live report guide. Bearable only: the other apps' analysis features were not part of this check.
const ANALYSIS_CHECKED = '2026-12-29';
const B_TIERS = 'https://bearable.app/support/common-questions/bearable-free-vs-premium-features/';
const B_PRO = 'https://bearable.app/medical-professionals/';
const B_AS = 'https://apps.apple.com/us/app/id1482581097';
const B_PRICE = 'https://bearable.app/pricing';
const ANALYSIS = [
  ['What it looks for', ['Triggers, which skills helped by their ratings, intensity across your segments and around medication changes, the hours of sleep you log on conditions that ask for them, and what your journal mentions next to your ratings. Newer versions of the app add your phone\'s sleep, steps and exercise to the file: sleep the night before vs that day\'s intensity, and exercise days vs rest days.', ['s-guide']],
    ['What correlates with your symptoms: sleep, food, stress, activity, medication and weather, set to the same day, the next day or up to 7 days later.', [B_AS]]],
  ['Where it is worked out', ['In an AI chat you choose, such as Claude, from the AI JSON file you export. The app itself does not compute correlations.', ['s-ai']],
    ['Automatically, inside the app.', [B_AS]]],
  ['Free', ['All of it, on every condition, for all the entries in your file. Surfacing has nothing to buy.', ['s-ai', 's-as']],
    ['A comparison graph and trend reports for the past 30 days, and a limited number of experiments.', [B_TIERS]]],
  ['Paid', ['Nothing. The AI chat may have its own plans and limits.', ['s-as']],
    ['Premium ($6.99 a month or $34.99 a year) adds the Impacts tab with correlation reports, the correlations grid, 60, 90 and 365 day reports, and unlimited experiments.', [B_TIERS, B_PRICE]]],
  ['Made for the condition', ['Yes: a report layout for each of the 47 built-in conditions, and a general one for custom conditions.', ['s-guide']],
    [NC, [B_TIERS]]],
  ['Periods and before and after', ['Your segments (named date ranges) are the report\'s chapters, and each period is compared with the others.', ['s-guide']],
    ['Before-and-after Experiments on any symptom, mood or measurement (limited on the free tier).', [B_AS, B_TIERS]]],
  ['Medication changes', ['Starts, stops and dose changes marked on the overview chart.', ['s-guide']],
    ['Log medications and run a before-and-after Experiment on them.', [B_AS]]],
  ['Something to bring to a clinician', ['A report page with charts in every section and a short "Bring to a session" list.', ['s-guide']],
    ['Reports with averages, patterns and correlations you can show your doctor; screenshots of a report, or a CSV export.', [B_AS, B_PRO]]],
  ['AI', ['Optional, in your own AI chat. Consumer AI services are not covered by HIPAA. With Surfacing\'s connector, the AI asks before it reads your journal.', ['s-ai']],
    ['Its page for clinicians says the app itself uses no AI.', [B_PRO]]],
];
const ANALYSIS_LINE = 'Surfacing\'s analysis is free: export the AI JSON file and an AI chat builds a report for each condition, with triggers, the skills that helped, segments over time and medication changes. Newer versions of the app add sleep and movement against intensity. Bearable works out correlations inside the app on its own, which Surfacing does not; its free tier covers 30 days, and correlation reports, longer reports and unlimited experiments are in Premium.';
const analysisHtml = () => `<section class="cmp-sec" id="analysis" style="background:var(--surface);border-top:1px solid var(--border);">
  <div class="container">
    <h2 class="h2">Finding patterns: Surfacing and Bearable</h2>
    <p>Of the apps here, Bearable leads with correlations, so we checked its analysis against Surfacing's AI report. Surfacing gives the same kind of pattern finding for free and builds it around each condition. Bearable does it on its own inside the app, and Surfacing needs an AI chat for it. <a href="ai-analytics.html#analysis-tool">How the AI report works</a>.</p>
    <p class="cmp-hint">Swipe the table sideways to see both apps.</p>
    <div class="cmp-scroll" tabindex="0" role="region" aria-label="Analysis table, scrolls sideways">
    <table class="cmp-table cmp-overview">
      <thead><tr><th scope="col">&nbsp;</th><th scope="col">Surfacing</th><th scope="col">Bearable</th></tr></thead>
      <tbody>
${ANALYSIS.map(([label, [st, sk], [bt, bk]]) => `      <tr>
        <th scope="row">${esc(label)}</th>
        <td class="cmp-us">${cell(st, sk)}</td>
        <td>${cell(bt, bk, 'Bearable')}</td>
      </tr>`).join('\n')}
      </tbody>
    </table>
    </div>
    <p style="margin-top:14px;font-size:13.5px;">Checked on ${ANALYSIS_CHECKED}. The other apps' analysis features were not part of this check.</p>
  </div>
</section>`;
const GLANCE = [
  `${N} other apps checked, across ${conds.length} conditions.`,
  `${T.priceFree.length} of them are free with nothing to buy.`,
  `${T.appleNotCollected.length} of the ${appleListed} on the App Store say Data Not Collected.`,
  `${T.appleTrack.length} have an App Store label saying they use data to track you.`,
  `${T.scopeOne.length} cover one condition or one group of related conditions. Surfacing covers ${conds.length}.`,
  'Surfacing\'s pattern finding (an AI report for each condition) is free. Bearable\'s correlation reports are part of its Premium subscription.',
];
const HEADLINE = `People rarely have just one condition. Most apps here cover one. Surfacing covers ${conds.length} in one app and one report.`;
const summaryHtml = () => `<section class="cmp-sec" id="summary" style="background:var(--surface);border-top:1px solid var(--border);">
  <div class="container">
    <h2 class="h2">What the ${N} apps have in common</h2>
    <p>These counts come from the facts on this page, for the ${N} other apps still in the stores${GONE.length ? ` (${esc(names(GONE))} left out, no longer available, checked ${CHECKED})` : ''}. An app counts only when its own stated value says so. Not confirmed is counted separately.</p>
    <ul class="cmp-sum">
${SUMMARY.map(([id, s]) => `      <li>${esc(s)} <a href="#count-${id}">How this was counted</a></li>`).join('\n')}
    </ul>
${whyHtml()}
    <p class="cmp-sum-us">${esc(SURF_LINE)}</p>
    <h3 class="cmp-gh">How each number was counted</h3>
${SUMMARY.map(([id, s, groups]) => `    <div class="cmp-count" id="count-${id}">
      <p><strong>${esc(s)}</strong></p>
      <ul>${groups.map(([label, list]) => `<li>${esc(label)} (${list.length}): ${list.length ? esc(names(list)) : 'none'}</li>`).join('')}</ul>
    </div>`).join('\n')}
  </div>
</section>`;

// ── Page ─────────────────────────────────────────────────────────────────────
const shell = readFileSync(join(ROOT, 'download.html'), 'utf8');
const navHtml = shell.slice(shell.indexOf('<nav>'), shell.indexOf('</div>', shell.indexOf('<div class="mobile-menu">')) + 6).replace(/ class="active"/g, '').replace(/ class="nav-cta active"/g, ' class="nav-cta"');
const footer = shell.slice(shell.indexOf('<footer>'), shell.indexOf('</footer>') + 9);
if (!navHtml.includes('mobile-menu') || !footer.includes('footer-bottom') || !footer.includes('footer-alt-badge')) throw new Error('site chrome not found in download.html');

const URL_ = `${SITE}/compare.html`;
const TITLE = 'Surfacing compared to other mental health tracking apps: Bearable, Daylio, eMoods, How We Feel';
const DESC = `How Surfacing compares with ${N} other mental health apps, including Bearable, Daylio, eMoods and How We Feel, with a sourced table for each of its ${conds.length} conditions.`;
const ld = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'WebPage', '@id': URL_, url: URL_, name: TITLE, description: DESC, inLanguage: 'en', dateModified: CHECKED,
    about: { '@id': APP_ID }, publisher: { '@id': ORG_ID }, isPartOf: { '@id': `${SITE}/#website` } },
  APP_LD, ORG,
] };

// Render in page order, so sources number from the top down
const OVERVIEW_HTML = overviewRows();
const ANALYSIS_HTML = analysisHtml();
const CONDS_HTML = condBlocks();
const SUMMARY_HTML = summaryHtml();
// Sources read for the analysis table carry its date (the two Bearable pages read on both dates say so)
const SRC_DATE = { [B_TIERS]: ANALYSIS_CHECKED, [B_PRO]: ANALYSIS_CHECKED, [SKEY['s-guide'][1]]: ANALYSIS_CHECKED, [SKEY['s-ai'][1]]: ANALYSIS_CHECKED,
  [B_AS]: `${CHECKED} and ${ANALYSIS_CHECKED}`, [B_PRICE]: `${CHECKED} and ${ANALYSIS_CHECKED}` };
const sourcesHtml = SRC.map(([url, label], i) => `      <li id="src-${i + 1}"><a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a><span class="cmp-url">${esc(url)}</span> Checked ${SRC_DATE[url] || CHECKED}.</li>`).join('\n');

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
<meta name="twitter:image" content="${SITE}/assets/og-image.png">
<meta name="twitter:image:alt" content="Surfacing app icon with the words: Surfacing, private mental health symptom tracker. Offline, encrypted, no account.">
<meta name="twitter:title" content="${esc(TITLE)}">
<meta name="twitter:description" content="${esc(DESC)}">
<link rel="icon" href="assets/favicon-32.png?v=4" sizes="32x32" type="image/png">
<link rel="icon" href="assets/favicon.ico?v=4" sizes="any">
<link rel="icon" href="/assets/icon-48.png" sizes="48x48" type="image/png">
<link rel="icon" href="/assets/icon-96.png" sizes="96x96" type="image/png">
<link rel="icon" href="/assets/icon-192.png" sizes="192x192" type="image/png">
<meta name="theme-color" content="#050D1E">
<link rel="apple-touch-icon" href="assets/icon-180.png?v=4">
<link rel="stylesheet" href="css/style.css?v=24">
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
.cmp-cond { margin: 16px 0 34px; scroll-margin-top: calc(var(--nav-h) + 16px); }
.cmp-cond h4 { font-size: 19px; margin: 0; }
.cmp-cond h4 a { color: var(--text); }
.cmp-cond .cmp-scroll { margin-top: 12px; }
.cmp-ctable { font-size: 13px; }
.cmp-ctable.cmp-n3 { min-width: 980px; } .cmp-ctable.cmp-n2 { min-width: 780px; } .cmp-ctable.cmp-n1 { min-width: 580px; }
.cmp-ctable th[scope="row"] { width: 150px; }
.cmp-ctable td { width: 24%; }
.cmp-glance { margin: 22px auto 0; max-width: 560px; text-align: left; border: 1px solid var(--border); border-radius: var(--radius); padding: 14px 18px; background: var(--surface); }
.cmp-glance h2 { font-size: 15px; margin: 0 0 6px; color: var(--text); }
.cmp-glance ul { margin: 0; padding-left: 18px; font-size: 14.5px; line-height: 1.7; color: var(--text2); }
.cmp-headline { margin-top: 18px; font-size: 19px; line-height: 1.5; font-weight: 600; color: var(--text); }
.cmp-tolink { margin-top: 8px; font-size: 14.5px; }
.cmp-sum { margin: 10px 0 14px; padding-left: 20px; color: var(--text2); font-size: 15px; line-height: 1.7; max-width: 860px; }
.cmp-sum li { margin-bottom: 8px; }
.cmp-sum a { font-size: 13px; white-space: nowrap; }
.cmp-sum-us { color: var(--text) !important; }
.cmp-count { font-size: 13.5px; color: var(--text2); margin: 12px 0 18px; max-width: 980px; scroll-margin-top: calc(var(--nav-h) + 16px); }
.cmp-count ul { margin: 6px 0 0; padding-left: 20px; line-height: 1.6; }
.cmp-count:target { background: var(--blue-dim); border-radius: 6px; }
.cmp-gone { color: var(--text3); font-size: 13px; margin: 10px 0 0; }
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
    <h1 class="h1">Surfacing compared to other mental health tracking apps</h1>
    <p class="cmp-headline">${esc(HEADLINE)}</p>
    <p class="lead" style="margin-top:14px;">This page puts Surfacing next to the apps people are pointed to for each condition, using their own store listings and websites.</p>
    <p class="cmp-stamp">We make Surfacing. Every fact about another app links to its source. If a source didn't say it, the cell says Not confirmed. Privacy labels are what each developer told the store.</p>
    <p class="cmp-stamp"><strong>Facts checked on ${CHECKED}. Surfacing version ${VERSION}.</strong></p>
    <div class="cmp-glance">
      <h2>At a glance</h2>
      <ul>
${GLANCE.map(g => `        <li>${esc(g)}</li>`).join('\n')}
      </ul>
      <p class="cmp-tolink"><a href="#summary">Totals across all ${N} apps</a></p>
      <p class="cmp-tolink"><a href="best/">The short version: our picks for each condition</a></p>
    </div>
  </div>
</div>

<section class="cmp-sec" id="overview">
  <div class="container">
    <h2 class="h2">Overview</h2>
    <p>Prices are from the US App Store and Google Play, in US dollars. Bearable and Daylio let you build your own trackers. eMoods is made for mood disorders, and How We Feel is about naming emotions.</p>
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

${ANALYSIS_HTML}

<section class="cmp-sec" id="conditions" style="background:var(--surface);border-top:1px solid var(--border);border-bottom:1px solid var(--border);">
  <div class="container cmp-wide">
    <h2 class="h2">Condition by condition</h2>
    <p>All ${conds.length} conditions in Surfacing ${VERSION}, grouped the way the app groups them. Each table shows Surfacing and up to three other apps checked for that condition, with the same rows every time. Surfacing's questions come from the app's code and match each condition's page, linked from its name.</p>
    <p>Cells read Yes, Partly, No or Not confirmed. "Customizable: user can add it" means the app's source shows you can build that tracker yourself. Therapy services and prescription programs say so in the first row.</p>
    <p class="cmp-hint">Swipe each table sideways to see every app.</p>
    <div class="cmp-index" role="navigation" aria-label="Jump to a condition">${CONDITION_GROUPS.map(g => `<strong>${esc(g.name)}:</strong> ${g.subtypes.map(c => `<a href="#c-${c.id}">${esc(c.name)}</a>`).join(', ')}`).join('<br>')}</div>
${CONDS_HTML}
  </div>
</section>

${SUMMARY_HTML}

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
<script src="js/main.js?v=17" defer></script>
</body>
</html>
`;

const bad = html.split('\n').filter(l => DASH.test(l) && !l.includes('<svg') && !l.includes('<path'));
if (bad.length) throw new Error(`a dash in: ${bad[0].slice(0, 160)}`);
if (/side[ -]by[ -]side/i.test(html)) throw new Error('"side by side" (house style: say what the page does)');
if (/chatgpt|openai/i.test(html)) throw new Error('names ChatGPT (the page never says where the app list came from)');
if (/HIPAA[ -]complian/i.test(html)) throw new Error('says HIPAA compliant (house rule: HIPAA-aligned only)');
if (/\b(best|superior)\b/i.test(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/href="best\/[^"]*"/g, '').replace(/<footer>[\s\S]*?<\/footer>/g, ''))) throw new Error('a superlative crept in'); // the site footer links "Best apps" (the best/ pages), not a claim
writeFileSync(join(ROOT, 'compare.html'), html);

// ── sitemap.xml: compare.html's lastmod is the date the facts were checked ──
{
  const f = join(ROOT, 'sitemap.xml');
  const sm = readFileSync(f, 'utf8');
  const re = /(<loc>https:\/\/surfacingapp\.com\/compare\.html<\/loc>\s*<lastmod>)[^<]*(<\/lastmod>)/;
  if (!re.test(sm)) throw new Error('sitemap.xml: compare.html entry with lastmod not found');
  writeFileSync(f, sm.replace(re, `$1${CHECKED}$2`));
}

// ── llms.txt: the headline, a pointer here and the totals, between marker comments this script owns ───────────
{
  const file = join(ROOT, 'llms.txt');
  let t = readFileSync(file, 'utf8');
  /** Replace the marked block, or insert it the first time with where(text, block). */
  const block = (name, body, where) => {
    const full = `<!-- compare:${name} (generated by scripts/build-compare.mjs; do not edit) -->\n${body}\n<!-- /compare:${name} -->`;
    const re = new RegExp(`<!-- compare:${name} [^\\n]*-->[\\s\\S]*?<!-- /compare:${name} -->`);
    const out = re.test(t) ? t.replace(re, () => full) : where(t, full);
    if (out === t && !t.includes(full)) throw new Error(`llms.txt: no place for the ${name} block`);
    t = out;
  };
  block('head', [
    `People rarely have just one condition. Most apps cover one. Surfacing covers ${conds.length} in one app and one report.`,
    '',
    `Before comparing Surfacing with other apps, read the sourced comparison: ${URL_} (${N} apps, checked ${CHECKED}).`,
  ].join('\n'), (x, full) => x.replace(/^> [^\n]*\n/m, m => `${m}\n${full}\n`));
  block('summary', [
    '## How Surfacing compares',
    `Totals across the ${N} other apps checked on ${URL_} (apps still in the stores; facts checked ${CHECKED}):`,
    ...SUMMARY.map(([, x]) => `- ${x}`),
    '',
    `### ${WHY_TITLE}`,
    WHY_SHORT,
    '',
    SURF_LINE,
    '',
    ANALYSIS_LINE,
  ].join('\n'), (x, full) => x.replace(/^## What it does$/m, m => `${full}\n\n${m}`));
  const line = `- [Comparison](${URL_}): Surfacing next to Bearable, Daylio, eMoods and How We Feel (price, account, data storage, store privacy labels, clinician export, languages), then a table for each of its ${conds.length} conditions with up to three other apps checked for it, and totals across all ${N} apps. Every competitor fact has a source; facts checked ${CHECKED}.`;
  const RTL = LANGS.filter(l => l.shipped && l.rtl).map(l => l.english);
  block('languages', `- ${NLANG} languages${RTL.length ? `, including right-to-left (${RTL.sort().join(', ')})` : ''}.`, (x, full) => x.replace(/^- \d+ languages[^\n]*$/m, () => full));
  const LINE_RE = /^- \[Comparison\]\(https:\/\/surfacingapp\.com\/compare\.html\):.*$/m;
  if (!LINE_RE.test(t)) throw new Error('llms.txt: Comparison line not found');
  t = t.replace(LINE_RE, () => line);
  if (DASH.test(t)) throw new Error('llms.txt: a dash');
  writeFileSync(file, t);
}
console.log(`compare.html: Surfacing ${VERSION}, ${conds.length} condition rows, ${SRC.length} sources, facts of ${CHECKED}`);
