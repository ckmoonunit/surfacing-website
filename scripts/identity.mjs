#!/usr/bin/env node
// Who Surfacing is, in one place: the app, its publisher, its icon and its screenshots, for search engines and AI search.
// "surfacing" is a common word, so every page that describes the app points at ONE SoftwareApplication (@id below),
// published by ONE Organization (Knight Developers LLC), with the real store icon and the store screenshots.
//   node scripts/identity.mjs     rewrites the <!-- identity --> JSON-LD in the English pages below and the image entries
//                                 in sitemap.xml. scripts/build-lang.mjs runs it first, so the translated pages copy it.
// build-conditions.mjs imports APP and ORG from here. Facts only: no ratings, reviews, download counts or clinical claims.
// The app is free with no in-app purchases (tips are optional), so the offer is price 0 and isAccessibleForFree is true.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const SITE = 'https://surfacingapp.com';
// The app's language count: every language marked shipped in the app's src/i18n/i18n.ts when SURFACING_APP points at
// the app (build-lang, build-conditions and build-compare need it anyway); 52 (1.6.29) when run on its own.
const APP_I18N = process.env.SURFACING_APP && join(process.env.SURFACING_APP, 'src/i18n/i18n.ts');
export const APP_LANGS = APP_I18N && existsSync(APP_I18N) ? (readFileSync(APP_I18N, 'utf8').match(/shipped: true/g) || []).length : 52;
export const APP_ID = `${SITE}/#softwareapplication`;
export const ORG_ID = 'https://knightdevelopers.com/#organization';
export const APP_STORE = 'https://apps.apple.com/us/app/surfacing/id6764362634';
export const PLAY_STORE = 'https://play.google.com/store/apps/details?id=com.surfacing.app';

// The store icon (the app repo's assets/icon-fullbleed-1024.png and -512.png, which app.json uses).
export const ICONS = [1024, 512].map(n => ({ file: `assets/surfacing-mental-health-symptom-tracker-icon-${n}.png`, width: n, height: n }));
// The store screenshots (set of 2026-11-24, release 1.5.7, Play frames with the caption band cropped off), in store order.
// Captions are plain descriptions of what each screen shows.
export const SHOTS = [
  ['journal-entry', 'Journal entry: what happened, an intensity from 1 to 10, feelings, symptoms, location and the skills used.'],
  ['intensity-trend', 'Dashboard: average and highest intensity week by week, with an option to show when skills were used.'],
  ['sideways-chart', 'A chart turned sideways: slide the dates and group by anything from 1 hour to 1 year.'],
  ['condition-charts', 'Charts for each condition the person tracks, such as PTSD and generalized anxiety disorder.'],
  ['history', 'History: every entry in the person\'s own words, filtered by date, intensity, time or segment.'],
  ['clinician-report', 'The clinician report: a password-protected file that opens offline in any browser, on a computer or a phone.'],
  ['pin-lock', 'The app lock: a PIN, fingerprint or face unlock, and entries stay on the phone.'],
  ['languages', 'The journal entry form in Simplified Chinese, one of the app\'s languages.'],
].map(([slug, caption]) => ({ file: `assets/shots/surfacing-symptom-tracker-screenshot-${slug}.webp`, width: 720, height: 1045, caption }));
export const OG_IMAGE = { file: 'assets/og-image.png', width: 1200, height: 630, alt: 'Surfacing app icon with the words: Surfacing, private mental health symptom tracker. Offline, encrypted, no account.' };

const image = (img, extra = {}) => ({ '@type': 'ImageObject', ...extra, url: `${SITE}/${img.file}`, contentUrl: `${SITE}/${img.file}`, width: img.width, height: img.height });

export const ORG = {
  '@type': 'Organization', '@id': ORG_ID, name: 'Knight Developers LLC', url: 'https://knightdevelopers.com/',
  contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', email: 'service@surfacingapp.com' },
};

// 12/16: the brand itself, on its own domain, with its logo (research: ChatGPT and search engines show a logo for a
// brand they can pin down; "Surfacing" is also a novel, an album, songs and films). Knight Developers stays the publisher.
export const BRAND_ID = `${SITE}/#organization`;
export const BRAND = {
  '@type': 'Organization', '@id': BRAND_ID, name: 'Surfacing', alternateName: ['Surfacing app', 'Surfacing: Symptom Tracker'],
  url: `${SITE}/`, logo: image(ICONS[0], { '@id': `${SITE}/#logo`, caption: 'Surfacing app icon' }),
  parentOrganization: { '@id': ORG_ID },
  sameAs: [APP_STORE, PLAY_STORE, 'https://www.wikidata.org/wiki/Q142555720', 'https://alternativeto.net/software/surfacing/about/', 'https://www.saashub.com/surfacing', 'https://www.instagram.com/surfacingapp/', 'https://www.threads.com/@surfacingapp', 'https://x.com/SurfacingApp', 'https://www.tiktok.com/@surfacingapp', 'https://www.reddit.com/user/SurfacingApp/'],
};

export const APP = {
  '@type': 'SoftwareApplication', '@id': APP_ID, name: 'Surfacing',
  alternateName: ['Surfacing: Symptom Tracker', 'Surfacing mental health symptom tracker'],
  url: `${SITE}/`,
  description: 'Surfacing is a mental health symptom tracker by Knight Developers LLC for iPhone and Android. A person logs what happened, how intense it was, the trigger and the coping skill they used, keeps a mood and symptom journal and a medication tracker with every dose change dated, sees their patterns over time, and can share a password-protected report with their clinician. Free, no account, works offline, and the data stays on the phone.',
  applicationCategory: 'HealthApplication', applicationSubCategory: 'Mental health symptom tracker', operatingSystem: 'iOS, Android',
  isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
  publisher: { '@id': ORG_ID }, author: { '@id': ORG_ID },
  image: image(ICONS[0], { '@id': `${SITE}/#icon`, caption: 'Surfacing app icon' }),
  screenshot: SHOTS.map(s => image(s, { caption: s.caption })),
  installUrl: `${SITE}/download.html`,
  downloadUrl: [APP_STORE, PLAY_STORE],
  // 12/16: Wikidata + AlternativeTo tie this app to its third-party records (the name "Surfacing" is shared by a novel,
  // an album, songs and films), and thumbnailUrl names the icon outright for engines that show one beside the name.
  thumbnailUrl: `${SITE}/${ICONS[1].file}`,
  sameAs: [APP_STORE, PLAY_STORE, 'https://www.wikidata.org/wiki/Q142555720', 'https://alternativeto.net/software/surfacing/about/', 'https://www.saashub.com/surfacing', 'https://www.instagram.com/surfacingapp/', 'https://www.threads.com/@surfacingapp', 'https://x.com/SurfacingApp', 'https://www.tiktok.com/@surfacingapp', 'https://www.reddit.com/user/SurfacingApp/'],
  featureList: [
    'Quick check-ins: what happened, intensity from 1 to 10, the trigger, the coping skill used and whether it helped',
    'Field sets for 40+ conditions (PTSD, anxiety, depression, OCD, ADHD, grief, period tracking and more), plus custom conditions',
    'Mood log and medication tracker: medications with dose and schedule, every dose change dated on the charts and in the report, dose and refill reminders, as needed medications with "Did it help?"',
    'Feelings library and body sensations, with writing prompts',
    'Charts, filters and segments that show patterns over time',
    'Password-protected, AES-256 encrypted HTML report for clinicians, with CSV and AI-readable JSON downloads',
    'Encrypted on-device storage, no account, works offline, no data collected',
    `Available in ${APP_LANGS} languages`,
  ],
};

const WEBSITE = { '@type': 'WebSite', '@id': `${SITE}/#website`, name: 'Surfacing', url: `${SITE}/`, publisher: { '@id': ORG_ID }, about: { '@id': APP_ID },
  description: 'Surfacing, a private mental health symptom tracker by Knight Developers LLC: on-device journal entries and encrypted reports a clinician can read' };

// The English pages that carry the full app identity. build-lang.mjs copies their JSON-LD into every language unchanged.
const PAGE_LD = {
  'index.html': [ORG, BRAND, WEBSITE, APP],
  'download.html': [ORG, BRAND, APP],
  'press.html': [ORG, BRAND, APP, { '@type': 'WebPage', '@id': `${SITE}/press.html`, url: `${SITE}/press.html`, name: 'Surfacing press kit', isPartOf: { '@id': `${SITE}/#website` }, about: { '@id': APP_ID }, publisher: { '@id': ORG_ID } }],
};
// Image entries for the sitemap: only images that are on that page (Google reads image:loc only; captions are notes).
const PAGE_IMAGES = {
  [`${SITE}/`]: [{ file: 'assets/hero.jpg', caption: 'Logging a mental health episode in the Surfacing app' }, ...[0, 1, 4, 5].map(i => SHOTS[i]), { file: 'assets/icon-180.png', caption: 'Surfacing app icon' }],
  [`${SITE}/press.html`]: [...ICONS.map(i => ({ ...i, caption: `Surfacing app icon, ${i.width} by ${i.width} PNG` })), ...SHOTS, { ...OG_IMAGE, caption: OG_IMAGE.alt }],
};

export const ldScript = nodes => `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }, null, 2).replace(/</g, '\\u003c')}\n</script>`;

export function writeIdentity() {
  for (const [page, nodes] of Object.entries(PAGE_LD)) {
    const f = join(ROOT, page), h = readFileSync(f, 'utf8');
    const re = /<!-- identity -->[\s\S]*?<!-- \/identity -->/;
    if (!re.test(h)) throw new Error(`${page}: no <!-- identity --> block`);
    const next = h.replace(re, () => `<!-- identity -->\n${ldScript(nodes)}\n<!-- /identity -->`);
    if (next !== h) writeFileSync(f, next);
  }
  const f = join(ROOT, 'sitemap.xml');
  let sm = readFileSync(f, 'utf8').replace(/\n\s*<!-- images -->[\s\S]*?<!-- \/images -->/g, '');
  for (const [loc, imgs] of Object.entries(PAGE_IMAGES)) {
    const at = sm.indexOf(`<loc>${loc}</loc>`);
    if (at < 0) throw new Error(`sitemap.xml: no <loc>${loc}</loc>`);
    const end = sm.indexOf('</url>', at);
    const block = `    <!-- images -->\n${imgs.map(i => `    <image:image>\n      <image:loc>${SITE}/${i.file}</image:loc>\n    </image:image>`).join('\n')}\n    <!-- /images -->\n  `;
    sm = sm.slice(0, end).replace(/\s*$/, '\n') + block + sm.slice(end);
  }
  if (!sm.includes('xmlns:image=')) sm = sm.replace('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">');
  writeFileSync(f, sm);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) { writeIdentity(); console.log('identity: JSON-LD in', Object.keys(PAGE_LD).join(', '), '+ sitemap images'); }
