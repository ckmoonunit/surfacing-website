#!/usr/bin/env node
// The sample report, sample-report.html and /<lang>/sample-report.html, from the app's own report builder.
//   SURFACING_APP=~/Projects/personal/surfacing node scripts/build-sample.mjs [en es fil ...]   (no list = all languages)
//   node scripts/build-sample.mjs --strings       prints the English strings as JSON (what i18n/sample/<lang>.json translates)
// Run build-lang.mjs after it: it points the translated pages at the new files. Never edit the built files by hand.
// The report's own words come from the app catalog (src/i18n/<lang>.json). The demo person's free text, the banner and the
// file name come from i18n/sample/<lang>.json. Built-in words stay English inside the stored data, as in the app.
// A language is built only when every string is there: no half-English samples. Output is the same on every run.
// 1.6.29: the demo's Health Connect data (sleep, naps, steps, exercise, resting heart rate) comes from scripts/sample-health.mjs,
// seeded, and goes through the app's own shaping (src/health) as the app's scripts/report/make-reports.mjs does.
import { register, createRequire } from 'node:module';
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.TZ = 'America/Denver'; // the demo person's time zone: the labels written at build time
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SITE = 'https://surfacingapp.com';
const read = f => JSON.parse(readFileSync(f, 'utf8'));
const DATA = read(join(ROOT, 'scripts/sample-data.json'));
const BANNER = 'Sample report: invented data, not a real person. A real report opens with a password. Filter it, move the sliders, build your own charts.';
const FILE = 'Surfacing_Log';
// The home-screen icon, inline like the tab icon (the report's policy allows only data: images): assets/icon-180-inline.png,
// the 180 px icon in 128 colors so it stays small.
const TOUCH_ICON = `<link rel="apple-touch-icon" href="data:image/png;base64,${readFileSync(join(ROOT, 'assets/icon-180-inline.png')).toString('base64')}">\n`;
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']'); // barred house-wide
const list = v => (v ? v.split(', ') : []);
// Strings the demo person typed (the app never translates those), then the sample's own lines. Names used everywhere stay as they are.
// Medication names are proper nouns from the app's drug list: never collected here, shown as they are in every language.
// builtin also holds custom chart titles that are the app's own template titles: the app catalog translates those.
const KEEP = new Set(['5-4-3-2-1']), BUILTIN = new Set(DATA.builtin);
const typed = [...new Set([
  ...DATA.entries.map(e => e.description), ...DATA.segments.map(s => s.name), ...DATA.custom_charts.map(c => c.title),
  ...DATA.entries.flatMap(e => [...list(e.triggers), ...list(e.numbing_behavior), e.skill_name]),
])].filter(s => s && !KEEP.has(s) && !BUILTIN.has(s));
const STRINGS = [BANNER, FILE, ...typed];
if (process.argv[2] === '--strings') { writeFileSync(1, JSON.stringify(Object.fromEntries(STRINGS.map(k => [k, ''])), null, 1) + '\n'); process.exit(0); }

const APP = resolve(process.env.SURFACING_APP || '');
if (!process.env.SURFACING_APP || !existsSync(join(APP, 'src/report/buildReport.ts'))) { console.error('Set SURFACING_APP to the app repo (it needs src/report and node_modules).'); process.exit(2); }

// The app's TypeScript in node. The phone and database parts are stubbed as in the app's scripts/report/make-reports.mjs;
// so is the encryption, because the sample opens without a password.
const STUBS = {
  'i18n/lang': `let L='en'; export const getLang=()=>L; export const setHarnessLang=l=>{L=l}; export const dateLocale=()=>L==='en'?'en-US':L; export const useLang=()=>L;`,
  'database/db': `export const getCustomConditionName=()=>null; export const getCustomFieldDefs=()=>[];`,
  'utils/exportCrypto': `export const encryptExportPayloadAsync=async()=>'{}';`,
};
register('data:text/javascript,' + encodeURIComponent(`
  import { createRequire } from 'node:module';
  const req = createRequire(${JSON.stringify(join(APP, 'package.json'))});
  const babel = req('@babel/core'), tsPlugin = req.resolve('@babel/plugin-transform-typescript');
  import { readFileSync } from 'node:fs';
  import { fileURLToPath } from 'node:url';
  const STUBS = ${JSON.stringify(STUBS)};
  export async function resolve(spec, ctx, next) {
    for (const k of Object.keys(STUBS)) if (spec.endsWith('/' + k) || spec.endsWith('/' + k + '.ts')) return { url: 'data:text/javascript,' + encodeURIComponent(STUBS[k]), shortCircuit: true };
    if (spec.startsWith('.') && !/\\.[a-z]+$/.test(spec)) for (const ext of ['.ts', '.tsx', '/index.ts']) { try { return await next(spec + ext, ctx); } catch {} }
    return next(spec, ctx);
  }
  export async function load(url, ctx, next) {
    if (!/\\.tsx?$/.test(url)) return next(url, ctx);
    const f = fileURLToPath(url);
    return { format: 'module', shortCircuit: true, source: babel.transformSync(readFileSync(f, 'utf8'), { filename: f, babelrc: false, configFile: false, plugins: [[tsPlugin, { isTSX: url.endsWith('.tsx') }]] }).code };
  }`), import.meta.url);
const app = p => import(pathToFileURL(join(APP, p)).href);
const { assembleReportPayload, dateRange, safeDate } = await app('src/report/reportPayload.ts');
const { buildReportHtml } = await app('src/report/buildReport.ts');
const { reportUi } = await app('src/report/reportText.ts');
const { REPORT_STRINGS } = await app('src/report/reportStrings.ts');
const I = await app('src/i18n/i18n.ts');
const { conditionName } = await app('src/utils/segments.ts');
const HD = await app('src/health/healthData.ts');
const HX = await app('src/health/healthExercise.ts');
const { sampleHealth } = await import('./sample-health.mjs');
// The health block as the app builds it from its tables: the main sleep and naps by wake day, the days, the sessions
const HEALTH = (() => {
  const bk = sampleHealth(DATA);
  const sp = HD.sleepSplitByWakeDay(bk.health_sleep.map(r => ({ start: r.start_at, end: r.end_at, deleted: false })));
  const days = t => bk.health_days.filter(d => d.type === t).map(d => ({ day: d.day, value: d.value })).sort((a, b) => a.day.localeCompare(b.day));
  const ex = HX.exerciseSessionsForReport(bk.health_exercise.map(r => ({ id: 0, hcId: r.hc_id, type: r.type, title: r.title, start: r.start_at, end: r.end_at, source: r.source, deleted: false })));
  return { sleep: sp.main, naps: sp.naps, nights: sp.nights, napTimes: sp.napTimes, steps: days('steps'), exercise: days('exercise'), restingHeartRate: days('restingHeartRate'), exerciseSessions: ex };
})();
const { setHarnessLang } = await import('data:text/javascript,' + encodeURIComponent(STUBS['i18n/lang']));

const LANGS = Object.keys(read(join(ROOT, 'i18n/languages.json')));
const pick = process.argv.slice(2);
const unknown = pick.filter(l => !LANGS.includes(l)); if (unknown.length) { console.error('Not a site language: ' + unknown.join(' ')); process.exit(2); }
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inScript = v => JSON.stringify(v).replace(/</g, '\\u003c');
/** Puts text in at a place that must exist exactly once. */
const put = (html, at, fn) => { if (html.split(at).length !== 2) throw new Error(`the builder changed: expected one ${at}`); return html.replace(at, () => fn(at)); };

let failed = 0;
for (const L of LANGS) {
  if (pick.length && !pick.includes(L)) continue;
  const out = join(ROOT, L === 'en' ? '' : L, 'sample-report.html');
  const trFile = join(ROOT, `i18n/sample/${L}.json`), catFile = join(APP, `src/i18n/${L}.json`);
  const own = L === 'en' ? Object.fromEntries(STRINGS.map(k => [k, k])) : existsSync(trFile) ? read(trFile) : null;
  const miss = own ? STRINGS.filter(k => !own[k]) : STRINGS;
  if (miss.length || (L !== 'en' && !existsSync(catFile))) {
    console.log(`${L}: ${!own ? 'no i18n/sample file' : miss.length ? miss.length + ' string(s) missing' : 'no app catalog'}, not published`);
    rmSync(out, { force: true }); continue;
  }
  // Triggers and behaviors are stored as a comma list; a comma in one would split it.
  const bad = STRINGS.filter(k => DASH.test(own[k]) || (!k.includes('.') && /[,\uff0c\u3001]/.test(own[k])) || (k === FILE && !/^[\p{L}\p{M}\p{N}_]+$/u.test(own[k])));
  if (bad.length) { console.error(`${L}: dash, comma or file name problem in: ${bad.join(' | ')}`); failed = 1; continue; }

  const cat = L === 'en' ? null : read(catFile);
  if (cat) I.setCatalog(L, cat);
  setHarnessLang(L);
  const ui = reportUi(L, cat), my = v => (v == null ? v : own[v] ?? v), myList = v => (v ? list(v).map(my).join(', ') : null);
  const gaps = cat ? REPORT_STRINGS.filter(k => !cat[k] && !Object.keys(cat).some(x => x.startsWith(k + '\u0004'))) : [];
  if (gaps.length) console.log(`${L}: app catalog lacks ${gaps.length} report line(s), shown in English: ${gaps.slice(0, 5).join(' | ')}`);
  const entries = DATA.entries.map(e => ({
    ...e, description: my(e.description), triggers: myList(e.triggers), numbing_behavior: myList(e.numbing_behavior), skill_name: my(e.skill_name),
    condition_data: JSON.stringify(e.condition_data),
  }));
  const payload = assembleReportPayload({
    entries, segments: DATA.segments.map(s => ({ ...s, name: my(s.name) })), shipped: null,
    conditionEvents: DATA.condition_events, trackingStarted: DATA.condition_tracking_started,
    selectedConditions: DATA.selected_conditions, customConditions: [], customCharts: DATA.custom_charts.map(c => ({ ...c, title: my(c.title) })),
    customFieldDefs: () => [], conditionName, includeLocations: false, tr: s => I.tr(s, L), feelLabel: s => I.feelLabel(s, L),
    // 1.6.24: the medication list and its dose history, period days, and the substances (on, as if switched on at export)
    medications: DATA.medications || [], medEvents: DATA.med_events || [], cycleDays: DATA.cycle_days || [], cycleHbc: DATA.cycle_hbc || [],
    includeRecreational: DATA.include_recreational === true, railKeys: DATA.rail_keys || [],
    health: HEALTH, // 1.6.29: what was read from Health Connect (always in the report, as in the app)
  }, DATA.exported_at, DATA.time_zone, DATA.utc_offset_minutes);
  // What the demo person typed is already in their language: the app must not translate it a second time
  if (L !== 'en') for (const k of typed) delete payload.data_i18n[own[k]];
  const at = new Date(DATA.exported_at);
  const SAMPLE_HEAD = TOUCH_ICON + '<link rel="icon" type="image/png" sizes="32x32" href="data:image/png;base64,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">\n<meta property="og:type" content="website">\n<meta property="og:url" content="__URL__">\n<meta property="og:title" content="Surfacing sample report">\n<meta property="og:description" content="A sample Surfacing report with made-up data: charts, patterns and the journal, as a clinician sees it.">\n<meta property="og:image" content="https://surfacingapp.com/assets/og-image.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta property="og:image:alt" content="Surfacing app icon with the words: Surfacing, private mental health symptom tracker. Offline, encrypted, no account.">\n<meta property="og:site_name" content="Surfacing">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:image" content="https://surfacingapp.com/assets/og-image.png">\n<meta name="twitter:image:alt" content="Surfacing app icon with the words: Surfacing, private mental health symptom tracker. Offline, encrypted, no account.">'.replace('__URL__', `https://surfacingapp.com/${L === 'en' ? '' : L + '/'}sample-report.html`);
  let html = await buildReportHtml(payload, {
    password: 'x', reportId: 'SAMPLE', ui, range: dateRange(entries, ui.locale, ui.t),
    exportedLabel: safeDate(at, ui.locale, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }, true),
    expiresLabel: safeDate(new Date(+at + 30 * 864e5), ui.locale, { month: 'short', day: 'numeric', year: 'numeric' }),
  });

  const page = p => { const own = L !== 'en' && existsSync(join(ROOT, L, p)); if (L !== 'en' && !own) console.log(`${L}: no /${L}/${p} yet, linked to the English one (run build-lang.mjs, then this again)`); return `${SITE}/${own ? L + '/' : ''}${p === 'index.html' ? '' : p}`; };
  html = html.replaceAll(`href="${SITE}"`, () => `href="${page('index.html')}"`);
  html = put(html, '<meta charset="utf-8">', m => m + '\n<meta name="robots" content="noindex">\n' + SAMPLE_HEAD); // the icon is inline: the report's policy blocks /favicon.ico (only data: images)
  // Phones: room above the header and the filters, so the help tips there fit without covering anything
  html = put(html, '</style>\n</head>', m => '@media screen and (max-width:640px){.wrap{padding-top:58px}.page-header{align-items:flex-start;margin-bottom:34px}}\n' + m);
  // The sample never asks for a password, so it ships without the lock screen and the decryption library. With them in,
  // anything that reads the file without running it (AI assistants, link previews) saw "Encrypted Report" and 214 KB of
  // cipher code first, and said the sample was encrypted. It never was.
  const cut = (h, from, to, past = false) => { const a = h.indexOf(from), b = h.indexOf(to, a); if (a < 0 || b < 0 || h.indexOf(from, a + 1) >= 0) throw new Error(`the builder changed: expected one ${from}`); return h.slice(0, a) + h.slice(past ? b + to.length : b); };
  html = cut(html, '<script>;(function (root, factory) {', '</script>\n', true);
  html = cut(html, '<!-- ── Lock screen', '<!-- ── Main app');
  html = put(html, '<div id="appWrap" style="display:none">', () => '<div id="appWrap">');
  if (/CryptoJS\.|id="lockScreen"/.test(html.slice(0, html.indexOf('function unlockInner')))) throw new Error('lock screen or cipher code left before unlockInner');
  html = put(html, '<body>\n', m => m + `<div id="sampleBanner" style="position:sticky;top:0;z-index:100000;background:#10243f;border-bottom:1px solid rgba(245,158,11,.45);color:#f3b44b;font:600 13px/1.45 -apple-system,BlinkMacSystemFont,'Segoe UI',Inter,sans-serif;padding:9px 16px;text-align:center;">
&#9888; ${esc(own[BANNER])} <a href="${page('reporting.html')}" style="color:#8fc7ff;text-decoration:underline;">&larr; surfacingapp.com</a>
</div>
`);
  // What unlock() reads from the opened report must all be read here too, or a new part of the report would stay empty
  const load = `    ALL = parsed.entries;
    CUSTOM_CHARTS = parsed.custom_charts || [];
    SELECTED_CONDITIONS = parsed.selected_conditions || [];
    CUSTOM_CONDS = parsed.custom_conditions || [];
    COMMON_TRIGGERS = parsed.common_triggers || [];
    SEGMENTS = parsed.segments || [];
    COND_EVENTS = parsed.condition_events || [];
    CYCLE_DAYS = parsed.cycle_days || [];
    CYCLE_HBC = parsed.hormonal_birth_control || [];
    PRESSURE = parsed.pressure_readings || [];
    PRESSURE_ELEV = parsed.pressure_elevation || null;
    HEALTH = parsed.health || null;
    COND_NAMES_X = parsed.condition_names || {};
    R190 = parsed.r190 || {};
    DATA_I18N = parsed.data_i18n || {};
    buildFieldLabels();
    META = {
      exported_at: parsed.exported_at, time_zone: parsed.time_zone || null,
      utc_offset_minutes: parsed.utc_offset_minutes, shipped_segment: parsed.shipped_segment || null,
      condition_tracking_started: parsed.condition_tracking_started || null
    };
    renderCondEvents();
    if (parsed.custom_filters) { CUSTOM_FILTERS = parsed.custom_filters; }
`;
  const unlock = html.slice(html.indexOf('function unlock()'), html.indexOf('var INT_INK'));
  const reads = s => [...new Set(s.match(/parsed\.\w+/g))].filter(x => x !== 'parsed.entries').sort().join();
  if (reads(unlock) !== reads(load)) throw new Error(`unlock() in the app changed: it reads ${reads(unlock)}, this script reads ${reads(load)}`);
  const rename = own[FILE] === FILE ? '' : `// The app names its downloads in English; the sample names them in the page's language.
var dlNamed = dl;
dl = function (name, content, mime) { dlNamed(name.replace('${FILE}', ${inScript(own[FILE])}), content, mime); };
`;
  html = put(html, '</body>', m => `<script type="application/json" id="samplePayload">${inScript(payload)}</script>
<script>
// Website sample only: load the illustrative payload without the password step.
${rename}window.addEventListener('DOMContentLoaded', function () {
  try {
    var parsed = JSON.parse(document.getElementById('samplePayload').textContent);
${load}    document.getElementById('appWrap').style.display = '';
    applyTheme(); initBuilder(); initCal(); renderCfFilters(); renderAll();
    if (typeof sfPlaceAnnos === 'function') setTimeout(sfPlaceAnnos, 60);
  } catch (e) { if (window.console) console.error(e); }
});
</script>
` + m);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log(`${L}: ${out.slice(ROOT.length + 1)} ${Math.round(html.length / 1024)} KB`);
}
process.exit(failed);
