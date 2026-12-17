// The demo person's Health Connect data for the sample report (build-sample.mjs): invented, seeded, the same on every run.
// Every day of the report, first entry to the export: main sleep (some nights woken once, joined back into one sleep by the app), a few naps,
// steps, exercise sessions (walks, yoga, a bike ride now and then) and resting heart rate. Rows are shaped like the app's
// backup file (health_sleep, health_days, health_exercise): build-sample.mjs runs them through the app's own code.
// Ties to the journal: worse nights on days the person logged trouble falling asleep, fewer steps on hard days, a walk on
// the days they wrote about one, more exercise and better sleep as weekly therapy goes on, resting heart rate a little
// higher in the week before a period. Nobody real.
const SEED = 20261217;

// mulberry32: a small seeded generator, so the sample is the same every run
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pad = n => String(n).padStart(2, '0');
const ymdOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const at = (ymd, minutes) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(y, m - 1, d, 0, minutes); }; // local time (TZ set by the caller)
const shift = (ymd, n) => ymdOf(at(ymd, n * 1440 + 720));

/** Raw rows for the demo, from the sample data (entries, period days, export time). Local times in process.env.TZ. */
export function sampleHealth(DATA) {
  const r = rng(SEED), gauss = () => { const u = 1 - r(), v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const exported = new Date(DATA.exported_at), last = ymdOf(exported);
  const first = DATA.entries.map(e => ymdOf(new Date(e.created_at))).sort()[0];
  const DAYS = Math.round((at(last, 720) - at(first, 720)) / 864e5) + 1;
  // The journal per day: average Intensity, trouble sleeping, a walk written about
  const log = {};
  for (const e of DATA.entries) {
    const d = ymdOf(new Date(e.created_at)), l = (log[d] ??= { ints: [], noSleep: false, walk: false, tired: false });
    if (e.intensity_rating != null) l.ints.push(e.intensity_rating);
    const sym = e.physical_symptoms || '';
    if (/Difficulty falling asleep/.test(sym) || /Lay awake/.test(e.description || '')) l.noSleep = true;
    if (/Exhaustion|Heavy limbs/.test(sym)) l.tired = true;
    if (/walk/i.test(e.description || '')) l.walk = true;
  }
  const intensity = d => { const l = log[d]; return l && l.ints.length ? l.ints.reduce((s, x) => s + x, 0) / l.ints.length : null; };
  // The week before each logged period (the late luteal days)
  const starts = (DATA.cycle_days || []).map(c => c.day).sort().filter((d, i, a) => i === 0 || shift(a[i - 1], 1) !== d);
  const preperiod = d => starts.some(s => d < s && d >= shift(s, -7));

  const sleep = [], exercise = [], days = [];
  let id = 0;
  for (let i = 0; i < DAYS; i++) {
    const d = shift(first, i), p = i / (DAYS - 1), wd = at(d, 720).getDay(), weekend = wd === 0 || wd === 6;
    const I = intensity(d), l = log[d] || {}, isLast = d === last;
    // Main sleep that ended this morning: about 6 hours at the start, about 7 by the end
    let hours = 5.9 + 1.2 * p + (weekend ? 0.5 : 0) - (I != null ? 0.22 * (I - 5) : 0) - (l.noSleep ? 1.3 : 0) - (preperiod(d) ? 0.3 : 0) + 0.55 * gauss();
    hours = Math.min(9.3, Math.max(3.9, hours));
    const wake = (weekend ? 8 * 60 + 20 : 6 * 60 + 45) + Math.round(25 * gauss()), asleep = Math.round(hours * 60);
    if (r() < 0.22) { // woken once in the night, under an hour: the app joins it back into one sleep
      const gap = 12 + Math.round(r() * 30), cut = Math.round(asleep * (0.35 + 0.3 * r()));
      const s0 = wake - asleep - gap;
      sleep.push({ start_at: at(d, s0).toISOString(), end_at: at(d, s0 + cut).toISOString() });
      sleep.push({ start_at: at(d, s0 + cut + gap).toISOString(), end_at: at(d, wake).toISOString() });
    } else sleep.push({ start_at: at(d, wake - asleep).toISOString(), end_at: at(d, wake).toISOString() });
    // A few naps: tired afternoons, mostly weekends
    if (!isLast && r() < (l.tired ? 0.16 : 0.04) + (weekend ? 0.06 : 0)) {
      const s0 = 13 * 60 + 30 + Math.round(r() * 90), len = 25 + Math.round(r() * 45);
      sleep.push({ start_at: at(d, s0).toISOString(), end_at: at(d, s0 + len).toISOString() });
    }
    // Exercise: once or twice a week at first, three or four times a week by the end; less on hard days
    const sessions = [];
    let pEx = 0.17 + 0.33 * p; if (I != null && I >= 7) pEx *= 0.5; if (I != null && I <= 4) pEx *= 1.3;
    if (l.walk) sessions.push({ type: 79, start: 17 * 60 + 40 + Math.round(r() * 40), len: 30 + Math.round(r() * 25) });
    else if (!isLast && r() < pEx) {
      const k = r(), type = k < 0.55 ? 79 : k < 0.85 ? 83 : 8;
      const start = weekend ? 9 * 60 + 30 + Math.round(r() * 120) : 17 * 60 + 30 + Math.round(r() * 90);
      sessions.push({ type, start, len: type === 79 ? 25 + Math.round(r() * 35) : type === 83 ? 20 + Math.round(r() * 25) : 35 + Math.round(r() * 30) });
    }
    let exMin = 0, exSteps = 0;
    for (const s of sessions) {
      exercise.push({ hc_id: `sample-ex-${++id}`, type: s.type, title: null, start_at: at(d, s.start).toISOString(), end_at: at(d, s.start + s.len).toISOString(), source: 'com.sec.android.app.shealth' });
      exMin += s.len; if (s.type === 79) exSteps += s.len * 105;
    }
    // Steps: about 4,500 a day at the start, about 6,500 by the end, fewer on hard days; today only up to the export
    let steps = (4300 + 2200 * p) * (weekend ? 1.1 : 1) - (I != null ? 380 * (I - 5) : 0) + exSteps + 900 * gauss();
    steps = Math.max(900, steps);
    if (isLast) steps *= (exported.getHours() * 60 + exported.getMinutes()) / 1440;
    days.push({ type: 'steps', day: d, value: Math.round(steps) });
    if (exMin) days.push({ type: 'exercise', day: d, value: exMin });
    // Resting heart rate: about 73 at the start, about 67 by the end, 2 higher the week before a period
    const rhr = 73 - 6 * p + (preperiod(d) ? 2 : 0) + (I != null && I >= 7 ? 1.5 : 0) + 1.3 * gauss();
    days.push({ type: 'restingHeartRate', day: d, value: Math.round(rhr) });
  }
  return { health_sleep: sleep, health_days: days, health_exercise: exercise };
}
