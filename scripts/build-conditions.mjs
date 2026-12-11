#!/usr/bin/env node
// Condition pages, conditions/<slug>.html: one page per condition, for people (and AI search) asking for
// "an app to track PTSD triggers" or "a PTSD symptom journal".
//   SURFACING_APP=~/Projects/personal/surfacing node scripts/build-conditions.mjs [ptsd ...]   (no list = every data file)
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
// English only for now. Plan for the other 45 languages: NOTES/condition-pages-plan.md. Never edit the output by hand.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), SITE = 'https://surfacingapp.com', SUB = 'conditions';
const APP = resolve(process.env.SURFACING_APP || '');
if (!process.env.SURFACING_APP || !existsSync(join(APP, 'src/config/conditionFields.ts'))) { console.error('Set SURFACING_APP to the app repo.'); process.exit(2); }
const app = p => import(pathToFileURL(join(APP, p)).href);
const appText = p => readFileSync(join(APP, p), 'utf8');
const { CONDITION_GROUPS, CONDITION_ALIASES } = await app('src/types/index.ts');
const { builtInFieldsFor, TRIGGER_CONDITIONS, TRIGGER_SUGGESTIONS, SHARED_FIELD_KEYS } = await app('src/config/conditionFields.ts');
const HOME = appText('src/screens/HomeScreen.tsx'), CHARTS = appText('src/charts/reportCharts.ts');
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']'); // barred house-wide

// ── Text ─────────────────────────────────────────────────────────────────────
// t(): page text, keyed by its English (later: i18n/conditions-chrome/<lang>.json). a(): words that come from the app,
// shown exactly as the app shows them (later: the app's own catalog, src/i18n/<lang>.json).
const t = (s, v = {}) => s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? v[k] : m));
const a = s => s;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const h = (s, v) => esc(t(s, v));
const list = xs => xs.join(', '); // plain text: escaped where it is printed

/** Fails the build when a label this page names is no longer in the app source. */
const mustHave = (src, s, where) => { if (!src.includes(s)) throw new Error(`the app changed: ${s} not found in ${where}`); return s; };
const homeLabel = s => mustHave(HOME, `"${s}"`, 'HomeScreen.tsx').slice(1, -1);
const chartTitle = s => mustHave(CHARTS, `T('${s}')`, 'reportCharts.ts').slice(3, -2);
const homeList = name => { const m = HOME.match(new RegExp(`const ${name}\\s*=\\s*\\[([^\\]]*)\\]`)); if (!m) throw new Error(`the app changed: ${name} not found`); return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]); };

// ── Site chrome, copied from download.html (as the feelings pages do) ────────
const shell = readFileSync(join(ROOT, 'download.html'), 'utf8');
const navHtml = shell.slice(shell.indexOf('<nav>'), shell.indexOf('</div>', shell.indexOf('<div class="mobile-menu">')) + 6).replace(/ class="active"/g, '');
const footer = shell.slice(shell.indexOf('<footer>'), shell.indexOf('</footer>') + 9);
const badges = footer.slice(footer.indexOf('<div class="footer-badges-row">'), footer.indexOf('<div class="footer-bottom">')).trim().replace(/<\/div>\s*<\/div>\s*$/, '</div>');
if (!navHtml.includes('mobile-menu') || !footer.includes('footer-bottom') || !badges.includes('store-badge')) throw new Error('site chrome not found in download.html');
const up = s => s.replace(/(href|src)="(?!https?:|\/|#|mailto:|tel:)([^"]+)"/g, '$1="../$2"');
const css = readFileSync(join(ROOT, 'css/conditions.css'), 'utf8');
const cssV = [...css].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 7).toString(16); // cache-buster that changes with the file
const SOFTWARE = { // the same app facts as index.html's SoftwareApplication
  '@type': 'SoftwareApplication', '@id': `${SITE}/#app`, name: 'Surfacing', applicationCategory: 'HealthApplication', operatingSystem: 'iOS, Android',
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, url: `${SITE}/`, installUrl: `${SITE}/download.html`,
  downloadUrl: ['https://apps.apple.com/app/id6764362634', 'https://play.google.com/store/apps/details?id=com.surfacing.app'],
};

// ── One condition ────────────────────────────────────────────────────────────
function build(c) {
  const group = CONDITION_GROUPS.find(g => g.subtypes.some(s => s.id === c.id));
  if (!group) throw new Error(`${c.id}: not a condition in the app`);
  const name = group.subtypes.find(s => s.id === c.id).name, aliases = CONDITION_ALIASES[c.id] || [];
  const fields = builtInFieldsFor(c.id), hasTrigger = TRIGGER_CONDITIONS.has(c.id), suggest = TRIGGER_SUGGESTIONS[c.id] || [];
  const shared = fields.filter(f => SHARED_FIELD_KEYS.has(f.key));
  const pool = JSON.parse(appText(`src/data/prompts/pools/${c.id}.json`)), prompt = id => (pool.find(p => p.id === id) || { text: '' }).text;
  for (const id of [...c.prompts, c.example.prompt]) if (!prompt(id)) throw new Error(`${c.id}: no prompt ${id} in the app`);
  const url = `${SITE}/${SUB}/${c.slug}.html`, S = { name: c.short };

  // The entry form, top to bottom, as the app lays it out for this condition
  const L = { trig: homeLabel('Triggered?'), trigRow: homeLabel('Trigger'), int: homeLabel('Intensity level'), loc: homeLabel('General Location'),
    numQ: homeLabel('Numbing Behavior Used?'), num: homeLabel('Numbing Behavior'), sklQ: homeLabel('Skill Used?'), skl: homeLabel('Skills Used'), help: homeLabel('Did it help?') };
  const own = s => t('{list}, or your own', { list: s });
  const every = [
    [t('Description'), t('What happened, in your words. With writing prompts on, a short question shows in the empty box.')],
    [t('Date and time'), t('Now, or change it when you log later.')],
    [L.int, t('1 to 10')],
    [t('Feelings'), t('Pick from the feelings library: search, or browse by category.')],
    [t('Symptoms'), t('Physical symptoms, such as {ex}.', { ex: list(c.example.symptoms.map(a).slice(0, 3)) })],
    [L.loc, own(list(homeList('BASE_LOCATIONS').map(a)))],
    [`${L.numQ} / ${L.num}`, own(list(homeList('BASE_NUMBINGS').map(a)))],
    [`${L.sklQ} / ${L.skl}`, own(list(homeList('BASE_SKILLS').map(a)))],
    [L.help, t('1 to 10, for the skill you used')],
  ];
  const kind = f => f.type === 'checkbox' ? t('Yes or no') : f.type === 'multi-select' ? t('Pick any: {o}', { o: list(f.options.map(a)) })
    : f.type === 'single-select' ? t('Pick one: {o}', { o: list(f.options.map(a)) }) : f.type === 'rating' ? t('1 to 10')
    : f.type === 'number-wheel' ? t('A number, {min} to {max} {unit}', { min: f.min, max: f.max, unit: f.unit || '' }) : t('Text');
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
    ...(hasTrigger ? [[chartTitle('Triggers named'), t('The triggers you named most, and how many entries answered yes to "{trig}" without naming one ("{none}"). Shown from 5 entries with a trigger.', { trig: L.trig, none: chartTitle('Triggered, none named') })]] : []),
    ...fields.map(f => [a(f.label), card(f)]),
  ];
  const reportAll = ['Entries over time', 'Average Intensity over time', 'Highest Intensity over time', 'Entries by day (calendar)', 'Entries by hour of the day',
    'Entries by weekday and time of day', 'Feelings named', 'Body sensations by region', 'Skills used', 'Did it help, average', 'Numbing behaviors', 'Locations named'].map(chartTitle);

  // The example entry: the app's own labels, the condition file's invented answers
  const x = c.example, ans = x.answers, chips = xs => `<span class="cp-chips">${xs.map(s => `<span>${esc(a(s))}</span>`).join('')}</span>`;
  const show = f => { const v = ans[f.key]; return v === true ? t('Yes') : v === false ? t('No') : Array.isArray(v) ? v : v == null ? '' : String(v); };
  const exRows = [
    [L.int, `<span class="cp-num">${x.intensity}</span> / 10`],
    [t('Feelings'), chips(x.feelings)], [t('Symptoms'), chips(x.symptoms)], [L.loc, chips([x.location])],
    ...(hasTrigger ? [[L.trig, h('Yes')], [L.trigRow, chips([x.trigger])]] : []),
    [L.numQ, x.numbing ? chips([x.numbing]) : h('No')],
    [L.sklQ, h('Yes')], [L.skl, chips([x.skill])], [L.help, `<span class="cp-num">${x.helped}</span> / 10`],
    ...fields.filter(f => f.key in ans).map(f => { const v = show(f); return [a(f.label), Array.isArray(v) ? chips(v) : esc(a(v))]; }),
  ];

  const sharedQ = shared.map(f => a(f.label));
  const faq = [
    ...c.faq,
    { q: t('Is Surfacing free?'), a: t('Yes. There are no ads, no paywalls, no subscription and no account. Reports for your clinician are free and unlimited.') },
    { q: t('Where is my {name} journal stored?', S), a: t('Only on your phone, in an encrypted database. Surfacing collects no data and has no server that holds entries, and it works offline. Its only network request asks the App Store or Google Play whether an update exists, and it sends none of your data. There is no cloud backup, so a lost or reset phone means lost entries unless you saved an export.') },
    { q: t('How do I share it with my therapist?'), a: t('Export a report in the app. It is one password-protected file that opens in any web browser, with no app or account needed on their side. It has charts, filters and the full entry history, plus CSV and JSON downloads. Each report gets its own new password, which you send separately. You can send everything or one saved date range.') },
    { q: t('Is Surfacing HIPAA-aligned?'), a: t('Yes. Surfacing follows HIPAA-aligned security practices. It is not a HIPAA covered entity, because your entries never reach Surfacing. They stay on your phone until you export them.') },
    { q: t('Can I track {name} together with other conditions?', S), a: t('Yes. Turn on any of the 40+ conditions that apply, or add a custom condition with your own questions.') + (sharedQ.length ? ' ' + t('When two conditions ask the same question, such as {q}, the entry asks it once.', { q: sharedQ.map(q => `"${q}"`).join(t(' or ')) }) : '') },
    { q: t('Is Surfacing a treatment for {name}?', S), a: t('No. Surfacing is a personal tracking and self-monitoring tool, not a medical device. It does not provide diagnosis, treatment, or clinical advice. Work with a qualified mental health professional for your care.') },
    { q: t('What languages is Surfacing in?'), a: t('46 languages, including Arabic, Hebrew, Persian and Urdu, which read right to left.') },
  ];

  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'MedicalWebPage', '@id': url, url, name: t(c.title), description: t(c.description), inLanguage: 'en',
      about: { '@type': 'MedicalCondition', name: c.medicalName, alternateName: c.alternateNames }, audience: { '@type': 'Patient' },
      mainEntity: { '@id': `${SITE}/#app` }, breadcrumb: { '@id': `${url}#crumbs` }, lastReviewed: new Date().toISOString().slice(0, 10) },
    { '@type': 'BreadcrumbList', '@id': `${url}#crumbs`, itemListElement: [['Surfacing', `${SITE}/`], [t('For Patients'), `${SITE}/patients.html`], [c.short, url]].map(([n, u], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: u })) },
    { ...SOFTWARE, description: t(c.description) },
    { '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
  ] };

  const others = CONDITION_GROUPS.map(g => `<li><strong>${esc(a(g.name))}</strong>: ${esc(list(g.subtypes.map(s => a(s.name))))}</li>`).join('\n');
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<script>if(location.protocol!=='https:')location.replace('https:'+location.href.slice(location.protocol.length));</script>
<!-- GENERATED by scripts/build-conditions.mjs from the Surfacing app and scripts/conditions/${c.id}.json. Do not edit by hand. -->
<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${h(c.title)}</title>
<meta name="description" content="${h(c.description)}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:url" content="${url}">
<meta property="og:title" content="${h(c.title)}">
<meta property="og:description" content="${h(c.description)}">
<meta property="og:image" content="${SITE}/assets/og-image.png">
<meta property="og:site_name" content="Surfacing">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="../assets/favicon-32.png?v=4" sizes="32x32" type="image/png">
<link rel="icon" href="../assets/favicon.ico?v=4" sizes="any">
<meta name="theme-color" content="#050D1E">
<link rel="apple-touch-icon" href="../assets/icon-180.png?v=4">
<link rel="stylesheet" href="../css/style.css?v=20">
<link rel="stylesheet" href="../css/conditions.css?v=${cssV}">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
</head>
<body class="cp-page">

${up(navHtml)}

<main class="cp-wrap">
  <div class="cp-crumbs" role="navigation" aria-label="${h('Breadcrumb')}"><a href="../">Surfacing</a><span aria-hidden="true">/</span><a href="../patients.html">${h('For Patients')}</a><span aria-hidden="true">/</span><span aria-current="page">${esc(c.short)}</span></div>

  <header class="cp-top">
    <p class="cp-kicker">${h('Condition in the app')}: ${esc(a(name))}<span>${esc(a(group.name))}</span></p>
    <h1>${h(c.h1)}</h1>
    <p class="cp-lede">${h(c.lede)}</p>
    <ul class="cp-facts">
      <li>${h('Free')}</li><li>${h('No ads')}</li><li>${h('No account')}</li><li>${h('No data collected')}</li><li>${h('HIPAA-aligned')}</li><li>${h('Works offline')}</li><li>${h('46 languages')}</li>
    </ul>
    <div class="cp-get">
      ${badges}
      <a class="btn btn-ghost" href="../sample-report.html">${h('See a sample report')}</a>
    </div>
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
    <p class="cp-note">${h('In the app\'s condition search, these find it: {names}.', { names: list([a(name), ...aliases]) })}</p>
  </section>

  <section class="cp-sec cp-split" id="example">
    <div>
      <h2>${h('Interrupt the spiral')}</h2>
      <p>${h('Stop, name what is happening, choose a coping skill, and rate whether it helped. That is the entry form, and logging it is the pause. An entry takes under 30 seconds.')}</p>
      <p>${h('Over time the entries show which triggers come up most, which flashback types, and which skills you rated as helping.')}</p>
    </div>
    <figure class="cp-entry">
      <figcaption>${h('Example entry. Invented to show the fields, not a real person.')}</figcaption>
      <p class="cp-prompt">${esc(a(prompt(x.prompt)))}</p>
      <p class="cp-desc">${esc(x.description)}</p>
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
    <p>${h('Export a report and you get one password-protected file that opens in any web browser, with no app or account on their side. It has charts, filters and the full entry history, plus CSV and JSON downloads. Each report gets its own new password, sent separately. Send everything, or one saved date range. Reports are free and unlimited.')}</p>
    <h3>${h('Cards for the {name} questions', S)}</h3>
    <table class="cp-table cp-wide"><tbody>
${rows(reportMine)}
    </tbody></table>
    <h3>${h('The rest of the report')}</h3>
    <p class="cp-note">${h('Each card shows when there are entries for it.')}</p>
    <ul class="cp-cards">${reportAll.map(s => `<li>${esc(s)}</li>`).join('')}</ul>
    <p class="cp-note">${h('The live sample report uses invented data for anxiety, panic and depression, so it has no {name} cards. Every other part works the same.', S)} <a href="../sample-report.html">${h('Open the sample report')}</a></p>
  </section>

  <section class="cp-sec" id="charts">
    <h2>${h('Charts on your phone')}</h2>
    <p>${h('Intensity over time, when episodes happen, and your most common triggers and feelings. Which coping skills you rated as helpful. Reorder charts, expand them, view them as tables, or build your own. Save date ranges (segments) to keep separate periods apart, like a run of episodes.')}</p>
    <p>${h('The feelings you pick come from the same library as the free')} <a href="../feelings.html">${h('Feelings List and Body Map')}</a>.</p>
  </section>

  <section class="cp-sec" id="privacy">
    <h2>${h('Privacy')}</h2>
    <dl class="cp-privacy">
      <div><dt>${h('HIPAA-aligned')}</dt><dd>${h('Security practices aligned with HIPAA. Surfacing is not a HIPAA covered entity: your entries never reach it.')} <a href="../hipaa.html">${h('How it works')}</a></dd></div>
      <div><dt>${h('No data collected')}</dt><dd>${h('No analytics and no tracking. The only network request asks the App Store or Google Play whether an update exists, and it sends none of your data.')}</dd></div>
      <div><dt>${h('Encrypted on your phone')}</dt><dd>${h('The database on the phone is AES-256 encrypted.')}</dd></div>
      <div><dt>${h('No account')}</dt><dd>${h('No login, no email, no username.')}</dd></div>
      <div><dt>${h('You choose every share')}</dt><dd>${h('Nothing leaves the phone unless you export it. Each report has its own password.')}</dd></div>
    </dl>
  </section>

  <section class="cp-sec" id="faq">
    <h2>${h('Questions')}</h2>
${faq.map((f, i) => `    <details class="cp-faq"${i < 2 ? ' open' : ''}><summary>${esc(f.q).replace(/\S+-\S+/g, w => `<span class="cp-nw">${w}</span>`)}</summary><p>${esc(f.a)}</p></details>`).join('\n')}
  </section>

  <section class="cp-sec" id="conditions">
    <h2>${h('Other conditions in Surfacing')}</h2>
    <p>${h('Turn on only the ones you track. Don\'t see yours? Add a custom condition with your own questions.')}</p>
    <ul class="cp-groups">
${others}
    </ul>
  </section>

  <aside class="cp-care">
    <p><strong>${h('Not a medical device.')}</strong> ${h('Surfacing is a personal tracking and self-monitoring tool. It does not provide diagnosis, treatment, or clinical advice. Always work with a qualified mental health professional for your care.')}</p>
    <p><strong>${h('In crisis?')}</strong> ${h('In the US, call or text 988. Elsewhere, contact local emergency services. Reach out to them, not the app.')}</p>
  </aside>
</main>

${up(footer)}

<script src="../js/languages.js?v=5" defer></script>
<script src="../js/main.js?v=10" defer></script>
</body>
</html>
`;
  const bad = html.split('\n').filter(l => DASH.test(l) && !l.includes('<svg') && !l.includes('<path'));
  if (bad.length) throw new Error(`${c.id}: a dash in: ${bad[0].slice(0, 120)}`);
  if (/HIPAA[ -]complian/i.test(html)) throw new Error(`${c.id}: says HIPAA compliant (house rule: HIPAA-aligned only)`);
  return html;
}

const DATA = join(ROOT, 'scripts/conditions');
const pick = process.argv.slice(2);
const ids = readdirSync(DATA).filter(f => f.endsWith('.json')).map(f => f.slice(0, -5)).filter(id => !pick.length || pick.includes(id));
mkdirSync(join(ROOT, SUB), { recursive: true });
for (const id of ids) {
  const c = JSON.parse(readFileSync(join(DATA, `${id}.json`), 'utf8'));
  writeFileSync(join(ROOT, SUB, `${c.slug}.html`), build(c));
  console.log(`${SUB}/${c.slug}.html`);
}
