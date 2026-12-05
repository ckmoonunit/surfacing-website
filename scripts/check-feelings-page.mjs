// Interactive checks for feelings.html via headless Chrome (CDP). Zero deps.
//   node scripts/check-feelings-page.mjs https://surfacingapp.com/feelings.html 390
// Works on any language's page (/es/feelings.html): what it expects to read comes from the page itself.
// Run at 390 and 1400 after any change to scripts/build-feelings.mjs.
import { spawn } from 'node:child_process';
const url = process.argv[2], width = +(process.argv[3] || 1400);
const chrome = spawn('google-chrome', ['--headless=new', '--disable-gpu', '--remote-debugging-port=9333', `--window-size=${width},900`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let ws;
for (let i = 0; i < 40 && !ws; i++) {
  await sleep(250);
  try { const t = await (await fetch('http://127.0.0.1:9333/json')).json(); const p = t.find(x => x.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch {}
}
await new Promise(r => ws.onopen = r);
let id = 0; const pending = {};
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pending[m.id]) { pending[m.id](m); delete pending[m.id]; } };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pending[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;
await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 }); await send('Page.enable'); await send('Page.navigate', { url }); await sleep(1500);
const checks = [];
const check = (label, ok, detail = '') => { checks.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? '  (' + detail + ')' : ''}`); };
const visible = sel => ev(`[...document.querySelectorAll(${JSON.stringify(sel)})].filter(e=>e.offsetParent!==null).length`);
const phone = width < 760;
const english = (await ev('document.documentElement.lang')) === 'en';
const name = id => ev(`document.querySelector('#${id} .fname').textContent`);

check('js class set', await ev(`document.documentElement.classList.contains('js')`));
if (!phone) check('hero fits the first screen (search bar above the fold)', (await ev(`Math.round(document.querySelector('.f-tools').getBoundingClientRect().top)`)) < 900,
  'search bar top ' + await ev(`Math.round(document.querySelector('.f-tools').getBoundingClientRect().top)`));
check('nothing in the hero sizes itself to the viewport', (await ev(`[...document.querySelectorAll('.f-hero, .f-hero *')].filter(e=>/vh/.test(e.style.minHeight)||parseFloat(getComputedStyle(e).minHeight)>=window.innerHeight*0.9).length`)) === 0);
if (!phone) check('Fear & Anxiety card previews 12 words', (await visible('#fear-and-anxiety .chips li')) === 12);
else check('phone: family cards are compact rows (no chips visible)', (await visible('.fgrid .chips li')) === 0);
await ev(`document.querySelector('.f-hero .w-slice[data-fam="anger"]').dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}))`);
await sleep(400);
check('wheel tap opens the family sheet', (await ev(`!document.getElementById('sheet').hidden && document.getElementById('sheet-title').textContent`)) === await name('anger'));
check('sheet lists every word in the family', (await ev(`document.querySelectorAll('#sheet-body .word').length`)) === (await ev(`document.querySelectorAll('#anger .chips li').length`)));
await ev(`document.querySelector('#sheet-body .sheet-nb:last-child').click()`); await sleep(200);
check('sheet neighbor button moves to the next family', (await ev(`document.getElementById('sheet-title').textContent`)) === await name('disgust'));
await ev(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))`); await sleep(400);
check('Escape closes the sheet', await ev(`document.getElementById('sheet').hidden`));
check('focus returns to the wheel slice', (await ev(`document.activeElement && document.activeElement.getAttribute('data-fam')`)) === 'anger');
if (phone) { await ev(`document.querySelector('#sadness .row-open').click()`); await sleep(400);
  check('phone: tapping a family row opens its sheet', (await ev(`document.getElementById('sheet-title').textContent`)) === await name('sadness'));
  await ev(`document.querySelector('.sheet-close').click()`); await sleep(400); }
else { await ev(`document.querySelector('#sadness .more').click()`); await sleep(400);
  check('See all opens the sheet', (await ev(`document.getElementById('sheet-title').textContent`)) === await name('sadness'));
  await ev(`document.querySelector('.sheet-close').click()`); await sleep(400); }
check('one body panel visible by default', (await ev(`[...document.querySelectorAll('.bm-panel')].filter(p=>getComputedStyle(p).display!=='none').map(p=>p.id).join()`)) === 'body-heart-and-chest');
await ev(`document.querySelector('.zone[data-region="stomach"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))`);
check('clicking the stomach zone switches the panel and select', (await ev(`document.querySelector('.bm-panel.active').id + '|' + document.getElementById('fregion').value`)) === 'body-stomach|stomach');
await ev(`(()=>{const s=document.getElementById('fregion'); s.value='sleep'; s.dispatchEvent(new Event('change'));})()`);
check('whole-body region via select shows only that panel', (await ev(`[...document.querySelectorAll('.bm-panel')].filter(p=>getComputedStyle(p).display!=='none').map(p=>p.id).join()`)) === 'body-sleep');
if (english) {
await ev(`(()=>{const i=document.getElementById('fsearch'); i.value='resent'; i.dispatchEvent(new Event('input'));})()`);
const hits = await ev(`[...document.querySelectorAll('.chips li.hit')].filter(l=>l.offsetParent!==null).map(l=>l.textContent)`);
const weak = await ev(`[...document.querySelectorAll('.chips li.weak')].map(l=>l.textContent)`);
check('search "resent": word-start hit highlighted, inside-word match dim', hits.includes('Resentful') && weak.includes('Present'), `hit ${hits.join(',')} / weak ${weak.join(',')}`);
// "resent" now matches body words ("Present in my body", 12/05 relief words), so test the hide with a word only feelings have
await ev(`(()=>{const i=document.getElementById('fsearch'); i.value='resentful'; i.dispatchEvent(new Event('input'));})()`);
check('search hides the body map when it has no matches', (await ev(`getComputedStyle(document.getElementById('body-map-section')).display`)) === 'none');
await ev(`(()=>{const i=document.getElementById('fsearch'); i.value='tight'; i.dispatchEvent(new Event('input'));})()`);
const vis = await ev(`[...document.querySelectorAll('main .chips li')].filter(l=>l.offsetParent!==null).map(l=>l.textContent)`);
check('search "tight" shows only matching words, including body ones', vis.length > 0 && vis.every(w => w.toLowerCase().includes('tight')) && vis.includes('Chest tightness'), vis.length + ' visible');
} else {
  // any language: the first word of a family finds itself, accents and capitals left out still find it, and nothing else shows
  const w = await ev(`(()=>{const l=[...document.querySelectorAll('.fgrid .chips li')].map(x=>x.textContent); return l.find(x=>/[\\u00c0-\\u024f]/.test(x)) || l[0]})()`);
  const plain = w.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toUpperCase();
  const look = async q => { await ev(`(()=>{const i=document.getElementById('fsearch'); i.value=${JSON.stringify(q)}; i.dispatchEvent(new Event('input'));})()`); return ev(`[...document.querySelectorAll('main .chips li')].filter(l=>l.offsetParent!==null).map(l=>l.textContent)`); };
  check('search finds a word as written', (await look(w)).includes(w), w);
  check('search finds it without accents, in capitals', (await look(plain)).includes(w), plain);
  check('search says how many matched', /\d/.test(await ev(`document.getElementById('fstatus').textContent`)), await ev(`document.getElementById('fstatus').textContent`));
  check('search with no match says so', (await look('zzqq')).length === 0 && (await ev(`document.getElementById('fstatus').textContent`)).length > 3);
}
await ev(`(()=>{const i=document.getElementById('fsearch'); i.value=''; i.dispatchEvent(new Event('input'));})()`);
check('clearing search restores the default view', !(await ev(`document.documentElement.classList.contains('searching')`)));
check('no horizontal overflow', (await ev(`document.documentElement.scrollWidth <= window.innerWidth`)), `${await ev('document.documentElement.scrollWidth')} vs ${await ev('window.innerWidth')}`);
const clipped = await ev(`[...document.querySelectorAll('main *')].filter(e=>{const r=e.getBoundingClientRect(); return r.width>0 && e.offsetParent!==null && (r.right>window.innerWidth+1 || r.left< -1);}).map(e=>e.tagName+'.'+e.className).slice(0,5)`);
check('nothing sticks out past the viewport edge', clipped.length === 0, clipped.join(' '));
check('no duplicate ids', (await ev(`(()=>{const s=new Set(),d=[];document.querySelectorAll('[id]').forEach(e=>{if(s.has(e.id))d.push(e.id);s.add(e.id)});return d.length})()`)) === 0);
// wheel labels stay inside their slices
check('hero wheel labels fit', (await ev(`[...document.querySelectorAll('.f-hero .w-slice text')].filter(t=>t.getBBox().width>121).map(t=>t.textContent+' '+Math.round(t.getBBox().width)).join(', ')`)) === '', await ev(`[...document.querySelectorAll('.f-hero .w-slice text')].filter(t=>t.getBBox().width>121).map(t=>t.textContent+' '+Math.round(t.getBBox().width)).join(', ')`));
// poster wheel, at a width that shows it
await send('Emulation.setDeviceMetricsOverride', { width: 1400, height: 900, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: url.replace(/feelings\.html.*$/, 'feelings-wheel.html') }); await sleep(1000);
const poster = await ev(`(()=>{const svg=document.querySelector('.w-poster'), edge=svg.viewBox.baseVal.width/2, bad=[];
  svg.querySelectorAll('.w-word').forEach(t=>{ if(t.getBBox().width > edge-250-12) bad.push(t.textContent+' '+Math.round(t.getBBox().width)); });
  svg.querySelectorAll('.w-slice > text:not(.w-word):not(.w-pnum)').forEach(t=>{ if(t.getBBox().width > 122) bad.push(t.textContent+' '+Math.round(t.getBBox().width)); });
  return bad.join(', ')})()`);
check('poster labels and words fit', poster === '', poster);
await send('Emulation.setEmulatedMedia', { media: 'print' }); await send('Emulation.setDeviceMetricsOverride', { width: 965, height: 725, deviceScaleFactor: 1, mobile: false }); await sleep(300);
const sheet = await ev(`(()=>{const m=document.querySelector('main > .f-wrap').getBoundingClientRect(), h=[...document.querySelectorAll('.print-head *')].filter(e=>e.scrollWidth>e.clientWidth+2&&e.clientWidth&&getComputedStyle(e).display==='block').length; return [Math.round(m.height), h, document.documentElement.scrollWidth]})()`);
check('print poster: one landscape sheet, header text fits', sheet[0] <= 735 && sheet[1] === 0 && sheet[2] <= 966, sheet.join(' '));
const pdf = Buffer.from((await send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true })).result.data, 'base64').toString('latin1');
check('print poster: the PDF is one page', (pdf.match(/\/Type\s*\/Page\b/g) || []).length === 1, (pdf.match(/\/Type\s*\/Page\b/g) || []).length + ' pages');
await send('Emulation.setEmulatedMedia', { media: '' }); await send('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width < 600 });
// family page popover
await send('Page.navigate', { url: url.replace(/feelings\.html.*$/, 'feelings/sadness.html') }); await sleep(1200);
await ev(`document.querySelectorAll('.word')[3].click()`); await sleep(300);
check('family page: tapping a word confirms the copy', (await ev(`document.getElementById('toast').textContent.includes(document.querySelectorAll('.word')[3].textContent)`)) && await ev(`document.querySelectorAll('.word')[3].classList.contains('picked')`));
check('family page: no horizontal overflow', await ev(`document.documentElement.scrollWidth <= window.innerWidth`));
// print layout: every generated page fits a Letter sheet, and no checkbox overlaps its word
const printCheck = async (pageUrl, label) => {
  await send('Emulation.setDeviceMetricsOverride', { width: 741, height: 960, deviceScaleFactor: 1, mobile: false });
  await send('Emulation.setEmulatedMedia', { media: 'print' });
  await send('Page.navigate', { url: pageUrl }); await sleep(1200);
  for (const mode of label === 'family' ? [''] : ['', 'print-body']) {
    if (mode) await ev(`document.body.classList.add('${mode}')`);
    const tall = await ev(`[...document.querySelectorAll('.ppage')].filter(p=>p.offsetParent!==null).map(p=>Math.round(p.getBoundingClientRect().height)).filter(h=>h>956)`);
    check(`print ${label}${mode ? ' ' + mode : ''}: every page fits the sheet`, tall.length === 0, tall.join(','));
    const sparse = await ev(`[...document.querySelectorAll('.ppage')].filter(p=>p.offsetParent!==null).map((p,i)=>{const r=p.getBoundingClientRect(); const kids=[...p.querySelectorAll('.pblock,.phow,.az-list li,.fp-prompts,.pindex')]; const bottom=Math.max(...kids.map(k=>k.getBoundingClientRect().bottom), r.top); return [i+1, Math.round((bottom-r.top)/956*100)];}).filter(([i,pct])=>pct<30)`);
    check(`print ${label}${mode ? ' ' + mode : ''}: no page under 30% filled`, sparse.length === 0, sparse.map(([i,p])=>'page '+i+' '+p+'%').join(', '));
    const overlap = await ev(`[...document.querySelectorAll('.plist li')].filter(li=>li.offsetParent!==null).filter(li=>{const i=li.querySelector('i').getBoundingClientRect(), t=li.querySelector('span').getBoundingClientRect(); return t.left < i.right - 0.5;}).length`);
    const wide = await ev(`[...document.querySelectorAll('.ppage *')].filter(e=>e.offsetParent!==null).filter(e=>e.getBoundingClientRect().right>742).map(e=>e.className+' '+e.textContent.slice(0,30)).slice(0,3)`);
    check(`print ${label}${mode ? ' ' + mode : ''}: nothing past the right edge`, wide.length === 0, wide.join(' | '));
    check(`print ${label}${mode ? ' ' + mode : ''}: checkboxes never overlap words`, overlap === 0, overlap + ' overlaps');
  }
  await send('Emulation.setEmulatedMedia', { media: '' });
};
await printCheck(url.replace(/feelings\/sadness\.html$/, 'feelings.html').replace(/feelings\.html.*$/, 'feelings.html'), 'feelings list');
for (const f of ['fear-and-anxiety', 'anger', 'conflicted-and-uncertain', 'relational-hurt', 'disgust']) await printCheck(url.replace(/feelings\.html.*$/, `feelings/${f}.html`), 'family');
console.log(`${checks.filter(Boolean).length}/${checks.length} passed at ${width}px`);
ws.close(); chrome.kill();
