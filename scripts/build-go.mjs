// Short download links: surfacingapp.com/go/<source> sends a phone straight to its store, tagged with the source
// (Apple campaign ct=<source>, Play referrer utm_source=<source>). A computer stays on a small page with both store
// buttons, tagged the same way.
// GitHub Pages has no server, so each source is a tiny static page. Add a source to SOURCES and rerun:
//   node scripts/build-go.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const SOURCES = ['reddit', 'x', 'instagram', 'facebook', 'tiktok', 'threads', 'youtube', 'email'];
const APPLE = 'https://apps.apple.com/app/apple-store/id6764362634';
const PLAY = 'https://play.google.com/store/apps/details?id=com.surfacing.app';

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
.btn{display:block;width:260px;margin:.7em auto;padding:.85em 1em;border-radius:12px;background:#E6EEF8;color:#050D1E;font-weight:700;text-decoration:none}
.more{display:inline-block;margin-top:1.2em;color:#5CC8D9}
</style>
</head>
<body>
<main>
<img src="/assets/icon-180.png?v=4" alt="">
<h1>Surfacing</h1>
<p>Private symptom tracker for therapy. Free, no account.</p>
<a class="btn" href="${apple}">Download on the App Store</a>
<a class="btn" href="${play.replace(/&/g, '&amp;')}">Get it on Google Play</a>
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
