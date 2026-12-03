// Text fitting for the translated feelings pages (build-feelings.mjs): estimated widths, wheel labels, line wraps.
// Estimates lean wide. scripts/check-feelings-page.mjs measures the real thing in a browser.

const WIDE = /[ᄀ-ᅟ⺀-〾ぁ-㏿㐀-鿿가-힣豈-﫿＀-｠]/;
const ch = c => /\p{Mn}|\p{Me}/u.test(c) ? 0 : WIDE.test(c) ? 1 : /[iIl.,'’|:;!()\/ jtfr-]/.test(c) ? 0.36 : /[mwMWшщжюмыфШЩЖЮМФ@]/.test(c) ? 0.88
  : /[A-ZА-ЯΑ-Ω]/.test(c) ? 0.7 : /[ऀ-෿]/.test(c) ? 0.66 : /[Ѐ-ԯͰ-Ͽ]/.test(c) ? 0.62 : 0.59;
/** Estimated width of s at `size` px (bold sans). */
export const width = (s, size) => [...s].reduce((a, c) => a + ch(c), 0) * size;
/** The same in "average Latin letters", the unit the print engine counts in. */
export const units = s => width(s, 1) / 0.56;

const segmenters = {};
/** Pieces a line may break between. */
function breaks(s, lang) {
  if (!/^(ja|zh|th)/.test(lang)) return s.split(/(?<=[ \/-])/);
  const seg = (segmenters[lang] ||= new Intl.Segmenter(lang, { granularity: 'word' }));
  const out = [];
  for (const { segment } of seg.segment(s)) { // closing marks and single kana stay with the word before
    if (out.length && /^[・、。」）)\/ ぁ-んー々]$/.test(segment)) out[out.length - 1] += segment; else out.push(segment);
  }
  return out;
}
/** Lines needed when at most `max` letter units fit on one. */
export function wrapCount(s, max, lang) {
  let n = 1, used = 0;
  for (const p of breaks(s, lang)) {
    const u = units(p.trimEnd());
    if (used && used + u > max) { n++; used = 0; }
    if (u > max) { n += Math.ceil(u / max) - 1; used = u % max; } else used += units(p);
  }
  return n;
}
/** s on up to `max` lines inside `room` px, as large as `size` allows. */
export function fitLines(s, size, room, max, lang) {
  const parts = breaks(s, lang);
  let best = { lines: [s], size: Math.min(size, room / width(s, 1)), w: width(s, 1) };
  const go = (from, lines) => {
    if (lines.length && from === parts.length) {
      const w = Math.max(...lines.map(l => width(l, 1))), z = Math.min(size, room / w);
      // larger type first, then fewer lines, then the most even split
      if (z > best.size + 0.4 || (z > best.size - 0.4 && (lines.length < best.lines.length || (lines.length === best.lines.length && w < best.w)))) best = { lines, size: z, w };
      return;
    }
    if (lines.length >= max) return;
    for (let i = from + 1; i <= parts.length; i++) go(i, [...lines, parts.slice(from, i).join('').trim()]);
  };
  if (best.size < size && parts.length < 12) go(0, []);
  return { lines: best.lines, size: +best.size.toFixed(1) };
}
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/** One wheel-slice label: one line if it stays readable, else two, shrunk to the room there is. */
export function fitLabel(s, { x, y, rot, size, room, lang }) {
  const one = { lines: [s], size: Math.min(size, room / width(s, 1)) };
  // two lines share a slice about 30 px wide, so their type is capped
  const two = fitLines(s, Math.min(size, 12), room, 2, lang);
  const f = one.size >= 11 || two.lines.length < 2 ? one : two;
  const z = +f.size.toFixed(1), at = `transform="rotate(${rot} ${x} ${y})" style="font-size:${z}px"`;
  if (f.lines.length === 1) return `<text x="${x}" y="${y}" ${at} dy="0.35em">${esc(s)}</text>`;
  return `<text x="${x}" y="${y}" ${at}>${f.lines.map((l, i) => `<tspan x="${x}" dy="${i ? '1.02em' : '-0.16em'}">${esc(l)}</tspan>`).join('')}</text>`;
}
// "Fear & Anxiety" in any language: the word that joins the two halves
const JOIN = /\s+(?:&|y|e|i|a|og|och|en|et|und|and|at|dan|và|і|и|й|та|και|ja|ve|și|şi|oraz|és|और)\s+|\s*[&・、]\s*|(?<=[\p{Script=Han}\p{L}])[与與和](?=\p{Script=Han})|と(?=[\p{Script=Han}\p{Script=Katakana}])|(?<=\p{Script=Hangul})(?:과|와)\s+|(?<=\p{Script=Thai}{2})และ(?=\p{Script=Thai})/u;
/** Wheel labels: the first half of each family name, the other half when two families would read the same. */
export function shorten(labels, lang, given = new Map()) {
  const halves = labels.map(l => l.split(JOIN).map(s => s.trim()).filter(Boolean)), out = new Map(), used = new Set();
  const key = s => s.toLocaleLowerCase(lang), up = s => s.charAt(0).toLocaleUpperCase(lang) + s.slice(1);
  const take = (i, s) => { out.set(i, s); used.add(key(s)); };
  labels.forEach((l, i) => { if (given.get(i)) take(i, given.get(i)); });
  labels.forEach((l, i) => { if (!out.has(i) && halves[i].length < 2) take(i, l); });
  labels.forEach((l, i) => {
    if (out.has(i)) return;
    const s = halves[i].find(x => !used.has(key(x)));
    take(i, s ? up(s) : l);
  });
  return labels.map((l, i) => out.get(i));
}
