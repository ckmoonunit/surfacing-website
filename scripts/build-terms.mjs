// Builds terms.html from the app's own Terms of Service (src/data/legal.ts), so the site and the app never drift.
// Run with nvm's Node 24 (imports the app's TypeScript directly):
//   SURFACING_APP=~/Projects/personal/surfacing node scripts/build-terms.mjs
// The page shell (head, nav, footer scripts) is copied from privacy.html. The last section, about this website and
// the Surfacing Feelings MCP server, is site-only and lives below in SITE_SECTION.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const APP = process.env.SURFACING_APP || join(ROOT, '..', 'surfacing');
const { TERMS_OF_SERVICE, LEGAL_VERSION } = await import(pathToFileURL(join(APP, 'src/data/legal.ts')).href);

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const link = s => s
  .replace(/service@surfacingapp\.com/g, '<a href="mailto:service@surfacingapp.com">service@surfacingapp.com</a>')
  .replace(/hhs\.gov\/ocr/g, '<a href="https://www.hhs.gov/ocr" target="_blank" rel="noopener">hhs.gov/ocr</a>');

// Blocks are separated by blank lines; rule lines (box-drawing) are dropped.
const lines = TERMS_OF_SERVICE.split('\n').filter(l => !/^─+$/.test(l.trim()));
const blocks = lines.join('\n').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean);
let updated = '';
const out = [];
for (const b of blocks) {
  if (/^SURFACING APPLICATION/.test(b)) continue;                       // title block, the page has its own h1
  if (/^Last Updated:/.test(b)) { updated = b.split('\n')[0].replace('Last Updated: ', ''); continue; }
  const h = b.match(/^(\d+)\.\s+([A-Z][A-Z0-9 ;,&'()\-/]+)$/);
  if (h) { out.push(`  <h2>${h[1]}. ${esc(h[2].toLowerCase().replace(/(^|[\s;(/-])([a-z])/g, (m, p, c) => p + c.toUpperCase()).replace(/ (Of|And|A|To|The|Or|In|On|For)\b/g, (m, w) => ' ' + w.toLowerCase()))}</h2>`); continue; }
  const sub = b.match(/^(\d+\.\d+)\s+([^.]+\.)\s+([\s\S]*)$/);
  if (sub && sub[2].length < 80 && !/^[A-Z ,']+\.$/.test(sub[2])) { out.push(`  <p><strong>${sub[1]} ${esc(sub[2])}</strong> ${link(esc(sub[3]))}</p>`); continue; }
  if (/^\([a-z]\)/m.test(b) && b.split('\n').length > 1) {
    out.push('  <ul>\n' + b.split('\n').map(l => `    <li>${link(esc(l.trim()))}</li>`).join('\n') + '\n  </ul>');
    continue;
  }
  out.push('  <p>' + link(esc(b)).replace(/\n/g, '<br>') + '</p>');
}

const SITE_SECTION = `
  <h2 id="site">Website and Surfacing Feelings MCP Server</h2>
  <p>This section covers this website (surfacingapp.com) and the Surfacing Feelings MCP server (<code>https://surfacing-mcp.knightdevelopers.com/mcp</code>), which AI assistants such as Claude and ChatGPT can connect to for the Surfacing feelings list and body map. Both are offered by Knight Developers LLC.</p>
  <p><strong>Free, no account.</strong> Both are free to use. Neither requires an account or sign-in.</p>
  <p><strong>Provided as is.</strong> Both are provided "as is" and "as available." We may change, limit, suspend, or stop either one at any time without notice. We do not promise any level of availability, or that the content is complete, current, or error free.</p>
  <p><strong>Words, not advice.</strong> The feelings list and body map are vocabulary to help people put feelings into words. They are not medical or mental health advice, diagnosis, or treatment, and they are not crisis support. If you are in crisis, in the US call or text 988; elsewhere, contact local emergency services.</p>
  <p><strong>AI assistants.</strong> When you use the MCP server through an AI assistant, that assistant decides how to use and present the results. Surfacing is not responsible for what an AI assistant says. Your conversation is governed by your AI provider's own terms and policies.</p>
  <p><strong>Using the feelings list.</strong> You may print, copy, adapt, and hand out the feelings list, wheel, and body map, including as handouts for clients or students. A link back is appreciated, never required.</p>
  <p><strong>Fair use of the server.</strong> Do not attempt to disrupt, overload, or gain unauthorized access to the server.</p>
  <p><strong>Privacy.</strong> What the server receives and keeps (nothing is stored) is described in <a href="privacy.html#mcp">section 8 of the Privacy Policy</a>.</p>
  <p><strong>Other terms that apply.</strong> The Disclaimer of Warranties, Limitation of Liability, Indemnification, and dispute sections of the Terms above also apply to this website and the MCP server, as if "Application" included them.</p>`;

const shell = readFileSync(join(ROOT, 'privacy.html'), 'utf8');
const start = shell.indexOf('<div class="privacy-content">');
const end = shell.indexOf('<script src="js/languages.js');
if (start < 0 || end < 0) throw new Error('privacy.html shell markers not found');
let head = shell.slice(0, start)
  .replace(/<title>[^<]*<\/title>/, '<title>Surfacing - Terms of Service</title>')
  .replace(/<meta name="description" content="[^"]*">/, '<meta name="description" content="Surfacing Terms of Service: the same terms shown in the app, plus terms for this website and the Surfacing Feelings MCP server.">')
  .replace(/<link rel="canonical" href="[^"]*">/, '<link rel="canonical" href="https://surfacingapp.com/terms.html">')
  .replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="Surfacing - Terms of Service">')
  .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="Surfacing Terms of Service: the same terms shown in the app, plus terms for this website and the Surfacing Feelings MCP server.">');
// Drop any page-specific structured data or social tags copied from privacy.html that name the privacy page.
head = head.replace(/privacy\.html/g, 'terms.html');

const body = `<div class="privacy-content">
  <h1>Terms of Service</h1>
  <p class="updated">Last updated: ${esc(updated)} (app terms version ${esc(LEGAL_VERSION)})</p>
  <p>These are the same Terms of Service shown in the Surfacing app when you first open it. The last section covers this website and the Surfacing Feelings MCP server. See also the <a href="privacy.html">Privacy Policy</a>.</p>

${out.join('\n')}
${SITE_SECTION}
</div>

`;
const html = head + body + shell.slice(end);
if (/—/.test(html)) throw new Error('em dash in output');
if (/HIPAA[- ]compliant/i.test(html)) throw new Error('"HIPAA compliant" in output');
writeFileSync(join(ROOT, 'terms.html'), html);
console.log(`terms.html: ${out.length} blocks, updated ${updated}`);
