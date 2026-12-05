// Website translation for new languages: fills <site>/i18n/<kind>/<lang>.json from the English keys of a reference language file.
//   node webtr.mjs <siteDir> <lang> <kind: page|chrome|sample> [--par 4]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
const APP = process.env.APP;
const { ask, pool, spend } = await import(join(APP, 'scripts/i18n/agent.mjs'));
const { STYLE } = await import(join(APP, 'scripts/i18n/langs.mjs'));
const [site, lang, kind] = process.argv.slice(2);
const par = +(process.argv[process.argv.indexOf('--par') + 1] || 4) || 4;
const dir = kind === 'page' ? 'i18n' : kind === 'chrome' ? 'i18n/feelings-chrome' : 'i18n/sample';
const ref = JSON.parse(readFileSync(join(site, dir, 'es.json'), 'utf8'));
const outF = join(site, dir, `${lang}.json`);
const have = existsSync(outF) ? JSON.parse(readFileSync(outF, 'utf8')) : {};
const keys = Object.keys(ref).filter(k => !(k in have) || !have[k]);
const style = STYLE[lang];
const DASH = /[–—]/;
const tags = s => (s.match(/<\/?\d+\/?>|\{\w+\}/g) || []).sort().join('|');
const batches = []; for (let i = 0; i < keys.length; i += 60) batches.push(keys.slice(i, i + 60));
let bad = 0;
await pool(batches, par, async b => {
  const job = Object.fromEntries(b.map(k => [k, '']));
  const prompt = `Translate the website text for Surfacing (surfacingapp.com) into ${style.name}. ${style.notes}
Rules: Return ONLY a JSON object with the SAME keys, each value the translation. Keep every <1>, </1>, <2/> style marker and every {name} placeholder exactly, same count and order where the language allows. Keep brand and product names (Surfacing, Google Play, App Store, HIPAA, AES-256, MCP, JSON, CSV, PDF, Claude, ChatGPT) as written. Keep URLs, emails, numbers. "HIPAA-aligned" means aligned with, never "compliant". Never use em dashes or en dashes. Legal-sounding claims must not get stronger than the English.
${kind === 'sample' ? 'These are an invented demo person\'s diary lines and the sample banner: keep them natural and first person.' : ''}
${JSON.stringify(job, null, 1)}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await ask(prompt, { model: 'sonnet' });
      for (const k of b) {
        const v = r[k];
        if (typeof v !== 'string' || !v.trim() || DASH.test(v) || tags(v) !== tags(k)) { bad++; continue; }
        have[k] = v;
      }
      writeFileSync(outF, JSON.stringify(have, null, 1));
      return;
    } catch (e) { if (attempt) console.error('batch failed', e.message.slice(0, 120)); }
  }
});
const missing = Object.keys(ref).filter(k => !have[k]);
console.log(`${lang} ${kind}: ${Object.keys(ref).length - missing.length}/${Object.keys(ref).length}, rejected answers ${bad}, missing ${missing.length}, $${spend.usd.toFixed(2)}`);
