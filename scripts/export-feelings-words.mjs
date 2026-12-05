#!/usr/bin/env node
// Exports the app's feelings vocabulary into the site, so the site builds without the app.
//   node scripts/export-feelings-words.mjs
//   SURFACING_APP=/path/to/app          the English lists (default ../surfacing)
//   SURFACING_CATALOGS=/path/to/i18n    the app's language files (default $SURFACING_APP/src/i18n)
// Writes i18n/feelings/en.json (families and body regions with their words) and i18n/feelings/<L>.json
// (English word -> the language's word) for every language that has ALL of them. Never edit those by hand.
// Then run scripts/build-lang.mjs.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SITE = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.SURFACING_APP || join(SITE, '..', 'surfacing');
const CATS = process.env.SURFACING_CATALOGS || join(APP, 'src/i18n');
const OUT = join(SITE, 'i18n/feelings');
mkdirSync(OUT, { recursive: true });
// Node 24 strips TypeScript types natively, so this imports the app's real exports.
const mod = await import(pathToFileURL(join(APP, 'src/components/feelingCategories.ts')).href);
const load = name => {
  const cats = mod[name];
  if (!Array.isArray(cats) || cats.length < 5) throw new Error(`${name} missing or too small in feelingCategories.ts`);
  // "Relief & Ease" repeats every relief word that also sits in its body region (app 12/05): skip it, or each shows twice.
  return cats.filter(c => c.label !== 'Relief & Ease').map(c => ({ label: c.label, items: [...new Set(c.items)] }));
};
const en = { feelings: load('FEELING_CATEGORIES'), body: load('SYMPTOM_CATEGORIES') };
const save = (f, o) => writeFileSync(join(OUT, f), JSON.stringify(o, null, 1) + '\n');
save('en.json', en);
const words = [...new Set([...en.feelings, ...en.body].flatMap(c => [c.label, ...c.items]))].sort();
const done = [];
for (const f of readdirSync(CATS).filter(f => /^[a-z]{2,3}(-[A-Z][a-z]+)?\.json$/.test(f) && f !== 'en.json').sort()) {
  const c = JSON.parse(readFileSync(join(CATS, f), 'utf8')), l = f.slice(0, -5);
  const label = w => c[`feel\u0004${w}`] ?? c[w];   // a few words mean something else as a button ("Close"), so the feeling sense has its own key
  const miss = words.filter(w => !label(w));
  if (miss.length) { console.log(`${l}: ${miss.length} words missing (${miss.slice(0, 4).join(', ')}), not exported`); continue; }
  save(f, Object.fromEntries(words.map(w => [w, label(w).trim()])));
  done.push(l);
}
console.log(`${words.length} words: en ${done.join(' ')}`);
