// Short download links: surfacingapp.com/go/<source> sends a phone straight to its store, tagged with the source
// (Apple campaign ct=<source>, Play referrer utm_source=<source>). A computer stays on a small page with both store
// badges (the official ones, scripts/badges.mjs), tagged the same way.
// GitHub Pages has no server, so each source is a tiny static page. Add a source to SOURCES and rerun:
//   node scripts/build-go.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const SOURCES = ['reddit', 'x', 'instagram', 'facebook', 'tiktok', 'threads', 'youtube', 'email'];
const APPLE = 'https://apps.apple.com/app/apple-store/id6764362634';
const PLAY = 'https://play.google.com/store/apps/details?id=com.surfacing.app';
import { badgeImg } from './badges.mjs'; // the stores' official badges, as on the rest of the site

const page = src => {
  const apple = `${APPLE}?pt=128839716&ct=${src}&mt=8`;
  const play = `${PLAY}&referrer=${encodeURIComponent(`utm_source=${src}&utm_medium=social&utm_campaign=go`)}`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Get Surfacing</title>
<link rel="canonical" href="https://surfacingapp.com/download.html">
<meta name="description" content="Surfacing: a free, private mental health symptom tracker for iPhone and Android. No account, no data collected.">
<meta property="og:type" content="website">
<meta property="og:url" content="https://surfacingapp.com/download.html">
<meta property="og:title" content="Surfacing - Private Mental Health Symptom Tracker">
<meta property="og:description" content="Free, collects no data. Log what happened in seconds and share an encrypted report with your therapist. iPhone and Android.">
<meta property="og:image" content="https://surfacingapp.com/assets/og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Surfacing app icon with the words: Surfacing, private mental health symptom tracker. Offline, encrypted, no account.">
<meta property="og:site_name" content="Surfacing">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://surfacingapp.com/assets/og-image.png">
<meta name="twitter:image:alt" content="Surfacing app icon with the words: Surfacing, private mental health symptom tracker. Offline, encrypted, no account.">
<link rel="icon" href="/assets/favicon-32.png?v=4" sizes="32x32" type="image/png">
<link rel="icon" href="/assets/favicon.ico?v=4" sizes="any">
<link rel="icon" href="/assets/icon-192.png" sizes="192x192" type="image/png">
<link rel="apple-touch-icon" href="/assets/icon-180.png?v=4">
<meta name="theme-color" content="#050D1E">
<script>
(function () {
  var ua = navigator.userAgent || '';
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) location.replace(${JSON.stringify(apple)});
  else if (/Android/.test(ua)) location.replace(${JSON.stringify(play)});
})();
</script>
<style>
body{margin:0;background:#050D1E;color:#E6EEF8;font:16px/1.5 system-ui,-apple-system,sans-serif;display:grid;place-items:center;min-height:100vh;text-align:center;padding:0 16px}
img{width:96px;height:96px;border-radius:22px}
h1{font-size:28px;margin:.5em 0 .2em}
p{color:#9FB3C8;margin:0 0 1.4em}
.badge{display:flex;justify-content:center;width:max-content;margin:.9em auto;border-radius:8px;line-height:0;--sb-h:52px}
.badge:focus-visible{outline:3px solid #5CC8D9;outline-offset:3px}
.sb-img{display:block;width:auto;height:calc(var(--sb-h) * var(--s, 1));margin:calc(var(--sb-h) * var(--t, 0) * -1) calc(var(--sb-h) * var(--r, 0) * -1) calc(var(--sb-h) * var(--b, 0) * -1) calc(var(--sb-h) * var(--l, 0) * -1)}
.more{display:inline-block;margin-top:1.2em;color:#5CC8D9}
</style>
</head>
<body>
<main>
<img src="/assets/icon-180.png?v=4" alt="">
<h1>Surfacing</h1>
<p>Private symptom tracker for therapy. Free, no account.</p>
<a class="badge" href="${apple}">${badgeImg('en', 'apple', '/assets/badges/', 'Download on the App Store')}</a>
<a class="badge" href="${play.replace(/&/g, '&amp;')}">${badgeImg('en', 'google', '/assets/badges/', 'Get it on Google Play')}</a>
<a class="more" href="/?src=${src}">Learn more at surfacingapp.com</a>
</main>
</body>
</html>
`;
};

for (const s of SOURCES) {
  mkdirSync(`go/${s}`, { recursive: true });
  writeFileSync(`go/${s}/index.html`, page(s));
}
console.log(`wrote go/{${SOURCES.join(',')}}/index.html`);
