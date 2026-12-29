#!/usr/bin/env node
// Every page on the site carries the icon and a link preview (operator rule 12/29: icon on every surface).
//   node scripts/check-heads.mjs        exits 1 and lists the pages that miss a tag
// Checks the <head> of every .html file the site serves (all languages, go/, sample reports, generated pages).
// Run it after any build and before a push. Fix a miss in the generator that wrote the page, never in the page.
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['.git', '.claude', 'node_modules', 'scripts', 'NOTES', 'i18n']);
const NEED = {
  favicon: /<link rel="icon"[^>]*href="[^"]+"/,
  'apple-touch-icon': /<link rel="apple-touch-icon"[^>]*href="[^"]+"/,
  'og:title': /<meta property="og:title" content="[^"]+"/,
  'og:description': /<meta property="og:description" content="[^"]+"/,
  'og:image': /<meta property="og:image" content="https:\/\/[^"]+"/,
  'twitter:card': /<meta name="twitter:card" content="[^"]+"/,
  'twitter:image': /<meta name="twitter:image" content="https:\/\/[^"]+"/,
};
// Redirect stubs (a meta refresh and nothing else) are not pages anyone sees or shares.
const isStub = h => /<meta http-equiv="refresh"/i.test(h) && !/<body[^>]*>[\s\S]*\S[\s\S]*<\/body>/i.test(h.replace(/<script[\s\S]*?<\/script>/gi, ''));

const files = [];
const walk = d => { for (const e of readdirSync(d, { withFileTypes: true })) { if (SKIP.has(e.name)) continue; const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.html')) files.push(p); } };
walk(ROOT);

const bad = [];
for (const f of files) {
  const h = readFileSync(f, 'utf8'), head = h.split(/<\/head>/i)[0];
  if (isStub(h)) continue;
  const miss = Object.keys(NEED).filter(k => !NEED[k].test(head));
  if (miss.length) bad.push(`${relative(ROOT, f)}: ${miss.join(', ')}`);
}
if (bad.length) {
  console.error(`check-heads: ${bad.length} of ${files.length} pages miss icon or preview tags:`);
  console.error(bad.slice(0, 40).join('\n') + (bad.length > 40 ? `\n... and ${bad.length - 40} more` : ''));
  process.exit(1);
}
console.log(`check-heads: all ${files.length} pages have favicon, apple-touch-icon, og:title, og:description, og:image, twitter:card, twitter:image`);
