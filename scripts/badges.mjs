// Official store badges (12/22, operator: "the logos for those should be the official actual logos, not gimmicky ones").
// Files in assets/badges/, downloaded as-is from the stores' own badge tools on 2026-12-22, never recolored or redrawn:
//   Apple: https://toolbox.marketingtools.apple.com/api/badges/download-on-the-app-store/black/<locale>?size=250x83
//     (the address Apple's old tools.applemarketingtools.com host now answers from), black "Download on the App Store" SVG.
//   Google: https://play.google.com/intl/<locale>/badges/static/images/badges/<code>_badge_web_generic.png
// A language a store has no badge for uses that store's English badge (appleFrom / googleFrom name the source).
// Sizing: every badge shows at the same visible height (--sb-h in css/style.css, at least 40px, Apple's minimum). Google's
// PNGs carry built-in clear space, and two layouts exist (41px padding all round, or 29px top and bottom only), so each
// image gets its own scale and negative margins (--s, --t, --r, --b, --l, in visible-badge heights): the box the layout
// sees is the badge itself, never a stretched or cropped file.
//   badgeImg(lang, 'apple' | 'google', prefix, alt)   one <img>
//   localizeBadges(html, lang)                         swaps every badge <img> in a page to that language's files
// Zero dependencies.
// [file language, width, height, inset] for Apple (the Hebrew file draws the badge 1 unit inside its box);
// [file language, width, height, [left, top, right, bottom] of the visible badge] for Google.
export const BADGES = {
  'en': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us', google: ['en', 646, 250, [41, 41, 605, 209]], googleFrom: 'en' },
  'es': { apple: ['es', 119.66407, 40.0, 0], appleFrom: 'es-es', google: ['es', 646, 250, [0, 29, 646, 221]], googleFrom: 'es' },
  'fil': { apple: ['fil', 119.66407, 40.0, 0], appleFrom: 'tl-ph', google: ['fil', 646, 250, [0, 29, 646, 221]], googleFrom: 'fil' },
  'fr': { apple: ['fr', 126.50751, 40.0, 0], appleFrom: 'fr-fr', google: ['fr', 646, 250, [0, 29, 646, 221]], googleFrom: 'fr' },
  'de': { apple: ['de', 119.66407, 40.0, 0], appleFrom: 'de-de', google: ['de', 646, 250, [0, 29, 646, 221]], googleFrom: 'de' },
  'pt': { apple: ['pt', 119.66407, 40.0, 0], appleFrom: 'pt-br', google: ['pt', 646, 250, [0, 29, 646, 221]], googleFrom: 'pt-br' },
  'ja': { apple: ['ja', 108.85157, 40.0, 0], appleFrom: 'ja-jp', google: ['ja', 646, 250, [0, 29, 646, 221]], googleFrom: 'ja' },
  'it': { apple: ['it', 119.66407, 40.0, 0], appleFrom: 'it-it', google: ['it', 646, 250, [0, 29, 646, 221]], googleFrom: 'it' },
  'ko': { apple: ['ko', 129.70071, 40.0, 0], appleFrom: 'ko-kr', google: ['ko', 646, 250, [0, 29, 646, 221]], googleFrom: 'ko' },
  'nl': { apple: ['nl', 119.66407, 40.0, 0], appleFrom: 'nl-nl', google: ['nl', 646, 250, [0, 29, 646, 221]], googleFrom: 'nl' },
  'pl': { apple: ['pl', 119.66407, 40.0, 0], appleFrom: 'pl-pl', google: ['pl', 646, 250, [0, 29, 646, 221]], googleFrom: 'pl' },
  'sv': { apple: ['sv', 119.66407, 40.0, 0], appleFrom: 'sv-se', google: ['sv', 646, 250, [0, 29, 646, 221]], googleFrom: 'sv' },
  'da': { apple: ['da', 119.66407, 40.0, 0], appleFrom: 'da-dk', google: ['da', 646, 250, [0, 29, 646, 221]], googleFrom: 'da' },
  'nb': { apple: ['nb', 119.66407, 40.0, 0], appleFrom: 'no-no', google: ['nb', 646, 250, [0, 29, 646, 221]], googleFrom: 'no' },
  'fi': { apple: ['fi', 142.85157, 40.0, 0], appleFrom: 'fi-fi', google: ['fi', 646, 250, [0, 29, 646, 221]], googleFrom: 'fi' },
  'cs': { apple: ['cs', 119.66407, 40.0, 0], appleFrom: 'cs-cz', google: ['cs', 646, 250, [0, 29, 646, 221]], googleFrom: 'cs' },
  'hu': { apple: ['hu', 150.72179, 40.0, 0], appleFrom: 'hu-hu', google: ['hu', 646, 250, [0, 29, 646, 221]], googleFrom: 'hu' },
  'ro': { apple: ['ro', 119.66407, 40.0, 0], appleFrom: 'ro-ro', google: ['ro', 646, 250, [0, 29, 646, 221]], googleFrom: 'ro' },
  'el': { apple: ['el', 119.66407, 40.0, 0], appleFrom: 'el-gr', google: ['el', 646, 250, [0, 29, 646, 221]], googleFrom: 'el' },
  'tr': { apple: ['tr', 151.29018, 40.0, 0], appleFrom: 'tr-tr', google: ['tr', 646, 250, [0, 29, 646, 221]], googleFrom: 'tr' },
  'ru': { apple: ['ru', 119.66407, 40.0, 0], appleFrom: 'ru-ru', google: ['ru', 646, 250, [0, 29, 646, 221]], googleFrom: 'ru' },
  'uk': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no uk badge)', google: ['en', 646, 250, [41, 41, 605, 209]], googleFrom: 'en (no uk badge)' },
  'id': { apple: ['id', 119.66407, 40.0, 0], appleFrom: 'id-id', google: ['id', 646, 250, [0, 29, 646, 221]], googleFrom: 'id' },
  'ms': { apple: ['ms', 119.66407, 40.0, 0], appleFrom: 'ms-my', google: ['ms', 646, 250, [0, 29, 646, 221]], googleFrom: 'ms' },
  'vi': { apple: ['vi', 119.66407, 40.0, 0], appleFrom: 'vi-vn', google: ['vi', 646, 250, [0, 29, 646, 221]], googleFrom: 'vi' },
  'th': { apple: ['th', 119.66407, 40.0, 0], appleFrom: 'th-th', google: ['th', 646, 250, [0, 29, 646, 221]], googleFrom: 'th' },
  'hi': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no hi badge)', google: ['hi', 646, 250, [0, 29, 646, 221]], googleFrom: 'hi' },
  'zh-Hans': { apple: ['zh-Hans', 108.85157, 40.0, 0], appleFrom: 'zh-cn', google: ['zh-Hans', 646, 250, [0, 29, 646, 221]], googleFrom: 'zh-cn' },
  'zh-Hant': { apple: ['zh-Hant', 108.85157, 40.0, 0], appleFrom: 'zh-tw', google: ['zh-Hant', 646, 250, [0, 29, 646, 221]], googleFrom: 'zh-tw' },
  'bn': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no bn badge)', google: ['bn', 646, 250, [41, 41, 605, 209]], googleFrom: 'bn' },
  'ar': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no ar badge)', google: ['ar', 646, 250, [41, 41, 605, 209]], googleFrom: 'ar' },
  'ur': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no ur badge)', google: ['ur', 646, 250, [41, 41, 605, 209]], googleFrom: 'ur' },
  'fa': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no fa badge)', google: ['fa', 646, 250, [41, 41, 605, 209]], googleFrom: 'fa' },
  'he': { apple: ['he', 121.664, 42.0, 1], appleFrom: 'he-il', google: ['he', 646, 250, [41, 41, 605, 209]], googleFrom: 'iw' },
  'ta': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no ta badge)', google: ['ta', 646, 250, [41, 41, 605, 209]], googleFrom: 'ta' },
  'te': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no te badge)', google: ['te', 646, 250, [41, 41, 605, 209]], googleFrom: 'te' },
  'kn': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no kn badge)', google: ['kn', 646, 250, [41, 41, 605, 209]], googleFrom: 'kn' },
  'ml': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no ml badge)', google: ['ml', 646, 250, [41, 41, 605, 209]], googleFrom: 'ml' },
  'mr': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no mr badge)', google: ['mr', 646, 250, [41, 41, 605, 209]], googleFrom: 'mr' },
  'gu': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no gu badge)', google: ['gu', 646, 250, [41, 41, 605, 209]], googleFrom: 'gu' },
  'pa': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no pa badge)', google: ['pa', 646, 250, [41, 41, 605, 209]], googleFrom: 'pa' },
  'or': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no or badge)', google: ['en', 646, 250, [41, 41, 605, 209]], googleFrom: 'en (no or badge)' },
  'ca': { apple: ['ca', 126.332, 40.0, 0], appleFrom: 'ca-es', google: ['ca', 646, 250, [0, 29, 646, 221]], googleFrom: 'ca' },
  'hr': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no hr badge)', google: ['hr', 646, 250, [0, 29, 646, 221]], googleFrom: 'hr' },
  'sk': { apple: ['sk', 119.66407, 40.0, 0], appleFrom: 'sk-sk', google: ['sk', 646, 250, [0, 29, 646, 221]], googleFrom: 'sk' },
  'sl': { apple: ['sl', 119.66407, 40.0, 0], appleFrom: 'sl-si', google: ['sl', 646, 250, [0, 29, 646, 221]], googleFrom: 'sl' },
  'sw': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no sw badge)', google: ['sw', 646, 250, [0, 29, 646, 221]], googleFrom: 'sw' },
  'sr': { apple: ['en', 119.66407, 40.0, 0], appleFrom: 'en-us (no sr badge)', google: ['sr', 646, 250, [0, 29, 646, 221]], googleFrom: 'sr' },
  'bg': { apple: ['bg', 119.66407, 40.0, 0], appleFrom: 'bg-bg', google: ['bg', 646, 250, [0, 29, 646, 221]], googleFrom: 'bg' },
  'lt': { apple: ['lt', 119.66407, 40.0, 0], appleFrom: 'lt-lt', google: ['lt', 646, 250, [0, 29, 646, 221]], googleFrom: 'lt' },
  'lv': { apple: ['lv', 119.66407, 40.0, 0], appleFrom: 'lv-lv', google: ['lv', 646, 250, [0, 29, 646, 221]], googleFrom: 'lv' },
  'et': { apple: ['et', 142.16954, 40.0, 0], appleFrom: 'et-ee', google: ['et', 646, 250, [0, 29, 646, 221]], googleFrom: 'et' },
};

const r = x => +x.toFixed(4);
const vars = (s, t, rt, b, l) => (s === 1 && !t && !rt && !b && !l ? '' : ` style="--s:${r(s)};--t:${r(t)};--r:${r(rt)};--b:${r(b)};--l:${r(l)}"`);

/** One official badge image, sized by css/style.css (.sb-img). alt is already HTML-safe text. */
export function badgeImg(lang, store, prefix, alt) {
  const b = BADGES[lang] || BADGES.en;
  if (store === 'apple') {
    const [f, w, h, inset] = b.apple, vis = h - 2 * inset, i = inset / vis;
    return `<img class="sb-img sb-apple" src="${prefix}apple-${f}.svg" alt="${alt}" width="${Math.round((w / vis) * 40)}" height="${Math.round((h / vis) * 40)}"${vars(h / vis, i, i, i, i)}>`;
  }
  const [f, w, h, [x0, y0, x1, y1]] = b.google, vis = y1 - y0;
  return `<img class="sb-img sb-google" src="${prefix}google-play-${f}.png" alt="${alt}" width="${Math.round((w / vis) * 40)}" height="${Math.round((h / vis) * 40)}"${vars(h / vis, y0 / vis, (w - x1) / vis, (h - y1) / vis, x0 / vis)}>`;
}

/** Rewrites every badge <img> in html to lang's files, keeping each one's path prefix and (translated) alt. */
export function localizeBadges(html, lang) {
  return html.replace(/<img class="sb-img sb-(apple|google)" src="([^"]*?)(?:apple|google-play)-[A-Za-z-]+\.(?:svg|png)" alt="([^"]*)"[^>]*>/g,
    (m, store, prefix, alt) => badgeImg(lang, store, prefix, alt));
}
