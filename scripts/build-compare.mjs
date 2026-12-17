#!/usr/bin/env node
// compare.html: Surfacing next to Bearable, Daylio, eMoods and How We Feel, plus specialist apps where one was checked.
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
//   Every competitor fact: COMPETITOR FACTS below, copied by hand from
//     surfacing/marketing/competitors/research/comparison-facts-<CHECKED>.md. Only facts from that file. Anything it marks
//     unconfirmed shows as "Not confirmed". When the facts are re-checked, update CHECKED, the facts and the sources together.
// Never edit compare.html by hand.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { APP as APP_LD, APP_ID, ORG, ORG_ID, SITE, APP_STORE } from './identity.mjs';

const CHECKED = '2026-12-17'; // the date every fact on the page was checked (the facts file's date)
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

// ── Sources: numbered in this order on the page ──────────────────────────────
const SRC = [
  ['s-as', 'Surfacing on the App Store (privacy label, languages, version)', APP_STORE],
  ['s-play', 'Surfacing on Google Play, Data safety', 'https://play.google.com/store/apps/datasafety?id=com.surfacing.app&hl=en_US'],
  ['s-hipaa', 'Surfacing: privacy and data handling', `${SITE}/hipaa.html`],
  ['s-report', 'Surfacing: the clinician report', `${SITE}/reporting.html`],
  ['s-cond', 'Surfacing: conditions you can track', `${SITE}/conditions/`],
  ['b-as', 'Bearable on the App Store', 'https://apps.apple.com/us/app/id1482581097'],
  ['b-price', 'Bearable pricing', 'https://bearable.app/pricing'],
  ['b-play', 'Bearable on Google Play', 'https://play.google.com/store/apps/details?id=com.bearable&hl=en_US'],
  ['b-safety', 'Bearable on Google Play, Data safety', 'https://play.google.com/store/apps/datasafety?id=com.bearable&hl=en_US'],
  ['b-acct', 'Bearable support: why do I need to create an account?', 'https://bearable.app/support/common-questions/why-do-i-need-to-create-an-account/'],
  ['b-doc', 'Bearable support: how to share data with a doctor or therapist', 'https://bearable.app/support/common-questions/how-to-share-data-with-a-doctor-therapist-or-other-medical-team-member/'],
  ['b-faq', 'Bearable support archive (platforms)', 'https://bearable.app/support-archive/page/4/'],
  ['b-howto', 'Bearable how-to: configure and enter data', 'https://bearable.app/support/howto/configure-and-enter-data-into-bearable/'],
  ['d-as', 'Daylio on the App Store', 'https://apps.apple.com/us/app/id1194023242'],
  ['d-play', 'Daylio on Google Play', 'https://play.google.com/store/apps/details?id=net.daylio&hl=en_US'],
  ['d-safety', 'Daylio on Google Play, Data safety', 'https://play.google.com/store/apps/datasafety?id=net.daylio&hl=en_US'],
  ['d-faq', 'Daylio FAQ: how secure is my data?', 'https://daylio.net/faq/docs/daylio-faq/about/how-secure-is-my-data/'],
  ['d-priv', 'Daylio privacy policy', 'https://daylio.net/privacy-policy'],
  ['d-moods', 'Daylio FAQ: create and manage moods', 'https://daylio.net/faq/docs/daylio-faq/tutorials/create-and-manage-moods/'],
  ['d-wiki', 'Daylio on Wikipedia (activities)', 'https://en.wikipedia.org/wiki/Daylio'],
  ['e-as', 'eMoods Bipolar Mood Tracker on the App Store', 'https://apps.apple.com/us/app/id1184456130'],
  ['e-play', 'eMoods on Google Play', 'https://play.google.com/store/apps/details?id=my.tracker&hl=en_US'],
  ['e-safety', 'eMoods on Google Play, Data safety', 'https://play.google.com/store/apps/datasafety?id=my.tracker&hl=en_US'],
  ['e-priv', 'eMoods privacy policy', 'https://emoodtracker.com/privacy-policy'],
  ['e-site', 'eMoods developer site', 'https://emoodtracker.com/'],
  ['e-classic', 'eMoods Classic (the offline app)', 'https://emoodtracker.com/additional-apps/classic'],
  ['h-as', 'How We Feel on the App Store', 'https://apps.apple.com/us/app/id1562706384'],
  ['h-play', 'How We Feel on Google Play', 'https://play.google.com/store/apps/details?id=org.howwefeel.moodmeter&hl=en_US'],
  ['h-safety', 'How We Feel on Google Play, Data safety', 'https://play.google.com/store/apps/datasafety?id=org.howwefeel.moodmeter&hl=en_US'],
  ['h-priv', 'How We Feel privacy policy', 'https://howwefeel.org/privacy-policy/'],
  ['h-blog', 'How We Feel: Finding the patterns (PDF export)', 'https://howwefeel.substack.com/p/finding-the-patterns'],
  ['h-healthify', 'Healthify: How We Feel app review', 'https://healthify.nz/apps/h/how-we-feel-app'],
  ['m-as', 'Migraine Buddy on the App Store', 'https://apps.apple.com/us/app/id975074413'],
  ['c-as', 'CBT-i Coach on the App Store', 'https://apps.apple.com/us/app/id655918660'],
  ['c-paper', 'Kuhn et al., CBT-i Coach study, J Clin Sleep Med 2016', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4795288'],
  ['c-va', 'VA: CBT-i Coach', 'https://www.ptsd.va.gov/appvid/mobile/cbticoach_app_public.asp'],
  ['r-as', 'Recovery Record on the App Store', 'https://apps.apple.com/us/app/id457360959'],
  ['r-healthify', 'Healthify: Recovery Record app review', 'https://healthify.nz/recovery-record-app'],
  ['r-site', 'Recovery Record developer site', 'https://www.recoveryrecord.com/'],
  ['p-as', 'PTSD Coach on the App Store', 'https://apps.apple.com/us/app/id430646302'],
  ['p-va', 'VA: PTSD Coach', 'https://www.ptsd.va.gov/appvid/mobile/ptsdcoach_app.asp'],
  ['p-flyer', 'VA: PTSD Coach flyer (PDF)', 'https://ptsd.va.gov/PTSD/appvid/docs/PTSDCoachFlyer_508.pdf'],
];
const NUM = Object.fromEntries(SRC.map(([k], i) => [k, i + 1]));
const used = new Set();
const sup = keys => [...keys].sort((x, y) => NUM[x] - NUM[y]).map(k => { if (!NUM[k]) throw new Error(`no source ${k}`); used.add(k); return `<a href="#src-${NUM[k]}">${NUM[k]}</a>`; }).join(' ');
/** A table cell: text plus its source numbers. "Not confirmed" is styled so it is never mistaken for a fact. */
const NC = 'Not confirmed';
const cell = (text, keys = []) => {
  const body = esc(text).replace(new RegExp(NC, 'g'), `<span class="cmp-nc">${NC}</span>`);
  return `${body}${keys.length ? ` <sup class="cmp-src">${sup(keys)}</sup>` : ''}`;
};

// ── The apps ─────────────────────────────────────────────────────────────────
const APPS = ['Surfacing', 'Bearable', 'Daylio', 'eMoods', 'How We Feel'];
const conds = CONDITION_GROUPS.flatMap(g => g.subtypes);
const slugOf = Object.fromEntries(readdirSync(join(ROOT, 'scripts/conditions')).filter(f => f.endsWith('.json')).map(f => { const j = JSON.parse(readFileSync(join(ROOT, 'scripts/conditions', f), 'utf8')); return [j.id, j.slug]; }));
const noPage = conds.filter(c => !slugOf[c.id]).map(c => c.id);
if (noPage.length) throw new Error(`no condition page for ${noPage.join(', ')}: build-conditions.mjs first`);

// COMPETITOR FACTS (overview). [text, [source keys]] per app, in APPS order. Surfacing's from its store listings and site.
const OVERVIEW = [
  ['Price', [
    ['Free. No in-app purchases, ads or subscriptions. No data collection. Unlimited reports with detailed scientific charts.', ['s-as', 's-play', 's-report']],
    ['Free with in-app purchases. Premium is $6.99 a month or $34.99 a year on its pricing page, which says most features can be used for free.', ['b-price', 'b-as']],
    ['Free with in-app purchases. App Store lists Premium items from $4.99 to $47.99 and Lifetime Premium at $59.99 or $69.99. Monthly or yearly price: Not confirmed. The Play listing shows a "Contains ads" label and its description says "No ads".', ['d-as', 'd-play']],
    ['Free, with optional eMoods Pro: $1.99 a month or $9.99 a year on the App Store. Features from version 1 stay free.', ['e-as', 'e-play']],
    ['Free. No in-app purchases listed. Run by a nonprofit, funded by donations.', ['h-as', 'h-play']],
  ]],
  ['Account required', [
    ['No. No login, email or username.', ['s-hipaa']],
    ['Yes. Its support page says accounts are currently required.', ['b-acct']],
    ['No. Daylio does not provide online accounts.', ['d-faq', 'd-priv']],
    [NC, ['e-priv']],
    ['No. An account is optional (the friends feature uses one).', ['h-priv']],
  ]],
  ['Where data is stored', [
    ['On the phone, in an encrypted database. No server and no cloud backup.', ['s-hipaa']],
    ['On Bearable\'s servers, encrypted, per its store listings.', ['b-play', 'b-as']],
    ['On the device. Optional backup to your own Google Drive or iCloud Drive.', ['d-play', 'd-as']],
    ['On the device. Optional backup you start, to Google Drive, iCloud or Dropbox.', ['e-play', 'e-priv']],
    ['On the device without an account. iCloud Sync and opt-in anonymized research sharing exist.', ['h-priv', 'h-as']],
  ]],
  ['Works offline', [
    ['Yes.', ['s-hipaa']],
    [NC, ['b-as']],
    [NC, ['d-play']],
    ['Yes. The developer calls it a fully offline app.', ['e-site', 'e-priv']],
    [NC, ['h-priv']],
  ]],
  ['Export for clinicians', [
    ['A password-protected report file with charts, filters and the full entry history, which opens in any browser. CSV and JSON downloads inside. Free and unlimited.', ['s-report']],
    ['CSV export (3 months, 6 months or all time). Its listing says you can share reports and timelines with a doctor or therapist. PDF export: Not confirmed.', ['b-doc', 'b-play']],
    ['PDF or CSV export, to share or print. No doctor-specific feature stated.', ['d-play']],
    ['A monthly PDF report to email to a doctor or therapist (optional PDF password), plus CSV export.', ['e-as', 'e-play', 'e-priv']],
    ['PDF of a week or month of check-ins, per its release notes, and a data file download. CSV: Not confirmed. No clinician-specific feature stated.', ['h-blog', 'h-as']],
  ]],
  ['Apple privacy label', [
    ['Data Not Collected.', ['s-as']],
    ['Data Used to Track You: contact info, identifiers. Data Linked to You: health and fitness, coarse location, contact info, user content, identifiers, usage data. Not linked: purchases, diagnostics.', ['b-as']],
    ['Data Not Linked to You only: purchases, usage data, diagnostics.', ['d-as']],
    ['Data Not Collected.', ['e-as']],
    ['Data Linked to You: name, user ID, other data. Not linked: email address, diagnostics. No tracking listed.', ['h-as']],
  ]],
  ['Google Play data safety', [
    ['No data collected. No data shared with third parties.', ['s-play']],
    ['Shared, for advertising or marketing: device IDs, approximate location, purchase history, user IDs. Collected: health and fitness info, location, email, IDs, app activity and more.', ['b-safety']],
    ['No data shared. Optional analytics collected: crash logs, diagnostics, app interactions, device IDs.', ['d-safety']],
    ['No data collected. No data shared.', ['e-safety']],
    ['Shared, for app functionality: approximate and precise location. Collected: fitness info, photos, voice recordings, device IDs (optional), crash logs.', ['h-safety']],
  ]],
  ['Platforms', [
    ['iPhone and iPad (iOS 16 or later; on iPad it runs the iPhone app), Android phones and tablets.', ['s-as', 's-play']],
    ['iPhone and Android, mobile and tablet. No web or desktop app.', ['b-as', 'b-faq']],
    ['iPhone, iPad, Apple Watch, Android. Web: Not confirmed.', ['d-as']],
    ['iPhone, iPad, Android. Web only through the separate eMoods Insights service.', ['e-as', 'e-site']],
    ['iPhone, Android. Web app: Not confirmed.', ['h-as', 'h-priv']],
  ]],
  ['Languages (App Store count)', [
    ['46', ['s-as']], ['1 (English)', ['b-as']], ['47', ['d-as']], ['7', ['e-as']], ['2 (English, Spanish)', ['h-as']],
  ]],
  ['Condition-specific question sets', [
    [`Yes: ${conds.length} conditions, each with its own questions (table below), plus custom conditions.`, ['s-cond']],
    [`${NC}. Its listing names 17 conditions as uses of one customizable tracker, and suggests what to track for the conditions you pick.`, ['b-as']],
    ['None found. One five-category mood scale and activities. Its listing names depression, anxiety, bipolar disorder and ADHD as uses.', ['d-moods', 'd-play']],
    ['Yes, one: a daily form for mood disorders (bipolar I and II; its listing also names depression and anxiety).', ['e-play', 'e-as']],
    ['None found. Emotion check-ins for everyone.', ['h-as']],
  ]],
  ['Build your own trackers or charts', [
    ['Custom conditions with your own questions (yes or no, a pick list, a number wheel with your own unit, or a 1 to 10 level). Your own triggers, locations, skills and numbing behaviors. Chart Builder: line, bar or pie charts from most fields, your own questions included; they also show in the clinician report.', ['s-cond']],
    ['Yes. Custom symptoms, symptom groups, factors, feelings and sleep factors.', ['b-howto', 'b-as']],
    ['Yes. Custom activities, and custom moods inside the five mood categories.', ['d-moods', 'd-wiki']],
    ['Toggle which data points you track. Custom symptoms with eMoods Pro.', ['e-classic', 'e-as']],
    [NC, []],
  ]],
];

// COMPETITOR FACTS (per condition). Condition ids are the app's.
const BEARABLE_NAMED = new Set(['migraine', 'chronic_pain', 'gad', 'mdd', 'bipolar', 'adhd', 'ocd', 'bpd', 'pmdd']); // its listing: migraine, chronic pain, anxiety, depression, bipolar, ADHD, OCD, BPD, PMDD (and non-mental-health ones)
const DAYLIO_NAMED = new Set(['mdd', 'gad', 'bipolar', 'adhd']); // Play: depression, anxiety, bipolar disorder, ADHD
const bearable = id => BEARABLE_NAMED.has(id)
  ? cell(`Named in its listing. Tracked with its customizable symptoms and factors. Dedicated question set: ${NC}.`, ['b-as', 'b-howto'])
  : cell('Customizable: user can add it (custom symptoms, factors, feelings).', ['b-howto']);
const daylio = id => DAYLIO_NAMED.has(id)
  ? cell('General mood scale and activities. Its listing names it as a use.', ['d-play', 'd-moods'])
  : cell('General mood scale and activities. Customizable: user can add custom activities.', ['d-moods', 'd-wiki']);
const EMOODS = {
  bipolar: cell('Built for it: one daily entry with highs and lows (depressed and elevated mood), sleep, medications and medication changes, other symptoms, notes.', ['e-play', 'e-as']),
  mdd: cell('Its listing names depression. Same daily mood-disorder form: mood highs and lows, sleep, medications, symptoms.', ['e-as', 'e-play']),
  gad: cell('Its listing names anxiety. Same daily mood-disorder form.', ['e-as']),
  bpd: cell('Developer site: BPD through toggles on the same daily form.', ['e-classic']),
};
const emoods = id => EMOODS[id] || cell('Daily mood-disorder form. Customizable: user can add custom symptoms with Pro.', ['e-classic', 'e-as']);
const hwf = id => id === 'gad'
  ? cell('Emotion check-ins. Its listing names stress and anxiety as goals, not as a condition form.', ['h-as', 'h-healthify'])
  : cell('Emotion check-ins: pick a quadrant, then one of 140+ emotion words.', ['h-healthify']);
const RR = cell('Recovery Record: a log of meals, food eaten, thoughts, emotions, hunger and fullness, and behaviors; customizable log questions, meal plans and coping tactics; questionnaires; an optional link to a clinician with messages. Surfacing has no food log, meal plan, hunger and fullness rating or clinician link.', ['r-as', 'r-healthify', 'r-site']);
const SPECIALIST = {
  bipolar: cell('eMoods (its own column) is the bipolar specialist in this check.', ['e-as']),
  mdd: cell('eMoods (its own column) also names depression.', ['e-as']),
  migraine: cell('Migraine Buddy: a customizable attack log (triggers, symptoms, medications, relief methods), trigger suggestions, a 7-day weather forecast, automatic sleep recording, Diary and MIR reports for doctors. Surfacing has no weather forecast or automatic sleep recording; it reads air pressure from the phone\'s own sensor.', ['m-as']),
  insomnia: cell('CBT-i Coach (free, from the VA, Stanford and the DoD): a structured CBT-I program; a sleep diary with bedtime, time to fall asleep, awakenings, final wake time, time out of bed, naps and sleep quality, with time in bed and total sleep worked out; the Insomnia Severity Index about weekly; a sleep prescription (a time-in-bed window); relaxation tools and bedtime reminders. Diary and index details are from a 2016 study of the app. Surfacing has no Insomnia Severity Index, sleep prescription or CBT-I program.', ['c-as', 'c-paper', 'c-va']),
  anorexia: RR, bulimia: RR, bed: RR, arfid: RR,
  ptsd: cell('PTSD Coach (free, from the VA and the DoD): the PTSD Checklist (PCL) self-assessment with reminders to retake it and track symptoms over time, a Distress Meter, and coping tools. Not a daily journal. Surfacing has no PTSD Checklist.', ['p-as', 'p-va', 'p-flyer']),
};

// Surfacing's own questions for one condition: what its page lists, minus the two most conditions share
const SKIP = new Set(['social_context', 'medication_taken']);
const surfacing = id => {
  const qs = [...(TRIGGER_CONDITIONS.has(id) ? ['Trigger'] : []), ...builtInFieldsFor(id).filter(f => !SKIP.has(f.key)).map(f => f.label)];
  return qs.length ? `<ul class="cmp-q">${qs.map(q => `<li>${esc(q)}</li>`).join('')}</ul>` : '<span class="cmp-muted">No questions of its own. Uses the entry every condition has.</span>';
};

const condRows = CONDITION_GROUPS.map(g => `      <tr class="cmp-group"><th colspan="7" scope="colgroup">${esc(g.name)}</th></tr>\n` + g.subtypes.map(c => `      <tr>
        <th scope="row"><a href="conditions/${slugOf[c.id]}.html">${esc(c.name)}</a></th>
        <td>${surfacing(c.id)}</td>
        <td>${bearable(c.id)}</td>
        <td>${daylio(c.id)}</td>
        <td>${emoods(c.id)}</td>
        <td>${hwf(c.id)}</td>
        <td>${SPECIALIST[c.id] || '<span class="cmp-muted">None in this check</span>'}</td>
      </tr>`).join('\n')).join('\n');
const overviewRows = OVERVIEW.map(([label, cells]) => `      <tr>
        <th scope="row">${esc(label)}</th>
${cells.map(([t, k], i) => `        <td${i === 0 ? ' class="cmp-us"' : ''}>${cell(t, k)}</td>`).join('\n')}
      </tr>`).join('\n');

// ── Page ─────────────────────────────────────────────────────────────────────
const shell = readFileSync(join(ROOT, 'download.html'), 'utf8');
const navHtml = shell.slice(shell.indexOf('<nav>'), shell.indexOf('</div>', shell.indexOf('<div class="mobile-menu">')) + 6).replace(/ class="active"/g, '').replace(/ class="nav-cta active"/g, ' class="nav-cta"');
const footer = shell.slice(shell.indexOf('<footer>'), shell.indexOf('</footer>') + 9);
if (!navHtml.includes('mobile-menu') || !footer.includes('footer-bottom') || !footer.includes('footer-alt-badge')) throw new Error('site chrome not found in download.html');

const URL_ = `${SITE}/compare.html`;
const TITLE = 'Surfacing vs Bearable, Daylio, eMoods and How We Feel: Mental Health Tracker Comparison';
const DESC = `Surfacing next to Bearable, Daylio, eMoods and How We Feel: price, accounts, where data is stored, store privacy labels, clinician export, and the questions each app has for ${conds.length} conditions. Every fact is sourced.`;
const ld = { '@context': 'https://schema.org', '@graph': [
  { '@type': 'WebPage', '@id': URL_, url: URL_, name: TITLE, description: DESC, inLanguage: 'en', dateModified: CHECKED,
    about: { '@id': APP_ID }, publisher: { '@id': ORG_ID }, isPartOf: { '@id': `${SITE}/#website` } },
  APP_LD, ORG,
] };

const sourcesHtml = SRC.filter(([k]) => used.has(k)).length === SRC.length ? SRC.map(([k, label, url]) => `      <li id="src-${NUM[k]}"><a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a><span class="cmp-url">${esc(url)}</span> Checked ${CHECKED}.</li>`).join('\n') : null;
if (!sourcesHtml) throw new Error(`sources never cited: ${SRC.filter(([k]) => !used.has(k)).map(([k]) => k).join(', ')}`);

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
.cmp-conds { min-width: 1180px; font-size: 13px; }
.cmp-wide { max-width: 1440px; }
.cmp-table th, .cmp-table td { padding: 12px 14px; vertical-align: top; text-align: left; border-bottom: 1px solid var(--border2); border-right: 1px solid var(--border2); color: var(--text2); }
.cmp-table thead th { position: sticky; top: 0; background: var(--surface2); color: var(--text); font-weight: 700; font-size: 13px; z-index: 2; }
.cmp-table tbody th[scope="row"] { position: sticky; left: 0; background: var(--surface); color: var(--text); font-weight: 600; z-index: 1; min-width: 150px; }
.cmp-table thead th:first-child { position: sticky; left: 0; z-index: 3; }
.cmp-table td { background: var(--bg); }
.cmp-table td.cmp-us, .cmp-conds td:nth-child(2) { background: #07172c; }
.cmp-overview th[scope="row"] { width: 150px; }
.cmp-overview td { width: 18%; }
.cmp-conds td:nth-child(2) { min-width: 200px; }
.cmp-conds td:last-child { min-width: 240px; width: 22%; }
.cmp-conds td:nth-child(n+3):nth-child(-n+6) { min-width: 150px; width: 12%; }
.cmp-group th { background: var(--surface3) !important; color: var(--teal) !important; font-size: 12px; letter-spacing: .6px; text-transform: uppercase; position: static !important; }
.cmp-q { margin: 0; padding-left: 16px; }
.cmp-q li { margin: 0 0 3px; }
.cmp-src { font-size: 10.5px; line-height: 0; white-space: nowrap; }
.cmp-src a { color: var(--blue); text-decoration: none; }
.cmp-src a:hover { text-decoration: underline; }
.cmp-nc { color: var(--amber); font-weight: 600; }
.cmp-muted { color: var(--text3); font-style: italic; }
.cmp-hint { display: none; font-size: 13px; color: var(--text3); margin-top: 10px; }
.cmp-sources { margin: 18px 0 0; padding-left: 22px; font-size: 13.5px; line-height: 1.6; color: var(--text2); }
.cmp-sources li { margin-bottom: 8px; scroll-margin-top: calc(var(--nav-h) + 16px); }
.cmp-sources li:target { background: var(--blue-dim); border-radius: 6px; }
.cmp-url { display: block; color: var(--text3); font-size: 12px; word-break: break-all; }
.cmp-care { color: var(--text3); font-size: 13.5px; line-height: 1.7; border-top: 1px solid var(--border); padding-top: 24px; margin-top: 8px; }
@media (max-width: 760px) {
  .cmp-hint { display: block; }
  .cmp-table tbody th[scope="row"] { min-width: 120px; max-width: 140px; }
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
    <p class="lead" style="margin-top:16px;">What each app costs, where it keeps your data, what its store privacy labels say, and what it asks for each condition, from each app's own store listing and pages.</p>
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
      <thead><tr><th scope="col">&nbsp;</th>${APPS.map(a => `<th scope="col">${esc(a)}</th>`).join('')}</tr></thead>
      <tbody>
${overviewRows}
      </tbody>
    </table>
    </div>
    <p style="margin-top:14px;font-size:13.5px;">Custom charts in the other apps were not part of this check.</p>
  </div>
</section>

<section class="cmp-sec" id="conditions" style="background:var(--surface);border-top:1px solid var(--border);border-bottom:1px solid var(--border);">
  <div class="container cmp-wide">
    <h2 class="h2">Condition by condition</h2>
    <p>All ${conds.length} conditions in Surfacing ${VERSION}, grouped as the app groups them. The Surfacing column lists the questions that condition adds to the entry; the source for each is the condition's own page, linked in the first column. Every entry also has a description, intensity from 1 to 10, feelings, body symptoms, location, numbing behavior, and the coping skill used with whether it helped. Most conditions also ask "Medication taken today?" and "Were you alone or with others?"; those two are left out of the list. "Customizable: user can add it" means the other app's source shows you can build a tracker for it yourself.</p>
    <p class="cmp-hint">Swipe the table sideways to see every app.</p>
    <div class="cmp-scroll" tabindex="0" role="region" aria-label="Condition table, scrolls sideways">
    <table class="cmp-table cmp-conds">
      <thead><tr><th scope="col">Condition</th><th scope="col">Surfacing: ready-made questions</th><th scope="col">Bearable</th><th scope="col">Daylio</th><th scope="col">eMoods</th><th scope="col">How We Feel</th><th scope="col">Specialist app</th></tr></thead>
      <tbody>
${condRows}
      </tbody>
    </table>
    </div>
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
if (/HIPAA[ -]complian/i.test(html)) throw new Error('says HIPAA compliant (house rule: HIPAA-aligned only)');
if (/\b(best|superior)\b/i.test(html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ''))) throw new Error('a superlative crept in');
writeFileSync(join(ROOT, 'compare.html'), html);
console.log(`compare.html: Surfacing ${VERSION}, ${conds.length} condition rows, ${SRC.length} sources, facts of ${CHECKED}`);
