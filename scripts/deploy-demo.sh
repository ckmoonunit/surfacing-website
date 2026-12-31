#!/usr/bin/env bash
# Copies the web demo build into demo/ and gives its two pages the icon and link preview tags (operator rule: icon on
# every surface; check-heads.mjs). The demo is built in the app repo (scripts/web-demo/build.sh, branch web-demo).
#   bash scripts/deploy-demo.sh <app worktree with dist-web-demo/> <commit it was built from>
set -euo pipefail
cd "$(dirname "$0")/.."
SRC="$1/dist-web-demo"; COMMIT="$2"
[ -f "$SRC/index.html" ] && [ -f "$SRC/app/index.html" ] || { echo "no build at $SRC"; exit 1; }
rm -rf demo && cp -r "$SRC" demo
TAGS='<link rel="apple-touch-icon" href="/assets/icon-180.png?v=4">
<meta property="og:type" content="website">
<meta property="og:url" content="https://surfacingapp.com/demo/">
<meta property="og:title" content="Try Surfacing in your browser">
<meta property="og:description" content="The real Surfacing app with a sample history, in your browser. Nothing you enter is saved.">
<meta property="og:image" content="https://surfacingapp.com/assets/og-image.png">
<meta property="og:site_name" content="Surfacing">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://surfacingapp.com/assets/og-image.png">'
for f in demo/index.html demo/app/index.html; do
  python3 - "$f" "$TAGS" "$COMMIT" <<'PY'
import sys
f, tags, commit = sys.argv[1:]
s = open(f).read()
i = s.lower().index('</head>')
s = s[:i] + f'<!-- deployed by scripts/deploy-demo.sh from surfacing web-demo {commit} -->\n' + tags + '\n' + s[i:]
open(f, 'w').write(s)
PY
done
echo "$COMMIT" > demo/DEPLOYED-FROM.txt
echo "demo/ from $COMMIT"
