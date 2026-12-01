// Short download links: surfacingapp.com/go/<source> sends a phone straight to its store, tagged with the source
// (Apple campaign ct=<source>, Play referrer utm_source=<source>). A computer stays on a small page with both store
// buttons, tagged the same way.
// GitHub Pages has no server, so each source is a tiny static page. Add a source to SOURCES and rerun:
//   node scripts/build-go.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const SOURCES = ['reddit', 'x', 'instagram', 'facebook', 'tiktok', 'threads', 'youtube', 'email'];
const APPLE = 'https://apps.apple.com/app/apple-store/id6764362634';
const PLAY = 'https://play.google.com/store/apps/details?id=com.surfacing.app';
// The same store logos the site's buttons use (js/main.js)
const APPLE_LOGO = '<svg viewBox="0 0 814 1000" aria-hidden="true"><path fill="#fff" d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76 0-103.7 40.8-165.9 40.8s-105-37.8-155.5-127.4C46 790.9 0 663.8 0 541.3c0-207.8 136-317.3 271.6-317.3 100.8 0 184.3 64.2 244.3 64.2 56 0 152.5-67.6 265.7-67.6zm-147.4-86.7c-40.5 47.1-106.4 83.5-165.9 83.5-7.7 0-15.4-.6-21.7-1.9-1.9-7.7-3.2-16.4-3.2-25.7 0-44.5 21.1-91.5 58.3-127.4 37.2-35.9 100.8-64.2 158.1-64.2 2.6 0 5.1 0 7.7.6-.6 45.1-19.2 91.5-33.3 135.1z"/></svg>';
const PLAY_LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#00d7fe" d="M3.6 1.8 13.4 12l-9.8 10.2c-.4-.2-.6-.7-.6-1.2V3c0-.5.2-1 .6-1.2z"/><path fill="#ffce00" d="M17 8.5 13.4 12l3.6 3.5 4-2.3c.9-.5.9-1.9 0-2.4z"/><path fill="#00f076" d="M3.6 1.8 13.4 12 17 8.5 5.2 1.8c-.6-.3-1.2-.3-1.6 0z"/><path fill="#ff3a44" d="M3.6 22.2c.4.3 1 .3 1.6 0L17 15.5 13.4 12z"/></svg>';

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
<link rel="icon" href="/assets/favicon-32.png?v=4" sizes="32x32" type="image/png">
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
.btn{display:flex;align-items:center;gap:12px;width:220px;margin:.7em auto;padding:10px 18px;border-radius:12px;background:#000;border:1px solid #A6A6A6;color:#fff;text-align:left;text-decoration:none;font-weight:600;font-size:19px;line-height:1.15}
.btn:hover{border-color:#fff}
.btn svg{width:26px;height:30px;flex:none}
.btn small{display:block;font-size:11px;font-weight:500;opacity:.85}
.more{display:inline-block;margin-top:1.2em;color:#5CC8D9}
</style>
</head>
<body>
<main>
<img src="/assets/icon-180.png?v=4" alt="">
<h1>Surfacing</h1>
<p>Private symptom tracker for therapy. Free, no account.</p>
<a class="btn" href="${apple}">${APPLE_LOGO}<span><small>Download on the</small>App Store</span></a>
<a class="btn" href="${play.replace(/&/g, '&amp;')}">${PLAY_LOGO}<span><small>Get it on</small>Google Play</span></a>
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
