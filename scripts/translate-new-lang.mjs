// Website translation for new languages: fills <site>/i18n/<kind>/<lang>.json from the English keys of a reference language file.
//   node webtr.mjs <siteDir> <lang> <kind: page|chrome|sample|best> [--par 4]
//   node webtr.mjs <siteDir> <lang> conditions [--par 2] [--reuse-only]   condition pages: the shared text (i18n/conditions-chrome/<lang>.json)
//                                                          and every condition's own copy (i18n/conditions/<lang>/<id>.json)
// The conditions kind needs SURFACING_APP (or APP) for scripts/build-conditions.mjs --strings. It reuses before it translates:
// an English string that already has a translation in this language (the app catalog, the site's page, feelings and
// sample text, another condition) is copied, and only the rest goes to the translator.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
const APP = process.env.APP;
const { ask, pool, spend } = await import(join(APP, 'scripts/i18n/agent.mjs'));
const { STYLE } = await import(join(APP, 'scripts/i18n/langs.mjs'));
const [site, lang, kind] = process.argv.slice(2);
const par = +(process.argv[process.argv.indexOf('--par') + 1] || 4) || 4;
const style = STYLE[lang];
const DASH = /[–—]/;
const tags = s => (s.match(/<\/?\d+\/?>|\{\w+\}/g) || []).sort().join('|');
const readJson = f => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {});
const RULES = `Keep every <1>, </1>, <2/> style marker and every {name} placeholder exactly, same count and order where the language allows. Keep brand and product names (Surfacing, Google Play, App Store, HIPAA, AES-256, MCP, JSON, CSV, PDF, Claude, ChatGPT) as written. Keep URLs, emails, numbers. "HIPAA-aligned" means aligned with, never "compliant". Never use em dashes or en dashes. Legal-sounding claims must not get stronger than the English.`;
let bad = 0;
const good = (k, v) => typeof v === 'string' && v.trim() && !DASH.test(v) && tags(v) === tags(k) && !/HIPAA[ -]?complian/i.test(v);

// The app's own words (its catalog) for short terms that appear in a batch, so the site says what the app shows.
const appCat = existsSync(join(APP, `src/i18n/${lang}.json`)) ? JSON.parse(readFileSync(join(APP, `src/i18n/${lang}.json`), 'utf8')) : {};
const glossTerms = Object.entries(appCat).filter(([k, v]) => typeof v === 'string' && !k.includes('\u0004') && /^[A-Z][A-Za-z' ]{2,30}$/.test(k) && k.split(' ').length <= 3 && v.trim());
function glossFor(text) {
  const hit = glossTerms.filter(([k]) => new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(text)).sort((a, b) => b[0].length - a[0].length).slice(0, 120);
  return hit.length ? `The app's own words for these terms (use the same words where the sense matches, in sentences too, so the site matches the app): ${JSON.stringify(Object.fromEntries(hit))}` : '';
}
if (kind !== 'conditions') {
  const dir = kind === 'page' ? 'i18n' : kind === 'chrome' ? 'i18n/feelings-chrome' : kind === 'best' ? 'i18n/best' : 'i18n/sample';
  const ref = JSON.parse(readFileSync(join(site, dir, 'es.json'), 'utf8'));
  const outF = join(site, dir, `${lang}.json`);
  const have = existsSync(outF) ? JSON.parse(readFileSync(outF, 'utf8')) : {};
  const keys = Object.keys(ref).filter(k => !(k in have) || !have[k]);
  const batches = []; for (let i = 0; i < keys.length; i += 60) batches.push(keys.slice(i, i + 60));
  await pool(batches, par, async b => {
    const job = Object.fromEntries(b.map(k => [k, '']));
    const prompt = `Translate the website text for Surfacing (surfacingapp.com) into ${style.name}. ${style.notes}
Rules: Return ONLY a JSON object with the SAME keys, each value the translation. ${RULES}
${glossFor(b.join(' '))}
${kind === 'sample' ? 'These are an invented demo person\'s diary lines and the sample banner: keep them natural and first person.' : ''}
${kind === 'best' ? 'These are the "best apps for <condition>" comparison pages: headings, verdicts, table cells, prices and notes about Surfacing and other apps. Keep app names, {placeholders} and numbers exactly; never make a claim about an app stronger or weaker than the English. Condition names: use what people who speak the language type into a search engine. Translate every English phrase inside a sentence, including the App Store label: write it as ' + JSON.stringify(have['Data Not Collected'] || 'the translated label') + ', never "Data Not Collected" in English.' : ''}
${JSON.stringify(job, null, 1)}`;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const r = await ask(prompt, { model: 'sonnet' });
        for (const k of b) { if (good(k, r[k])) have[k] = r[k]; else bad++; }
        writeFileSync(outF, JSON.stringify(have, null, 1));
        return;
      } catch (e) { if (attempt) console.error('batch failed', e.message.slice(0, 120)); }
    }
  });
  const missing = Object.keys(ref).filter(k => !have[k]);
  console.log(`${lang} ${kind}: ${Object.keys(ref).length - missing.length}/${Object.keys(ref).length}, rejected answers ${bad}, missing ${missing.length}, $${spend.usd.toFixed(2)}`);
}

// ── Condition pages ──────────────────────────────────────────────────────────
// Search names differ from a literal translation. The title, description and short name use what people type.
const SEARCH = {
  es: 'PTSD = TEPT, ADHD = TDAH, OCD = TOC, GAD = TAG (or "ansiedad generalizada"), BPD = TLP (trastorno límite de la personalidad), PMDD = TDPM.',
  pt: 'PTSD = TEPT, ADHD = TDAH, OCD = TOC, GAD = TAG (or "ansiedade generalizada"), BPD = borderline (TPB), PMDD = TDPM.',
  de: 'PTSD = PTBS, ADHD = ADHS, OCD = Zwangsstörung, GAD = generalisierte Angststörung, BPD = Borderline, PMDD = PMDS.',
  fr: 'PTSD = TSPT (people also type "stress post-traumatique"), ADHD = TDAH, OCD = TOC, GAD = TAG (anxiété généralisée), BPD = trouble borderline, PMDD = TDPM.',
  ja: 'Japanese searchers use PTSD and ADHD as written; OCD = 強迫性障害 (強迫症), GAD = 全般性不安障害, panic disorder = パニック障害, depression = うつ病.',
};
const run = args => execFileSync(process.execPath, [join(site, 'scripts/build-conditions.mjs'), ...args], { env: { ...process.env, SURFACING_APP: process.env.SURFACING_APP || APP, NODE_NO_WARNINGS: '1' }, maxBuffer: 64e6 }).toString();

async function conditions() {
  const norm = s => String(s).replace(/\s+/g, ' ').trim();
  // Reuse: every exact English string this language already has, from anywhere it was translated before
  const cat = readJson(join(APP, `src/i18n/${lang}.json`));
  const known = new Map();
  const add = (dict, from) => { for (const [k, v] of Object.entries(dict)) if (typeof v === 'string' && v.trim() && !k.includes('\u0004') && !known.has(norm(k)) && good(k, v)) known.set(norm(k), [v, from]); };
  add(readJson(join(site, `i18n/feelings-chrome/${lang}.json`)), 'feelings-chrome');
  add(readJson(join(site, `i18n/${lang}.json`)), 'site pages');
  add(readJson(join(site, `i18n/sample/${lang}.json`)), 'sample report');
  add(cat, 'app catalog');
  const cdir = join(site, `i18n/conditions/${lang}`);
  for (const f of existsSync(cdir) ? readdirSync(cdir) : []) add(readJson(join(cdir, f)), 'other conditions');
  const reused = {}, stat = { reused: 0, translated: 0 };
  // "Free" on these pages is the price; the app's "Free" is another sense. Never copied, always translated in context.
  const NO_REUSE = new Set(['Free']);
  const reuse = (k, from = NO_REUSE.has(k) ? null : known.get(norm(k))) => (from ? (reused[from[1]] = (reused[from[1]] || 0) + 1, stat.reused++, from[0]) : '');

  // 1. Shared page text
  const chromeF = join(site, `i18n/conditions-chrome/${lang}.json`);
  const chrome = readJson(chromeF);
  const all = JSON.parse(run(['--strings', '--all'])), chromeKeys = all.chrome;
  for (const k of chromeKeys) if (!chrome[k]) { const v = reuse(k); if (v) chrome[k] = v; }
  mkdirSync(join(site, 'i18n/conditions-chrome'), { recursive: true });
  writeFileSync(chromeF, JSON.stringify(Object.fromEntries(chromeKeys.filter(k => chrome[k]).map(k => [k, chrome[k]]).concat(Object.entries(chrome).filter(([k]) => !chromeKeys.includes(k)))), null, 1));
  const chromeTodo = chromeKeys.filter(k => !chrome[k]);

  // 2. Each condition's own copy; one English string shared by two conditions is translated once
  const ids = readdirSync(join(site, 'scripts/conditions')).filter(f => f.endsWith('.json')).map(f => f.replace(/\.json$/, '')).sort();
  mkdirSync(cdir, { recursive: true });
  const own = {}, todo = new Map(); // English -> first condition id that needs it
  for (const id of ids) {
    const f = join(cdir, `${id}.json`), have = readJson(f), keys = all.own[id];
    own[id] = { f, have, keys };
    for (const k of keys) if (!have[k]) { const v = reuse(k); if (v) have[k] = v; else if (!todo.has(k)) todo.set(k, id); }
    writeFileSync(f, JSON.stringify(have, null, 1));
  }
  console.log(`${lang} conditions: reused ${stat.reused} (${Object.entries(reused).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}), to translate: ${chromeTodo.length} shared + ${todo.size} condition strings`);

  if (process.argv.includes('--reuse-only')) return;
  // The app's own words for a condition, so the copy uses the same terms the app shows
  const types = (await import(join(APP, 'src/types/index.ts'))), fields = (await import(join(APP, 'src/config/conditionFields.ts')));
  const glossary = id => {
    const g = types.CONDITION_GROUPS.find(x => x.subtypes.some(s => s.id === id)), name = g.subtypes.find(s => s.id === id).name;
    const words = [name, g.name, ...fields.builtInFieldsFor(id).flatMap(x => [x.label, ...(x.options || [])])];
    return Object.fromEntries(words.filter(w => cat[w]).map(w => [w, cat[w]]));
  };
  // The app's words for the things every page talks about (skill, intensity, condition...), so page and app agree
  const BASE = ['Skills Used', 'Skill Used?', 'Trigger', 'Triggered?', 'Triggered', 'Intensity level', 'Numbing Behavior', 'General Location', 'Did it help?', 'Condition', 'Conditions', 'Entries', 'Report', 'Writing prompts', 'Feelings', 'Symptoms', 'Custom condition', 'Settings'];
  const baseGloss = Object.fromEntries(BASE.filter(w => cat[w]).map(w => [w, cat[w]]));
  const commonPrompt = `Translate website text for Surfacing (surfacingapp.com), a free, private mental health symptom tracker and journal app, into ${style.name}. ${style.notes}
Rules: Return ONLY a JSON object with the SAME keys, each value the translation. ${RULES} Translate meaning faithfully; do not add or drop facts, keep every number. Write a number range in words ("from 1 to 10" in the language), never with an en dash (Finnish too: "1:stä 10:een", not "1–10").
The app's own words for these ideas (use the same words, in sentences too: a "coping skill" is what the app calls ${JSON.stringify(cat['Skills Used'] || 'Skills Used')}, "intensity" is ${JSON.stringify(cat['Intensity level'] || 'Intensity level')}, a "condition" is ${JSON.stringify(cat['Condition'] || 'Condition')}): ${JSON.stringify(baseGloss)}`;
  const searchNote = `Page titles, meta descriptions, short condition names and headings: use the name or abbreviation people who speak ${style.name} actually type into a search engine for the condition, not a word-for-word translation.${SEARCH[lang] ? ` For ${style.name}: ${SEARCH[lang]}` : ''}`;

  // 3. Translate what is left
  const jobs = [];
  for (let i = 0; i < chromeTodo.length; i += 60) jobs.push({ keys: chromeTodo.slice(i, i + 60), note: 'This is the text every condition page shares (headings, table labels, privacy notes). {name} is a short condition name, {cond} the app\'s condition name. App words in quotes come from the app.' });
  const byId = {}; for (const [k, id] of todo) (byId[id] ||= []).push(k);
  const idList = Object.keys(byId);
  for (let i = 0; i < idList.length; i += 5) {
    const grp = idList.slice(i, i + 5);
    jobs.push({ keys: grp.flatMap(id => byId[id]), ids: grp, note: `These are the condition pages for: ${grp.join(', ')}. Each page describes what the app logs for that condition, with an invented example entry (a short first person diary line and the words in it). ${searchNote}
Use exactly these app terms where the English uses them (the app's own translations): ${JSON.stringify(Object.assign({}, ...grp.map(glossary)))}` });
  }
  let failed = 0;
  await pool(jobs, par, async job => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const prompt = `${commonPrompt}\n${job.note}\n${JSON.stringify(Object.fromEntries(job.keys.map(k => [k, ''])), null, 1)}`;
      try {
        const r = await ask(prompt, { model: 'sonnet' });
        const left = [];
        for (const k of job.keys) {
          if (!good(k, r[k])) { bad++; left.push(k); continue; }
          stat.translated++;
          if (!job.ids) chrome[k] = r[k];
          else for (const id of ids) if (own[id].keys.includes(k) && !own[id].have[k]) own[id].have[k] = r[k];
        }
        if (!job.ids) writeFileSync(chromeF, JSON.stringify(chrome, null, 1));
        else for (const id of ids) writeFileSync(own[id].f, JSON.stringify(own[id].have, null, 1));
        if (!left.length) return;
        job.keys = left; // retry only the rejected ones
      } catch (e) { if (attempt === 2) { failed++; console.error(`${lang} batch failed`, e.message.slice(0, 160)); } }
    }
  });
  const missChrome = chromeKeys.filter(k => !chrome[k]).length, missOwn = ids.reduce((n, id) => n + own[id].keys.filter(k => !own[id].have[k]).length, 0);
  console.log(`${lang} conditions: reused ${stat.reused}, translated ${stat.translated}, rejected answers ${bad}, failed batches ${failed}, missing ${missChrome} shared + ${missOwn} condition, $${spend.usd.toFixed(2)}`);
}

if (kind === 'conditions') await conditions();
