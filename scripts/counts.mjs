// The counts the site states (feeling words, body sensations, app languages, built-in conditions), from one source:
// the Surfacing MCP server's data file, which its own build makes from the app (surfacing-mcp/scripts/build-data.mjs).
//   SURFACING_MCP=/path/to/surfacing-mcp   (default: ../surfacing-mcp next to this repo)
// The site's own copy of the word lists (i18n/feelings/en.json, from scripts/export-feelings-words.mjs) must agree,
// or the feelings pages are stale: counts() throws and says which export to run.
// Used by scripts/check-counts.mjs and scripts/build-ai-catalog.mjs.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const MCP = resolve(process.env.SURFACING_MCP || join(ROOT, '..', 'surfacing-mcp'));
const uniq = groups => new Set(groups.flatMap(g => g.items)).size;

export function counts() {
  const file = join(MCP, 'src/data.json');
  if (!existsSync(file)) throw new Error(`no ${file}: set SURFACING_MCP to the surfacing-mcp repo`);
  const d = JSON.parse(readFileSync(file, 'utf8'));
  const c = {
    words: uniq(d.feelings), categories: d.feelings.length,
    sensations: uniq(d.body), regions: d.body.length,
    languages: d.languages.length + 1, // the list holds every language but English
    conditions: d.conditions.reduce((n, g) => n + g.items.length, 0),
    appCommit: d.source,
  };
  const en = JSON.parse(readFileSync(join(ROOT, 'i18n/feelings/en.json'), 'utf8'));
  const site = { words: uniq(en.feelings), sensations: uniq(en.body) };
  if (site.words !== c.words || site.sensations !== c.sensations)
    throw new Error(`i18n/feelings/en.json has ${site.words} words and ${site.sensations} sensations, the MCP data has ${c.words} and ${c.sensations}: run SURFACING_APP=<live app> node scripts/export-feelings-words.mjs, then build-lang.mjs (or rebuild the MCP data if it is the one behind)`);
  return c;
}

export function serverJson() {
  const f = join(MCP, 'server.json');
  return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null;
}
