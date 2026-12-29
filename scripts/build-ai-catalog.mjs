#!/usr/bin/env node
// .well-known/ai-catalog.json: the AI Catalog (spec 0.9, github.com/Agent-Card/ai-catalog) listing the Surfacing
// Feelings MCP server, for PulseMCP (pulsemcp.com/submit takes the catalog's URL) and other AI crawlers.
//   node scripts/build-ai-catalog.mjs          (build-lang.mjs runs it too)
// Counts come from scripts/counts.mjs, the same source scripts/check-counts.mjs checks every page against; the server's
// name, version, endpoint and icon from the MCP repo's server.json (the MCP Registry entry). Never edit the output by hand.
// GitHub Pages serves /.well-known/ because the repo has .nojekyll.
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { counts, serverJson, ROOT } from './counts.mjs';

const C = counts(), S = serverJson();
if (!S) throw new Error('no server.json in the MCP repo: set SURFACING_MCP');
const endpoint = S.remotes.find(r => r.type === 'streamable-http')?.url;
if (endpoint !== 'https://mcp.surfacingapp.com/mcp') throw new Error(`server.json endpoint is ${endpoint}, expected https://mcp.surfacingapp.com/mcp`);
const DASH = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']'); // barred house-wide

const description = `Feelings vocabulary from the Surfacing app: ${C.words} feeling words in ${C.categories} categories and ${C.sensations} body sensations in ${C.regions} body regions, in ${C.languages} languages. ` +
  `Also report layouts for the ${C.conditions} conditions in the app, for people who choose to have their AI read the AI JSON file they export from Surfacing. ` +
  'The tools take a condition name or a word, never the file or any entries. Read-only, stores nothing, no account and no authentication.';
const catalog = {
  specVersion: '0.9',
  host: {
    displayName: 'Surfacing',
    identifier: 'surfacingapp.com',
    documentationUrl: 'https://surfacingapp.com/mcp.html',
    logoUrl: 'https://surfacingapp.com/assets/icon-192.png',
  },
  entries: [{
    identifier: 'urn:air:surfacingapp.com:feelings:mcp',
    displayName: S.title,
    type: 'application/mcp-server-card+json',
    description,
    tags: ['feelings', 'emotions', 'feelings wheel', 'body sensations', 'mental health', 'journaling', 'multilingual', 'report layouts'],
    version: S.version,
    publisher: { identifier: 'knightdevelopers.com', displayName: 'Knight Developers', identityType: 'dns' },
    // The server card inline (the server does not host one): the MCP Registry server.json fields, plus the repository.
    data: {
      name: S.name,
      title: S.title,
      description: S.description,
      version: S.version,
      websiteUrl: 'https://surfacingapp.com/mcp.html',
      repository: { url: 'https://github.com/ckmoonunit/surfacing-feelings-mcp', source: 'github' },
      remotes: [{ type: 'streamable-http', url: endpoint }],
      icons: S.icons,
    },
    extensions: {
      'com.surfacingapp.mcp': {
        registryName: S.name,
        transport: 'streamable-http',
        authentication: 'none',
        contact: 'service@surfacingapp.com',
        privacy: 'https://surfacingapp.com/privacy.html#mcp',
        terms: 'https://surfacingapp.com/terms.html',
      },
    },
  }],
};
const out = JSON.stringify(catalog, null, 2) + '\n';
if (DASH.test(out)) throw new Error('ai-catalog.json: en or em dash');
const f = join(ROOT, '.well-known/ai-catalog.json');
mkdirSync(join(ROOT, '.well-known'), { recursive: true });
if (!existsSync(f) || readFileSync(f, 'utf8') !== out) writeFileSync(f, out);
console.log(`.well-known/ai-catalog.json: ${S.name} ${S.version}, ${C.words} words, ${C.sensations} sensations, ${C.languages} languages, ${C.conditions} conditions`);
