'use strict';

/* =====================================================================
   أنا مسلم SYR – Quran & Adhan PWA
   No build step. Needs: js/lib/adhan.umd.min.js (global `adhan`)
   ===================================================================== */

/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const AR = n => String(n).replace(/\d/g, d => '٠١٢٣٤٥٦٧٨٩'[d]);
/* Intl formatters are slow to create: build each one once */
const _dtf = {};
function dtf(locale, opts) {
  const k = locale + JSON.stringify(opts);
  return _dtf[k] || (_dtf[k] = new Intl.DateTimeFormat(locale, opts));
}
const pad = (n, l = 2) => String(n).padStart(l, '0');
/* Escape text before interpolating it into innerHTML templates. Use for
   anything that is not a trusted internal constant: user-entered text,
   stored settings/profile data, place names and external API responses. */
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/* Only allow https image URLs (e.g. a Google profile picture) into src=. */
const safeHttpsUrl = v => (typeof v === 'string' && /^https:\/\/[^\s"'<>]+$/.test(v)) ? v : '';
/* "now" – supports ?at=HH:MM to preview how the app looks at another time of day */
let CLOCK_OFFSET = 0;
(() => {
  const m = location.search.match(/[?&]at=(\d{1,2}):(\d{2})/);
  if (m) { const d = new Date(); d.setHours(+m[1], +m[2], 0, 0); CLOCK_OFFSET = d - Date.now(); }
})();
const nowD = () => new Date(Date.now() + CLOCK_OFFSET);
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const store = {
  get(k, d) { try { const v = localStorage.getItem('ams:' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('ams:' + k, JSON.stringify(v)); } catch { /* storage full or blocked */ } }
};
/* Rebrand: storage keys moved from 'noor:' to 'ams:'. Copy old keys once so
   favorites and settings survive the rename, then drop the old ones. */
try {
  const _olds = [];
  for (let i = 0; i < localStorage.length; i++) { const _k = localStorage.key(i); if (_k && _k.indexOf('noor:') === 0) _olds.push(_k); }
  _olds.forEach(_k => { const _nk = 'ams:' + _k.slice(5); if (localStorage.getItem(_nk) === null) localStorage.setItem(_nk, localStorage.getItem(_k)); localStorage.removeItem(_k); });
} catch { /* storage blocked */ }
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}
const norm = s => s
  .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
  .replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
  .trim();

/* ---------- static data ---------- */
const CITIES = [
  { n: 'مكة المكرمة', c: 'السعودية', lat: 21.4225, lng: 39.8262, tz: 'Asia/Riyadh', m: 'UmmAlQura' },
  { n: 'المدينة المنورة', c: 'السعودية', lat: 24.4709, lng: 39.6122, tz: 'Asia/Riyadh', m: 'UmmAlQura' },
  { n: 'الرياض', c: 'السعودية', lat: 24.7136, lng: 46.6753, tz: 'Asia/Riyadh', m: 'UmmAlQura' },
  { n: 'القدس', c: 'فلسطين', lat: 31.7683, lng: 35.2137, tz: 'Asia/Jerusalem', m: 'MuslimWorldLeague' },
  { n: 'دمشق', c: 'سوريا', lat: 33.5138, lng: 36.2765, tz: 'Asia/Damascus', m: 'MuslimWorldLeague' },
  { n: 'بيروت', c: 'لبنان', lat: 33.8938, lng: 35.5018, tz: 'Asia/Beirut', m: 'MuslimWorldLeague' },
  { n: 'عمّان', c: 'الأردن', lat: 31.9454, lng: 35.9284, tz: 'Asia/Amman', m: 'MuslimWorldLeague' },
  { n: 'بغداد', c: 'العراق', lat: 33.3152, lng: 44.3661, tz: 'Asia/Baghdad', m: 'MuslimWorldLeague' },
  { n: 'القاهرة', c: 'مصر', lat: 30.0444, lng: 31.2357, tz: 'Africa/Cairo', m: 'Egyptian' },
  { n: 'دبي', c: 'الإمارات', lat: 25.2048, lng: 55.2708, tz: 'Asia/Dubai', m: 'Dubai' },
  { n: 'الدوحة', c: 'قطر', lat: 25.2854, lng: 51.531, tz: 'Asia/Qatar', m: 'Qatar' },
  { n: 'الكويت', c: 'الكويت', lat: 29.3759, lng: 47.9774, tz: 'Asia/Kuwait', m: 'Kuwait' },
  { n: 'إسطنبول', c: 'تركيا', lat: 41.0082, lng: 28.9784, tz: 'Europe/Istanbul', m: 'Turkey' },
  { n: 'أنقرة', c: 'تركيا', lat: 39.9334, lng: 32.8597, tz: 'Europe/Istanbul', m: 'Turkey' },
  { n: 'أضنة', c: 'تركيا', lat: 37.0, lng: 35.3213, tz: 'Europe/Istanbul', m: 'Turkey' },
  { n: 'غازي عنتاب', c: 'تركيا', lat: 37.0662, lng: 37.3833, tz: 'Europe/Istanbul', m: 'Turkey' },
  { n: 'الجزائر', c: 'الجزائر', lat: 36.7538, lng: 3.0588, tz: 'Africa/Algiers', m: 'MuslimWorldLeague' },
  { n: 'الرباط', c: 'المغرب', lat: 34.0209, lng: -6.8416, tz: 'Africa/Casablanca', m: 'MuslimWorldLeague' },
  { n: 'تونس', c: 'تونس', lat: 36.8065, lng: 10.1815, tz: 'Africa/Tunis', m: 'MuslimWorldLeague' },
  { n: 'لندن', c: 'بريطانيا', lat: 51.5072, lng: -0.1276, tz: 'Europe/London', m: 'MuslimWorldLeague' },
  { n: 'برلين', c: 'ألمانيا', lat: 52.52, lng: 13.405, tz: 'Europe/Berlin', m: 'MuslimWorldLeague' },
  { n: 'نيويورك', c: 'أمريكا', lat: 40.7128, lng: -74.006, tz: 'America/New_York', m: 'NorthAmerica' }
];

const METHODS = {
  MuslimWorldLeague: 'رابطة العالم الإسلامي',
  UmmAlQura: 'أم القرى (مكة)',
  Egyptian: 'الهيئة المصرية العامة للمساحة',
  Turkey: 'رئاسة الشؤون الدينية التركية',
  Karachi: 'جامعة العلوم الإسلامية – كراتشي',
  Dubai: 'دبي',
  Qatar: 'قطر',
  Kuwait: 'الكويت',
  Tehran: 'طهران',
  Singapore: 'سنغافورة',
  NorthAmerica: 'أمريكا الشمالية (ISNA)',
  MoonsightingCommittee: 'لجنة رؤية الهلال'
};

/* Reciter folder names follow everyayah.com */
const RECITERS = {
  'Alafasy_128kbps': 'مشاري راشد العفاسي',
  'Husary_128kbps': 'محمود خليل الحصري',
  'Husary_128kbps_Mujawwad': 'الحصري (مجوّد)',
  'Minshawy_Murattal_128kbps': 'محمد صدّيق المنشاوي',
  'Abdul_Basit_Murattal_192kbps': 'عبد الباسط عبد الصمد',
  'MaherAlMuaiqly128kbps': 'ماهر المعيقلي',
  'Abdurrahmaan_As-Sudais_192kbps': 'عبد الرحمن السديس',
  'Abu_Bakr_Ash-Shaatree_128kbps': 'أبو بكر الشاطري',
  'Hudhaify_128kbps': 'علي الحذيفي',
  'Ghamadi_40kbps': 'سعد الغامدي',
  'Hani_Rifai_192kbps': 'هاني الرفاعي',
  'Abdullah_Basfar_192kbps': 'عبد الله بصفر',
  'Muhammad_Ayyoub_128kbps': 'محمد أيوب',
  'Muhammad_Jibreel_128kbps': 'محمد جبريل',
  'Nasser_Alqatami_128kbps': 'ناصر القطامي',
  'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net': 'أحمد العجمي',
  'Salah_Al_Budair_128kbps': 'صلاح البدير',
  'Salaah_AbdulRahman_Bukhatir_128kbps': 'صلاح بو خاطر'
};
const RECITER_INFO = {
  'Alafasy_128kbps': 'الكويت، تلاوة مرتّلة هادئة',
  'Husary_128kbps': 'مصر، مرتّل، مرجع في التعليم',
  'Husary_128kbps_Mujawwad': 'مصر، تلاوة مجوّدة بمدّ أطول',
  'Minshawy_Murattal_128kbps': 'مصر، مرتّل بخشوع',
  'Abdul_Basit_Murattal_192kbps': 'مصر، مرتّل، صوت جهوري',
  'MaherAlMuaiqly128kbps': 'إمام الحرم المكي، مرتّل',
  'Abdurrahmaan_As-Sudais_192kbps': 'إمام الحرم المكي',
  'Abu_Bakr_Ash-Shaatree_128kbps': 'السعودية، مرتّل',
  'Hudhaify_128kbps': 'إمام المسجد النبوي، مرتّل',
  'Ghamadi_40kbps': 'السعودية، مرتّل',
  'Hani_Rifai_192kbps': 'السعودية، مرتّل',
  'Abdullah_Basfar_192kbps': 'السعودية، مرتّل',
  'Muhammad_Ayyoub_128kbps': 'إمام المسجد النبوي سابقًا، مرتّل',
  'Muhammad_Jibreel_128kbps': 'مصر، مرتّل',
  'Nasser_Alqatami_128kbps': 'السعودية، مرتّل',
  'Ahmed_ibn_Ali_al-Ajamy_128kbps_ketaballah.net': 'السعودية، مرتّل',
  'Salah_Al_Budair_128kbps': 'إمام المسجد النبوي، مرتّل',
  'Salaah_AbdulRahman_Bukhatir_128kbps': 'الإمارات، مرتّل'
};

const PRAYERS = [
  { k: 'fajr', n: 'الفجر', adhan: true },
  { k: 'sunrise', n: 'الشروق', adhan: false },
  { k: 'dhuhr', n: 'الظهر', adhan: true },
  { k: 'asr', n: 'العصر', adhan: true },
  { k: 'maghrib', n: 'المغرب', adhan: true },
  { k: 'isha', n: 'العشاء', adhan: true }
];

const DHIKR = [
  { t: 'سُبْحَانَ ٱللَّهِ', target: 33 },
  { t: 'ٱلْحَمْدُ لِلَّهِ', target: 33 },
  { t: 'ٱللَّهُ أَكْبَرُ', target: 33 },
  { t: 'سُبْحَانَ ٱللَّهِ وَبِحَمْدِهِ', target: 100 },
  { t: 'سُبْحَانَ ٱللَّهِ ٱلْعَظِيمِ وَبِحَمْدِهِ', target: 100 },
  { t: 'لَا إِلَٰهَ إِلَّا ٱللَّهُ', target: 100 },
  { t: 'أَسْتَغْفِرُ ٱللَّهَ', target: 100 },
  { t: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِٱللَّهِ', target: 100 },
  { t: 'ٱللَّهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّدٍ', target: 100 },
  { t: 'سُبْحَانَ ٱللَّهِ وَٱلْحَمْدُ لِلَّهِ وَلَا إِلَٰهَ إِلَّا ٱللَّهُ وَٱللَّهُ أَكْبَرُ', target: 100 },
  { t: 'لَا إِلَٰهَ إِلَّا ٱللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ ٱلْمُلْكُ وَلَهُ ٱلْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ', target: 10 }
];
const BEADS = {
  pearl: { n: 'لؤلؤ', b: ['#ffffff', '#dfe4ee', '#8d97aa'] },
  amber: { n: 'عنبر', b: ['#fff0c4', '#e2a73f', '#85540f'] },
  emerald: { n: 'زمرد', b: ['#d9ffec', '#3dbd87', '#0c553b'] },
  ruby: { n: 'عقيق', b: ['#ffdadf', '#d34a5b', '#6a1223'] },
  onyx: { n: 'سبج', b: ['#a3a9b6', '#3b404b', '#0d1015'] },
  wood: { n: 'خشب', b: ['#ecd0a8', '#a97139', '#4a2a12'] }
};

/* ---------- settings ---------- */
const DEFAULTS = {
  method: 'MuslimWorldLeague',
  adhan: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
  adhanSound: true,
  reciter: 'Alafasy_128kbps',
  fontSize: 30,
  bism: true,
  continueSurah: false,
  theme: 'dark',
  themeV: 2,
  heroMode: 'photo',
  adhanId: 'a1',
  fajrAdhan: 'same',
  lateReminder: true,
  lateMinutes: 15,
  countdown: false,
  vibrate: true,
  palette: 'emblem',
  customBg: '#0B2A4A',
  customAccent: '#E3C275'
};
const S = Object.assign({}, DEFAULTS, store.get('settings', {}));
delete S.madhab; /* the madhhab setting was removed; drop any saved value */
S.adhan = Object.assign({}, DEFAULTS.adhan, S.adhan);
/* One-time migration (v18): the default adhan is now Ahmed Al-Nafis (a1).
   Users who never changed the adhan (still on the old default a9) move to a1;
   anyone who deliberately picked another adhan keeps it. */
if (!store.get('adhanDefaultV2', false)) {
  if (S.adhanId === 'a9') { S.adhanId = 'a1'; saveS(); }
  store.set('adhanDefaultV2', true);
}
if (S.themeV !== 2) { S.theme = 'dark'; S.themeV = 2; }
const saveS = () => store.set('settings', S);

let loc = store.get('loc', null);
const hasLoc = () => !!loc;
if (!loc) loc = { n: CITIES[0].n, lat: CITIES[0].lat, lng: CITIES[0].lng, tz: CITIES[0].tz, fallback: true };
function setLoc(l) {
  loc = l;
  store.set('loc', l);
  scheduleAdhan();
  paintAppbar();
}
/* A saved GPS location from before names were resolved still says
   «موقعي الحالي»: resolve its name once in the background (saved
   coordinates only — no location prompt). */
if (loc.n === 'موقعي الحالي' && isFinite(loc.lat) && isFinite(loc.lng)) applyResolvedPlaceName(loc.lat, loc.lng);

const isDark = () => S.theme === 'dark' || (S.theme === 'auto' && !matchMedia('(prefers-color-scheme: light)').matches);
function applyTheme() {
  const r = document.documentElement;
  if (S.theme === 'auto') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', S.theme);
  applyPalette();
}

/* ---------- colour palettes (the "emblem" one is the CSS default) ---------- */
const PALETTES = [
  { id: 'emblem', n: 'الشعار', h: 173, s: 66, a: '#CDB982' },
  { id: 'sapphire', n: 'ياقوت', h: 222, s: 60, a: '#E3C275' },
  { id: 'ruby', n: 'عقيق', h: 346, s: 54, a: '#EDBBA6' },
  { id: 'amethyst', n: 'جَزع', h: 268, s: 46, a: '#D9B8FF' },
  { id: 'turquoise', n: 'فيروز', h: 190, s: 62, a: '#7FDCD2' },
  { id: 'forest', n: 'غابة', h: 140, s: 44, a: '#B9DB8E' },
  { id: 'onyx', n: 'سبج', h: 38, s: 16, a: '#F0B54A' }
];
function hexToHsl(hex) {
  const r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, sat = 0;
  if (d) {
    sat = d / (1 - Math.abs(2 * l - 1));
    h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = (h * 60 + 360) % 360;
  }
  return [Math.round(h), Math.round(sat * 100), Math.round(l * 100)];
}
function hslToHex(h, sat, l) {
  sat /= 100; l /= 100;
  const k = n => (n + h / 30) % 12, a = sat * Math.min(l, 1 - l);
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const x = v => Math.round(255 * v).toString(16).padStart(2, '0');
  return '#' + x(f(0)) + x(f(8)) + x(f(4));
}
const hexA = (hex, a) => `rgba(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)}, ${a})`;
function paletteVars(h, sat, accent, dark) {
  const hs = Math.max(18, Math.min(sat, 70));
  if (dark) {
    return {
      '--bg': `hsl(${h} ${hs}% 9%)`, '--bg-glow': `hsl(${h} ${Math.min(hs + 5, 75)}% 32% / .5)`,
      '--surface': `hsl(${h} ${Math.min(hs, 48)}% 20% / .66)`, '--surface-2': `hsl(${h} ${Math.min(hs, 40)}% 34% / .5)`,
      '--surface-solid': `hsl(${h} ${Math.min(hs, 58)}% 13%)`,
      '--text': `hsl(${h} 24% 91%)`, '--muted': `hsl(${h} 15% 71%)`,
      '--accent': accent, '--accent-ink': `hsl(${h} ${hs}% 9%)`, '--accent-soft': hexA(accent, .14), '--line': hexA(accent, .2)
    };
  }
  const [ah, as, al] = hexToHsl(accent), acc = `hsl(${ah} ${as}% ${Math.min(al, 33)}%)`;
  return {
    '--bg': `hsl(${h} 24% 92%)`, '--bg-glow': 'rgba(255, 255, 255, .85)', '--surface': 'rgba(255, 255, 255, .74)',
    '--surface-2': `hsl(${h} 55% 15% / .07)`, '--surface-solid': `hsl(${h} 30% 97%)`,
    '--text': `hsl(${h} 55% 11%)`, '--muted': `hsl(${h} 22% 31%)`,
    '--accent': acc, '--accent-ink': '#FFFFFF', '--accent-soft': `hsl(${ah} ${as}% ${Math.min(al, 33)}% / .12)`, '--line': `hsl(${h} 55% 15% / .15)`
  };
}
const PAL_VARS = ['--bg', '--bg-glow', '--surface', '--surface-2', '--surface-solid', '--text', '--muted', '--accent', '--accent-ink', '--accent-soft', '--line', '--eagle-img'];
function paletteSpec() {
  if (S.palette === 'custom') { const [h, sat] = hexToHsl(S.customBg); return { h, s: sat, a: S.customAccent }; }
  const p = PALETTES.find(x => x.id === S.palette);
  return p && p.id !== 'emblem' ? p : null;
}
let EAGLE_SVG = null, eagleTok = 0;
async function setEagle(color, op, tok) {
  if (!EAGLE_SVG) { try { EAGLE_SVG = await (await fetch('assets/img/eagle-gold.svg')).text(); } catch { return; } }
  if (tok !== eagleTok) return;
  const t = EAGLE_SVG.replace(/fill="#[0-9a-fA-F]{6}"/, `fill="${color}"`).replace(/fill-opacity="[^"]*"/, `fill-opacity="${op}"`);
  document.documentElement.style.setProperty('--eagle-img', `url("data:image/svg+xml,${encodeURIComponent(t)}")`);
}
function applyPalette() {
  const st = document.documentElement.style, dark = isDark(), sp = paletteSpec(), tok = ++eagleTok;
  let meta;
  if (!sp) {
    PAL_VARS.forEach(v => st.removeProperty(v));
    meta = dark ? '#082824' : '#E8EEE8';
  } else {
    Object.entries(paletteVars(sp.h, sp.s, sp.a, dark)).forEach(([k, v]) => st.setProperty(k, v));
    setEagle(dark ? sp.a : hslToHex(sp.h, 55, 15), dark ? 0.14 : 0.09, tok);
    meta = dark ? hslToHex(sp.h, Math.max(18, Math.min(sp.s, 70)), 9) : hslToHex(sp.h, 24, 92);
  }
  $('meta[name="theme-color"]').setAttribute('content', meta);
}
function applyFont() { document.documentElement.style.setProperty('--q-size', S.fontSize + 'px'); }

/* ---------- time helpers ---------- */
const tzOpt = () => (loc.tz ? { timeZone: loc.tz } : {});
function fmt12(d) {
  const p = dtf('en-GB', { hour: 'numeric', minute: '2-digit', hourCycle: 'h23', ...tzOpt() }).formatToParts(d);
  const h = +p.find(x => x.type === 'hour').value, m = p.find(x => x.type === 'minute').value;
  return { t: `${h % 12 || 12}:${m}`, s: h < 12 ? 'ص' : 'م' };
}
const fmtTime = d => { const f = fmt12(d); return `${f.t} ${f.s}`; };
const fmtTimeHtml = d => { const f = fmt12(d); return `${f.t}<small>${f.s}</small>`; };
function durText(ms) {
  const m = Math.max(0, Math.round(ms / 60000)), h = Math.floor(m / 60), mm = m % 60;
  if (m < 1) return 'أقل من دقيقة';
  if (h && mm) return `${AR(h)} س ${AR(mm)} د`;
  return h ? `${AR(h)} س` : `${AR(mm)} د`;
}
function minutesOfDay(d) {
  const p = dtf('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', ...tzOpt() }).formatToParts(d);
  const g = t => +p.find(x => x.type === t).value;
  return g('hour') * 60 + g('minute') + g('second') / 60;
}
function dayKey(d) { return dtf('en-CA', { ...tzOpt() }).format(d); }

function calc(date) {
  const c = new adhan.Coordinates(loc.lat, loc.lng);
  const p = (adhan.CalculationMethod[S.method] || adhan.CalculationMethod.MuslimWorldLeague)();
  p.madhab = adhan.Madhab.Shafi; /* Asr always by the majority (Shafi'i) factor; no madhhab setting */
  return new adhan.PrayerTimes(c, date, p);
}

/** Next prayer (incl. sunrise). Rolls over to tomorrow's fajr after isha. */
function nextPrayer(now = nowD(), T0) {
  const T = T0 || calc(now);
  for (const p of PRAYERS) if (T[p.k] > now) return { ...p, at: T[p.k], today: true, T };
  const T2 = calc(addDays(now, 1));
  return { ...PRAYERS[0], at: T2.fajr, today: false, T };
}

/* =====================================================================
   Adhan: scheduling, sound, notifications
   ===================================================================== */
/* Adhan recordings: streamed from the official "Download Adhans" page of AlAdhan.com (Islamic Network) */
const ADHAN_CDN = 'https://cdn.aladhan.com/audio/adhans/';
const AD = f => ADHAN_CDN + f;
const ADHANS = [
  { id: 'a9', name: 'مشاري راشد العفاسي', note: 'التسجيل الأول', urls: [AD('a9.mp3')] },
  { id: 'a7', name: 'مشاري راشد العفاسي', note: 'تسجيل آخر', urls: [AD('a7.mp3')] },
  { id: 'a4', name: 'مشاري راشد العفاسي', note: 'تسجيل دبي وان', urls: [AD('a4.mp3')] },
  { id: 'mishary', name: 'مشاري راشد العفاسي', note: 'تسجيل رابع', urls: [AD('mishary.mp3')] },
  { id: 'a11', name: 'منصور الزهراني', note: '', urls: [AD('a11-mansour-al-zahrani.mp3')] },
  { id: 'a1', name: 'أحمد النفيس', note: '', urls: [AD('a1.mp3')] },
  { id: 'a2', name: 'الحافظ مصطفى أوزجان', note: 'تركيا', urls: [AD('a2.mp3')] },
  { id: 'a3', name: 'أذان كارل جنكينز', note: 'من Mass for Peace', urls: [AD('a3.mp3')] },
  { id: 'a5', name: 'أذان إضافي (a5)', note: 'AlAdhan — تحقّق من المؤذن بالاستماع', urls: [AD('a5.mp3')] },
  { id: 'a6', name: 'أذان إضافي (a6)', note: 'AlAdhan — تحقّق من المؤذن بالاستماع', urls: [AD('a6.mp3')] },
  { id: 'a8', name: 'أذان إضافي (a8)', note: 'AlAdhan — تحقّق من المؤذن بالاستماع', urls: [AD('a8.mp3')] },
  { id: 'a10', name: 'أذان إضافي (a10)', note: 'AlAdhan — تحقّق من المؤذن بالاستماع', urls: [AD('a10.mp3')] },
  { id: 'makkah', name: 'أذان الحرم المكي', note: '', urls: [AD('makkah.mp3')] },
  { id: 'madina', name: 'أذان المسجد النبوي', note: '', urls: [AD('madina.mp3'), AD('madinah.mp3')] },
  { id: 'aqsa', name: 'أذان المسجد الأقصى', note: '', urls: [AD('alaqsa.mp3')] },
  { id: 'fajr1', name: 'أذان الفجر', note: 'فيه «الصلاة خير من النوم»', fajr: true, urls: [AD('fajr.mp3')] },
  { id: 'fajr2', name: 'أذان الفجر، مشاري العفاسي', note: 'فيه «الصلاة خير من النوم»', fajr: true, urls: [AD('fajr_alafasy.mp3')] },
  { id: 'local', name: 'ملف أذان خاص بي', note: 'ضع ملفك في assets/audio/adhan.mp3', urls: ['assets/audio/adhan.mp3'] },
  { id: 'chime', name: 'نغمة تنبيه قصيرة', note: 'تعمل بدون إنترنت', chime: true }
];
const BAD_ADHAN = new Set();
const adhanById = id => ADHANS.find(a => a.id === id) || ADHANS[0];
const adhanAudio = new Audio();
adhanAudio.preload = 'none';

/* Download the chosen adhan with real progress. The <audio> element loads
   cross-origin without CORS, so progress is measured from buffered/duration
   (buffered fraction, not bytes): pct is 0..100, or -1 while the duration is
   still unknown (indeterminate bar). Resolves true when the audio is ready
   to play (buffered ~100% / canplaythrough), false on error or 15s timeout.
   Never calls play() (autoplay policy): the caller plays after resolve(true).
   One shared Audio element = one download at a time; starting a new one
   cancels the previous (token guard). */
let adhanReady = null, adhanReadyId = null, adhanDlToken = 0;
function downloadAdhan(id, onProgress) {
  const a = adhanById(id);
  if (!a || a.chime || a.id === 'local' || ADH.id) return Promise.resolve(false);
  if (adhanReadyId === a.id && adhanReady) return adhanReady;
  adhanReadyId = a.id;
  const myToken = ++adhanDlToken;
  adhanAudio.preload = 'auto';
  adhanAudio.src = new URL(a.urls[0], document.baseURI).href;
  try { adhanAudio.load(); } catch { /* ignore */ }
  const emit = pct => {
    if (myToken !== adhanDlToken) return;
    ADH.dlId = a.id; ADH.pct = pct;
    if (onProgress) onProgress(pct);
    adhanEvent();
  };
  adhanReady = new Promise(res => {
    let done = false;
    const finish = ok => {
      if (done || myToken !== adhanDlToken) return;
      done = true;
      adhanAudio.removeEventListener('progress', onProg);
      adhanAudio.removeEventListener('loadedmetadata', onProg);
      adhanAudio.removeEventListener('canplaythrough', onReady);
      adhanAudio.removeEventListener('error', onErr);
      clearTimeout(timer);
      if (ok) emit(100); else { ADH.dlId = null; ADH.pct = -1; adhanEvent(); }
      res(ok);
    };
    const onProg = () => {
      const d = adhanAudio.duration;
      if (!d || !isFinite(d) || !adhanAudio.buffered.length) { emit(-1); return; }
      const pct = Math.min(100, Math.round(adhanAudio.buffered.end(adhanAudio.buffered.length - 1) / d * 100));
      emit(pct);
      if (pct >= 99) finish(true);
    };
    const onReady = () => {
      const d = adhanAudio.duration;
      if (d && isFinite(d) && adhanAudio.buffered.length && adhanAudio.buffered.end(adhanAudio.buffered.length - 1) / d >= 0.9) finish(true);
      else onProg();
    };
    const onErr = () => finish(false);
    const timer = setTimeout(() => finish(false), 15000);
    adhanAudio.addEventListener('progress', onProg);
    adhanAudio.addEventListener('loadedmetadata', onProg);
    adhanAudio.addEventListener('canplaythrough', onReady);
    adhanAudio.addEventListener('error', onErr);
    onProg();
  });
  return adhanReady;
}
/* Silent preload (selection / prayer-time): same download, no UI callback. */
function preloadAdhan(id) { return downloadAdhan(id); }

/* =====================================================================
   Offline media (adhans + full-surah recitations) — Cache Storage
   No backend, no account sync: files are saved on the device in a
   dedicated cache ('ams-media-v1') that the Service Worker never wipes.
   Why the old download was unreliable: cdn.aladhan.com sends no CORS
   headers, so a page fetch+blob fails; and the <audio> element streams
   with Range requests, whose partial (206) responses used to be cached
   under the full URL and could never play a whole file offline.
   cacheMediaFile() tries a CORS fetch first (real progress + a readable
   response the SW can slice for Range requests) and falls back to a
   no-CORS cache.add (opaque response, still plays offline). The SW
   (sw.js) serves cached audio and never caches partial responses.
   ===================================================================== */
const MEDIA_CACHE = 'ams-media-v1';
const mediaCache = () => caches.open(MEDIA_CACHE);
const mediaBusy = new Map(); /* url -> in-flight download promise. A second
   request for the same file JOINS the running download and gets its result
   instead of failing: the old Set returned false here, so tapping "download"
   right after first play — when the quiet auto-save (ensureAdhanCached /
   ensureRecCached) was still running — always showed a failure toast even
   though the file was downloading fine and the connection was good. */
async function cacheMediaFile(url, onProgress) {
  if (!('caches' in window)) return false;
  try { if (await (await mediaCache()).match(url)) return true; } catch { return false; }
  const inFlight = mediaBusy.get(url);
  if (inFlight) { try { return await inFlight; } catch { return false; } }
  const job = downloadMediaFile(url, onProgress);
  mediaBusy.set(url, job);
  try { return await job; } finally { mediaBusy.delete(url); }
}
async function downloadMediaFile(url, onProgress) {
  try {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('http ' + res.status);
      const total = +res.headers.get('content-length') || 0;
      if (!res.body || !total) {
        const blob = await res.blob();
        await (await mediaCache()).put(url, new Response(blob, { headers: { 'Content-Type': 'audio/mpeg' } }));
      } else {
        const reader = res.body.getReader();
        const chunks = []; let got = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          chunks.push(value); got += value.length;
          if (onProgress) onProgress(Math.min(100, Math.round(got / total * 100)));
        }
        const blob = new Blob(chunks, { type: 'audio/mpeg' });
        await (await mediaCache()).put(url, new Response(blob, { headers: { 'Content-Type': 'audio/mpeg' } }));
      }
      if (onProgress) onProgress(100);
      return true;
    } catch {
      /* no CORS headers (e.g. cdn.aladhan.com): opaque download, no progress */
      try { await (await mediaCache()).add(new Request(url, { mode: 'no-cors' })); return true; }
      catch { return false; }
    }
  } catch { return false; }
}
const isMediaCached = async url => { try { return !!(await (await mediaCache()).match(url)); } catch { return false; } };

/* --- Shared download badge (adhan sounds + recitations) ---
   One round badge everywhere: download arrow when idle, a progress ring
   while downloading (percent in the middle when the host reports it, a
   spinning arc for opaque hosts with no progress), a sage check when the
   file is saved on the device. */
const DL_RING_C = 100.5; /* 2π × 16, the ring circle's circumference */
const DL_ARROW = '<svg class="dl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10.5M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19.5h14"/></svg>';
const DL_CHECK = '<svg class="dl-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.5 4.5L18.5 8"/></svg>';
const dlBadgeHTML = st => {
  if (st === 'done') return DL_CHECK;
  if (st === 'idle') return DL_ARROW;
  const pct = st.pct;
  const off = pct >= 0 ? (DL_RING_C * (1 - pct / 100)).toFixed(1) : 0;
  return `<svg class="dl-ring${pct < 0 ? ' indet' : ''}" viewBox="0 0 36 36" aria-hidden="true"><circle class="dl-track" cx="18" cy="18" r="16"/><circle class="dl-arc" cx="18" cy="18" r="16" style="stroke-dasharray:${pct < 0 ? '25 75.5' : DL_RING_C};stroke-dashoffset:${off}"/></svg>${pct >= 0 ? `<span class="dl-pct">${AR(pct)}٪</span>` : ''}`;
};

/* --- Adhan downloads (persisted under ams:adhans:downloaded) --- */
const adhansDownloaded = () => store.get('adhans:downloaded', []);
const isAdhanDownloaded = id => adhansDownloaded().includes(id);
function markAdhanDownloaded(id) {
  const list = adhansDownloaded();
  if (!list.includes(id)) { list.push(id); store.set('adhans:downloaded', list); }
}
async function downloadAdhanFile(id) {
  const a = adhanById(id);
  if (!a || a.chime || a.id === 'local') return false;
  if (isAdhanDownloaded(id)) return true;
  ADH.dlId = id; ADH.pct = -1; adhanEvent();
  let ok = false;
  for (const u of a.urls) {
    if (await cacheMediaFile(new URL(u, document.baseURI).href, pct => { ADH.pct = pct; adhanEvent(); })) { ok = true; break; }
  }
  ADH.dlId = null; ADH.pct = -1;
  if (ok) markAdhanDownloaded(id);
  adhanEvent();
  return ok;
}
/* After an adhan plays once, save it quietly so it works offline next time. */
function ensureAdhanCached(id) {
  const a = adhanById(id);
  if (!a || a.chime || a.id === 'local' || isAdhanDownloaded(id)) return;
  cacheMediaFile(new URL(a.urls[0], document.baseURI).href)
    .then(ok => { if (ok) { markAdhanDownloaded(id); adhanEvent(); } })
    .catch(() => {});
}

/* --- Recitation downloads (persisted under ams:rec:downloaded) --- */
const recKey = (recId, n) => `${recId}:${n}`;
const recsDownloaded = () => store.get('rec:downloaded', []);
const isRecDownloaded = (recId, n) => recsDownloaded().includes(recKey(recId, n));
function markRecDownloaded(recId, n) {
  const list = recsDownloaded(); const k = recKey(recId, n);
  if (!list.includes(k)) { list.push(k); store.set('rec:downloaded', list); }
  spEvent();
}
const recDlBusy = new Set();
const REC_DL = { key: null, pct: -1 }; /* live progress of the recitation being downloaded (ring on its badge) */
/* A surah listened to once is saved in the background, so it plays offline afterwards. */
function ensureRecCached(rec, n) {
  if (isRecDownloaded(rec.id, n)) return;
  cacheMediaFile(new URL(recUrl(rec, n), document.baseURI).href)
    .then(ok => { if (ok) markRecDownloaded(rec.id, n); })
    .catch(() => {});
}
async function downloadRecitation(rec, n, onProgress) {
  if (isRecDownloaded(rec.id, n)) return true;
  const ok = await cacheMediaFile(new URL(recUrl(rec, n), document.baseURI).href, onProgress);
  if (ok) markRecDownloaded(rec.id, n);
  return ok;
}

const ADH = { id: null, loading: false, preview: false, dlId: null, pct: -1 };
const adhanEvent = () => window.dispatchEvent(new Event('adhanchange'));
let adhanTimer = null;
let lastFired = 0;

function chime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.45, 0.9].forEach((t, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = [523.25, 659.25, 783.99][i];
      g.gain.setValueAtTime(0.0001, ctx.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.35, ctx.currentTime + t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + 1.4);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 1.5);
    });
  } catch { /* audio not available */ }
}

function showAdhanBar(show, label = '', manualPlay = null) {
  let bar = $('#adhanbar');
  if (!show) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'adhanbar';
    bar.className = 'adhan-bar';
    bar.innerHTML = '<span></span><div class="row" style="gap:8px"><button class="btn small" id="ab-go" type="button" hidden>تشغيل الأذان</button><button class="btn small" id="ab-stop" type="button">إيقاف</button></div>';
    bar.querySelector('#ab-stop').addEventListener('click', stopAdhan);
    document.body.appendChild(bar);
  }
  bar.querySelector('span').textContent = label;
  const go = bar.querySelector('#ab-go');
  go.hidden = !manualPlay;
  go.onclick = () => { if (manualPlay) manualPlay(); go.hidden = true; };
}

async function tryAdhanUrls(a) {
  for (const u of (a.urls || [])) {
    adhanAudio.src = new URL(u, document.baseURI).href;
    try { await adhanAudio.play(); return true; }
    catch (e) {
      if (e && e.name === 'AbortError') return 'abort';
      if (e && e.name === 'NotAllowedError') return 'blocked';
    }
  }
  return false;
}
async function playAdhan(label = 'الأذان', id = S.adhanId, preview = false, fallbackId = null) {
  stopAdhan();
  const a = adhanById(id);
  if (a.chime) { chime(); return; }
  ADH.id = a.id; ADH.loading = true; ADH.preview = preview;
  adhanEvent();
  if (adhanReadyId === a.id && adhanReady) await adhanReady;
  const r = await tryAdhanUrls(a);
  if (r === 'abort') return;
  if (r === true) { BAD_ADHAN.delete(a.id); showAdhanBar(true, label); ensureAdhanCached(a.id); return; }
  if (r === 'blocked') {            // the browser needs a tap before it lets audio play
    ADH.loading = false; adhanEvent();
    showAdhanBar(true, label, () => adhanAudio.play().catch(() => {}));
    return;
  }
  BAD_ADHAN.add(a.id);
  ADH.id = null; ADH.loading = false; adhanEvent();
  if (!preview && fallbackId && fallbackId !== a.id) { playAdhan(label, fallbackId, false); return; }
  chime();
  toast(a.id === 'local' ? 'لم أجد الملف assets/audio/adhan.mp3، شُغّلت نغمة التنبيه.' : 'تعذّر تحميل هذا الأذان. تحقق من الاتصال، أو جرّب أذانًا آخر. شُغّلت نغمة التنبيه.');
}
function stopAdhan() {
  adhanAudio.pause();
  ADH.id = null; ADH.loading = false; ADH.preview = false;
  showAdhanBar(false);
  adhanEvent();
}
adhanAudio.addEventListener('playing', () => { ADH.loading = false; adhanEvent(); });
adhanAudio.addEventListener('ended', () => { ADH.id = null; ADH.preview = false; showAdhanBar(false); adhanEvent(); });
adhanAudio.addEventListener('error', () => { if (ADH.id && !ADH.loading) { ADH.id = null; showAdhanBar(false); adhanEvent(); } });

async function notify(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    const reg = await navigator.serviceWorker?.ready;
    if (reg) return reg.showNotification(title, { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: 'adhan', renotify: true });
  } catch { /* fall through */ }
  try { new Notification(title, { body, icon: 'icons/icon-192.png' }); } catch { /* unsupported */ }
}

function fireAdhan(key) {
  const p = PRAYERS.find(x => x.k === key);
  toast('حان الآن موعد صلاة ' + p.n);
  notify('حان موعد صلاة ' + p.n, loc.n);
  if (S.adhanSound) playAdhan('أذان ' + p.n, key === 'fajr' && S.fajrAdhan !== 'same' ? S.fajrAdhan : S.adhanId, false, S.adhanId);
  if (location.hash === '' || location.hash === '#/') route();
}

function scheduleAdhan() {
  clearTimeout(adhanTimer);
  const now = nowD();
  const cand = [];
  for (const off of [0, 1]) {
    const T = calc(addDays(now, off));
    for (const p of PRAYERS) {
      if (p.adhan && S.adhan[p.k] && T[p.k] > now && +T[p.k] > lastFired) cand.push({ k: p.k, at: T[p.k] });
    }
  }
  cand.sort((a, b) => a.at - b.at);
  const nx = cand[0];
  if (!nx) return;
  /* v1.4.0 (native app): sync the prayer settings so the native side can
     own the whole day's alarms by itself — one exact alarm per prayer,
     late-prayer reminders and the countdown notification — without the
     app needing to be opened. Runs on every scheduleAdhan() call (boot,
     visibility change, location/method/adhan change), so the native
     schedule always matches the website's settings. */
  syncPrayerSettings();
  /* Native app (أنا مسلم SYR): set the exact Android alarm so the adhan
     plays even when the app is fully closed. Guarded: no-op in a browser.
     Skipped once the native daily scheduler is active — it owns all the
     alarms then, and arming the legacy single alarm as well would play
     the adhan twice. */
  try {
    const b = window.AnaMuslim;
    if (b && typeof b.scheduleAdhan === 'function') {
      let nativeActive = false;
      try { nativeActive = typeof b.hasNativeSchedule === 'function' && !!b.hasNativeSchedule(); } catch { }
      if (!nativeActive) {
        const id = nx.k === 'fajr' && S.fajrAdhan !== 'same' ? S.fajrAdhan : S.adhanId;
        const a = adhanById(id);
        const url = a && a.urls && a.urls[0] ? a.urls[0] : '';
        const p = PRAYERS.find(x => x.k === nx.k);
        b.scheduleAdhan(+nx.at, 'حان موعد صلاة ' + (p ? p.n : ''), url.indexOf('http') === 0 ? url : '');
      }
    }
  } catch { /* native bridge unavailable */ }
  if (nx.at - now < 5 * 60 * 1000) preloadAdhan(nx.k === 'fajr' && S.fajrAdhan !== 'same' ? S.fajrAdhan : S.adhanId);
  const wait = Math.min(nx.at - now, 3 * 3600 * 1000);
  adhanTimer = setTimeout(() => {
    /* Inside the Android app the native alarm service is the single
       adhan player (open or closed, online or offline); the in-app
       timer only plays in a plain browser. */
    const nativeApp = !!(window.AnaMuslim && typeof window.AnaMuslim.syncPrayerSettings === 'function');
    if (!nativeApp && Date.now() >= +nx.at - 1500) { lastFired = +nx.at; fireAdhan(nx.k); }
    scheduleAdhan();
  }, wait);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleAdhan(); });

/* v1.4.0 — sync the prayer settings to the native app (no-op in a normal
   browser: window.AnaMuslim exists only inside the app). The native side
   stores them and schedules the whole day itself: one exact alarm per
   enabled prayer, a late-prayer reminder per prayer, and the optional
   persistent countdown notification. The native side ignores identical
   settings, so calling this often is cheap. */
function syncPrayerSettings() {
  try {
    const b = window.AnaMuslim;
    if (!b || typeof b.syncPrayerSettings !== 'function') return;
    const urlOf = id => {
      const a = adhanById(id);
      const u = a && a.urls && a.urls[0] ? a.urls[0] : '';
      return u.indexOf('http') === 0 ? u : '';
    };
    let u = urlOf(S.adhanId);
    /* Native alarms need a real audio file: the chime and the user's own
       file have none, so fall back to the default adhan (Ahmed Al-Nafis). */
    if (!u) u = AD('a1.mp3');
    let fu = S.fajrAdhan !== 'same' ? urlOf(S.fajrAdhan) : u;
    if (!fu) fu = u;
    b.syncPrayerSettings(JSON.stringify({
      lat: loc.lat, lng: loc.lng, method: S.method,
      adhan: { fajr: !!S.adhan.fajr, dhuhr: !!S.adhan.dhuhr, asr: !!S.adhan.asr, maghrib: !!S.adhan.maghrib, isha: !!S.adhan.isha },
      adhanSound: !!S.adhanSound, adhanUrl: u, fajrUrl: fu,
      lateOn: !!S.lateReminder, lateMinutes: +S.lateMinutes || 15, countdownOn: !!S.countdown
    }));
  } catch { /* native bridge unavailable */ }
}

/* v1.4.0 — ask Android for the notification permission (Android 13+).
   Plain notifications (e.g. the late-prayer reminder) are blocked without
   it. No-op in a browser and when already granted. */
function askNativeNotifications() {
  try { window.AnaMuslim?.requestNotifications?.(); } catch { }
}

async function askNotifications() {
  if (!('Notification' in window)) { toast('المتصفح لا يدعم الإشعارات'); return false; }
  if (Notification.permission === 'granted') return true;
  if (Notification.permission === 'denied') { toast('الإشعارات محظورة من إعدادات المتصفح'); return false; }
  const r = await Notification.requestPermission();
  return r === 'granted';
}

/* =====================================================================
   Router
   ===================================================================== */
let cleanup = null;
let routeToken = 0;

async function route() {
  const token = ++routeToken;
  if (cleanup) { try { cleanup(); } catch { /* ignore */ } cleanup = null; }
  const h = location.hash || '#/';
  const root = $('#view');
  root.innerHTML = '';
  root.classList.remove('home', 'reader');
  let tab = 'today', fn = null, m;
  if (h === '#/' || h === '#') { fn = () => viewToday(root); }
  else if (h === '#/quran') { tab = 'quran'; fn = () => viewQuran(root); }
  else if ((m = h.match(/^#\/surah\/(\d+)(?:\/(\d+))?$/))) { tab = 'quran'; fn = () => viewSurah(root, +m[1], m[2] ? +m[2] : 0); }
  else if ((m = h.match(/^#\/page\/(\d+)$/))) { tab = 'quran'; fn = () => viewPage(root, +m[1], null); }
  else if (h === '#/recitations') { tab = 'reciters'; fn = () => viewRecitations(root); }
  else if ((m = h.match(/^#\/recitations\/([a-z]+)$/))) { tab = 'reciters'; fn = () => viewRecitationReciter(root, m[1]); }
  else if (h === '#/calendar') { tab = 'calendar'; fn = () => viewCalendar(root); }
  else if (h === '#/reciters') { tab = 'reciters'; fn = () => viewReciters(root); }
  else if (h === '#/adhkar') { tab = 'today'; fn = () => viewCollection(root, 'a'); }
  else if ((m = h.match(/^#\/adhkar\/(\w+)$/))) { tab = 'today'; fn = () => viewAdhkarCat(root, 'a', m[1]); }
  else if (h === '#/duas') { tab = 'today'; fn = () => viewCollection(root, 'd'); }
  else if ((m = h.match(/^#\/duas\/(\w+)$/))) { tab = 'today'; fn = () => viewAdhkarCat(root, 'd', m[1]); }
  else if (h === '#/tasbih') { tab = 'today'; fn = () => viewTasbih(root); }
  else if (h === '#/quiz') { tab = 'today'; fn = () => viewQuiz(root); }
  else if (h === '#/adhans') { tab = 'profile'; fn = () => viewAdhans(root); }
  else if (h === '#/settings') { tab = 'profile'; fn = () => viewSettings(root); }
  else if (h === '#/profile') { tab = 'profile'; fn = () => viewProfile(root); }
  else if (h === '#/developer') { tab = 'profile'; fn = () => viewDeveloper(root); }
  else if (h === '#/privacy') { tab = 'profile'; fn = () => viewPrivacy(root); }
  else if (h === '#/about') { tab = 'profile'; fn = () => viewAbout(root); }
  else { location.hash = '#/'; return; }

  // only the real Home page gets the floating bar over the hero; sub-pages of Home (adhkar, duas) use the normal bar
  document.body.dataset.route = (h === '#/' || h === '#') ? 'today' : (tab === 'today' ? 'sub' : tab);
  document.body.classList.toggle('is-reader', /^#\/(surah|page)\//.test(h));
  $$('#tabs a').forEach(a => {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
  if (!QURAN && /^#\/(quran|surah|page|recitations|reciters)/.test(h)) root.innerHTML = '<div class="loading" role="status" aria-label="جارٍ التحميل"><i></i></div>';
  let c;
  try { c = await fn(); }
  catch (err) {
    console.error(err);
    if (token === routeToken) {
      root.innerHTML = '<div class="card stack"><h2>تعذّر تحميل هذا القسم</h2><p class="muted" style="margin:0">تحقق من الاتصال بالإنترنت ثم حاول مرة أخرى.</p><button class="btn primary" id="retry" type="button">إعادة المحاولة</button></div>';
      $('#retry').onclick = () => route();
    }
    return;
  }
  if (token !== routeToken) { if (c) c(); return; }
  cleanup = c || null;
}
window.addEventListener('hashchange', route);

/* =====================================================================
   View: Today
   ===================================================================== */
const BELL = '<svg viewBox="0 0 24 24"><path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/></svg>';
const PIN = '<svg viewBox="0 0 24 24"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/></svg>';
const MOSQUE = '<svg viewBox="0 0 24 24"><path d="M7 14.5C7 10.6 9.3 8.6 12 6.2c2.7 2.4 5 4.4 5 8.3"/><path d="M12 2.6v3.4M5.5 14.5h13V21h-13zM10.3 21v-2.8a1.7 1.7 0 0 1 3.4 0V21M3.3 21V10.5M20.7 21V10.5"/><path d="M2.4 10.5 3.3 8.6l.9 1.9M19.8 10.5l.9-1.9.9 1.9"/></svg>';
const ICONS = {
  fajr: '<svg viewBox="0 0 24 24"><path d="M3 19h18M7.5 19a4.5 4.5 0 0 1 9 0"/><path d="M14.4 4.6a3.4 3.4 0 1 0 3.2 5.2 2.7 2.7 0 0 1-3.2-5.2z"/></svg>',
  sunrise: '<svg viewBox="0 0 24 24"><path d="M3 19h18M7 19a5 5 0 0 1 10 0M12 5v4.5M9 7.5l3-3 3 3M4.5 12l1.4 1.1M19.5 12l-1.4 1.1"/></svg>',
  dhuhr: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></svg>',
  asr: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="3"/><path d="M9 3v1.2M3 9h1.2M4.8 4.8l.9.9M13.2 4.8l-.9.9"/><path d="M8 19.5h9.5a3 3 0 0 0 0-6 4.2 4.2 0 0 0-8 1.4A2.4 2.4 0 0 0 8 19.5z"/></svg>',
  maghrib: '<svg viewBox="0 0 24 24"><path d="M3 19h18M7 19a5 5 0 0 1 10 0M12 4.5V9M9 7l3 3 3-3M4.5 12l1.4 1.1M19.5 12l-1.4 1.1"/></svg>',
  isha: '<svg viewBox="0 0 24 24"><path d="M17.5 14.6A7.2 7.2 0 1 1 9.4 5a5.6 5.6 0 0 0 8.1 9.6z"/><path d="M18 3.8l.5 1.4 1.4.5-1.4.5-.5 1.4-.5-1.4-1.4-.5 1.4-.5z"/></svg>'
};
/* ---------- icon set (stroke icons use currentColor) ---------- */
const svg = (inner, fill) => `<svg viewBox="0 0 24 24"${fill ? ' class="fill"' : ''} aria-hidden="true">${inner}</svg>`;
const IC = {
  play: svg('<path d="M8 5.2v13.6L19.5 12z"/>', 1),
  pause: svg('<path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.4z"/>', 1),
  prevAyah: svg('<path d="M6 6.5v11L15 12z"/><path d="M17.5 6v12"/>'),
  nextAyah: svg('<path d="M18 6.5v11L9 12z"/><path d="M6.5 6v12"/>'),
  prevSurah: svg('<path d="M13 6l6 6-6 6M5 6l6 6-6 6"/>'),
  nextSurah: svg('<path d="M11 6l-6 6 6 6M19 6l-6 6 6 6"/>'),
  bm: svg('<path d="M7 4h10v16l-5-3.6L7 20z"/>'),
  bmOn: svg('<path d="M7 4h10v16l-5-3.6L7 20z"/>', 1),
  copy: svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2.2"/><path d="M5 15.5V6.7A2.2 2.2 0 0 1 7.2 4.5H16"/>'),
  close: svg('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  back10: svg('<path d="M4.5 12.5a7.5 7.5 0 1 0 2.4-5.5"/><path d="M4.5 4.5V9h4.5"/><path d="M9.6 10.8v4.4M12.6 10.8h2a.8.8 0 0 1 .8.8v2.8a.8.8 0 0 1-.8.8h-2a.8.8 0 0 1-.8-.8v-2.8a.8.8 0 0 1 .8-.8z" stroke-width="1.3"/>'),
  fwd10: svg('<path d="M19.5 12.5a7.5 7.5 0 1 1-2.4-5.5"/><path d="M19.5 4.5V9H15"/><path d="M9.6 10.8v4.4M12.6 10.8h2a.8.8 0 0 1 .8.8v2.8a.8.8 0 0 1-.8.8h-2a.8.8 0 0 1-.8-.8v-2.8a.8.8 0 0 1 .8-.8z" stroke-width="1.3"/>'),
  vibrate: svg('<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4.5 9v6M19.5 9v6M2 11v2M22 11v2"/>'),
  reset: svg('<path d="M20 12a8 8 0 1 1-2.5-5.8"/><path d="M20 4v4.8h-4.8"/>'),
  palette: svg('<path d="M12 3a9 9 0 1 0 0 18c1.3 0 2-1 1.6-2.1-.5-1.2.2-2.4 1.6-2.4H17a4 4 0 0 0 4-4c0-5-4.1-9.5-9-9.5z"/><circle cx="7.6" cy="11.2" r="1.1"/><circle cx="10.2" cy="7.2" r="1.1"/><circle cx="15" cy="7.7" r="1.1"/>'),
  edit: svg('<path d="M4 20h4L19.5 8.5l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>'),
  triL: svg('<path d="M15 5.5v13L6 12z"/>', 1),
  triR: svg('<path d="M9 5.5v13L18 12z"/>', 1),
  check: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>'),
  back: svg('<path d="M9 5l7 7-7 7"/>')
};
const setIcons = (map, root = document) => Object.entries(map).forEach(([sel, ic]) => { const el = $(sel, root); if (el) el.innerHTML = ic; });

const TOOL_ICONS = {
  recite: '<svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="7" rx="1.6"/><rect x="17" y="13" width="4" height="7" rx="1.6"/><path d="M10 11v4M12 9v8M14 11v4"/></svg>',
  tasbih: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.6"/></svg>',
  quran: '<svg viewBox="0 0 24 24"><path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v13"/></svg>',
  adhkar: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="3.4"/><path d="M9 2.5v1.6M9 13.9v1.6M2.5 9h1.6M13.9 9h1.6M4.4 4.4l1.1 1.1M12.5 12.5l1.1 1.1M13.6 4.4l-1.1 1.1M5.5 12.5l-1.1 1.1"/><path d="M20 14.5A5.5 5.5 0 1 1 13.5 8a4.3 4.3 0 0 0 6.5 6.5z"/></svg>',
  duas: '<svg viewBox="0 0 24 24"><path d="M3 11c0 5 4 9 9 9s9-4 9-9"/><path d="M7 11c0-3 2-5 5-5s5 2 5 5"/><path d="M12 2.5v2.6"/></svg>',
  quiz: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 1 1 3.4 2.3c-.6.3-.9.7-.9 1.4"/><path d="M12 16.6v.3"/></svg>'
};

/** Everything the hero scene needs, in milliseconds. */
function sceneInput(now) {
  const T = calc(now), Tp = calc(addDays(now, -1)), Tn = calc(addDays(now, 1));
  return {
    now: +now, fajr: +T.fajr, sunrise: +T.sunrise, dhuhr: +T.dhuhr, asr: +T.asr, maghrib: +T.maghrib, isha: +T.isha,
    prevMaghrib: +Tp.maghrib, prevIsha: +Tp.isha, nextFajr: +Tn.fajr
  };
}

/** Tints the whole app by the current prayer period. */
function applyPhase() {
  try {
    const st = HaramScene.skyState(sceneInput(nowD()));
    if (document.documentElement.dataset.phase !== st.phase) document.documentElement.dataset.phase = st.phase;
    applyTheme();
  } catch { /* scene is decorative */ }
}

function rowsHTML(now, T, nx) {
  const list = PRAYERS.map(p => ({ ...p, at: T[p.k] }));
  if (!nx.today) list[0] = { ...list[0], at: nx.at, tomorrow: true };
  let cur = -1;
  list.forEach((p, i) => { if (!p.tomorrow && p.at <= now) cur = i; });
  const nextIdx = list.findIndex(p => p.at > now);
  let prevT;
  if (nextIdx > 0) prevT = list[nextIdx - 1].at;
  else prevT = list[0].tomorrow ? T.isha : calc(addDays(now, -1)).isha;

  return list.map((p, i) => {
    let cls = 'future', sub = `بعد ${durText(p.at - now)}`;
    if (i === nextIdx) { cls = 'next'; sub = `بعد ${durText(p.at - now)}${p.tomorrow ? ' (غدًا)' : ''}`; }
    else if (p.at <= now && !p.tomorrow) {
      if (i === cur) { cls = 'cur'; sub = `الآن، منذ ${durText(now - p.at)}`; }
      else { cls = 'past'; sub = `مضى منذ ${durText(now - p.at)}`; }
    }
    const pct = i === nextIdx ? clamp01((now - prevT) / (p.at - prevT)) * 100 : 0;
    const bell = p.adhan
      ? `<button class="bell" data-k="${p.k}" aria-pressed="${!!S.adhan[p.k]}" aria-label="تنبيه الأذان – ${p.n}">${BELL}</button>`
      : '<span class="bell empty"></span>';
    return `<li class="p-row ${cls}" data-k="${p.k}">
      <span class="p-ic">${ICONS[p.k]}</span>
      <div><div class="p-name">${p.n}</div><div class="p-sub">${sub}</div></div>
      <div class="p-time">${fmtTimeHtml(p.at)}</div>
      ${bell}
      ${i === nextIdx ? `<i class="p-bar" style="--p:${pct.toFixed(1)}%"></i>` : ''}
    </li>`;
  }).join('');
}
const clamp01 = v => Math.max(0, Math.min(1, v));

function dateStripHTML(now) {
  const first = hijriMonthStart(0), days = [];
  let d = first;
  do { days.push(d); d = addDays(d, 1); } while (hparts(d).d !== 1);
  const wd = dtf('ar-SY-u-nu-arab', { weekday: 'short' });
  const today = noon(now);
  const month = dtf('ar-SA-u-ca-islamic-umalqura', { month: 'long', year: 'numeric' }).format(days[Math.floor(days.length / 2)]);
  const g1 = dtf('ar-SY-u-nu-arab', { month: 'long' }).format(days[0]);
  const g2 = dtf('ar-SY-u-nu-arab', { month: 'long', year: 'numeric' }).format(days[days.length - 1]);
  const items = days.map(day => {
    const h = hparts(day), o = occOf(h);
    const cls = ['ds-day'];
    if (sameDay(day, today)) cls.push('today');
    if (o) cls.push('occ');
    if (day.getDay() === 5) cls.push('fri');
    return `<a class="${cls.join(' ')}" href="#/calendar"><span class="wd">${wd.format(day)}</span><b>${AR(h.d)}</b><small>${day.getDate()}</small></a>`;
  }).join('');
  return `<div class="card ds-card">
    <div class="ds-head"><div><strong>${month}</strong><span>${g1} – ${g2}</span></div><a href="#/calendar">التقويم ‹</a></div>
    <div class="cal-strip" id="cal-strip">${items}</div></div>`;
}

function occStrip() {
  const x = upcomingOccasions(1)[0];
  if (!x || x.days > 45) return '';
  return `<a class="occ-strip ${x.days === 0 ? 'now' : ''}" href="#/calendar"><span>${x.name}</span><span class="when">${whenLabel(x.days)}</span></a>`;
}

async function viewToday(root) {
  const now0 = nowD();
  const T0 = calc(now0);
  const hdate = now0 >= T0.maghrib ? addDays(now0, 1) : now0;
  const hijri = dtf('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(hdate);
  const greg = dtf('ar-SY-u-nu-arab', { weekday: 'long', day: 'numeric', month: 'long', ...tzOpt() }).format(now0);
  const last = store.get('last', null);
  root.classList.add('home');

  root.innerHTML = `
  <section class="hero" id="hero">
    <div class="scene" id="scene"></div>
    <div class="hero-photo" id="hero-photo"><i class="hero-blur" aria-hidden="true"></i><i class="hero-sharp" aria-hidden="true"></i></div>
    <div class="hero-photo" id="hero-photo2"><i class="hero-blur" aria-hidden="true"></i><i class="hero-sharp" aria-hidden="true"></i></div>
    <div class="hero-meta" id="hero-meta" hidden><div class="hero-cap"><span id="hero-cap-name"></span><span aria-hidden="true">·</span><span id="hero-cap-phase"></span></div></div>
    <div class="hero-info">
      <div class="hero-date"><b>${hijri}</b> · ${greg}</div>
      <div class="hero-lbl" id="nx-lbl"></div>
      <div class="hero-name" id="nx-name"></div>
      <div class="hero-clock" id="nx-clock"></div>
      <div class="hero-at" id="nx-at"></div>
    </div>
  </section>
  <div class="stack home-body">
    ${loc.fallback ? `<div class="notice"><span>الأوقات حسب ${esc(loc.n)}. حدّد موقعك لأوقات أدق.</span>
      <button class="btn small primary" id="geo" type="button">استخدم موقعي</button></div>` : ''}
    <section>
      <div class="sec-h"><h2>مواقيت الصلاة</h2><span class="muted" id="cur-phase"></span></div>
      <ul class="p-list" id="p-list" style="list-style:none;margin:0;padding:0"></ul>
    </section>
    ${dateStripHTML(now0)}
    ${occStrip()}
    <section>
      <div class="sec-h"><h2>أدوات</h2></div>
      <div class="tools">
        <a class="tool" href="#/adhkar"><span class="mi">${TOOL_ICONS.adhkar}</span>الأذكار</a>
        <a class="tool" href="#/duas"><span class="mi">${TOOL_ICONS.duas}</span>الأدعية</a>
        <a class="tool" href="#/recitations"><span class="mi">${TOOL_ICONS.recite}</span>التلاوات</a>
        <a class="tool" href="#/tasbih"><span class="mi">${TOOL_ICONS.tasbih}</span>التسبيح</a>
        <a class="tool" href="${last ? `#/surah/${last.s}/${last.a}` : '#/quran'}"><span class="mi">${TOOL_ICONS.quran}</span>${last ? 'تابع القراءة' : 'ابدأ القراءة'}</a>
        <a class="tool" href="#/quiz"><span class="mi">${TOOL_ICONS.quiz}</span>الاختبارات</a>
      </div>
    </section>
  </div>`;

  const geo = $('#geo');
  if (geo) geo.onclick = () => useMyLocation(() => route());

  $('#p-list').addEventListener('click', async e => {
    const b = e.target.closest('.bell[data-k]');
    if (!b) return;
    const k = b.dataset.k;
    S.adhan[k] = !S.adhan[k];
    b.setAttribute('aria-pressed', S.adhan[k]);
    saveS(); scheduleAdhan();
    if (S.adhan[k]) { await askNotifications(); toast('سيعمل الأذان في وقته عندما يكون التطبيق مفتوحًا'); }
  });

  const heroEl = $('#hero');
  const stopHero = S.heroMode === 'photo' ? startHeroRotation(heroEl) : null;

  const strip = $('#cal-strip');
  requestAnimationFrame(() => {
    const t = $('.ds-day.today', strip);
    if (t) { const y = window.scrollY; t.scrollIntoView({ inline: 'center', block: 'nearest' }); window.scrollTo(0, y); }
  });

  const startKey = dayKey(now0);
  let lastMinute = -1, cachedT = null, cachedNx = null;
  function paint(now) {
    /* prayer times are computed once a minute; the 1s tick reuses them */
    cachedT = calc(now); cachedNx = nextPrayer(now, cachedT);
    const T = cachedT, nx = cachedNx;
    if (!$('#hero').classList.contains('has-photo')) {
      /* the drawn scene only changes visibly when the sky phase changes */
      const st = HaramScene.skyState(sceneInput(now));
      const sceneEl = $('#scene');
      if (sceneEl.dataset.phase !== st.phase) { sceneEl.innerHTML = HaramScene.render(st); sceneEl.dataset.phase = st.phase; }
    }
    $('#p-list').innerHTML = rowsHTML(now, T, nx);
    const curP = [...PRAYERS].reverse().find(p => T[p.k] <= now);
    $('#cur-phase').textContent = !curP ? 'قبل الفجر' : curP.k === 'sunrise' ? 'بعد الشروق' : 'وقت ' + curP.n;
    applyPhase();
    if (updateHeroCap) updateHeroCap();
  }
  function tick() {
    const now = nowD();
    if (dayKey(now) !== startKey) { route(); return; }
    const minute = Math.floor(+now / 60000);
    if (minute !== lastMinute || !cachedNx) { lastMinute = minute; paint(now); }
    const nx = cachedNx;
    const s = Math.max(0, Math.floor((nx.at - now) / 1000));
    $('#nx-lbl').textContent = nx.k === 'sunrise' ? 'متبقي على الشروق' : `متبقي على صلاة ${nx.n}`;
    $('#nx-name').textContent = nx.n + (nx.today ? '' : ' (غدًا)');
    $('#nx-clock').textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`;
    $('#nx-at').innerHTML = 'الساعة ' + fmtTimeHtml(nx.at);
  }
  tick();
  const iv = setInterval(tick, 1000);
  return () => { clearInterval(iv); if (stopHero) stopHero(); root.classList.remove('home'); };
}

function useMyLocation(done) {
  toast('جارٍ تحديد الموقع…');
  /* Inside the Android app, GPS comes from the device through the native
     bridge (the WebView has no location permission of its own, so
     navigator.geolocation cannot work there). In a normal browser this
     block is skipped and the browser path below runs exactly as before. */
  if (typeof window.AnaMuslim?.requestLocation === 'function') {
    let settled = false;
    const cleanup = () => { clearTimeout(to); delete window.__anaLocation; delete window.__anaLocationError; };
    /* Safety net: if the bridge never answers, fall through to the
       browser geolocation path instead of hanging. (30s: the native
       fetch waits up to 25s for a fix.) */
    const to = setTimeout(() => {
      if (settled) return; settled = true; cleanup();
      browserGeolocation(done);
    }, 30000);
    window.__anaLocation = (lat, lng) => {
      if (settled) return; settled = true; cleanup();
      applyGpsFix(lat, lng, done);
    };
    window.__anaLocationError = reason => {
      if (settled) return; settled = true; cleanup();
      browserGeolocation(done, reason);
    };
    try { window.AnaMuslim.requestLocation(); }
    catch { if (!settled) { settled = true; cleanup(); browserGeolocation(done); } }
    return;
  }
  browserGeolocation(done);
}

/* Shared success path for the native bridge and browser geolocation:
   apply the coordinates at once so prayer times update immediately,
   then resolve the place name (area + city + governorate) in the
   background — a slow or failed lookup must never block the times. */
function applyGpsFix(lat, lng, done) {
  setLoc({ n: 'موقعي الحالي', lat, lng, tz: null });
  toast('تم تحديث الموقع');
  done && done();
  applyResolvedPlaceName(lat, lng);
}

function browserGeolocation(done, bridgeReason) {
  if (!navigator.geolocation) { toast('المتصفح لا يدعم تحديد الموقع'); return; }
  navigator.geolocation.getCurrentPosition(
    pos => applyGpsFix(pos.coords.latitude, pos.coords.longitude, done),
    () => toast(bridgeReason === 'disabled'
      ? 'GPS غير مفعّل. فعّله من إعدادات الهاتف، أو اختر مدينتك يدويًا من الإعدادات.'
      : 'تعذّر تحديد الموقع. اختر مدينتك يدويًا من الإعدادات.'),
    { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
  );
}

/* ---------- reverse-geocode (Nominatim) ---------- */
/* Turn coordinates into «الحي، المدينة، المحافظة» from the most specific
   address parts available. Real Nominatim shapes (ar, Syria):
   - city centre: neighbourhood «حي بستان غنوم»، city «إدلب»، state «محافظة إدلب»
     → «حي بستان غنوم، إدلب» (the governorate adds nothing when it is the city)
   - rural: hamlet «طورلاها»، district «منطقة حارم»، state «محافظة إدلب»
     → «طورلاها، منطقة حارم، محافظة إدلب»
   - Damascus: city can be a municipality («بلدية المهاجرين») — skipped, the
     city is derived from the district («منطقة دمشق» → «دمشق»). */
function formatPlaceName(a) {
  if (!a) return '';
  const area = a.suburb || a.neighbourhood || a.hamlet || a.village || a.quarter || a.residential || null;
  let city = a.city || a.town || a.municipality || null;
  if (city && /^بلدية\s/.test(city)) city = null; /* municipality, not the city */
  const district = a.district || a.state_district || a.subdistrict || a.county || null;
  const gov = a.state || null;
  const govCore = gov ? gov.replace(/^محافظة\s+/, '') : null;
  let districtPart = null;
  if (!city && district) {
    const dc = district.replace(/^(منطقة|ناحية)\s+/, '');
    if (govCore && dc === govCore) city = dc; /* the district IS the city */
    else districtPart = district;
  }
  const parts = [];
  if (area) parts.push(area);
  if (city) parts.push(city);
  else if (districtPart) parts.push(districtPart);
  if (gov && govCore !== city && (!districtPart || govCore !== districtPart.replace(/^(منطقة|ناحية)\s+/, ''))) parts.push(gov);
  return parts.join('، ');
}
async function reverseGeocode(lat, lng) {
  const ctl = new AbortController();
  const to = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=14&accept-language=ar`, { headers: { Accept: 'application/json' }, signal: ctl.signal });
    if (!r.ok) return null;
    const d = await r.json();
    const name = formatPlaceName(d.address);
    if (!name) return null;
    const a = d.address;
    return { name, area: a.suburb || a.neighbourhood || a.hamlet || a.village || a.quarter || a.residential || null, city: a.city || a.town || a.municipality || null, district: a.district || a.state_district || a.subdistrict || a.county || null, gov: a.state || null };
  } catch { return null; /* offline / no network: keep the generic name */ }
  finally { clearTimeout(to); }
}
/* Resolve the name for already-known coordinates and save it with the
   location (area/city/governorate persist, so no re-lookup on reload).
   Only called after a fresh GPS fix, or once at boot for a saved GPS
   location that still has the generic name — never prompts for location. */
async function applyResolvedPlaceName(lat, lng) {
  const p = await reverseGeocode(lat, lng);
  if (!p) return;
  if (!loc || loc.lat !== lat || loc.lng !== lng) return; /* user moved on */
  setLoc({ ...loc, n: p.name, area: p.area, city: p.city, district: p.district, gov: p.gov });
  const cl = $('#cur-loc'); if (cl) cl.textContent = loc.n + (loc.fallback ? ' (افتراضي)' : '');
}

/* =====================================================================
   Quran data + player
   ===================================================================== */
let QURAN = null;
let AYAH_INDEX = null;
let PAGES = null, CUM = null;
async function loadQuran() {
  if (QURAN) return QURAN;
  const [q, pg] = await Promise.all([
    fetch('data/quran.json').then(r => r.json()),
    fetch('data/pages.json').then(r => r.json())
  ]);
  QURAN = q; PAGES = pg;
  CUM = [0];
  q.forEach(x => CUM.push(CUM[CUM.length - 1] + x.v.length));
  return QURAN;
}
/* global ayah id (1..6236) <-> surah:ayah, and mushaf page of an ayah */
const ayahId = (s, a) => CUM[s - 1] + a;
function ayahAt(id) {
  let lo = 1, hi = 114;
  while (lo < hi) { const mid = (lo + hi) >> 1; if (CUM[mid] >= id) hi = mid; else lo = mid + 1; }
  return [lo, id - CUM[lo - 1]];
}
function pageOf(s, a) {
  const id = ayahId(s, a);
  let lo = 0, hi = 603;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (PAGES.p[mid] <= id) lo = mid; else hi = mid - 1; }
  return lo + 1;
}
function juzOfId(id) { let j = 1; for (let i = 0; i < 30; i++) if (PAGES.j[i] <= id) j = i + 1; return j; }
const surahName = s => 'سورة ' + s.n;

const audio = new Audio();
audio.preload = 'auto';
const P = { s: 0, a: 0, playing: false, bismPending: false, autoStart: null };
const ayahUrl = (s, a) => `https://everyayah.com/data/${S.reciter}/${pad(s, 3)}${pad(a, 3)}.mp3`;
const bmKey = (s, a) => `${s}:${a}`;
/* Ayah bookmarks, stored as [{s, a, t}] under ams:bookmarks. Older versions
   stored plain "s:a" strings; they are migrated to objects on read (t = 0). */
function getBookmarks() {
  const raw = store.get('bookmarks', []);
  if (!Array.isArray(raw)) return [];
  let migrated = false;
  const list = raw.map(x => {
    if (typeof x === 'string') { const [s, a] = x.split(':').map(Number); migrated = true; return { s, a, t: 0 }; }
    return x && Number.isFinite(x.s) && Number.isFinite(x.a) ? { s: x.s, a: x.a, t: x.t || 0 } : null;
  }).filter(Boolean);
  if (migrated) store.set('bookmarks', list);
  return list;
}
const setBookmarks = list => store.set('bookmarks', list);
const bmSet = () => new Set(getBookmarks().map(b => bmKey(b.s, b.a)));
const isBm = (s, a) => bmSet().has(bmKey(s, a));
/* Favorite surahs (separate from ayah bookmarks). Stored as an array of surah numbers under ams:favSurahs. */
const isFavSurah = id => (store.get('favSurahs', [])).includes(id);
function toggleFavSurah(id) {
  const list = store.get('favSurahs', []);
  const i = list.indexOf(id);
  if (i >= 0) list.splice(i, 1); else list.push(id);
  store.set('favSurahs', list);
  return i < 0;
}

let READER = null;      // set by the page view while it is open
function showPlayer() {
  stopSurahPlayer(true);
  $('#player').hidden = false;
  document.body.classList.add('has-player');
  const s = QURAN[P.s - 1];
  $('#pl-badge').textContent = AR(P.s);
  $('#pl-title').textContent = surahName(s);
  $('#pl-sub').textContent = `الآية ${AR(P.a)} من ${AR(s.v.length)}`;
  $('#pl-bm').innerHTML = isBm(P.s, P.a) ? IC.bmOn : IC.bm;
  $('#pl-play').innerHTML = P.playing ? IC.pause : IC.play;
  $('#pl-play').setAttribute('aria-label', P.playing ? 'إيقاف مؤقت' : 'تشغيل');
  window.dispatchEvent(new Event('playerchange'));
}
function hidePlayer() {
  audio.pause(); P.playing = false;
  $('#player').hidden = true;
  document.body.classList.remove('has-player');
  $$('.ay.sel, .ay.playing').forEach(e => e.classList.remove('sel', 'playing'));
  window.dispatchEvent(new Event('playerchange'));
}
function highlight(scroll) {
  $$('.ay.sel, .ay.playing').forEach(e => e.classList.remove('sel', 'playing'));
  if (!READER) return;
  const reset = scroll ? READER.ensureVisible(P.s, P.a) : false;
  const el = $(`.sheet .ay[data-s="${P.s}"][data-a="${P.a}"]`);
  if (!el) return;
  el.classList.add(P.playing ? 'playing' : 'sel');
  if (scroll) {
    const r = el.getBoundingClientRect();
    if (reset || r.top < 150 || r.bottom > innerHeight - 200) {
      // long jumps (and the first positioning) are instant: a smooth scroll gets cancelled when pages are added meanwhile
      const far = Math.abs(r.top - innerHeight / 2) > innerHeight * 1.2;
      el.scrollIntoView({ block: 'center', behavior: reset || far || READER.instant || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }
}
function setMediaSession() {
  if (!('mediaSession' in navigator)) return;
  const s = QURAN[P.s - 1];
  navigator.mediaSession.metadata = new MediaMetadata({
    title: `${surahName(s)} – الآية ${AR(P.a)}`, artist: RECITERS[S.reciter] || '', album: 'القرآن الكريم'
  });
  navigator.mediaSession.setActionHandler('play', () => audio.play());
  navigator.mediaSession.setActionHandler('pause', () => audio.pause());
  navigator.mediaSession.setActionHandler('nexttrack', () => step(1, P.playing));
  navigator.mediaSession.setActionHandler('previoustrack', () => step(-1, P.playing));
}
function selectAyah(s, a, opts = {}) {
  P.s = s; P.a = a;
  showPlayer();
  store.set('last', { s, a });
  if (opts.play) playCurrent(); else highlight(opts.scroll);
}
function playCurrent() {
  audio.pause();
  P.bismPending = P.a === 1 && P.s !== 1 && P.s !== 9 && S.bism;
  audio.src = P.bismPending ? ayahUrl(1, 1) : ayahUrl(P.s, P.a);
  audio.play().catch(() => toast('تعذّر تشغيل الصوت. تحقق من اتصال الإنترنت.'));
  setMediaSession();
  showPlayer();
  highlight(true);
}
function step(dir, autoPlay) {
  const s = QURAN[P.s - 1];
  const a = P.a + dir;
  if (a < 1) return;
  if (a > s.v.length) {
    if (autoPlay && S.continueSurah && P.s < 114) {
      selectAyah(P.s + 1, 1, { play: true, scroll: true });
    } else if (autoPlay) {
      P.playing = false; showPlayer(); highlight(); toast('انتهت السورة');
    }
    return;
  }
  selectAyah(P.s, a, { play: autoPlay, scroll: true });
}
audio.addEventListener('play', () => { P.playing = true; showPlayer(); highlight(); });
audio.addEventListener('pause', () => { P.playing = false; if (!$('#player').hidden) showPlayer(); highlight(); });
audio.addEventListener('ended', () => {
  if (P.bismPending) { P.bismPending = false; audio.src = ayahUrl(P.s, P.a); audio.play(); return; }
  step(1, true);
});
audio.addEventListener('error', () => { if (audio.src) toast('تعذّر تحميل الصوت. تحقق من اتصال الإنترنت.'); });

$('#pl-play').onclick = () => {
  if (P.playing) { audio.pause(); return; }
  if (audio.src && audio.currentTime > 0 && !audio.ended) audio.play(); else playCurrent();
};
$('#pl-next').onclick = () => step(1, P.playing);
$('#pl-prev').onclick = () => step(-1, P.playing);
$('#pl-close').onclick = hidePlayer;
function jumpSurah(delta) {
  const n = P.s + delta;
  if (n < 1 || n > 114) return;
  selectAyah(n, 1, { play: P.playing, scroll: true });
}
$('#pl-prevs').onclick = () => jumpSurah(-1);
$('#pl-nexts').onclick = () => jumpSurah(1);
$('#pl-bm').onclick = () => {
  const list = getBookmarks();
  const k = bmKey(P.s, P.a);
  const i = list.findIndex(b => bmKey(b.s, b.a) === k);
  if (i >= 0) { list.splice(i, 1); toast('أُزيلت العلامة'); } else { list.push({ s: P.s, a: P.a, t: Date.now() }); toast('تم حفظ العلامة'); }
  setBookmarks(list);
  $('#pl-bm').innerHTML = i >= 0 ? IC.bm : IC.bmOn;
  const el = $(`.sheet .ay[data-s="${P.s}"][data-a="${P.a}"]`);
  if (el) el.classList.toggle('bm', i < 0);
};
$('#pl-info').onclick = () => { if (P.s) openWordSheet(P.s, P.a, 0); };
$('#pl-copy').onclick = async () => {
  const s = QURAN[P.s - 1];
  const txt = `${s.v[P.a - 1]} ﴿${AR(P.a)}﴾\n[${surahName(s)} – الآية ${AR(P.a)}]`;
  try { await navigator.clipboard.writeText(txt); toast('تم نسخ الآية'); } catch { toast('تعذّر النسخ'); }
};

/* ---------- View: Quran index + search ---------- */
async function viewQuran(root) {
  const q = await loadQuran();
  const last = store.get('last', null);

  let seg = store.get('qseg', 'surah');
  root.innerHTML = `<div class="q-bar">
      <h1>القرآن الكريم</h1>
      <div class="seg" role="tablist" aria-label="تقسيم المصحف">
        <button role="tab" id="seg-surah" type="button">السور</button>
        <button role="tab" id="seg-juz" type="button">الأجزاء</button>
        <button role="tab" id="seg-fav" type="button">المفضلة</button>
      </div>
    </div>
    <div class="stack">
    <div class="search-bar" id="sbar"><input id="q" type="search" placeholder="ابحث باسم السورة أو رقمها أو بنص آية" aria-label="بحث" autocomplete="off"></div>
    <div id="res"></div></div>`;

  const res = $('#res');
  const surahItem = s => `<li><a href="#/surah/${s.id}">
      <div class="s-num"><span>${AR(s.id)}</span></div>
      <div class="s-grow"><div class="s-name">${esc(s.n)}</div><div class="s-meta">${esc(s.t)}</div></div>
      <div class="s-meta">${s.ty === 1 ? 'مكية' : 'مدنية'}، ${AR(s.v.length)} آية</div></a><button class="fav-btn${isFavSurah(s.id) ? ' on' : ''}" type="button" data-fav="${s.id}" aria-label="تفضيل سورة ${esc(s.n)}" aria-pressed="${isFavSurah(s.id)}">${isFavSurah(s.id) ? '★' : '☆'}</button></li>`;

  /* Bookmarks («العلامات») are shown on ALL three segs, not just the default
     one: they used to render only inside renderDefault, so a user whose last
     seg was الأجزاء or المفضلة never saw them at all. */
  function bookmarksHtml() {
    const bms = getBookmarks();
    if (!bms.length) return '';
    return '<h2 class="sec">العلامات</h2>' + bms.slice().reverse().map(b => {
      return `<div class="bm-row"><a class="ayah-hit" href="#/surah/${b.s}/${b.a}"><div class="q">${esc(q[b.s - 1].v[b.a - 1])}</div><div class="r">${esc(surahName(q[b.s - 1]))}، الآية ${AR(b.a)}</div></a><button class="bm-del" data-bm="${bmKey(b.s, b.a)}" type="button" aria-label="حذف العلامة">✕</button></div>`;
    }).join('');
  }

  function renderDefault() {
    let html = '';
    if (last) {
      const s = q[last.s - 1];
      html += `<a class="resume" href="#/surah/${last.s}/${last.a}"><div class="small">تابع القراءة</div>
        <div class="big">${surahName(s)}، الآية ${AR(last.a)}</div></a>`;
    }
    const bmh = bookmarksHtml();
    if (bmh) { html += bmh + '<h2 class="sec">السور</h2>'; }
    html += `<ul class="surah-list">${q.map(surahItem).join('')}</ul>`;
    res.innerHTML = html;
  }

  function buildIndex() {
    if (AYAH_INDEX) return;
    AYAH_INDEX = [];
    q.forEach(s => s.v.forEach((t, i) => AYAH_INDEX.push({ s: s.id, a: i + 1, n: norm(t).replace(/ا/g, '') })));
  }

  function renderFav() {
    const favs = store.get('favSurahs', []).map(id => q[id - 1]).filter(Boolean);
    const term = $('#q').value;
    const list = term ? favs.filter(s => norm(s.n).includes(norm(term)) || String(s.id) === norm(term)) : favs;
    res.innerHTML = bookmarksHtml() + (list.length
      ? `<ul class="surah-list">${list.map(surahItem).join('')}</ul>`
      : '<p class="muted">لا سور مفضلة بعد — اضغط ☆ بجانب أي سورة لإضافتها هنا.</p>');
  }

  function search(term) {
    const t = norm(term).toLowerCase().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    if (seg === 'fav') { renderFav(); return; }
    if (!t) { renderDefault(); return; }
    const asNum = /^\d+$/.test(t) ? +t : 0;
    const hits = q.filter(s => String(s.id) === t || (asNum && asNum === s.id) || norm(s.n).includes(t) || s.t.toLowerCase().includes(t));
    let html = hits.length ? `<ul class="surah-list">${hits.map(surahItem).join('')}</ul>` : '';
    const tt = t.replace(/ا/g, '');
    if (tt.length >= 3 && /[\u0600-\u06FF]/.test(tt)) {
      buildIndex();
      const found = [];
      for (const x of AYAH_INDEX) { if (x.n.includes(tt)) { found.push(x); if (found.length >= 30) break; } }
      if (found.length) {
        html += '<h2 class="sec">آيات</h2>' + found.map(x =>
          `<a class="ayah-hit" href="#/surah/${x.s}/${x.a}"><div class="q">${esc(q[x.s - 1].v[x.a - 1])}</div><div class="r">${esc(surahName(q[x.s - 1]))}، الآية ${AR(x.a)}</div></a>`).join('');
      }
    }
    res.innerHTML = html || '<p class="muted">لا نتائج. جرّب كلمة أخرى.</p>';
  }

  function renderJuz() {
    res.innerHTML = bookmarksHtml() + `<ul class="surah-list juz-list">${PAGES.j.map((id, i) => {
      const [sn, an] = ayahAt(id);
      const sr = q[sn - 1];
      const pg = pageOf(sn, an);
      const words = sr.v[an - 1].replace(/[\u06DE\u06E9]/g, '').trim().split(' ').slice(0, 5).join(' ');
      return `<li><a href="#/page/${pg}">
        <div class="s-num"><span>${AR(i + 1)}</span></div>
        <div class="s-grow"><div class="s-name">الجزء ${AR(i + 1)}</div>
          <div class="j-snip">${esc(words)} …</div>
          <div class="s-meta">من ${esc(surahName(sr))}، الآية ${AR(an)}</div></div>
        <div class="s-meta">صفحة ${AR(pg)}</div></a></li>`;
    }).join('')}</ul>`;
  }
  function paintSeg() {
    $('#seg-surah').setAttribute('aria-selected', seg === 'surah');
    $('#seg-juz').setAttribute('aria-selected', seg === 'juz');
    $('#seg-fav').setAttribute('aria-selected', seg === 'fav');
    $('#sbar').hidden = seg === 'juz';
    if (seg === 'juz') renderJuz(); else if (seg === 'fav') renderFav(); else search($('#q').value);
  }
  $('#seg-surah').onclick = () => { seg = 'surah'; store.set('qseg', seg); paintSeg(); };
  $('#seg-juz').onclick = () => { seg = 'juz'; store.set('qseg', seg); paintSeg(); window.scrollTo(0, 0); };
  $('#seg-fav').onclick = () => { seg = 'fav'; store.set('qseg', seg); paintSeg(); window.scrollTo(0, 0); };
  res.addEventListener('click', e => {
    const del = e.target.closest('.bm-del');
    if (del) {
      e.preventDefault(); e.stopPropagation();
      setBookmarks(getBookmarks().filter(b => bmKey(b.s, b.a) !== del.dataset.bm));
      toast('أُزيلت العلامة');
      paintSeg();
      return;
    }
    const btn = e.target.closest('.fav-btn');
    if (!btn) return;
    e.preventDefault(); e.stopPropagation();
    const on = toggleFavSurah(+btn.dataset.fav);
    toast(on ? 'أُضيفت إلى المفضلة' : 'أُزيلت من المفضلة');
    paintSeg();
  });

  let tm;
  $('#q').addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(() => search(e.target.value), 150); });
  paintSeg();
}

/* ---------- View: Surah reader ---------- */
async function viewSurah(root, n, focusAyah) {
  const q = await loadQuran();
  if (!q[n - 1]) { location.hash = '#/quran'; return; }
  const a = focusAyah && focusAyah <= q[n - 1].v.length ? focusAyah : 0;
  return viewPage(root, pageOf(n, a || 1), a ? { s: n, a } : { sura: n });
}

/* ---------- View: mushaf pages (604 pages, continuous vertical scroll) ---------- */
const BISM = 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ';
async function viewPage(root, p, focus) {
  const q = await loadQuran();
  root.classList.add('reader');
  root.innerHTML = `
    <div class="reader-bar">
      <div class="reader-top">
        <a href="#/quran">‹ المصحف</a>
        <div class="rt-mid">
          <button id="rt-prev" class="rt-nav" type="button" aria-label="السورة السابقة"></button>
          <div class="rt-title"><strong id="rt-sura"></strong><span id="rt-juz" class="muted"></span></div>
          <button id="rt-next" class="rt-nav" type="button" aria-label="السورة التالية"></button>
        </div>
        <div class="row"><button id="rt-fav" type="button" aria-label="تفضيل السورة">☆</button><button id="fs-" aria-label="تصغير الخط">أ-</button><button id="fs+" aria-label="تكبير الخط">أ+</button></div>
      </div>
      <input id="pg-range" type="range" min="1" max="604" step="1" dir="rtl" aria-label="الانتقال إلى صفحة">
    </div>
    <div id="sent-top"></div>
    <div id="pages"></div>
    <div id="sent-bot"></div>`;

  setIcons({ '#rt-prev': IC.prevSurah, '#rt-next': IC.nextSurah });
  const list = $('#pages'), sentTop = $('#sent-top'), sentBot = $('#sent-bot'), range = $('#pg-range'), bar = $('.reader-bar');
  let first = 0, last = 0, cur = 0, ticking = false, moved = false;
  const barH = () => bar.offsetHeight;

  function pageHTML(pn) {
    const a0 = PAGES.p[pn - 1], a1 = pn < 604 ? PAGES.p[pn] - 1 : 6236;
    const bms = bmSet();
    const chunks = [];
    let flow = '';
    for (let id = a0; id <= a1; id++) {
      const [sn, an] = ayahAt(id);
      const sr = q[sn - 1];
      if (an === 1) {
        if (flow) { chunks.push(`<p class="flow">${flow}</p>`); flow = ''; }
        chunks.push(`<div class="sura-banner" data-sura="${sn}">${esc(surahName(sr))}</div>`);
        if (sn !== 1 && sn !== 9) chunks.push(`<div class="bism">${BISM}</div>`);
      }
      const words = sr.v[an - 1].split(' ').map((w, i) => `<span class="w" data-w="${i}">${esc(w)}</span>`).join(' ');
      flow += `<span class="ay${bms.has(bmKey(sn, an)) ? ' bm' : ''}" data-s="${sn}" data-a="${an}">${words} <span class="mk">﴿${AR(an)}﴾</span></span> `;
    }
    if (flow) chunks.push(`<p class="flow">${flow}</p>`);
    const [fs] = ayahAt(a0);
    return `<article class="sheet" data-p="${pn}">
      <header class="sheet-head"><span>${esc(surahName(q[fs - 1]))}</span><span>الجزء ${AR(juzOfId(a0))}</span></header>
      <div class="sheet-body">${chunks.join('')}</div>
      <div class="sheet-no">${AR(pn)}</div></article>`;
  }

  const sheetEl = pn => list.querySelector(`.sheet[data-p="${pn}"]`);
  const scrollToEl = el => window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - barH() - 10, behavior: 'auto' });

  function setWindow(pn) {
    first = Math.max(1, pn - 1); last = Math.min(604, pn + 2);
    let h = '';
    for (let i = first; i <= last; i++) h += pageHTML(i);
    list.innerHTML = h;
  }
  function appendPages(n) {
    const to = Math.min(604, last + n);
    if (to <= last) return false;
    let h = '';
    for (let i = last + 1; i <= to; i++) h += pageHTML(i);
    list.insertAdjacentHTML('beforeend', h);
    last = to;
    return true;
  }
  function prependPages(n) {
    const from = Math.max(1, first - n);
    if (from >= first) return false;
    let h = '';
    for (let i = from; i < first; i++) h += pageHTML(i);
    const before = document.documentElement.scrollHeight;
    list.insertAdjacentHTML('afterbegin', h);
    first = from;
    window.scrollBy(0, document.documentElement.scrollHeight - before);
    return true;
  }

  /* Memory/CPU: pages far from the reader are emptied (their height is kept), and re-created when approached. */
  const HOT = 2, COLD_AT = 5;
  function heat(el) {
    const pn = +el.dataset.p;
    const above = el.getBoundingClientRect().bottom < barH();
    const oldH = el.offsetHeight;
    el.insertAdjacentHTML('afterend', pageHTML(pn));
    const fresh = el.nextElementSibling;
    el.remove();
    if (above) window.scrollBy(0, fresh.offsetHeight - oldH);
    return fresh;
  }
  function tidy() {
    for (const el of [...list.children]) {
      const d = Math.abs(+el.dataset.p - cur), cold = el.classList.contains('cold');
      if (d > COLD_AT && !cold) { el.style.height = el.offsetHeight + 'px'; el.innerHTML = ''; el.classList.add('cold'); }
      else if (d <= HOT && cold) heat(el);
    }
    highlight();
  }

  let commitTimer = 0;
  function setCurrent(pn) {
    cur = pn;
    const a0 = PAGES.p[pn - 1];
    $('#rt-sura').textContent = surahName(q[ayahAt(a0)[0] - 1]);
    $('#rt-juz').textContent = 'الجزء ' + AR(juzOfId(a0)) + '، صفحة ' + AR(pn);
    const favBtn = $('#rt-fav');
    if (favBtn) { const sn0 = ayahAt(a0)[0]; favBtn.textContent = isFavSurah(sn0) ? '★' : '☆'; favBtn.classList.toggle('on', isFavSurah(sn0)); }
    range.value = pn;
    clearTimeout(commitTimer);
    commitTimer = setTimeout(() => {
      const [fs, fa] = ayahAt(PAGES.p[cur - 1]);
      history.replaceState(null, '', '#/page/' + cur);
      store.set('last', { s: fs, a: fa });
    }, 400);
    tidy();
  }
  function updateCurrent() {
    const probe = barH() + 40, kids = list.children;
    let lo = 0, hi = kids.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (kids[mid].getBoundingClientRect().bottom > probe) hi = mid; else lo = mid + 1;
    }
    const pn = +kids[lo].dataset.p;
    if (pn !== cur) setCurrent(pn);
  }
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      let more = false;
      if (last < 604 && sentBot.getBoundingClientRect().top < innerHeight + 2200) more = appendPages(1);
      else if (first > 1 && sentTop.getBoundingClientRect().bottom > -2200) more = prependPages(1);
      updateCurrent();
      if (more) onScroll();
    });
  }
  const jump = pn => { setWindow(pn); cur = 0; const el = sheetEl(pn); if (el) scrollToEl(el); setCurrent(pn); highlight(); };

  READER = {
    instant: true,
    ensureVisible(sn, an) {
      const pn = pageOf(sn, an);
      if (pn >= first && pn <= last) {
        const el = sheetEl(pn);
        if (el && el.classList.contains('cold')) { heat(el); return true; }
        return false;
      }
      setWindow(pn); highlight();
      return true;
    }
  };

  list.addEventListener('click', e => {
    const ay = e.target.closest('.ay');
    if (ay) selectAyah(+ay.dataset.s, +ay.dataset.a);
  });
  /* Long-press (~600ms) on a word opens its explanation sheet; a plain tap
     still selects/plays the ayah as before. */
  let lpTimer = null, lpFired = false, lpStart = null;
  list.addEventListener('pointerdown', e => {
    const w = e.target.closest('.w');
    if (!w) return;
    lpFired = false; lpStart = { x: e.clientX, y: e.clientY };
    const ay = w.closest('.ay');
    lpTimer = setTimeout(() => {
      lpFired = true;
      openWordSheet(+ay.dataset.s, +ay.dataset.a, +w.dataset.w);
    }, 600);
  });
  list.addEventListener('pointermove', e => {
    if (lpTimer && lpStart && Math.hypot(e.clientX - lpStart.x, e.clientY - lpStart.y) > 12) { clearTimeout(lpTimer); lpTimer = null; }
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(ev => list.addEventListener(ev, () => { clearTimeout(lpTimer); lpTimer = null; }));
  list.addEventListener('click', e => { if (lpFired) { lpFired = false; e.stopPropagation(); } }, true);
  const curSurah = () => { const [sn, an] = ayahAt(PAGES.p[cur - 1]); return { sn, an }; };
  $('#rt-prev').onclick = () => { const { sn, an } = curSurah(); const t = an > 1 ? sn : sn - 1; if (t >= 1) location.hash = '#/surah/' + t; };
  $('#rt-fav').onclick = () => { const { sn } = curSurah(); const on = toggleFavSurah(sn); const b = $('#rt-fav'); b.textContent = on ? '★' : '☆'; b.classList.toggle('on', on); toast(on ? 'أُضيفت السورة إلى المفضلة' : 'أُزيلت السورة من المفضلة'); };
  $('#rt-next').onclick = () => { const { sn } = curSurah(); if (sn < 114) location.hash = '#/surah/' + (sn + 1); };
  range.addEventListener('input', () => { $('#rt-juz').textContent = 'صفحة ' + AR(range.value); });
  range.addEventListener('change', () => jump(+range.value));
  const resize = delta => {
    S.fontSize = Math.min(54, Math.max(20, S.fontSize + delta)); saveS(); applyFont();
    const pn = cur, el = sheetEl(pn); if (el) scrollToEl(el);
  };
  $('#fs-').onclick = () => resize(-2);
  $('#fs\\+').onclick = () => resize(2);

  ['touchstart', 'wheel', 'keydown', 'mousedown'].forEach(ev => window.addEventListener(ev, () => { moved = true; }, { passive: true, once: true }));
  window.addEventListener('scroll', onScroll, { passive: true });

  // initial position
  const start = Math.min(604, Math.max(1, p || 1));
  setWindow(start);
  setCurrent(start);
  const firstEl = sheetEl(start);
  if (focus && focus.sura) {
    const b = list.querySelector(`.sura-banner[data-sura="${focus.sura}"]`);
    if (b) scrollToEl(b);
  } else if (!(focus && focus.a) && firstEl && start > 1) scrollToEl(firstEl);
  if (P.autoStart) { const x = P.autoStart; P.autoStart = null; selectAyah(x.s, x.a, { play: true, scroll: true }); }
  else if (focus && focus.a) selectAyah(focus.s, focus.a, { scroll: true });
  document.fonts?.ready.then(() => {
    if (moved) return;
    if (focus && focus.sura) { const b = list.querySelector(`.sura-banner[data-sura="${focus.sura}"]`); if (b) scrollToEl(b); }
    else if (focus && focus.a) highlight(true);
    else if (start > 1 && sheetEl(start)) scrollToEl(sheetEl(start));
  });
  requestAnimationFrame(onScroll);
  setTimeout(() => { if (READER) READER.instant = false; }, 1500);

  return () => {
    READER = null;
    root.classList.remove('reader');
    window.removeEventListener('scroll', onScroll);
  };
}

/* =====================================================================
   Hijri calendar + occasions
   ===================================================================== */
const HIJRI_NUM = dtf('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' });
function hparts(d) {
  const o = {};
  for (const p of HIJRI_NUM.formatToParts(d)) if (p.type === 'day' || p.type === 'month' || p.type === 'year') o[p.type] = +p.value;
  return { d: o.day, m: o.month, y: o.year };
}
const noon = d => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/* m = hijri month, d = hijri day. up: shown in "upcoming"; major: highlighted in the grid */
const OCCASIONS = [
  { m: 1, d: 1, n: 'رأس السنة الهجرية', up: 1, major: 1 },
  { m: 1, d: 9, n: 'تاسوعاء', up: 1 },
  { m: 1, d: 10, n: 'يوم عاشوراء', up: 1 },
  { m: 3, d: 12, n: 'المولد النبوي الشريف', up: 1, major: 1 },
  { m: 7, d: 27, n: 'ليلة الإسراء والمعراج', up: 1 },
  { m: 8, d: 15, n: 'ليلة النصف من شعبان', up: 1 },
  { m: 9, d: 1, n: 'أول رمضان', up: 1, major: 1 },
  { m: 9, d: 27, n: 'ليلة السابع والعشرين من رمضان', up: 1 },
  { m: 10, d: 1, n: 'عيد الفطر', up: 1, major: 1 },
  { m: 12, d: 9, n: 'يوم عرفة', up: 1, major: 1 },
  { m: 12, d: 10, n: 'عيد الأضحى', up: 1, major: 1 },
  { m: 12, d: 11, n: 'أيام التشريق' },
  { m: 12, d: 12, n: 'أيام التشريق' },
  { m: 12, d: 13, n: 'أيام التشريق' }
];
const occOf = h => OCCASIONS.find(o => o.m === h.m && o.d === h.d) || null;
const isWhiteDay = h => h.d >= 13 && h.d <= 15;

let _upcoming = { key: '', list: [] };
function upcomingOccasions(limit = 5) {
  const today = noon(nowD());
  const key = dayKey(today);
  if (_upcoming.key !== key) {
    const list = [];
    for (let i = 0; i <= 400 && list.length < 8; i++) {
      const d = addDays(today, i);
      const o = occOf(hparts(d));
      if (o && o.up) list.push({ date: d, name: o.n, days: i, major: !!o.major });
    }
    _upcoming = { key, list };
  }
  return _upcoming.list.slice(0, limit);
}
const whenLabel = days => days === 0 ? 'اليوم' : days === 1 ? 'غدًا' : days === 2 ? 'بعد يومين' : days <= 10 ? `بعد ${AR(days)} أيام` : `بعد ${AR(days)} يومًا`;

function hijriMonthStart(offset) {
  const today = noon(nowD());
  let first = addDays(today, -(hparts(today).d - 1));
  for (let i = 0; i < offset; i++) {
    let d = addDays(first, 28);
    while (hparts(d).d !== 1) d = addDays(d, 1);
    first = d;
  }
  for (let i = 0; i > offset; i--) {
    const d = addDays(first, -1);
    first = addDays(d, -(hparts(d).d - 1));
  }
  return first;
}

/* ---------- special info: moon, month facts, year progress ---------- */
const SYNODIC = 29.530588853;
function moonInfo(date) {
  const days = (date.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 86400000;
  let age = days % SYNODIC; if (age < 0) age += SYNODIC;
  const frac = (1 - Math.cos(2 * Math.PI * age / SYNODIC)) / 2;
  const name = (age < 1.85 || age >= 27.68) ? 'محاق' : age < 5.54 ? 'هلال متزايد' : age < 9.22 ? 'تربيع أول'
    : age < 12.91 ? 'أحدب متزايد' : age < 16.61 ? 'بدر' : age < 20.3 ? 'أحدب متناقص' : age < 23.99 ? 'تربيع أخير' : 'هلال متناقص';
  return { age, frac, name, p: age / SYNODIC };
}
function moonSVG(p, size = 72) {
  const r = 30, cx = 32, cy = 32, k = Math.cos(2 * Math.PI * p), rx = Math.abs(k) * r;
  const sweepT = p < 0.5 ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0);
  const lit = p < 0.5
    ? `M${cx},${cy - r} A${r},${r} 0 0 1 ${cx},${cy + r} A${rx.toFixed(2)},${r} 0 0 ${sweepT} ${cx},${cy - r} Z`
    : `M${cx},${cy - r} A${r},${r} 0 0 0 ${cx},${cy + r} A${rx.toFixed(2)},${r} 0 0 ${sweepT} ${cx},${cy - r} Z`;
  return `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><circle cx="32" cy="32" r="30" fill="var(--surface-2)" stroke="var(--line)" stroke-width="1.5"/><path d="${lit}" fill="var(--accent)"/></svg>`;
}
const HIJRI_MONTHS_INFO = [
  'أول شهور السنة الهجرية وأحد الأشهر الحُرُم، وفيه يوم عاشوراء (العاشر).',
  'ثاني شهور السنة الهجرية.',
  'شهر مولد النبي ﷺ على المشهور (الثاني عشر منه)، وشهر الهجرة إلى المدينة.',
  'رابع الشهور الهجرية، ويُعرف أيضًا بربيع الثاني.',
  'خامس الشهور الهجرية.',
  'سادس الشهور الهجرية، ويسبق شهر رجب.',
  'من الأشهر الحُرُم، وفيه ذكرى الإسراء والمعراج على المشهور (السابع والعشرون).',
  'يسبق رمضان، وكان النبي ﷺ يُكثر من الصيام فيه.',
  'شهر الصيام وفيه أُنزل القرآن، وفيه ليلة القدر.',
  'فيه عيد الفطر، ويُستحب صيام ست أيام منه.',
  'من الأشهر الحُرُم، ويسبق شهر ذي الحجة.',
  'شهر الحج، ومن الأشهر الحُرُم، وفيه يوم عرفة وعيد الأضحى والعشر الأوائل.'
];
const HARAM_MONTHS = [1, 7, 11, 12];
function hijriMonthLen(date) {
  const start = addDays(date, -(hparts(date).d - 1));
  let d = addDays(start, 28);
  while (hparts(d).d !== 1) d = addDays(d, 1);
  return Math.round((noon(d) - noon(start)) / 86400000);
}
function hijriYearInfo(date) {
  const h = hparts(date);
  let start = addDays(date, -(h.d - 1));
  for (let m = h.m; m > 1; m--) { const prev = addDays(start, -1); start = addDays(prev, -(hparts(prev).d - 1)); }
  let end = start;
  for (let m = 0; m < 12; m++) { let d = addDays(end, 28); while (hparts(d).d !== 1) d = addDays(d, 1); end = d; }
  return { day: Math.round((noon(date) - noon(start)) / 86400000) + 1, total: Math.round((noon(end) - noon(start)) / 86400000) };
}
function gregYearInfo(date) {
  const y = date.getFullYear();
  const day = Math.round((noon(date) - new Date(y, 0, 1, 12)) / 86400000) + 1;
  const total = Math.round((new Date(y + 1, 0, 1, 12) - new Date(y, 0, 1, 12)) / 86400000);
  const t = new Date(Date.UTC(y, date.getMonth(), date.getDate()));
  const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn);
  const week = Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 86400000 + 1) / 7);
  return { day, total, week };
}

function viewCalendar(root) {
  let mode = store.get('calmode', 'hijri');
  let offset = 0, gOffset = 0;
  const today = noon(nowD());
  let selected = today;
  const hMonthYear = dtf('ar-SA-u-ca-islamic-umalqura', { month: 'long', year: 'numeric' });
  const hMonth = dtf('ar-SA-u-ca-islamic-umalqura', { month: 'long' });
  const hFull = dtf('ar-SA-u-ca-islamic-umalqura', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const gFull = dtf('ar-SY-u-nu-arab', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const gDate = dtf('ar-SY-u-nu-arab', { day: 'numeric', month: 'long', year: 'numeric' });
  const gMonthYear = dtf('ar-SY-u-nu-arab', { month: 'long', year: 'numeric' });

  root.innerHTML = `<div class="q-bar">
      <h1>التقويم</h1>
      <div class="seg" role="tablist" aria-label="نوع التقويم">
        <button role="tab" id="seg-h" type="button">التقويم الهجري</button>
        <button role="tab" id="seg-g" type="button">التقويم الميلادي</button>
      </div>
    </div>
    <div class="stack">
      <div class="cal-head">
        <button class="btn small" id="cal-prev" aria-label="الشهر السابق">›</button>
        <div class="cal-title"><strong id="cal-h"></strong><span id="cal-g" class="muted"></span></div>
        <button class="btn small" id="cal-next" aria-label="الشهر التالي">‹</button>
      </div>
      <div class="card cal-card">
        <div class="cal-wd">${['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'].map(w => `<span>${w}</span>`).join('')}</div>
        <div class="cal-grid" id="cal-grid"></div>
        <div class="cal-legend"><span><i class="dot major"></i>مناسبة</span><span><i class="dot white"></i>الأيام البيض</span><span><i class="dot ram"></i>رمضان</span></div>
      </div>
      <button class="btn small" id="cal-today" type="button" hidden>العودة إلى اليوم</button>
      <div class="card stack" id="cal-day"></div>
      <section><div class="sec-h"><h2>معلومات مميّزة</h2><span class="muted" id="info-when"></span></div><div class="stack" id="cal-info"></div></section>
      <section><div class="sec-h"><h2>المناسبات القادمة</h2></div><ul class="occ-list" id="cal-up"></ul></section>
      <p class="muted" style="font-size:13px;margin:0">التاريخ الهجري حسب تقويم أم القرى، وقد يختلف يومًا واحدًا عن إعلان رؤية الهلال في بلدك. طور القمر تقريبي.</p>
    </div>`;

  const cellClasses = (day, h) => {
    const o = occOf(h), cls = ['day'];
    if (sameDay(day, today)) cls.push('today');
    if (sameDay(day, selected)) cls.push('sel');
    if (o && o.major) cls.push('major'); else if (o) cls.push('occ');
    if (h.m === 9) cls.push('ram');
    if (isWhiteDay(h)) cls.push('white');
    if (day.getDay() === 5) cls.push('fri');
    return cls.join(' ');
  };

  function renderGrid() {
    let days, lead;
    if (mode === 'hijri') {
      const first = hijriMonthStart(offset);
      days = [];
      let d = first;
      do { days.push(d); d = addDays(d, 1); } while (hparts(d).d !== 1);
      $('#cal-h').textContent = hMonthYear.format(days[Math.floor(days.length / 2)]);
      const g1 = gMonthYear.format(days[0]), g2 = gMonthYear.format(days[days.length - 1]);
      $('#cal-g').textContent = g1 === g2 ? g1 : `${g1} – ${g2}`;
      lead = (first.getDay() + 1) % 7;
      $('#cal-today').hidden = offset === 0 && sameDay(selected, today);
    } else {
      const first = new Date(today.getFullYear(), today.getMonth() + gOffset, 1, 12);
      const n = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
      days = Array.from({ length: n }, (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1, 12));
      $('#cal-h').textContent = gMonthYear.format(first);
      const m1 = hMonth.format(days[0]), m2 = hMonth.format(days[days.length - 1]);
      $('#cal-g').textContent = (m1 === m2 ? m1 : `${m1} – ${m2}`) + ' ' + AR(hparts(days[0]).y) + ' هـ';
      lead = (first.getDay() + 1) % 7;
      $('#cal-today').hidden = gOffset === 0 && sameDay(selected, today);
    }
    let html = '<i></i>'.repeat(lead);
    for (const day of days) {
      const h = hparts(day);
      const label = mode === 'hijri'
        ? `<b>${AR(h.d)}</b><small>${day.getDate()}</small>`
        : `<b>${AR(day.getDate())}</b><small>${h.d === 1 ? hMonth.format(day) : AR(h.d)}</small>`;
      html += `<button class="${cellClasses(day, h)}" data-t="${+day}" aria-label="${hFull.format(day)}">${label}</button>`;
    }
    $('#cal-grid').innerHTML = html;
    $('#seg-h').setAttribute('aria-selected', mode === 'hijri');
    $('#seg-g').setAttribute('aria-selected', mode === 'greg');
  }

  function renderDay() {
    const h = hparts(selected), o = occOf(h), T = calc(selected), tags = [];
    if (o) tags.push(`<span class="tag major">${o.n}</span>`);
    if (HARAM_MONTHS.includes(h.m)) tags.push('<span class="tag">من الأشهر الحُرُم</span>');
    if (h.m === 9) tags.push('<span class="tag">شهر رمضان</span>');
    if (isWhiteDay(h)) tags.push('<span class="tag">من الأيام البيض</span>');
    if (selected.getDay() === 1 || selected.getDay() === 4) tags.push('<span class="tag">يوم اثنين أو خميس</span>');
    if (selected.getDay() === 5) tags.push('<span class="tag">يوم الجمعة</span>');
    const main = mode === 'hijri' ? hFull.format(selected) : gFull.format(selected);
    const sub = mode === 'hijri' ? gDate.format(selected) : hFull.format(selected);
    $('#cal-day').innerHTML = `
      <div><div class="day-h">${main}</div><div class="muted">${sub}</div></div>
      ${tags.length ? `<div class="tags">${tags.join('')}</div>` : ''}
      <ul class="times mini">${PRAYERS.map(p => `<li><span>${p.n}</span><span class="t">${fmtTimeHtml(T[p.k])}</span></li>`).join('')}</ul>
      <div class="muted" style="font-size:13px">المواقيت حسب ${esc(loc.n)}</div>`;
  }

  function renderInfo() {
    const h = hparts(selected), mo = moonInfo(selected), len = hijriMonthLen(selected);
    const hy = hijriYearInfo(selected), gy = gregYearInfo(selected), left = len - h.d;
    $('#info-when').textContent = sameDay(selected, today) ? 'اليوم' : gDate.format(selected);
    $('#cal-info').innerHTML = `
      <div class="card moon-card">
        ${moonSVG(mo.p)}
        <div><div class="mc-name">${mo.name}</div>
          <div class="muted">عمر القمر ${AR(Math.floor(mo.age))} يومًا، الإضاءة ${AR(Math.round(mo.frac * 100))}٪</div></div>
      </div>
      <div class="info-grid">
        <div class="stat"><small>اليوم من الشهر الهجري</small><b>${AR(h.d)} <i>من</i> ${AR(len)}</b></div>
        <div class="stat"><small>المتبقي من الشهر</small><b>${left === 0 ? 'آخر يوم' : left === 1 ? 'يوم واحد' : AR(left) + ' أيام'}</b></div>
        <div class="stat"><small>اليوم من السنة الهجرية</small><b>${AR(hy.day)} <i>من</i> ${AR(hy.total)}</b></div>
        <div class="stat"><small>اليوم من السنة الميلادية</small><b>${AR(gy.day)} <i>من</i> ${AR(gy.total)}</b></div>
        <div class="stat"><small>الأسبوع من السنة</small><b>${AR(gy.week)}</b></div>
        <div class="stat"><small>السنة الهجرية</small><b>${AR(h.y)} هـ</b></div>
      </div>
      <div class="card month-card">
        <div class="mo-h"><strong>شهر ${hMonth.format(selected)}</strong>${HARAM_MONTHS.includes(h.m) ? '<span class="tag major">من الأشهر الحُرُم</span>' : ''}</div>
        <p>${HIJRI_MONTHS_INFO[h.m - 1]}</p>
      </div>`;
  }

  function renderUpcoming() {
    $('#cal-up').innerHTML = upcomingOccasions(5).map(x => `<li class="${x.major ? 'major' : ''}">
      <div><strong>${x.name}</strong><div class="muted">${gDate.format(x.date)}</div></div>
      <span class="when">${whenLabel(x.days)}</span></li>`).join('');
  }

  const paintAll = () => { renderGrid(); renderDay(); renderInfo(); };
  const setMode = m => { mode = m; store.set('calmode', m); paintAll(); };
  $('#seg-h').onclick = () => setMode('hijri');
  $('#seg-g').onclick = () => setMode('greg');
  $('#cal-prev').onclick = () => { if (mode === 'hijri') offset--; else gOffset--; renderGrid(); };
  $('#cal-next').onclick = () => { if (mode === 'hijri') offset++; else gOffset++; renderGrid(); };
  $('#cal-today').onclick = () => { offset = 0; gOffset = 0; selected = today; paintAll(); };
  $('#cal-grid').addEventListener('click', e => {
    const b = e.target.closest('.day');
    if (!b) return;
    selected = noon(new Date(+b.dataset.t));
    renderGrid(); renderDay(); renderInfo();
  });
  paintAll(); renderUpcoming();
}

/* =====================================================================
   Recitals: full-surah audio, each reciter with the surahs he has
   (streamed from cdn.mp3quran.net; one reciter from archive.org)
   ===================================================================== */
const ALL114 = Array.from({ length: 114 }, (_, i) => i + 1);
const without = miss => ALL114.filter(n => !miss.includes(n));
const MOSAD_SURAHS = [10, 19, 23, 29, 32, 49, 73, 78, 87, 88, 100, 107];
const MOSAD_MAP = {};
MOSAD_SURAHS.forEach(n => { MOSAD_MAP[n] = `https://archive.org/download/010_20221110/${pad(n, 3)}.mp3`; });
const RECITALS = [
  { id: 'raad', name: 'رعد محمد الكردي', note: 'حفص عن عاصم، مرتّل',
    base: 'https://cdn.mp3quran.net/audio/raad-kurdi/r1/', surahs: ALL114 },
  { id: 'islam', name: 'إسلام صبحي', note: 'حفص عن عاصم، مرتّل',
    base: 'https://cdn.mp3quran.net/audio/islam-sobhi/r1/', surahs: without([37, 39, 40, 45, 65]) },
  { id: 'hazza', name: 'هزاع البلوشي', note: 'حفص عن عاصم، مرتّل',
    base: 'https://cdn.mp3quran.net/audio/hazza-balushi/r1/',
    surahs: without([2, 3, 4, 5, 7, 9, 10, 11, 16, 23, 24, 26, 27, 28, 33, 48, 58, 59, 60, 62, 64, 65, 66]) },
  { id: 'mosad', name: 'عبد الرحمن مسعد', note: 'تلاوات مختارة',
    urlMap: MOSAD_MAP, surahs: MOSAD_SURAHS,
    warn: 'تلاوات هذا القارئ المتوفرة هنا ١٢ سورة فقط، ومصدرها خارجي (archive.org)، فقد لا تعمل دائمًا.' },
  { id: 'yasser', name: 'ياسر الدوسري', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/yasser-dosari/r1/', surahs: ALL114 },
  { id: 'shuraim', name: 'سعود الشريم', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/saud-shuraim/r1/', surahs: ALL114 },
  { id: 'maher', name: 'ماهر المعيقلي', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/maher-muaiqly/r1/', surahs: ALL114 },
  { id: 'sudais', name: 'عبد الرحمن السديس', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/abdulrahman-sudais/r1/', surahs: ALL114 },
  { id: 'alafasy', name: 'مشاري راشد العفاسي', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/mishary-alafasy/r1/', surahs: ALL114 },
  { id: 'ghamdi', name: 'سعد الغامدي', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/saad-ghamdi/r1/', surahs: ALL114 },
  { id: 'qatami', name: 'ناصر القطامي', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/nasser-qatami/r1/', surahs: ALL114 },
  { id: 'ajmi', name: 'أحمد العجمي', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/ahmad-ajmi/r1/', surahs: ALL114 },
  { id: 'jaber', name: 'علي جابر', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/ali-jaber/r1/', surahs: ALL114 },
  { id: 'baleela', name: 'بندر بليلة', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/bandar-baleela/r1/', surahs: ALL114 },
  { id: 'abbad', name: 'فارس عباد', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/fares-abbad/r1/', surahs: ALL114 },
  { id: 'jalil', name: 'خالد الجليل', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/khalid-jalil/r1/', surahs: ALL114 },
  { id: 'abkar', name: 'إدريس أبكر', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/idrees-abkar/r1/', surahs: ALL114 },
  { id: 'minshawi', name: 'محمد صديق المنشاوي', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/muhammad-minshawi/r1/', surahs: ALL114 },
  { id: 'basit', name: 'عبد الباسط عبد الصمد', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/abdulbasit-abdulsamad/r3/', surahs: ALL114 },
  { id: 'husary', name: 'محمود خليل الحصري', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/mahmoud-husary/r1/', surahs: ALL114 },
  { id: 'rifai', name: 'هاني الرفاعي', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/hani-rifai/r1/', surahs: ALL114 },
  { id: 'ayyub', name: 'محمد أيوب', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/muhammad-ayyub/r1/', surahs: ALL114 },
  { id: 'hudhaifi', name: 'علي الحذيفي', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/ali-hudhaifi/r1/', surahs: ALL114 },
  { id: 'budair', name: 'صلاح البدير', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/salah-budair/r1/', surahs: ALL114 },
  { id: 'basfar', name: 'عبد الله بصفر', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/abdullah-basfar/r1/', surahs: ALL114 },
  { id: 'qahtani', name: 'خالد القحطاني', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/khalid-qahtani/r1/', surahs: ALL114 },
  { id: 'luhaidan', name: 'محمد اللحيدان', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/muhammad-luhaidan/r1/', surahs: ALL114 },
  { id: 'juhani', name: 'عبد الله عواد الجهني', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/abdullah-juhani/r1/', surahs: ALL114 },
  { id: 'shatri', name: 'شيخ أبو بكر الشاطري', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/abubakr-shatri/r1/', surahs: ALL114 },
  { id: 'oosi', name: 'عبد الرحمن العوسي', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/abdulrahman-oosi/r1/', surahs: ALL114 },
  { id: 'sayegh', name: 'توفيق الصايغ', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/tawfeeq-sayegh/r1/', surahs: ALL114 },
  { id: 'kalbani', name: 'عادل الكلباني', note: 'حفص عن عاصم، مرتّل', base: 'https://cdn.mp3quran.net/audio/adel-kalbani/r1/', surahs: ALL114 },
  { id: 'sherif', name: 'شريف مصطفى', note: 'تلاوات مختارة',
    urlMap: Object.fromEntries([13, 15, 19, 20, 31, 32, 53, 55, 56, 57, 60, 61, 62, 63, 64, 65, 66, 67, 71, 75, 76, 77, 89]
      .map(n => [n, `https://archive.org/download/Sherif-Mostafa/${pad(n, 3)}.mp3`])),
    surahs: [13, 15, 19, 20, 31, 32, 53, 55, 56, 57, 60, 61, 62, 63, 64, 65, 66, 67, 71, 75, 76, 77, 89],
    warn: 'تلاوات هذا القارئ المتوفرة هنا ٢٣ سورة فقط، ومصدرها خارجي (archive.org)، فقد لا تعمل دائمًا.' }
];
const recUrl = (rec, n) => rec.urlMap ? rec.urlMap[n] : rec.base + pad(n, 3) + '.mp3';

const sAudio = new Audio();
sAudio.preload = 'none';
const SP = { rec: null, n: 0, playing: false, rate: 1, seeking: false };
const RATES = [1, 1.25, 1.5, 0.75];
const mmss = t => (isFinite(t) && t >= 0) ? `${Math.floor(t / 60)}:${pad(Math.floor(t % 60))}` : '0:00';
const spEvent = () => window.dispatchEvent(new Event('splayerchange'));

function ensureSP() {
  let el = $('#splayer');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'splayer'; el.hidden = true;
  el.innerHTML = `
    <div class="pl-top">
      <div class="pl-badge" aria-hidden="true"><span id="sp-badge"></span></div>
      <div class="pl-info"><strong id="sp-title"></strong><span id="sp-sub"></span></div>
      <button id="sp-rate" class="pl-ghost pl-rate" type="button" aria-label="سرعة التشغيل">1×</button>
      <button id="sp-close" class="pl-ghost" type="button" aria-label="إغلاق"></button>
    </div>
    <div class="sp-seek"><span id="sp-cur" class="num">0:00</span>
      <input id="sp-range" type="range" min="0" max="1000" value="0" dir="rtl" aria-label="موضع التشغيل">
      <span id="sp-dur" class="num">0:00</span></div>
    <div class="pl-ctl">
      <button id="sp-prev" type="button" aria-label="السورة السابقة"></button>
      <button id="sp-back" type="button" aria-label="رجوع عشر ثوانٍ"></button>
      <button id="sp-play" class="main" type="button" aria-label="تشغيل"></button>
      <button id="sp-fwd" type="button" aria-label="تقديم عشر ثوانٍ"></button>
      <button id="sp-next" type="button" aria-label="السورة التالية"></button>
    </div>`;
  setIcons({ '#sp-close': IC.close, '#sp-prev': IC.prevSurah, '#sp-back': IC.back10, '#sp-play': IC.play, '#sp-fwd': IC.fwd10, '#sp-next': IC.nextSurah }, el);
  document.body.appendChild(el);
  $('#sp-play', el).onclick = () => { if (sAudio.paused) sAudio.play().catch(() => {}); else sAudio.pause(); };
  $('#sp-prev', el).onclick = () => spStep(-1);
  $('#sp-next', el).onclick = () => spStep(1);
  $('#sp-back', el).onclick = () => { sAudio.currentTime = Math.max(0, sAudio.currentTime - 10); };
  $('#sp-fwd', el).onclick = () => { sAudio.currentTime = Math.min(sAudio.duration || 1e9, sAudio.currentTime + 10); };
  $('#sp-close', el).onclick = stopSurahPlayer;
  $('#sp-rate', el).onclick = () => {
    SP.rate = RATES[(RATES.indexOf(SP.rate) + 1) % RATES.length];
    sAudio.playbackRate = SP.rate;
    $('#sp-rate').textContent = SP.rate + '×';
  };
  const r = $('#sp-range', el);
  r.addEventListener('input', () => { SP.seeking = true; $('#sp-cur').textContent = mmss(r.value / 1000 * (sAudio.duration || 0)); });
  r.addEventListener('change', () => { if (isFinite(sAudio.duration)) sAudio.currentTime = r.value / 1000 * sAudio.duration; SP.seeking = false; });
  return el;
}

function paintSP() {
  if (!SP.rec) return;
  const sr = QURAN && QURAN[SP.n - 1];
  $('#sp-badge').textContent = AR(SP.n);
  $('#sp-title').textContent = sr ? surahName(sr) : '';
  $('#sp-sub').textContent = SP.rec.name;
  $('#sp-play').innerHTML = SP.playing ? IC.pause : IC.play;
  $('#sp-play').setAttribute('aria-label', SP.playing ? 'إيقاف مؤقت' : 'تشغيل');
  $('#sp-rate').textContent = SP.rate + '×';
}

function playSurah(rec, n) {
  hidePlayer(); sample.pause();
  const el = ensureSP();
  SP.rec = rec; SP.n = n;
  sAudio.src = recUrl(rec, n);
  sAudio.playbackRate = SP.rate;
  sAudio.play().catch(() => toast('تعذّر تشغيل هذه التلاوة. تحقق من اتصال الإنترنت.'));
  ensureRecCached(rec, n); /* listened once → saved for offline */
  el.hidden = false;
  document.body.classList.add('has-splayer');
  paintSP(); spEvent();
  if ('mediaSession' in navigator && QURAN) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: surahName(QURAN[n - 1]), artist: rec.name, album: 'القرآن الكريم' });
    navigator.mediaSession.setActionHandler('play', () => sAudio.play());
    navigator.mediaSession.setActionHandler('pause', () => sAudio.pause());
    navigator.mediaSession.setActionHandler('nexttrack', () => spStep(1));
    navigator.mediaSession.setActionHandler('previoustrack', () => spStep(-1));
  }
}
function spStep(dir) {
  if (!SP.rec) return;
  const list = SP.rec.surahs;
  const t = list[list.indexOf(SP.n) + dir];
  if (t) playSurah(SP.rec, t);
  else if (dir > 0) { toast('انتهت تلاوات هذا القارئ'); stopSurahPlayer(); }
}
function stopSurahPlayer() {
  sAudio.pause();
  const el = $('#splayer');
  if (el) el.hidden = true;
  document.body.classList.remove('has-splayer');
  SP.playing = false; SP.rec = null; SP.n = 0;
  spEvent();
}
sAudio.addEventListener('play', () => { SP.playing = true; if (SP.rec) paintSP(); spEvent(); });
sAudio.addEventListener('pause', () => { SP.playing = false; if (SP.rec) paintSP(); spEvent(); });
sAudio.addEventListener('ended', () => spStep(1));
sAudio.addEventListener('loadedmetadata', () => { const d = $('#sp-dur'); if (d) d.textContent = mmss(sAudio.duration); });
sAudio.addEventListener('timeupdate', () => {
  if (SP.seeking || !SP.rec) return;
  const r = $('#sp-range');
  if (r && isFinite(sAudio.duration) && sAudio.duration > 0) r.value = Math.round(sAudio.currentTime / sAudio.duration * 1000);
  const c = $('#sp-cur'); if (c) c.textContent = mmss(sAudio.currentTime);
});
sAudio.addEventListener('error', () => { if (SP.rec) toast('تعذّر تحميل هذه التلاوة. جرّب سورة أخرى أو تحقق من الاتصال.'); });

async function viewRecitations(root) {
  await loadQuran();
  root.innerHTML = `<div class="stack">
    <div><h1>التلاوات</h1><p class="muted" style="margin:6px 0 0">قرّاء لكل منهم سوره الخاصة بصوته. اختر قارئًا ثم سورة.</p></div>
    <div class="search-bar"><input id="rc-q" type="search" placeholder="ابحث عن قارئ" aria-label="بحث عن قارئ" autocomplete="off"></div>
    <div class="rec-list" id="rc-list"></div>
    <a class="btn" href="#/reciters" style="text-align:center;text-decoration:none">قرّاء المصحف المرتّل (آية بآية) ›</a>
  </div>`;
  const card = (r, i) => `<a class="rec rec-link" href="#/recitations/${r.id}">
      <div class="rec-av" style="--hs:${(i % 5) * 5}" aria-hidden="true">${r.name.charAt(0)}</div>
      <div><h3>${r.name}</h3><p>${r.note}، ${AR(r.surahs.length)} سورة</p></div></a>`;
  const paint = t => { const k = norm(t || ''); $('#rc-list').innerHTML = RECITALS.map((r, i) => [r, i]).filter(([r]) => !k || norm(r.name).includes(k)).map(([r, i]) => card(r, i)).join('') || '<p class="muted">لا نتائج.</p>'; };
  $('#rc-q').addEventListener('input', e => paint(e.target.value));
  paint('');
}

async function viewRecitationReciter(root, id) {
  const q = await loadQuran();
  const rec = RECITALS.find(r => r.id === id);
  if (!rec) { location.hash = '#/recitations'; return; }
  root.innerHTML = `<div class="stack">
    <a class="back" href="#/recitations">‹ التلاوات</a>
    <div class="rec-head"><div class="rec-av" aria-hidden="true">${rec.name.charAt(0)}</div>
      <div><h1>${rec.name}</h1><p class="muted" style="margin:2px 0 0">${rec.note}، ${AR(rec.surahs.length)} سورة</p></div></div>
    <button class="btn primary" id="play-all" type="button">▶ تشغيل الكل</button>
    <p class="muted" style="font-size:12.5px;margin:0">زر التحميل الدائري بجانب كل سورة يحفظها على جهازك فتعمل دون إنترنت، والسورة التي تستمع إليها تُحفَظ تلقائيًا.</p>
    ${rec.warn ? `<div class="notice"><span>${rec.warn}</span></div>` : ''}
    <ul class="surah-list" id="rec-surahs">${rec.surahs.map(n => { const s = q[n - 1]; return `<li>
      <button class="sr" data-n="${n}" type="button">
        <div class="s-num"><span>${AR(n)}</span></div>
        <div class="s-grow"><div class="s-name">${s.n}</div><div class="s-meta">${s.ty === 1 ? 'مكية' : 'مدنية'}، ${AR(s.v.length)} آية</div></div>
        <span class="sr-play" aria-hidden="true">▶</span></button>
      <button class="rec-dl dl-badge" data-n="${n}" type="button" aria-label="تحميل سورة ${s.n} للاستماع دون إنترنت"></button></li>`; }).join('')}</ul>
  </div>`;

  const paint = () => {
    $$('.sr', root).forEach(b => {
    const on = SP.rec === rec && SP.n === +b.dataset.n;
    b.classList.toggle('on', on);
    $('.sr-play', b).textContent = on && SP.playing ? '⏸' : '▶';
  });
    $$('.rec-dl', root).forEach(b => {
      const n = +b.dataset.n, k = recKey(rec.id, n);
      const busy = recDlBusy.has(k), saved = isRecDownloaded(rec.id, n);
      b.disabled = busy;
      b.innerHTML = busy ? dlBadgeHTML({ pct: REC_DL.key === k ? REC_DL.pct : -1 }) : saved ? dlBadgeHTML('done') : dlBadgeHTML('idle');
      b.classList.toggle('done', saved && !busy);
    });
  };
  const tap = n => {
    if (SP.rec === rec && SP.n === n) { if (sAudio.paused) sAudio.play().catch(() => {}); else sAudio.pause(); }
    else playSurah(rec, n);
  };
  $('#rec-surahs').addEventListener('click', async e => {
    const dl = e.target.closest('.rec-dl');
    if (dl) {
      const n = +dl.dataset.n, k = recKey(rec.id, n);
      if (isRecDownloaded(rec.id, n)) { toast('هذه السورة محفوظة — تعمل دون إنترنت'); return; }
      if (recDlBusy.has(k)) return;
      recDlBusy.add(k); REC_DL.key = k; REC_DL.pct = -1; paint();
      const ok = await downloadRecitation(rec, n, pct => { REC_DL.pct = pct; spEvent(); });
      recDlBusy.delete(k); REC_DL.key = null; REC_DL.pct = -1; paint();
      toast(ok ? 'تم حفظ السورة — تعمل دون إنترنت' : 'تعذّر التحميل. تحقق من الاتصال.');
      return;
    }
    const b = e.target.closest('.sr'); if (b) tap(+b.dataset.n);
  });
  $('#play-all').onclick = () => playSurah(rec, rec.surahs[0]);
  window.addEventListener('splayerchange', paint);
  paint();
  return () => window.removeEventListener('splayerchange', paint);
}

/* =====================================================================
   View: Reciters
   ===================================================================== */
const sample = new Audio();
sample.preload = 'none';

function viewReciters(root) {
  const q = QURAN;
  const initial = n => n.replace(/^(ال|عبد ال)/, '').trim().charAt(0) || n.charAt(0);
  root.innerHTML = `<div class="stack">
    <div><h1>القرّاء</h1><p class="muted" style="margin:6px 0 0">اختر الصوت الذي تحبه، وجرّب عيّنة قبل الاختيار.</p></div>
    <a class="rec-banner" href="#/recitations"><span class="mi">${TOOL_ICONS.recite}</span><span><strong>التلاوات الكاملة</strong><span class="muted">رعد الكردي، إسلام صبحي، هزاع البلوشي، عبد الرحمن مسعد وشريف مصطفى وغيرهم (٣٣ قارئًا)</span></span></a>
    <div class="rec-list" id="rec-list"></div>
    <section class="card full-listen">
      <h2>استمع إلى سورة كاملة</h2>
      <label class="field">السورة<select id="surah-pick"></select></label>
      <button class="btn primary" id="surah-play" type="button">بدء التلاوة بصوت <span id="surah-rec"></span></button>
    </section>
  </div>`;

  function paintList() {
    $('#rec-list').innerHTML = Object.entries(RECITERS).map(([k, name], i) => `
      <article class="rec ${k === S.reciter ? 'on' : ''}" data-k="${k}">
        <div class="rec-av" style="--hs:${(i % 5) * 5}" aria-hidden="true">${initial(name)}</div>
        <div><h3>${name}</h3><p>${RECITER_INFO[k] || ''}</p></div>
        <div class="rec-btns">
          <button class="btn small" data-act="sample" type="button">▶ عيّنة</button>
          ${k === S.reciter ? '<span class="tag on">القارئ الحالي</span>' : '<button class="btn small primary" data-act="pick" type="button">اختيار</button>'}
        </div></article>`).join('');
    $('#surah-rec').textContent = RECITERS[S.reciter];
  }
  paintList();

  const pick = $('#surah-pick');
  if (q) pick.innerHTML = q.map(s => `<option value="${s.id}">${AR(s.id)}. ${surahName(s)}</option>`).join('');
  else loadQuran().then(d => { pick.innerHTML = d.map(s => `<option value="${s.id}">${AR(s.id)}. ${surahName(s)}</option>`).join(''); });

  $('#rec-list').addEventListener('click', e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const k = btn.closest('.rec').dataset.k;
    if (btn.dataset.act === 'pick') { S.reciter = k; saveS(); paintList(); toast('تم اختيار ' + RECITERS[k]); return; }
    // sample: Al-Fatihah, verse 2
    audio.pause(); sample.pause();
    sample.src = `https://everyayah.com/data/${k}/001002.mp3`;
    sample.play().catch(() => toast('تعذّر تشغيل العيّنة. تحقق من الاتصال بالإنترنت.'));
  });
  $('#surah-play').onclick = () => {
    sample.pause();
    const n = +pick.value;
    P.autoStart = { s: n, a: 1 };
    location.hash = `#/surah/${n}`;
  };
  return () => sample.pause();
}

/* =====================================================================
   View: Tasbih
   ===================================================================== */
function viewTasbih(root) {
  const st = Object.assign({ idx: 0, c: {}, r: {}, t: {}, custom: [], bead: 'pearl' }, store.get('tasbih2', {}));
  const save = () => store.set('tasbih2', st);
  const list = () => DHIKR.map((d, i) => ({ id: 'd' + i, t: d.t, target: d.target })).concat(st.custom.map(x => ({ id: x.id, t: x.t, target: x.target, custom: true })));
  const cur = () => { const l = list(); st.idx = Math.min(Math.max(st.idx, 0), l.length - 1); return l[st.idx]; };
  const target = d => st.t[d.id] || d.target;

  root.classList.add('tsb-page');
  root.innerHTML = `<div class="tsb">
    <header class="tsb-head">
      <a class="tsb-back" href="#/" aria-label="الرئيسية" id="tsb-back"></a>
      <div class="tsb-title"><strong>التسبيح</strong><span id="tsb-pos" class="num"></span></div>
      <div class="tsb-tools">
        <button id="tsb-reset" type="button" aria-label="تصفير"></button>
        <button id="tsb-vib" type="button" aria-label="الاهتزاز"></button>
      </div>
    </header>
    <section class="tsb-card" id="tsb-card">
      <svg class="orn tl" viewBox="0 0 60 60"><path d="M4 56V22a18 18 0 0 1 18-18h34M4 40a10 10 0 0 1 10-10h4M30 4v6a10 10 0 0 1-10 10"/></svg>
      <svg class="orn tr" viewBox="0 0 60 60"><path d="M4 56V22a18 18 0 0 1 18-18h34M4 40a10 10 0 0 1 10-10h4M30 4v6a10 10 0 0 1-10 10"/></svg>
      <svg class="orn bl" viewBox="0 0 60 60"><path d="M4 56V22a18 18 0 0 1 18-18h34M4 40a10 10 0 0 1 10-10h4M30 4v6a10 10 0 0 1-10 10"/></svg>
      <svg class="orn br" viewBox="0 0 60 60"><path d="M4 56V22a18 18 0 0 1 18-18h34M4 40a10 10 0 0 1 10-10h4M30 4v6a10 10 0 0 1-10 10"/></svg>
      <button class="tsb-arr" id="tsb-next" type="button" aria-label="الذكر التالي"></button>
      <p class="tsb-text" id="tsb-text"></p>
      <button class="tsb-arr" id="tsb-prev" type="button" aria-label="الذكر السابق"></button>
    </section>
    <div class="tsb-count">
      <div class="tsb-num num" dir="ltr"><b id="tsb-c">0</b><span id="tsb-t">/33</span></div>
      <div class="tsb-rounds">الجولات: <span id="tsb-r" class="num">0</span></div>
      <i class="tsb-plus" id="tsb-plus" aria-hidden="true">+1</i>
    </div>
    <div class="beads" id="beads" data-bead="${esc(st.bead)}" tabindex="0" role="button" aria-label="عدّ تسبيحة، اضغط أو اسحب الحبات">
      <svg class="beads-str" id="beads-str" preserveAspectRatio="none"><path id="beads-path" fill="none"/></svg>
      <div class="bead-layer" id="bead-layer"></div>
      <button class="tsb-fab left" id="tsb-pal" type="button" aria-label="لون الحبات"></button>
      <button class="tsb-fab right" id="tsb-edit" type="button" aria-label="تعديل العدد أو إضافة ذكر"></button>
    </div>
  </div>`;
  setIcons({ '#tsb-back': IC.back, '#tsb-reset': IC.reset, '#tsb-vib': IC.vibrate, '#tsb-next': IC.triL, '#tsb-prev': IC.triR, '#tsb-pal': IC.palette, '#tsb-edit': IC.edit });

  const zone = $('#beads'), layer = $('#bead-layer'), pathEl = $('#beads-path'), strSvg = $('#beads-str');
  let W = 0, H = 0, D = 52, SP_ = 52, G = 110, locked = false;
  const nodes = new Map();

  function geometry() {
    const r = zone.getBoundingClientRect();
    W = r.width; H = r.height;
    D = Math.max(44, Math.min(64, W * 0.135)); SP_ = D * 0.98; G = D * 2.1;
    strSvg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    const yAt = x => { const u = (W * 0.52 - x) / W; return H * 0.36 + W * (0.2 * u + 0.2 * u * u); };
    zone._yAt = yAt;
    let p = '';
    for (let x = -D; x <= W + D; x += 20) p += (p ? ' L' : 'M') + x.toFixed(1) + ' ' + yAt(x).toFixed(1);
    pathEl.setAttribute('d', p);
  }
  const xOf = (i, c) => {
    const cx = W * 0.52, gl = cx - G / 2, gr = cx + G / 2;
    return i < c ? gl - D / 2 - (c - 1 - i) * SP_ : gr + D / 2 + (i - c) * SP_;
  };
  function place(el, i, c) {
    const x = xOf(i, c), y = zone._yAt(x);
    el.style.transform = `translate(${(x - D / 2).toFixed(1)}px, ${(y - D / 2).toFixed(1)}px)`;
  }
  function render(animate) {
    const d = cur(), c = st.c[d.id] || 0;
    const from = c - Math.ceil(W / SP_) - 1, to = c + Math.ceil(W / SP_) + 1;
    for (const [i, el] of nodes) if (i < from || i > to) { el.remove(); nodes.delete(i); }
    for (let i = Math.max(0, from); i <= Math.min(target(d) + 3, to); i++) {
      let el = nodes.get(i);
      if (!el) {
        el = document.createElement('i');
        el.className = 'bead'; el.style.width = el.style.height = D + 'px';
        el.style.transition = 'none';
        place(el, i, animate ? c - 1 : c);       // new beads start from where they would have been
        layer.appendChild(el); nodes.set(i, el);
        void el.offsetWidth;
      }
      el.style.transition = '';
      place(el, i, c);
    }
    for (const [i, el] of nodes) { if (i > target(d) + 3) { el.remove(); nodes.delete(i); } }
  }
  function paint(animate) {
    const l = list(), d = cur(), c = st.c[d.id] || 0, t = target(d);
    $('#tsb-text').textContent = d.t;
    $('#tsb-text').style.fontSize = d.t.length > 60 ? '19px' : d.t.length > 34 ? '23px' : '28px';
    $('#tsb-pos').textContent = `${st.idx + 1}/${l.length}`;
    $('#tsb-c').textContent = c; $('#tsb-t').textContent = '/' + t;
    $('#tsb-r').textContent = AR(st.r[d.id] || 0);
    $('#tsb-vib').setAttribute('aria-pressed', S.vibrate);
    zone.dataset.bead = st.bead;
    render(animate);
  }
  const buzz = p => { if (S.vibrate && navigator.vibrate) navigator.vibrate(p); };

  function count() {
    if (locked) return;
    const d = cur(), t = target(d);
    const c = (st.c[d.id] || 0) + 1;
    st.c[d.id] = c; save(); paint(false);
    const plus = $('#tsb-plus'); plus.classList.remove('go'); void plus.offsetWidth; plus.classList.add('go');
    if (c >= t) {
      st.r[d.id] = (st.r[d.id] || 0) + 1; save();
      buzz([70, 50, 70]); locked = true;
      setTimeout(() => { st.c[d.id] = 0; save(); paint(false); locked = false; $('#tsb-r').textContent = AR(st.r[d.id]); }, 520);
      toast('أتممت جولة. تقبّل الله');
    } else buzz(14);
  }

  // tap = one count, dragging = one count per 44px
  let px = null, moved = false;
  zone.addEventListener('pointerdown', e => {
    if (e.target.closest('.tsb-fab')) return;
    px = e.clientX; moved = false; zone.setPointerCapture(e.pointerId);
  });
  zone.addEventListener('pointermove', e => {
    if (px === null) return;
    if (Math.abs(e.clientX - px) > 44) { moved = true; px = e.clientX; count(); }
  });
  const end = () => { if (px !== null && !moved) count(); px = null; };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', () => { px = null; });
  zone.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); count(); } });

  const go = delta => { const n = list().length; st.idx = (st.idx + delta + n) % n; save(); paint(false); };
  $('#tsb-next').onclick = () => go(1);
  $('#tsb-prev').onclick = () => go(-1);
  $('#tsb-reset').onclick = () => { const d = cur(); st.c[d.id] = 0; st.r[d.id] = 0; save(); paint(false); toast('تم التصفير'); };
  $('#tsb-vib').onclick = () => { S.vibrate = !S.vibrate; saveS(); paint(false); toast(S.vibrate ? 'الاهتزاز مفعّل' : 'الاهتزاز متوقف'); if (S.vibrate) buzz(20); };

  $('#tsb-pal').onclick = () => openDialog('لون الحبات', `<div class="bead-pick">${Object.entries(BEADS).map(([k, b]) => `
      <button type="button" class="bp${st.bead === k ? ' sel' : ''}" data-k="${k}" style="--b1:${b.b[0]};--b2:${b.b[1]};--b3:${b.b[2]}"><i class="bead pv"></i><span>${b.n}</span></button>`).join('')}</div>`, dlg => {
    dlg.addEventListener('click', e => {
      const b = e.target.closest('.bp'); if (!b) return;
      st.bead = b.dataset.k; save(); paint(false); closeDialog();
    });
  });
  $('#tsb-edit').onclick = () => {
    const d = cur();
    openDialog('تعديل التسبيح', `
      <label class="field">العدد المستهدف لهذا الذكر
        <input id="ed-t" type="number" inputmode="numeric" min="1" max="100000" value="${target(d)}"></label>
      <div class="chips" id="ed-chips">${[33, 99, 100, 500, 1000].map(n => `<button class="chip" type="button" data-n="${n}">${AR(n)}</button>`).join('')}</div>
      <button class="btn primary" id="ed-save" type="button">حفظ العدد</button>
      <hr class="dlg-sep">
      <label class="field">إضافة ذكر خاص بك
        <input id="ed-text" type="text" placeholder="اكتب الذكر"></label>
      <label class="field">عدده
        <input id="ed-new-t" type="number" inputmode="numeric" min="1" max="100000" value="33"></label>
      <button class="btn" id="ed-add" type="button">إضافة الذكر</button>
      ${d.custom ? '<button class="btn" id="ed-del" type="button" style="color:#E5604D">حذف هذا الذكر</button>' : ''}`, dlg => {
      $('#ed-chips', dlg).addEventListener('click', e => { const b = e.target.closest('.chip'); if (b) $('#ed-t', dlg).value = b.dataset.n; });
      $('#ed-save', dlg).onclick = () => {
        const n = Math.max(1, Math.min(100000, Math.round(+$('#ed-t', dlg).value || 0)));
        if (!n) return; st.t[d.id] = n; if ((st.c[d.id] || 0) >= n) st.c[d.id] = 0; save(); paint(false); closeDialog(); toast('تم حفظ العدد');
      };
      $('#ed-add', dlg).onclick = () => {
        const t = $('#ed-text', dlg).value.trim(), n = Math.max(1, Math.round(+$('#ed-new-t', dlg).value || 33));
        if (!t) { toast('اكتب نص الذكر أولًا'); return; }
        const id = 'c' + Date.now();
        st.custom.push({ id, t, target: n }); st.idx = DHIKR.length + st.custom.length - 1; save(); paint(false); closeDialog(); toast('تمت إضافة الذكر');
      };
      const del = $('#ed-del', dlg);
      if (del) del.onclick = () => { st.custom = st.custom.filter(x => x.id !== d.id); st.idx = 0; save(); paint(false); closeDialog(); toast('تم الحذف'); };
    });
  };

  geometry(); paint(false);
  const ro = new ResizeObserver(() => { geometry(); nodes.forEach(el => { el.style.transition = 'none'; el.style.width = el.style.height = D + 'px'; }); nodes.forEach((el, i) => place(el, i, st.c[cur().id] || 0)); requestAnimationFrame(() => nodes.forEach(el => { el.style.transition = ''; })); });
  ro.observe(zone);
  return () => { ro.disconnect(); root.classList.remove('tsb-page'); };
}

/* =====================================================================
   View: Settings
   ===================================================================== */
function viewSettings(root) {
  const opts = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v}</option>`).join('');
  const hd = (ic, t) => `<header class="set-hd"><span class="set-ic">${ic}</span><h2>${t}</h2></header>`;
  const I = {
    pin: svg('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'),
    bell: svg('<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
    book: svg('<path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v13"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.4"/>'),
    chev: svg('<path d="M15 5l-7 7 7 7"/>')
  };
  const swatch = p => {
    const hs = Math.max(18, Math.min(p.s, 70));
    return `<button class="swatch" type="button" data-id="${p.id}" aria-pressed="false"><i style="--c1:hsl(${p.h} ${hs}% 17%);--c2:${p.a}"></i><span>${p.n}</span></button>`;
  };

  root.innerHTML = `<div class="stack set-page">
    <a class="back" href="#/profile">‹ ملفي</a>
    <h1>الإعدادات</h1>

    <section class="set-card">
      ${hd(IC.palette, 'المظهر والألوان')}
      <div class="seg" id="mode" role="group" aria-label="نمط العرض">
        <button type="button" data-m="auto">تلقائي</button><button type="button" data-m="dark">داكن</button><button type="button" data-m="light">فاتح</button>
      </div>
      <div class="set-sub">ثيم الألوان</div>
      <div class="pal-grid" id="pal-grid">${PALETTES.map(swatch).join('')}
        <button class="swatch" type="button" data-id="custom" aria-pressed="false"><i class="rainbow"></i><span>مخصّص</span></button>
      </div>
      <div class="pal-custom" id="pal-custom" hidden>
        <label>لون الخلفية<input type="color" id="c-bg" value="${esc(S.customBg)}"></label>
        <label>لون التمييز<input type="color" id="c-ac" value="${esc(S.customAccent)}"></label>
      </div>
      <label class="field">صورة الصفحة الرئيسية
        <select id="hero"><option value="photo">صورة حقيقية للحرم (تُحمَّل من الإنترنت)</option><option value="scene">رسم يتغير مع وقت الصلاة</option></select></label>
    </section>

    <section class="set-card">
      ${hd(I.pin, 'الموقع ومواقيت الصلاة')}
      <div class="set-row"><span class="muted">الموقع الحالي</span><strong id="cur-loc">${esc(loc.n)}${loc.fallback ? ' (افتراضي)' : ''}</strong></div>
      <button class="btn primary" id="geo" type="button">استخدم موقعي</button>
      <p class="muted set-note">عند استخدام موقعك تُرسَل إحداثياتك إلى خدمة Nominatim التابعة لـ OpenStreetMap لمعرفة اسم الحي والمدينة والمحافظة فقط. اختيار مدينة يدويًا لا يرسل موقعك إلى أي جهة.</p>
      ${locPickerHTML('st')}
      <label class="field">طريقة الحساب
        <select id="method">${opts(METHODS, S.method)}</select></label>
    </section>

    <section class="set-card">
      ${hd(I.bell, 'الأذان والإشعارات')}
      <a class="pick-row" href="#/adhans"><span><strong>صوت الأذان</strong><span class="muted" id="adhan-cur">${adhanById(S.adhanId).name}${adhanById(S.adhanId).note ? '، ' + adhanById(S.adhanId).note : ''}</span></span><span class="chev">${I.chev}</span></a>
      <div class="switch-row"><label for="sound">تشغيل صوت الأذان وقت الصلاة</label><input class="switch" type="checkbox" id="sound" ${S.adhanSound ? 'checked' : ''}></div>
      <div class="switch-row"><label for="late">تذكير التأخر عن الصلاة</label><input class="switch" type="checkbox" id="late" ${S.lateReminder ? 'checked' : ''}></div>
      <label class="field">التذكير بعد الأذان بـ
        <select id="late-min"><option value="5">5 دقائق</option><option value="10">10 دقائق</option><option value="15">15 دقيقة</option><option value="30">30 دقيقة</option></select></label>
      <p class="muted set-note">تذكير بالوقت فقط — التطبيق لا يعرف إن كنت صليت فعلًا.</p>
      <div class="switch-row"><label for="cd">إشعار العد التنازلي الدائم</label><input class="switch" type="checkbox" id="cd" ${S.countdown ? 'checked' : ''}></div>
      <p class="muted set-note">إشعار ثابت في شريط إشعارات الجوال يعرض الوقت المتبقي على الأذان التالي مع الساعة والتاريخ.</p>
      <div class="row"><button class="btn" id="notif" type="button" style="flex:1">تفعيل الإشعارات</button>
        <button class="btn" id="test" type="button" style="flex:1">تجربة الأذان</button></div>
      <p class="muted set-note">يعمل الأذان والإشعار في وقت الصلاة عندما يكون التطبيق مفتوحًا أو يعمل في الخلفية. المتصفحات لا تسمح بتنبيهات مضمونة والتطبيق مغلق تمامًا.</p>
    </section>

    <section class="set-card">
      ${hd(I.book, 'القرآن والقراءة')}
      <label class="field">القارئ
        <select id="reciter">${opts(RECITERS, S.reciter)}</select></label>
      <label class="field">حجم خط المصحف: <b id="fs-val">${AR(S.fontSize)}</b>
        <input type="range" id="fs" min="20" max="54" step="2" value="${S.fontSize}"></label>
      <div class="switch-row"><label for="bism">قراءة البسملة قبل أول آية في السورة</label><input class="switch" type="checkbox" id="bism" ${S.bism ? 'checked' : ''}></div>
      <div class="switch-row"><label for="cont">متابعة التشغيل إلى السورة التالية</label><input class="switch" type="checkbox" id="cont" ${S.continueSurah ? 'checked' : ''}></div>
      <div class="switch-row"><label for="vib">اهتزاز عند التسبيح</label><input class="switch" type="checkbox" id="vib" ${S.vibrate ? 'checked' : ''}></div>
    </section>

  </div>`;

  $('#hero').value = S.heroMode;
  $('#late-min').value = String(S.lateMinutes || 15);
  const bind = (id, fn) => $('#' + id).addEventListener('change', e => { fn(e.target); saveS(); });

  // mode + palettes
  const paintTheme = () => {
    $$('#mode button').forEach(b => b.setAttribute('aria-pressed', b.dataset.m === S.theme));
    $$('#pal-grid .swatch').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === S.palette));
    $('#pal-custom').hidden = S.palette !== 'custom';
    const cu = $('#pal-grid .swatch[data-id="custom"] i');
    if (S.palette === 'custom') cu.style.background = `linear-gradient(135deg, ${S.customBg} 50%, ${S.customAccent} 50%)`; else cu.style.background = '';
  };
  $('#mode').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.theme = b.dataset.m; saveS(); applyTheme(); paintTheme(); });
  $('#pal-grid').addEventListener('click', e => {
    const b = e.target.closest('.swatch'); if (!b) return;
    S.palette = b.dataset.id; saveS(); applyPalette(); paintTheme();
  });
  $('#c-bg').addEventListener('input', e => { S.customBg = e.target.value; S.palette = 'custom'; saveS(); applyPalette(); paintTheme(); });
  $('#c-ac').addEventListener('input', e => { S.customAccent = e.target.value; S.palette = 'custom'; saveS(); applyPalette(); paintTheme(); });
  paintTheme();

  $('#geo').onclick = () => useMyLocation(() => { $('#cur-loc').textContent = loc.n; });
  bindLocPicker('st', () => { $('#cur-loc').textContent = loc.n; $('#method').value = S.method; toast('تم تحديد المدينة وطريقة الحساب'); });
  bind('method', el => { S.method = el.value; scheduleAdhan(); });
  bind('sound', el => { S.adhanSound = el.checked; scheduleAdhan(); });
  bind('late', el => { S.lateReminder = el.checked; if (el.checked) askNativeNotifications(); scheduleAdhan(); });
  bind('cd', el => { S.countdown = el.checked; if (el.checked) askNativeNotifications(); scheduleAdhan(); });
  bind('late-min', el => { S.lateMinutes = +el.value; scheduleAdhan(); });
  bind('reciter', el => { S.reciter = el.value; });
  bind('bism', el => { S.bism = el.checked; });
  bind('cont', el => { S.continueSurah = el.checked; });
  bind('vib', el => { S.vibrate = el.checked; });
  bind('hero', el => { S.heroMode = el.value; toast('يُطبَّق في الصفحة الرئيسية'); });
  $('#fs').addEventListener('input', e => { S.fontSize = +e.target.value; $('#fs-val').textContent = AR(S.fontSize); applyFont(); saveS(); });
  $('#notif').onclick = async () => { askNativeNotifications(); toast((await askNotifications()) ? 'الإشعارات مفعّلة' : 'لم يتم تفعيل الإشعارات'); };
  $('#test').onclick = () => { notify('تجربة الأذان', 'هكذا سيظهر التنبيه'); playAdhan('تجربة الأذان'); };
}

/* ---------- hero photo ---------- */
/* ---------- hero photos: real landmarks, rotating every 3s ----------
   Photos of the Syrian landmarks are the user's own photos, stored in
   assets/hero/ (Idlib has two: night and day). Makkah and Jerusalem stay
   Wikimedia Commons photos (credits in About).
   The photo itself does not change with the time of day — instead the CSS
   tint on .hero-photo (data-phase) warms it at Maghrib, darkens it at
   Isha, and so on. The drawn Haram scene stays underneath as the
   offline fallback. */
const HERO_LANDMARKS = [
  { id: 'makkah', name: 'مكة المكرمة', place: 'المسجد الحرام', url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Mosqu%C3%A9e_Masjid_el_Haram_%C3%A0_la_Mecque.jpg?width=1280', credit: 'Tab59 — ملكية عامة' },
  { id: 'idlib-night', name: 'إدلب', place: 'برج الساعة', url: 'assets/hero/idlib-night.jpg', credit: 'من صور المستخدم' },
  { id: 'idlib-day', name: 'إدلب', place: 'برج الساعة', url: 'assets/hero/idlib-day.jpg', credit: 'من صور المستخدم' },
  { id: 'sword', name: 'دمشق', place: 'السيف الدمشقي', url: 'assets/hero/sword.jpg', credit: 'من صور المستخدم' },
  { id: 'homs', name: 'حمص', place: 'برج الساعة', url: 'assets/hero/homs.jpg', credit: 'من صور المستخدم' },
  { id: 'umayyad', name: 'دمشق', place: 'الجامع الأموي', url: 'assets/hero/umayyad.jpg', credit: 'من صور المستخدم' },
  { id: 'aqsa', name: 'القدس', place: 'قبة الصخرة', url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Jerusalem-2013%282%29-Temple%20Mount-Dome%20of%20the%20Rock%20%28SE%20exposure%29.jpg?width=1280', credit: 'Godot13 — CC BY-SA 4.0' },
  { id: 'aqsa2', name: 'القدس', place: 'المسجد الأقصى', url: 'https://commons.wikimedia.org/wiki/Special:FilePath/Jerusalem-2013-Al-Aqsa%20Mosque%2004.jpg?width=1280', credit: 'Godot13 — CC BY-SA 4.0' }
];
/* Last landmark photo that loaded (also persisted in localStorage as
   ams:heroOk, so it shows immediately on the next visit before the
   network is checked). */
let HERO_OK = null;
/* Set while the home hero is on screen; paint() calls it when the phase changes. */
let updateHeroCap = null;
const HERO_PHASE_AR = { dawn: 'الفجر', morning: 'الصباح', noon: 'الظهر', afternoon: 'العصر', sunset: 'المغرب', dusk: 'بعد المغرب', night: 'الليل' };

/* Rotate the landmark photos every 3s on two crossfading layers; the next
   photo is preloaded before the swap so there is no flash. Pauses when the
   tab is hidden or photo mode is off; disabled with prefers-reduced-motion.
   Returns a cleanup function. */
function startHeroRotation(heroEl) {
  const layers = [$('#hero-photo', heroEl), $('#hero-photo2', heroEl)];
  const meta = $('#hero-meta', heroEl);
  /* Set the photo on a layer: the sharp full photo (.hero-sharp, contain)
     plus the same image blurred as a cover fill behind it (.hero-blur), so
     the frame has no bare dark bars. The layer's own background is also set
     as a fallback for any template without the children. */
  const setPhoto = (layer, url) => {
    const v = `url("${url}")`;
    layer.style.backgroundImage = v;
    const sh = layer.querySelector('.hero-sharp'); if (sh) sh.style.backgroundImage = v;
    const bl = layer.querySelector('.hero-blur'); if (bl) bl.style.backgroundImage = v;
  };
  let idx = -1, active = 0, busy = false, stopped = false;
  const showCap = () => {
    const lm = HERO_LANDMARKS[idx];
    if (!lm || !meta) return;
    $('#hero-cap-name', heroEl).textContent = lm.name + ' — ' + lm.place;
    $('#hero-cap-phase', heroEl).textContent = HERO_PHASE_AR[document.documentElement.dataset.phase] || '';
  };
  updateHeroCap = showCap;
  const probe = url => new Promise(res => {
    const im = new Image();
    const to = setTimeout(() => { im.onload = im.onerror = null; res(false); }, 7000);
    im.onload = () => { clearTimeout(to); res(true); };
    im.onerror = () => { clearTimeout(to); res(false); };
    im.referrerPolicy = 'no-referrer';
    im.src = url;
  });
  async function show(i) {
    const lm = HERO_LANDMARKS[i];
    if (!await probe(lm.url) || !heroEl.isConnected) return false;
    const abs = new URL(lm.url, document.baseURI).href;
    const next = layers[1 - active];
    setPhoto(next, abs);
    layers[active].classList.remove('on');
    next.classList.add('on');
    active = 1 - active;
    idx = i;
    HERO_OK = lm.url;
    try { localStorage.setItem('ams:heroOk', lm.url); } catch { /* storage blocked */ }
    heroEl.classList.add('has-photo');
    meta.hidden = false;
    showCap();
    return true;
  }
  async function next() {
    if (busy || stopped || document.hidden || S.heroMode !== 'photo' || !heroEl.isConnected) return;
    busy = true;
    for (let n = 1; n <= HERO_LANDMARKS.length; n++) {
      if (await show((idx + n) % HERO_LANDMARKS.length)) break;
    }
    busy = false;
  }
  /* Show the last photo that worked immediately, then verify it in the
     background and start rotating; if it fails, move on to the next one. */
  let saved = null;
  try { saved = localStorage.getItem('ams:heroOk'); } catch { /* storage blocked */ }
  const startIdx = saved ? HERO_LANDMARKS.findIndex(l => l.url === saved) : -1;
  if (startIdx >= 0) {
    const lm = HERO_LANDMARKS[startIdx];
    setPhoto(layers[0], new URL(lm.url, document.baseURI).href);
    layers[0].classList.add('on');
    idx = startIdx; HERO_OK = lm.url;
    heroEl.classList.add('has-photo');
    meta.hidden = false;
    showCap();
    probe(lm.url).then(ok => {
      if (ok || stopped) return;
      layers[0].classList.remove('on');
      heroEl.classList.remove('has-photo');
      meta.hidden = true;
      idx = -1;
      next();
    });
  } else next();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const rot = reduceMotion ? null : setInterval(next, 3000);
  return () => { stopped = true; if (rot) clearInterval(rot); if (updateHeroCap === showCap) updateHeroCap = null; };
}

/* ---------- app bar + dialogs (location, notifications) ---------- */
function paintAppbar() {
  const n = $('#ab-loc-name'); if (n) n.textContent = loc.n;
  const dot = $('#ab-bell .dot');
  if (dot) dot.hidden = !('Notification' in window) || Notification.permission === 'granted';
}
function closeDialog() {
  const d = $('#dlg'); if (!d) return;
  d.remove(); document.body.classList.remove('no-scroll');
  document.removeEventListener('keydown', dlgKey);
  paintAppbar();
}
function dlgKey(e) { if (e.key === 'Escape') closeDialog(); }
/* =====================================================================
   Word / ayah explanation + tajweed
   Sources (fetched on demand, cached per surah/chapter/ayah in localStorage):
   - Tafsir (whole ayah, Arabic): AlQuran Cloud, ar.muyassar
   - Tajweed highlighting: Quran.com uthmani_tajweed (tagged <tajweed> spans)
   - Word gloss: Quran.com words=true (transliteration + English translation;
     no verified Arabic word-by-word gloss exists, so the English gloss is
     labelled as such). Nothing is invented: a failed fetch shows an offline
     message instead of made-up text.
   ===================================================================== */
const TAJWEED_NAMES = {
  ham_wasl: 'همزة وصل', laam_shamsiyah: 'لام شمسية', madda_normal: 'مد طبيعي',
  madda_permissible: 'مد جائز', madda_necessary: 'مد لازم', madda_obligatory: 'مد واجب',
  ghunnah: 'غُنّة', ikhfa: 'إخفاء', ikhfa_shafawi: 'إخفاء شفوي',
  idgham_with_ghunnah: 'إدغام بغُنّة', idgham_without_ghunnah: 'إدغام بغير غُنّة',
  idgham_shafawi: 'إدغام شفوي', iqlab: 'إقلاب', qalqalah: 'قلقلة'
};
const TAJWEED_DESC = {
  ham_wasl: 'همزة تُنطق عند البدء وتسقط عند الوصل.',
  laam_shamsiyah: 'لام (ال) لا تُنطق وتُدغم في الحرف الشمسي بعدها.',
  madda_normal: 'مد طبيعي بمقدار حركتين.',
  madda_permissible: 'مد جائز منفصل بمقدار ٢ أو ٤ أو ٥ حركات.',
  madda_necessary: 'مد لازم بمقدار ٦ حركات.',
  madda_obligatory: 'مد واجب متصل بمقدار ٤ أو ٥ حركات.',
  ghunnah: 'غُنّة بمقدار حركتين.',
  ikhfa: 'إخفاء النون الساكنة أو التنوين مع غُنّة.',
  ikhfa_shafawi: 'إخفاء الميم الساكنة مع غُنّة.',
  idgham_with_ghunnah: 'إدغام النون الساكنة أو التنوين بغُنّة.',
  idgham_without_ghunnah: 'إدغام النون الساكنة أو التنوين بغير غُنّة.',
  idgham_shafawi: 'إدغام الميم الساكنة في مثلها.',
  iqlab: 'قلب النون الساكنة أو التنوين ميمًا مع غُنّة.',
  qalqalah: 'قلقلة الحرف الساكن من حروف (قطب جد).'
};
function sanitizeTajweed(html) {
  return String(html || '')
    .replace(/<span class="end">.*?<\/span>/g, '')
    .replace(/<\/?(?!tajweed\b)[a-z][^>]*>/gi, '')
    .replace(/<tajweed class="([^"]*)">/g, (m, c) => {
      const cls = c.split(/\s+/).filter(x => TAJWEED_NAMES[x]).join(' ');
      return cls ? `<tajweed class="${cls}">` : '<tajweed>';
    });
}
async function fetchJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.json();
}
/* External-content cache (tafsir / tajweed / word gloss) with an oldest-first
   cap, so it can never grow without bound in localStorage. */
const EXT_CACHE_MAX = 30;
function cacheExtSet(key, val) {
  let idx = store.get('extCache', []);
  if (!Array.isArray(idx)) idx = [];
  idx = idx.filter(k => k !== key);
  while (idx.length >= EXT_CACHE_MAX) { const old = idx.shift(); try { localStorage.removeItem('ams:' + old); } catch { /* ignore */ } }
  idx.push(key);
  store.set('extCache', idx);
  store.set(key, val);
  if (store.get(key, null) === null) {   /* write was dropped (quota): evict and retry once */
    while (idx.length > 1) { const old = idx.shift(); try { localStorage.removeItem('ams:' + old); } catch { /* ignore */ } }
    store.set('extCache', idx);
    store.set(key, val);
  }
}
async function getTafsirSurah(n) {
  const key = 'tafsir:' + n;
  const cached = store.get(key, null);
  if (cached) return cached;
  const d = await fetchJSON(`https://api.alquran.cloud/v1/surah/${n}/ar.muyassar`);
  const ayahs = d?.data?.ayahs || null;
  if (ayahs) cacheExtSet(key, ayahs);
  return ayahs;
}
async function getTajweedChapter(n) {
  const key = 'tajweed:' + n;
  const cached = store.get(key, null);
  if (cached) return cached;
  const d = await fetchJSON(`https://api.quran.com/api/v4/quran/verses/uthmani_tajweed?chapter_number=${n}`);
  const verses = d?.verses || null;
  if (verses) cacheExtSet(key, verses);
  return verses;
}
async function getWordGloss(s, a) {
  const key = `words:${s}:${a}`;
  const cached = store.get(key, null);
  if (cached) return cached;
  const d = await fetchJSON(`https://api.quran.com/api/v4/verses/by_key/${s}:${a}?words=true`);
  const words = (d?.verse?.words || []).filter(w => w.char_type_name === 'word');
  if (words.length) cacheExtSet(key, words);
  return words;
}
async function openWordSheet(s, a, wi) {
  const q = await loadQuran();
  const sr = q[s - 1];
  if (!sr) return;
  const ayahText = sr.v[a - 1];
  const words = ayahText.split(' ');
  const idx = Math.min(Math.max(wi || 0, 0), words.length - 1);
  const word = words[idx];
  openDialog(word, `
    <p class="muted" style="margin:0">${esc(surahName(sr))}، الآية ${AR(a)} — الكلمة ${AR(idx + 1)} من ${AR(words.length)}</p>
    <section class="set-card"><h2 class="pv-h">الكلمة</h2><div id="w-word"><p class="muted">جارٍ التحميل…</p></div></section>
    <section class="set-card"><h2 class="pv-h">الآية</h2><p class="ay-text" style="font-family:var(--quran);font-size:22px;line-height:2;margin:0">${esc(ayahText)} ﴿${AR(a)}﴾</p></section>
    <section class="set-card"><h2 class="pv-h">أحكام التجويد في الآية</h2><div id="w-tajweed"><p class="muted">جارٍ التحميل…</p></div></section>
    <section class="set-card"><h2 class="pv-h">تفسير الآية (الميسّر)</h2><div id="w-tafsir"><p class="muted">جارٍ التحميل…</p></div></section>
    <p class="muted" style="font-size:12.5px;margin:0">شرح الكلمة بالإنجليزية من Quran.com لعدم توفر شرح عربي موثوق لكل كلمة، والتفسير من «التفسير الميسّر» عبر AlQuran Cloud.</p>`);
  const $id = id => document.getElementById(id);
  // Word gloss
  getWordGloss(s, a).then(ws => {
    const el = $id('w-word'); if (!el) return;
    const w = ws[idx];
    el.innerHTML = w
      ? `<p style="font-family:var(--quran);font-size:26px;margin:0 0 6px">${esc(word)}</p>
         <p style="margin:0">النطق: <b dir="ltr">${esc(w.transliteration?.text || '—')}</b></p>
         <p style="margin:6px 0 0">المعنى بالإنجليزية: <b dir="ltr">${esc(w.translation?.text || '—')}</b></p>`
      : '<p class="muted">لا يوجد شرح متوفر لهذه الكلمة.</p>';
  }).catch(() => { const el = $id('w-word'); if (el) el.innerHTML = '<p class="muted">تعذّر تحميل شرح الكلمة دون اتصال بالإنترنت.</p>'; });
  // Tajweed
  getTajweedChapter(s).then(vs => {
    const el = $id('w-tajweed'); if (!el) return;
    const v = (vs || []).find(x => x.verse_key === `${s}:${a}`);
    if (!v) { el.innerHTML = '<p class="muted">لا توجد بيانات تجويد لهذه الآية.</p>'; return; }
    const html = sanitizeTajweed(v.text_uthmani_tajweed);
    const classes = [...new Set([...html.matchAll(/class="([^"]+)"/g)].flatMap(m => m[1].split(/\s+/)))].filter(c => TAJWEED_NAMES[c]);
    el.innerHTML = `<p style="font-family:var(--quran);font-size:22px;line-height:2.1;margin:0 0 10px">${html}</p>` +
      (classes.length ? classes.map(c => `<p style="margin:6px 0"><b>${TAJWEED_NAMES[c]}</b> — ${TAJWEED_DESC[c] || ''}</p>`).join('') : '<p class="muted">لا أحكام تجويد مميزة في هذه الآية.</p>');
  }).catch(() => { const el = $id('w-tajweed'); if (el) el.innerHTML = '<p class="muted">تعذّر تحميل أحكام التجويد دون اتصال بالإنترنت. جرّب بعد الاتصال، وستُحفظ للسور التي زرتها.</p>'; });
  // Tafsir
  getTafsirSurah(s).then(ayahs => {
    const el = $id('w-tafsir'); if (!el) return;
    const t = (ayahs || []).find(x => x.numberInSurah === a);
    el.innerHTML = t ? `<p style="margin:0;line-height:2">${esc(t.text)}</p>` : '<p class="muted">لا يوجد تفسير متوفر لهذه الآية.</p>';
  }).catch(() => { const el = $id('w-tafsir'); if (el) el.innerHTML = '<p class="muted">تعذّر تحميل التفسير دون اتصال بالإنترنت. جرّب بعد الاتصال، وسيُحفظ للسور التي زرتها.</p>'; });
}

function openDialog(title, html, mount) {
  closeDialog();
  const d = document.createElement('div');
  d.id = 'dlg';
  d.innerHTML = `<div class="dlg-bg"></div><section class="dlg-pn" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <div class="dlg-grab"></div>
    <div class="dlg-hd"><h2>${esc(title)}</h2><button class="dlg-x" type="button" aria-label="إغلاق">✕</button></div>
    <div class="dlg-bd">${html}</div></section>`;
  document.body.appendChild(d);
  document.body.classList.add('no-scroll');
  $('.dlg-bg', d).onclick = closeDialog;
  $('.dlg-x', d).onclick = closeDialog;
  document.addEventListener('keydown', dlgKey);
  if (mount) mount(d);
  $('.dlg-x', d).focus();
}
function chooseCity(i) {
  const c = CITIES[i]; if (!c) return;
  S.method = c.m; saveS();
  setLoc({ n: c.n, lat: c.lat, lng: c.lng, tz: c.tz });
}

/* ---------- manual location picker: country → governorate → region + search ----------
   One component used in Settings and in the location dialog (same HTML, same
   logic, different id prefix). Syrian regions live in data/syria-regions.json,
   loaded lazily on first open so boot stays light. */
let SYRIA = null; /* { governorates: [{ n, lat, lng, places: [{ n, lat, lng, approx? }] }] } */
async function loadSyria() {
  if (SYRIA) return SYRIA;
  try {
    const r = await fetch('data/syria-regions.json');
    if (!r.ok) throw 0;
    SYRIA = await r.json();
  } catch { SYRIA = { governorates: [] }; }
  return SYRIA;
}
function locPickerHTML(p) {
  return `
  <div class="loc-picker">
    <label class="field">ابحث عن مدينة أو منطقة…
      <input type="search" id="${p}-search" placeholder="ابحث عن مدينة أو منطقة…" autocomplete="off"></label>
    <div class="loc-results" id="${p}-results" hidden></div>
    <label class="field">الدولة
      <select id="${p}-country"><option value="">— اختر —</option></select></label>
    <label class="field" id="${p}-gov-wrap" hidden>المحافظة
      <select id="${p}-gov"><option value="">— اختر —</option></select></label>
    <label class="field" id="${p}-region-wrap" hidden>المنطقة / المدينة
      <select id="${p}-region"><option value="">— اختر —</option></select></label>
  </div>`;
}
/* All pickable places: Syrian regions (with governorate) + world cities. */
function allPlaces() {
  const sy = (SYRIA?.governorates || []).flatMap(g => g.places.map(pl => ({
    n: pl.n, gov: g.n, country: 'سوريا', lat: pl.lat, lng: pl.lng, approx: !!pl.approx
  })));
  const cities = CITIES.map((c, i) => ({ n: c.n, gov: null, country: c.c, lat: c.lat, lng: c.lng, cityIdx: i }));
  return [...sy, ...cities];
}
function selectPlace(h) {
  if (h.cityIdx != null) { chooseCity(h.cityIdx); return; }
  /* Syrian region: name «المنطقة، المحافظة» (just the name when the region
     is the governorate capital itself), Asia/Damascus, MWL method. */
  S.method = 'MuslimWorldLeague'; saveS();
  setLoc({ n: h.n === h.gov ? h.n : `${h.n}، ${h.gov}`, lat: h.lat, lng: h.lng, tz: 'Asia/Damascus' });
}
async function bindLocPicker(p, onSelect) {
  const $ = id => document.getElementById(p + '-' + id);
  const sy = await loadSyria();
  const countries = ['سوريا', ...new Set(CITIES.map(c => c.c))];
  $('country').innerHTML = '<option value="">— اختر —</option>' + countries.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('');
  let regionList = []; /* places currently offered in the region select */
  const fill = (el, items) => { el.innerHTML = '<option value="">— اختر —</option>' + items.map((x, i) => `<option value="${i}">${esc(x.n)}</option>`).join(''); };
  $('search').addEventListener('input', () => {
    const v = norm($('search').value);
    const res = $('results');
    if (v.length < 2) { res.hidden = true; res.innerHTML = ''; return; }
    const hits = allPlaces().filter(x => norm(x.n).includes(v) || (x.gov && norm(x.gov).includes(v))).slice(0, 8);
    if (!hits.length) { res.hidden = true; res.innerHTML = ''; return; }
    res.hidden = false;
    res.innerHTML = hits.map((h, i) => `<button type="button" class="loc-result" data-i="${i}">${esc(h.n)} — ${h.gov ? esc(h.gov) + ' — ' : ''}${esc(h.country)}</button>`).join('');
    res.querySelectorAll('.loc-result').forEach(b => b.onclick = () => { selectPlace(hits[+b.dataset.i]); onSelect && onSelect(); });
  });
  $('country').addEventListener('change', () => {
    const c = $('country').value;
    $('gov-wrap').hidden = true; $('region-wrap').hidden = true;
    $('gov').innerHTML = '<option value="">— اختر —</option>';
    $('region').innerHTML = '<option value="">— اختر —</option>';
    regionList = [];
    if (c === 'سوريا') {
      $('gov-wrap').hidden = false;
      fill($('gov'), sy.governorates);
    } else if (c) {
      regionList = CITIES.map((cc, i) => ({ ...cc, cityIdx: i })).filter(cc => cc.c === c);
      $('region-wrap').hidden = false;
      fill($('region'), regionList);
    }
  });
  $('gov').addEventListener('change', () => {
    const g = sy.governorates[+$('gov').value];
    $('region-wrap').hidden = true;
    $('region').innerHTML = '<option value="">— اختر —</option>';
    regionList = [];
    if (!g) return;
    regionList = g.places.map(pl => ({ n: pl.n, gov: g.n, country: 'سوريا', lat: pl.lat, lng: pl.lng, approx: !!pl.approx }));
    $('region-wrap').hidden = false;
    fill($('region'), regionList);
  });
  $('region').addEventListener('change', () => {
    const h = regionList[+$('region').value];
    if (!h) return;
    selectPlace(h);
    onSelect && onSelect();
  });
}
function openLocationSheet() {
  openDialog('الموقع', `
    <div class="dlg-row"><span class="muted">الموقع الحالي</span><strong>${esc(loc.n)}${loc.fallback ? ' (افتراضي)' : ''}</strong></div>
    <button class="btn primary ico-btn" id="dl-geo" type="button">${PIN}استخدم موقعي الحالي</button>
    ${locPickerHTML('dl')}
    <p class="muted dlg-note">عند استخدام موقعك الحالي تُرسَل إحداثياتك إلى خدمة Nominatim التابعة لـ OpenStreetMap لمعرفة اسم الحي والمدينة والمحافظة فقط. اختيار مدينة يدويًا لا يرسل موقعك إلى أي جهة.</p>
    <p class="muted dlg-note">طريقة الحساب: ${esc(METHODS[S.method])}. يمكن تغييرها من الإعدادات.</p>`, d => {
    $('#dl-geo', d).onclick = () => useMyLocation(() => { closeDialog(); route(); });
    bindLocPicker('dl', () => { toast('تم تحديد المدينة وطريقة الحساب'); closeDialog(); route(); });
  });
}
function nextAdhanText() {
  const now = nowD(), cand = [];
  for (const off of [0, 1]) {
    const T = calc(addDays(now, off));
    for (const p of PRAYERS) if (p.adhan && S.adhan[p.k] && T[p.k] > now) cand.push({ n: p.n, at: T[p.k] });
  }
  cand.sort((a, b) => a.at - b.at);
  const x = cand[0];
  if (!x) return 'لا توجد تنبيهات مفعّلة.';
  const sec = Math.floor((x.at - now) / 1000), hh = Math.floor(sec / 3600), mm = Math.floor(sec % 3600 / 60);
  return `التنبيه القادم: ${x.n} بعد ${hh ? AR(hh) + ' س ' : ''}${AR(mm)} د`;
}
function permState() {
  if (!('Notification' in window)) return ['غير مدعومة في هذا المتصفح', 'off'];
  return { granted: ['مفعّلة', 'on'], denied: ['محظورة من إعدادات المتصفح', 'off'], default: ['غير مفعّلة بعد', 'off'] }[Notification.permission];
}
function openNotifSheet() {
  const [txt, st] = permState();
  const granted = 'Notification' in window && Notification.permission === 'granted';
  openDialog('الإشعارات والأذان', `
    <div class="dlg-row"><span>حالة الإشعارات</span><b class="pill ${st}" id="dn-state">${txt}</b></div>
    <button class="btn primary" id="dn-ask" type="button" ${granted || !('Notification' in window) ? 'hidden' : ''}>تفعيل الإشعارات</button>
    <div class="dn-list">${PRAYERS.filter(p => p.adhan).map(p => `
      <div class="switch-row"><label for="dn-${p.k}">أذان ${p.n}</label><input class="switch" type="checkbox" id="dn-${p.k}" data-k="${p.k}" ${S.adhan[p.k] ? 'checked' : ''}></div>`).join('')}</div>
    <div class="switch-row"><label for="dn-sound">تشغيل صوت الأذان</label><input class="switch" type="checkbox" id="dn-sound" ${S.adhanSound ? 'checked' : ''}></div>
    <p class="dlg-next" id="dn-next">${nextAdhanText()}</p>
    <button class="btn" id="dn-test" type="button">تجربة الأذان</button>
    <a class="btn" id="dn-pick" href="#/adhans" style="text-align:center;text-decoration:none">اختيار صوت الأذان</a>
    <p class="muted dlg-note">الأذان والإشعار يعملان والتطبيق مفتوح أو في الخلفية. المتصفحات لا تضمن التنبيه والتطبيق مغلق تمامًا.</p>`, d => {
    const refresh = () => { const [t2, s2] = permState(); const el = $('#dn-state', d); el.textContent = t2; el.className = 'pill ' + s2; $('#dn-ask', d).hidden = Notification.permission === 'granted'; paintAppbar(); };
    $('#dn-ask', d).onclick = async () => { await askNotifications(); refresh(); };
    $$('input[data-k]', d).forEach(i => i.addEventListener('change', async () => {
      S.adhan[i.dataset.k] = i.checked; saveS(); scheduleAdhan();
      $('#dn-next', d).textContent = nextAdhanText();
      if (i.checked && 'Notification' in window && Notification.permission === 'default') { await askNotifications(); refresh(); }
    }));
    $('#dn-sound', d).addEventListener('change', e => { S.adhanSound = e.target.checked; saveS(); scheduleAdhan(); });
    $('#dn-pick', d).addEventListener('click', () => closeDialog());
    $('#dn-test', d).onclick = () => { notify('تجربة الأذان', 'هكذا سيظهر التنبيه'); playAdhan('تجربة الأذان'); };
  });
}

/* =====================================================================
   Adhkar & Duas (texts from Hisn al-Muslim) + Quranic duas
   ===================================================================== */
let ADHKAR = null;
async function loadAdhkar() {
  if (ADHKAR) return ADHKAR;
  ADHKAR = await fetch('data/adhkar.json').then(r => r.json());
  return ADHKAR;
}
/* [surah, ayah] or [surah, from, to]; the text is taken from the app's own Quran data */
const Q_DUAS = [[2, 127], [2, 128], [2, 201], [2, 250], [2, 286], [3, 8], [3, 16], [3, 147], [3, 193], [7, 23], [10, 85],
  [14, 40], [14, 41], [17, 24], [18, 10], [20, 25, 28], [21, 87], [23, 118], [25, 74], [27, 19], [28, 16], [28, 24],
  [46, 15], [59, 10], [60, 5], [66, 8]];
function quranDuas(q) {
  const clean = t => t.replace(/[\u06DE\u06E9]/g, '').trim();
  return {
    i: 'q', t: 'أدعية من القرآن الكريم', k: 'd',
    v: Q_DUAS.map(([sn, a, b]) => {
      const sr = q[sn - 1], to = b || a;
      const text = sr.v.slice(a - 1, to).map(clean).join(' ');
      return { t: `﴿${text}﴾`, c: 1, r: b ? `${surahName(sr)}، الآيات ${AR(a)}–${AR(b)}` : `${surahName(sr)}، الآية ${AR(a)}` };
    })
  };
}
const adkStore = {
  get() {
    const day = dayKey(nowD());
    const s = store.get('adk', null);
    return s && s.day === day ? s : { day, p: {} };
  },
  save(s) { store.set('adk', s); }
};
const adkDone = (cat, kind, st) => {
  const c = st.p[kind + ':' + cat.i];
  return !!c && cat.v.every((it, i) => (c[i] || 0) >= it.c);
};

async function viewCollection(root, kind) {
  /* render as soon as adhkar.json loads; the Quran (1.3MB) is only needed
     for the "duas from the Quran" section and loads in the background */
  const all = await loadAdhkar();
  const cats = all.filter(c => c.k === kind);
  const base = kind === 'a' ? '#/adhkar' : '#/duas';
  const title = kind === 'a' ? 'الأذكار' : 'الأدعية';
  const st = adkStore.get();

  let featured = '';
  if (kind === 'a') {
    const now = nowD(), T = calc(now);
    let id = 2, label = 'أذكار النوم', note = 'قبل أن تنام';
    if (now >= T.fajr && now < T.dhuhr) { id = 1; label = 'أذكار الصباح'; note = 'الآن وقت أذكار الصباح'; }
    else if (now >= T.asr && now < T.isha) { id = 1; label = 'أذكار المساء'; note = 'الآن وقت أذكار المساء'; }
    featured = `<a class="adk-feat" href="${base}/${id}"><span class="mi">${TOOL_ICONS.adhkar}</span><span><small>${note}</small><strong>${label}</strong></span></a>`;
  }

  root.innerHTML = `<div class="stack">
    <a class="back" href="#/">‹ الرئيسية</a>
    <div><h1>${title}</h1><p class="muted" style="margin:6px 0 0">${kind === 'a' ? 'أذكار اليوم والليلة، مع عدّاد لكل ذكر.' : 'أدعية لمختلف المناسبات من القرآن والسنة.'}</p></div>
    ${featured}
    <div class="search-bar"><input id="adk-q" type="search" placeholder="ابحث في ${title}" aria-label="بحث" autocomplete="off"></div>
    <div class="adk-grid" id="adk-grid"></div>
    <p class="muted" style="font-size:12.5px;margin:0">النصوص من كتاب «حصن المسلم» للشيخ سعيد القحطاني، ضمن مجموعة بيانات مفتوحة؛ راجع الكتاب للتأكد من النص.</p>
  </div>`;

  const grid = $('#adk-grid');
  const card = c => {
    const n = c.v.length;
    const done = kind === 'a' && adkDone(c, kind, st);
    return `<a class="adk-card${done ? ' done' : ''}" href="${base}/${esc(c.i)}"><b>${esc(c.t)}</b><small>${AR(n)} ${n === 1 ? 'نص' : 'نصوص'}${done ? ' ✓' : ''}</small></a>`;
  };
  const paint = term => {
    const t = norm(term || '');
    const list = t ? cats.filter(c => norm(c.t).includes(t) || c.v.some(i => norm(i.t).includes(t))) : cats;
    grid.innerHTML = list.length ? list.map(card).join('') : '<p class="muted">لا نتائج. جرّب كلمة أخرى.</p>';
  };
  let tm;
  $('#adk-q').addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(() => paint(e.target.value), 150); });
  paint('');
  if (kind === 'd') loadQuran().then(q => { cats.unshift(quranDuas(q)); paint($('#adk-q').value); }).catch(() => { /* duas section stays hidden offline */ });
}

async function viewAdhkarCat(root, kind, id) {
  const all = await loadAdhkar();
  /* only the "duas from the Quran" section needs the Quran data */
  const cat = id === 'q' ? quranDuas(await loadQuran()) : all.find(c => String(c.i) === id);
  const base = kind === 'a' ? '#/adhkar' : '#/duas';
  if (!cat) { location.hash = base; return; }
  const key = kind + ':' + cat.i;
  const st = adkStore.get();
  const counts = (st.p[key] || []).slice();
  while (counts.length < cat.v.length) counts.push(0);

  root.innerHTML = `<div class="stack">
    <a class="back" href="${base}">‹ ${kind === 'a' ? 'الأذكار' : 'الأدعية'}</a>
    <h1 class="adk-title">${esc(cat.t)}</h1>
    <div class="adk-prog"><div class="bar" aria-hidden="true"><i id="adk-bar"></i></div><span id="adk-txt" class="muted"></span><button class="btn small" id="adk-reset" type="button">إعادة</button></div>
    <div class="adk-list" id="adk-list">${cat.v.map((it, i) => `
      <article class="adk-item" data-i="${i}">
        <p class="adk-text">${esc(it.t)}</p>
        ${it.r ? `<div class="adk-ref">${esc(it.r)}</div>` : ''}
        <button class="adk-count" type="button"></button>
      </article>`).join('')}</div>
  </div>`;

  const items = $$('.adk-item', root);
  const paint = () => {
    let doneN = 0;
    items.forEach((el, i) => {
      const it = cat.v[i], c = counts[i], done = c >= it.c;
      if (done) doneN++;
      el.classList.toggle('done', done);
      const b = $('.adk-count', el);
      b.setAttribute('aria-label', done ? 'تمّ، اضغط للإعادة' : 'عدّ');
      b.innerHTML = done ? '<span class="n">✓</span><small>تمّ</small>'
        : it.c > 1 ? `<span class="n">${AR(it.c - c)}</span><small>متبقٍ من ${AR(it.c)}</small>`
        : '<span class="n">تمّ</span><small>اضغط بعد القراءة</small>';
    });
    $('#adk-bar').style.width = (doneN / cat.v.length * 100) + '%';
    $('#adk-txt').textContent = `${AR(doneN)} من ${AR(cat.v.length)}`;
    return doneN;
  };
  const save = () => { const s = adkStore.get(); s.p[key] = counts; adkStore.save(s); };
  $('#adk-list').addEventListener('click', e => {
    const b = e.target.closest('.adk-count');
    if (!b) return;
    const i = +b.closest('.adk-item').dataset.i, it = cat.v[i];
    if (counts[i] >= it.c) counts[i] = 0; else counts[i]++;
    if (navigator.vibrate) navigator.vibrate(counts[i] >= it.c ? [40, 30, 40] : 10);
    save();
    if (paint() === cat.v.length && counts[i] >= it.c && cat.v.length > 1) toast('أتممت هذا القسم. تقبّل الله منك');
  });
  $('#adk-reset').onclick = () => { counts.fill(0); save(); paint(); window.scrollTo(0, 0); };
  paint();
}

/* ---------- View: choose the adhan (preview before picking) ---------- */
function viewAdhans(root) {
  root.innerHTML = `<div class="stack">
    <a class="back" href="#/settings">‹ الإعدادات</a>
    <div><h1>اختيار الأذان</h1><p class="muted" style="margin:6px 0 0">جرّب كل أذان قبل أن تختاره. المختار هو الذي يُشغَّل وقت الصلاة. أذانا الفجر لهما زر «للفجر» ويُشغَّلان في صلاة الفجر فقط.</p></div>
    <div class="adhan-list">${ADHANS.map(a => `
      <div class="adhan-item" data-id="${a.id}">
        <button class="adhan-play" type="button" aria-label="تجربة ${a.name}"><span class="ic">▶</span></button>
        <div class="adhan-info"><strong>${a.name}</strong><small>${a.note || ''}</small></div>
        <button class="adhan-dl dl-badge" type="button" aria-label="تحميل ${a.name}"></button>
        <button class="adhan-sel" type="button"></button>
      </div>`).join('')}</div>
    <p class="muted" style="font-size:12.5px;margin:0">التسجيلات تُبَثّ من موقع AlAdhan.com (Islamic Network) وتحتاج اتصالًا بالإنترنت. إذا تعذّر تحميل أذان يظهر عليه «تعذّر التحميل»، وتُشغَّل نغمة التنبيه القصيرة. الأذان الذي تحمّله بزر التحميل الدائري يُحفَظ على جهازك (✓) ويُشغَّل دون إنترنت، والأذان الذي تستمع إليه يُحفَظ تلقائيًا. حقوق التسجيلات لمؤذّنيها.</p>
  </div>`;
  const paint = () => $$('.adhan-item', root).forEach(el => {
    const id = el.dataset.id, a = adhanById(id), on = ADH.id === id, sel = S.adhanId === id;
    el.classList.toggle('playing', on);
    el.classList.toggle('sel', sel || (a.fajr && S.fajrAdhan === id));
    el.classList.toggle('bad', BAD_ADHAN.has(id));
    const loading = ADH.loading && ADH.id === id;
    el.classList.toggle('loading', loading);
    $('.adhan-play', el).disabled = loading;
    $('.adhan-sel', el).disabled = loading;
    $('.ic', el).textContent = on ? (ADH.loading ? '…' : '■') : '▶';
    $('small', el).textContent = BAD_ADHAN.has(id) ? 'تعذّر التحميل، تحقق من الاتصال' : (loading ? 'جارٍ تحميل الأذان…' : (a.note || ''));
    const dl = $('.adhan-dl', el);
    dl.hidden = !!(a.chime || a.id === 'local');
    const downloading = ADH.dlId === id && !loading && ADH.pct < 100;
    dl.disabled = downloading;
    const saved = isAdhanDownloaded(id);
    dl.innerHTML = downloading ? dlBadgeHTML({ pct: ADH.pct }) : saved ? dlBadgeHTML('done') : dlBadgeHTML('idle');
    dl.classList.toggle('done', saved && !downloading);
    if (downloading) $('small', el).textContent = 'جارٍ التحميل…';
    $('.adhan-sel', el).textContent = a.fajr ? (S.fajrAdhan === id ? '✓ للفجر' : 'للفجر') : (sel ? '✓ المختار' : 'اختيار');
  });
  root.addEventListener('click', async e => {
    const item = e.target.closest('.adhan-item');
    if (!item) return;
    const id = item.dataset.id, a = adhanById(id);
    if (e.target.closest('.adhan-dl')) {
      if (isAdhanDownloaded(id)) { playAdhan('تجربة: ' + a.name, id, true); return; }
      const ok = await downloadAdhanFile(id);
      if (ok) { toast('تم حفظ الأذان — يعمل دون إنترنت'); playAdhan('تجربة: ' + a.name, id, true); }
      else toast('تعذّر تحميل الأذان. تحقق من الاتصال.');
      return;
    }
    if (e.target.closest('.adhan-play')) {
      if (ADH.id === id) stopAdhan(); else playAdhan('تجربة: ' + a.name, id, true);
    } else if (e.target.closest('.adhan-sel')) {
      if (a.fajr) { S.fajrAdhan = S.fajrAdhan === id ? 'same' : id; saveS(); paint(); toast(S.fajrAdhan === id ? 'سيُشغَّل هذا الأذان في صلاة الفجر' : 'أذان الفجر: نفس الأذان المختار'); }
      else { S.adhanId = id; saveS(); paint(); toast('تم اختيار: ' + a.name); }
    }
  });
  window.addEventListener('adhanchange', paint);
  paint();
  /* prune "downloaded" flags whose file is no longer in the media cache
     (e.g. the browser cleared storage) so ✓ never lies */
  (async () => {
    const saved = adhansDownloaded();
    if (!saved.length) return;
    const keep = [];
    for (const id of saved) {
      const a = adhanById(id);
      let has = false;
      for (const u of (a?.urls || [])) { if (await isMediaCached(new URL(u, document.baseURI).href)) { has = true; break; } }
      if (has) keep.push(id);
    }
    if (keep.length !== saved.length) { store.set('adhans:downloaded', keep); paint(); }
  })();
  /* no preload on open: the chosen adhan downloads when played, or 5 min before prayer (scheduleAdhan) */
  return () => { window.removeEventListener('adhanchange', paint); if (ADH.preview) stopAdhan(); };
}

/* =====================================================================
   Quiz (اختبارات القرآن) — #/quiz
   Adapted from the standalone quiz app the user sent. What changed:
   - verse text comes from data/quran.json (loadQuran) — the quiz app's
     reading files (2.1MB of verse text + tajweed) were NOT copied.
   - surah metadata (names, type, nicknames) from data/quiz/metadata.js,
     loaded once via a script tag (window.QUIZ_METADATA).
   - verse page/position (type 15) from data/quiz/surahs-quiz/NNN.js,
     loaded only when a type-15 question needs that surah
     (window.QUIZ_SURAH_DATA[id]).
   - tajweed rules (type 14) from the compact data/quiz/tajweed.json
     index [surah, ayah, word, rule], loaded lazily.
   - type 13 (تشكيل الآية) is dropped: the original listed it but never
     implemented it (its questions fell back to type 1).
   - type 10 (مكية/مدنية) bug fixed: the original shuffled the two
     answers but kept a pre-shuffle correct index.
   Storage: ams:quiz:settings / ams:quiz:history (via store).
   ===================================================================== */
const QUIZ_JUZ_MAP = {
  1: [1, 2], 2: [2], 3: [2, 3], 4: [3, 4], 5: [4],
  6: [4, 5], 7: [5, 6], 8: [6, 7], 9: [7, 8], 10: [8, 9],
  11: [9, 10, 11], 12: [11, 12], 13: [12, 13, 14], 14: [15, 16],
  15: [17, 18], 16: [18, 19, 20], 17: [21, 22], 18: [23, 24, 25],
  19: [26, 27], 20: [27, 28, 29], 21: [29, 30, 31, 32, 33],
  22: [33, 34, 35, 36], 23: [37, 38, 39], 24: [39, 40, 41],
  25: [41, 42, 43, 44, 45], 26: [46, 47, 48, 49, 50, 51],
  27: [51, 52, 53, 54, 55, 56, 57], 28: [58, 59, 60, 61, 62, 63, 64, 65, 66],
  29: [67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77],
  30: [78, 79, 80, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 92, 93, 94, 95, 96, 97, 98, 99, 100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114]
};
const QUIZ_TYPES = [
  { id: 1, text: 'هذه الآية من أي سورة؟' },
  { id: 2, text: 'الآية التالية لهذه الآية' },
  { id: 3, text: 'الآية السابقة لهذه الآية' },
  { id: 4, text: 'ما السورة السابقة لسورة معينة؟' },
  { id: 5, text: 'ما السورة التالية لسورة معينة؟' },
  { id: 6, text: 'بماذا تنتهي هذه الآية؟' },
  { id: 7, text: 'بماذا تبدأ هذه الآية؟' },
  { id: 8, text: 'أكمل الآية الناقصة' },
  { id: 9, text: 'كم عدد آيات السورة؟' },
  { id: 10, text: 'هل السورة مكية أم مدنية؟' },
  { id: 11, text: 'ما ترتيب السورة في المصحف؟' },
  { id: 12, text: 'ما السورة التي تُسمى بلقب معين؟' },
  { id: 14, text: 'ما حكم التجويد في الكلمة؟' },
  { id: 15, text: 'أين تقع هذه الآية في الصفحة؟' }
];
const QUIZ_TAJWEED_RULES = ['مد لازم', 'مد واجب متصل', 'مد جائز منفصل', 'مد طبيعي', 'إخفاء', 'إدغام', 'قلقلة', 'تفخيم الراء'];
/* mushaf page positions (the two *-center values occur once each in the
   whole Quran, so type-15 questions only use the six main ones) */
const QUIZ_POSITIONS = [
  ['top-right', 'أعلى الصفحة يمينًا'], ['top-left', 'أعلى الصفحة يسارًا'],
  ['mid-right', 'وسط الصفحة يمينًا'], ['mid-left', 'وسط الصفحة يسارًا'],
  ['bottom-right', 'أسفل الصفحة يمينًا'], ['bottom-left', 'أسفل الصفحة يسارًا']
];
const quizShuffle = a => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[x[i], x[j]] = [x[j], x[i]]; } return x; };
const quizPick = (a, n) => quizShuffle(a).slice(0, Math.min(n, a.length));
const quizFmtTime = s => `${Math.floor(s / 60)}:${pad(s % 60)}`;
const quizLoadedScripts = new Set();
function quizLoadScript(src) {
  return new Promise((res, rej) => {
    if (quizLoadedScripts.has(src)) return res();
    if (document.querySelector(`script[src="${src}"]`)) { quizLoadedScripts.add(src); return res(); }
    const el = document.createElement('script');
    el.src = src;
    el.onload = () => { quizLoadedScripts.add(src); res(); };
    el.onerror = () => rej(new Error('failed to load ' + src));
    document.head.appendChild(el);
  });
}
let quizMetaCache = null;
async function quizMeta() {
  if (!quizMetaCache) { await quizLoadScript('data/quiz/metadata.js'); quizMetaCache = window.QUIZ_METADATA || []; }
  return quizMetaCache;
}
async function quizSurahData(id) {
  const reg = window.QUIZ_SURAH_DATA || {};
  if (reg[id]) return reg[id];
  await quizLoadScript(`data/quiz/surahs-quiz/${pad(id, 3)}.js`);
  return (window.QUIZ_SURAH_DATA || {})[id] || null;
}
let quizTajweedCache = null;
async function quizTajweed() {
  if (!quizTajweedCache) quizTajweedCache = await fetch('data/quiz/tajweed.json').then(r => r.json());
  return quizTajweedCache;
}
const quizSurahName = (meta, id) => (meta.find(m => m.id === id) || {}).name || `سورة ${id}`;
const quizVerse = (s, a) => QURAN[s - 1].v[a - 1];
const quizVerseCount = s => QURAN[s - 1].v.length;
const quizVerseHtml = t => `<div class="qz-verse">«${t}»</div>`;

/* One question, or null when this type can't be built from the pool.
   Verse text always comes from data/quran.json. */
async function quizBuildQuestion(type, pool, meta) {
  const randSurah = () => pool[Math.floor(Math.random() * pool.length)];
  const randVerseOf = s => { const a = Math.floor(Math.random() * quizVerseCount(s)) + 1; return { s, a, t: quizVerse(s, a) }; };
  switch (type) {
    case 1: {
      const s = randSurah(), v = randVerseOf(s);
      const opts = quizShuffle([s, ...quizPick(pool.filter(id => id !== s), 3)]);
      if (opts.length < 2) return null;
      return { type, prompt: `${quizVerseHtml(v.t)}<p>هذه الآية من أي سورة؟</p>`, answers: opts.map(id => quizSurahName(meta, id)), correct: opts.indexOf(s), surahId: s };
    }
    case 2:
    case 3: {
      const s = randSurah();
      if (quizVerseCount(s) < 4) return null;
      const n = quizVerseCount(s);
      const idx = type === 2 ? Math.floor(Math.random() * (n - 1)) : Math.floor(Math.random() * (n - 1)) + 1;
      const cur = quizVerse(s, idx + 1), other = quizVerse(s, type === 2 ? idx + 2 : idx);
      const wrong = quizPick(QURAN[s - 1].v.filter((_, i) => i !== (type === 2 ? idx + 1 : idx - 1)), 3);
      if (wrong.length < 3) return null;
      const opts = quizShuffle([other, ...wrong]);
      return { type, prompt: `${quizVerseHtml(cur)}<p>${type === 2 ? 'ما الآية التالية مباشرة؟' : 'ما الآية السابقة مباشرة؟'}</p>`, answers: opts.map(t => `<span class="qz-ans-verse">${t}</span>`), correct: opts.indexOf(other), surahId: s };
    }
    case 4:
    case 5: {
      const s = randSurah(), target = type === 4 ? s - 1 : s + 1;
      if (target < 1 || target > 114) return null;
      const wrong = quizPick(pool.filter(id => id !== target && id !== s), 3);
      if (wrong.length < 3) return null;
      const opts = quizShuffle([target, ...wrong]);
      return { type, prompt: `ما هي السورة ${type === 4 ? 'السابقة' : 'التالية'} لسورة <strong>${quizSurahName(meta, s)}</strong> مباشرة في المصحف؟`, answers: opts.map(id => quizSurahName(meta, id)), correct: opts.indexOf(target), surahId: s };
    }
    case 6:
    case 7: {
      const s = randSurah(), v = randVerseOf(s), words = v.t.split(' ');
      if (words.length < 4) return null;
      const frag = type === 6 ? words.slice(-2).join(' ') : words.slice(0, 2).join(' ');
      const shown = type === 6 ? words.slice(0, -2).join(' ') + ' ...' : '... ' + words.slice(2).join(' ');
      const wrong = [];
      for (let k = 0; k < 12 && wrong.length < 3; k++) {
        const w = randVerseOf(randSurah()).t.split(' ');
        if (w.length >= 2) { const f = type === 6 ? w.slice(-2).join(' ') : w.slice(0, 2).join(' '); if (f !== frag && !wrong.includes(f)) wrong.push(f); }
      }
      if (wrong.length < 3) return null;
      const opts = quizShuffle([frag, ...wrong]);
      return { type, prompt: `${quizVerseHtml(shown)}<p>${type === 6 ? 'بماذا تنتهي هذه الآية؟' : 'بماذا تبدأ هذه الآية؟'}</p>`, answers: opts.map(t => `<span class="qz-ans-verse">${t}</span>`), correct: opts.indexOf(frag), surahId: s };
    }
    case 8: {
      const s = randSurah(), v = randVerseOf(s), words = v.t.split(' ');
      if (words.length < 4) return null;
      const hi = Math.floor(Math.random() * (words.length - 2)) + 1, hidden = words[hi];
      const wrong = [];
      for (let k = 0; k < 12 && wrong.length < 3; k++) {
        const w = randVerseOf(randSurah()).t.split(' ');
        const cand = w[Math.floor(Math.random() * w.length)];
        if (cand !== hidden && !wrong.includes(cand)) wrong.push(cand);
      }
      if (wrong.length < 3) return null;
      const opts = quizShuffle([hidden, ...wrong]);
      const before = words.slice(0, hi).join(' '), after = words.slice(hi + 1).join(' ');
      return { type, prompt: `<div class="qz-verse">${before} <span class="qz-blank">؟؟؟</span> ${after}</div><p>اختر الكلمة الناقصة:</p>`, answers: opts.map(t => `<span class="qz-ans-verse">${t}</span>`), correct: opts.indexOf(hidden), surahId: s };
    }
    case 9: {
      const s = randSurah(), count = quizVerseCount(s);
      const set = new Set([count]);
      while (set.size < 4) set.add(Math.max(1, count + Math.floor(Math.random() * 30) - 15));
      const opts = quizShuffle([...set]);
      return { type, prompt: `كم عدد آيات سورة <strong>${quizSurahName(meta, s)}</strong>؟`, answers: opts.map(String), correct: opts.indexOf(count), surahId: s };
    }
    case 10: {
      const s = randSurah(), isMeccan = QURAN[s - 1].ty === 1;
      const opts = quizShuffle(['مكية', 'مدنية']);
      return { type, prompt: `هل سورة <strong>${quizSurahName(meta, s)}</strong> مكية أم مدنية؟`, answers: opts, correct: opts.indexOf(isMeccan ? 'مكية' : 'مدنية'), surahId: s };
    }
    case 11: {
      const s = randSurah();
      const set = new Set([s]);
      while (set.size < 4) set.add(Math.max(1, Math.min(114, s + Math.floor(Math.random() * 20) - 10)));
      const opts = quizShuffle([...set]);
      return { type, prompt: `ما هو ترتيب سورة <strong>${quizSurahName(meta, s)}</strong> في المصحف الشريف؟`, answers: opts.map(x => AR(x)), correct: opts.indexOf(s), surahId: s };
    }
    case 12: {
      const withNick = pool.filter(id => { const m = meta.find(x => x.id === id); return m && m.famousNames && m.famousNames.length; });
      if (!withNick.length) return null;
      const chosen = withNick[Math.floor(Math.random() * withNick.length)];
      const nick = quizPick(meta.find(m => m.id === chosen).famousNames, 1)[0];
      const wrong = quizPick(pool.filter(id => id !== chosen), 3);
      if (wrong.length < 3) return null;
      const opts = quizShuffle([chosen, ...wrong]);
      return { type, prompt: `ما هي السورة التي تُسمى <strong>«${nick}»</strong>؟`, answers: opts.map(id => quizSurahName(meta, id)), correct: opts.indexOf(chosen), surahId: chosen };
    }
    case 14: {
      const idx = await quizTajweed();
      const entries = idx.filter(e => pool.includes(e[0]));
      if (!entries.length) return null;
      const [s, a, word, rule] = entries[Math.floor(Math.random() * entries.length)];
      const wrong = quizPick(QUIZ_TAJWEED_RULES.filter(r => r !== rule), 3);
      const opts = quizShuffle([rule, ...wrong]);
      return { type, prompt: `${quizVerseHtml(quizVerse(s, a))}<p>ما حكم التجويد في كلمة <strong>«${word}»</strong>؟</p>`, answers: opts, correct: opts.indexOf(rule), surahId: s };
    }
    case 15: {
      const s = randSurah();
      const data = await quizSurahData(s);
      if (!data || !data.verses) return null;
      const posMap = Object.fromEntries(QUIZ_POSITIONS);
      const cands = data.verses.filter(v => posMap[v.position]);
      if (!cands.length) return null;
      const v = cands[Math.floor(Math.random() * cands.length)];
      const correctLabel = posMap[v.position];
      const wrong = quizPick(QUIZ_POSITIONS.map(p => p[1]).filter(l => l !== correctLabel), 3);
      const opts = quizShuffle([correctLabel, ...wrong]);
      return { type, prompt: `${quizVerseHtml(quizVerse(s, v.num))}<p>أين تقع هذه الآية في الصفحة؟</p>`, answers: opts, correct: opts.indexOf(correctLabel), surahId: s };
    }
    default:
      return quizBuildQuestion(1, pool, meta);
  }
}

async function viewQuiz(root) {
  root.innerHTML = '<div class="loading" role="status" aria-label="جارٍ التحميل"><i></i></div>';
  let meta;
  try { await loadQuran(); meta = await quizMeta(); }
  catch (err) {
    console.error(err);
    root.innerHTML = '<div class="card stack"><h2>تعذّر تحميل الاختبارات</h2><p class="muted" style="margin:0">تحقق من الاتصال بالإنترنت ثم حاول مرة أخرى.</p><button class="btn primary" id="qz-retry" type="button">إعادة المحاولة</button></div>';
    $('#qz-retry').onclick = () => route();
    return;
  }

  const saved = store.get('quiz:settings', {}) || {};
  let scope = null, selectedSurahs = [], selectedJuzs = [];
  let settings = { count: saved.count || 30, time: saved.time || 15, activeTypes: Array.isArray(saved.activeTypes) && saved.activeTypes.length ? saved.activeTypes : QUIZ_TYPES.map(t => t.id) };
  let questions = [], qIndex = 0, score = 0, mistakes = [], timerInt = null, advanceTO = null, stopped = false, stopCount = 0;
  const clearTimers = () => { clearInterval(timerInt); clearTimeout(advanceTO); timerInt = null; advanceTO = null; };

  const lastHist = (store.get('quiz:history', []) || []).slice(-1)[0];
  const head = (title, sub) => `<div class="qz-head"><a class="qz-back" href="#/" aria-label="الرئيسية">${IC.back}</a><div><h1>${title}</h1>${sub ? `<p class="muted" style="margin:2px 0 0">${sub}</p>` : ''}</div></div>`;

  function renderSetup1() {
    clearTimers();
    root.innerHTML = `<div class="stack">${head('اختبارات القرآن', 'اختبر حفظك وفهمك لكتاب الله')}
      ${lastHist ? `<div class="card qz-last">آخر اختبار: <strong>${lastHist.percentage}٪</strong> (${AR(lastHist.score)} من ${AR(lastHist.total)} صحيحة) · ${new Date(lastHist.date).toLocaleDateString('ar-SY')}</div>` : ''}
      <div class="card stack">
        <h3 style="text-align:center">اختر نطاق الاختبار</h3>
        <button class="btn qz-scope" type="button" data-scope="juz">أجزاء محددة</button>
        <button class="btn qz-scope" type="button" data-scope="surahs">سور محددة</button>
        <button class="btn qz-scope" type="button" data-scope="all">كل القرآن</button>
      </div></div>`;
    $$('.qz-scope', root).forEach(b => b.onclick = () => {
      scope = b.dataset.scope;
      if (scope === 'juz') renderJuzSelector();
      else if (scope === 'surahs') renderSurahSelector();
      else { selectedSurahs = Array.from({ length: 114 }, (_, i) => i + 1); renderSetup2(); }
    });
  }

  function renderJuzSelector() {
    root.innerHTML = `<div class="stack">${head('اختر الأجزاء', 'يمكنك اختيار أكثر من جزء')}
      <div class="card stack">
        <div class="qz-juz-grid">${Array.from({ length: 30 }, (_, i) => i + 1).map(j => `<button class="btn small${selectedJuzs.includes(j) ? ' primary' : ''}" type="button" data-juz="${j}">الجزء ${AR(j)}</button>`).join('')}</div>
        <p class="muted" style="text-align:center;margin:0">تم اختيار <strong>${AR(selectedJuzs.length)}</strong> أجزاء</p>
        <div class="row"><button class="btn small" type="button" id="qz-j-all" style="flex:1">تحديد الكل</button>
        <button class="btn small" type="button" id="qz-j-none" style="flex:1">إلغاء الكل</button></div>
        <div class="row"><button class="btn" type="button" id="qz-j-back" style="flex:1">رجوع</button>
        <button class="btn primary" type="button" id="qz-j-ok" style="flex:2" ${selectedJuzs.length ? '' : 'disabled'}>تأكيد الأجزاء (${AR(selectedJuzs.length)})</button></div>
      </div></div>`;
    $('#qz-j-all').onclick = () => { selectedJuzs = Array.from({ length: 30 }, (_, i) => i + 1); renderJuzSelector(); };
    $('#qz-j-none').onclick = () => { selectedJuzs = []; renderJuzSelector(); };
    $$('[data-juz]', root).forEach(b => b.onclick = () => {
      const j = +b.dataset.juz;
      selectedJuzs = selectedJuzs.includes(j) ? selectedJuzs.filter(x => x !== j) : [...selectedJuzs, j];
      renderJuzSelector();
    });
    $('#qz-j-back').onclick = () => { selectedJuzs = []; renderSetup1(); };
    $('#qz-j-ok').onclick = () => {
      if (!selectedJuzs.length) return;
      const set = new Set();
      selectedJuzs.forEach(j => (QUIZ_JUZ_MAP[j] || []).forEach(id => set.add(id)));
      selectedSurahs = [...set].sort((a, b) => a - b);
      renderSetup2();
    };
  }

  function renderSurahSelector() {
    root.innerHTML = `<div class="stack">${head('اختر السور', `تم تحديد ${AR(selectedSurahs.length)} سورة`)}
      <div class="card stack">
        <div class="row"><button class="btn small" type="button" id="qz-s-all" style="flex:1">تحديد الكل</button>
        <button class="btn small" type="button" id="qz-s-none" style="flex:1">إلغاء الكل</button></div>
        <div class="qz-surah-list">${meta.map(s => `<button class="qz-surah${selectedSurahs.includes(s.id) ? ' sel' : ''}" type="button" data-id="${s.id}">
          <span class="qz-s-num">${AR(s.id)}</span><span class="qz-s-name">${s.name}</span>
          <span class="muted">${s.type} · ${AR(s.versesCount)} آية</span>${selectedSurahs.includes(s.id) ? '<span class="qz-check">✓</span>' : ''}</button>`).join('')}</div>
        <div class="row"><button class="btn" type="button" id="qz-s-back" style="flex:1">رجوع</button>
        <button class="btn primary" type="button" id="qz-s-ok" style="flex:2" ${selectedSurahs.length ? '' : 'disabled'}>التالي (${AR(selectedSurahs.length)} سورة)</button></div>
      </div></div>`;
    $('#qz-s-all').onclick = () => { selectedSurahs = meta.map(s => s.id); renderSurahSelector(); };
    $('#qz-s-none').onclick = () => { selectedSurahs = []; renderSurahSelector(); };
    $$('.qz-surah', root).forEach(b => b.onclick = () => {
      const id = +b.dataset.id;
      selectedSurahs = selectedSurahs.includes(id) ? selectedSurahs.filter(x => x !== id) : [...selectedSurahs, id];
      renderSurahSelector();
    });
    $('#qz-s-back').onclick = () => { selectedSurahs = []; renderSetup1(); };
    $('#qz-s-ok').onclick = () => {
      if (!selectedSurahs.length) { toast('اختر سورة واحدة على الأقل'); return; }
      renderSetup2();
    };
  }

  function renderSetup2() {
    let enabled = new Set(settings.activeTypes);
    if (scope === 'surahs' && selectedSurahs.length < 3) { enabled.delete(4); enabled.delete(5); }
    const scopeLabel = scope === 'all' ? 'كل القرآن' : scope === 'juz' ? `${AR(selectedJuzs.length)} أجزاء` : `${AR(selectedSurahs.length)} سورة`;
    root.innerHTML = `<div class="stack">${head('اختر أنواع الأسئلة', `النطاق: ${scopeLabel}`)}
      <div class="card stack">
        <div class="row"><button class="btn small" type="button" id="qz-t-all" style="flex:1">تحديد الكل</button>
        <button class="btn small" type="button" id="qz-t-none" style="flex:1">إلغاء الكل</button></div>
        <div class="qz-types">${QUIZ_TYPES.map(t => `<button class="qz-type" type="button" data-type="${t.id}">
          <span>${t.text}</span><span class="qz-toggle${enabled.has(t.id) ? ' on' : ''}" aria-hidden="true"><i></i></span></button>`).join('')}</div>
        <div class="qz-fields">
          <label>عدد الأسئلة<input id="qz-count" type="number" inputmode="numeric" min="5" max="200" value="${settings.count}"></label>
          <label>الوقت لكل سؤال (ثانية)<input id="qz-time" type="number" inputmode="numeric" min="5" max="60" value="${settings.time}"></label>
        </div>
        <div class="row"><button class="btn" type="button" id="qz-b-back" style="flex:1">رجوع</button>
        <button class="btn primary" type="button" id="qz-start" style="flex:2">ابدأ الاختبار</button></div>
      </div></div>`;
    $$('.qz-type', root).forEach(b => b.onclick = () => {
      const id = +b.dataset.type;
      if (enabled.has(id)) enabled.delete(id); else enabled.add(id);
      $('.qz-toggle', b).classList.toggle('on', enabled.has(id));
    });
    $('#qz-t-all').onclick = () => { enabled = new Set(QUIZ_TYPES.map(t => t.id)); $$('.qz-toggle', root).forEach(t => t.classList.add('on')); };
    $('#qz-t-none').onclick = () => { enabled = new Set(); $$('.qz-toggle', root).forEach(t => t.classList.remove('on')); };
    $('#qz-b-back').onclick = () => { if (scope === 'juz') renderJuzSelector(); else if (scope === 'surahs') renderSurahSelector(); else renderSetup1(); };
    $('#qz-start').onclick = () => {
      if (!enabled.size) { toast('اختر نوع سؤال واحد على الأقل'); return; }
      settings = {
        count: Math.max(5, Math.min(200, parseInt($('#qz-count').value, 10) || 30)),
        time: Math.max(5, Math.min(60, parseInt($('#qz-time').value, 10) || 15)),
        activeTypes: [...enabled]
      };
      store.set('quiz:settings', settings);
      startQuiz();
    };
  }

  async function startQuiz() {
    stopped = false; stopCount = 0; qIndex = 0; score = 0; mistakes = [];
    root.innerHTML = `<div class="stack">${head('اختبارات القرآن')}
      <div class="card" style="text-align:center"><div class="loading" role="status" aria-label="جارٍ التحميل"><i></i></div><p class="muted">جارٍ تحميل الأسئلة…</p></div></div>`;
    let guard = 0;
    questions = [];
    const max = Math.min(settings.count, 200);
    while (questions.length < max && guard++ < max * 6) {
      const type = settings.activeTypes[Math.floor(Math.random() * settings.activeTypes.length)];
      try { const q = await quizBuildQuestion(type, selectedSurahs, meta); if (q) questions.push(q); }
      catch (e) { console.error(e); }
      if (stopped) return;
    }
    if (!questions.length) {
      root.innerHTML = `<div class="stack">${head('اختبارات القرآن')}<div class="card stack"><p class="muted" style="margin:0">لا توجد أسئلة متاحة للنطاق المحدد.</p><button class="btn primary" type="button" id="qz-back-setup">إعداد اختبار جديد</button></div></div>`;
      $('#qz-back-setup').onclick = renderSetup1;
      return;
    }
    showQuestion();
  }

  function showQuestion() {
    if (stopped || qIndex >= questions.length) { endQuiz(); return; }
    const q = questions[qIndex];
    root.innerHTML = `<div class="stack">${head('اختبارات القرآن')}
      <div class="card stack">
        <div class="qz-top"><span class="num">${AR(qIndex + 1)} / ${AR(questions.length)}</span>
          <span class="qz-timer" id="qz-timer"></span>
          <button class="btn small" type="button" id="qz-stop">إيقاف</button></div>
        <div class="qz-prog"><i style="width:${(qIndex / questions.length * 100).toFixed(1)}%"></i></div>
        <div class="qz-prompt">${q.prompt}</div>
        <div class="qz-answers">${q.answers.map((a, i) => `<button class="qz-answer" type="button" data-i="${i}">${a}</button>`).join('')}</div>
      </div></div>`;
    $('#qz-stop').onclick = () => {
      stopCount++;
      const b = $('#qz-stop');
      if (stopCount >= 2) { stopped = true; endQuiz(); }
      else {
        b.textContent = 'اضغط مرة أخرى للإيقاف';
        b.classList.add('danger');
        setTimeout(() => { if (stopCount === 1) { stopCount = 0; b.textContent = 'إيقاف'; b.classList.remove('danger'); } }, 2000);
      }
    };
    $$('.qz-answer', root).forEach(b => b.onclick = () => markAnswer(+b.dataset.i));
    startTimer(settings.time);
  }

  function startTimer(seconds) {
    let left = seconds;
    const paintT = () => {
      const el = $('#qz-timer');
      if (!el) return;
      el.textContent = quizFmtTime(left);
      el.style.color = left <= 5 ? '#E74C3C' : left <= 10 ? '#E67E22' : 'var(--accent)';
    };
    paintT();
    clearInterval(timerInt);
    timerInt = setInterval(() => {
      left--;
      paintT();
      if (left <= 0) { clearInterval(timerInt); markAnswer(-1); }
    }, 1000);
  }

  function markAnswer(selected) {
    clearInterval(timerInt);
    const q = questions[qIndex];
    if (!q) return;
    const ok = selected === q.correct;
    if (ok) score++;
    else mistakes.push({ q, user: selected, correct: q.correct });
    $$('.qz-answer', root).forEach((b, i) => {
      b.disabled = true;
      if (i === q.correct) b.classList.add('correct');
      else if (i === selected) b.classList.add('wrong');
    });
    advanceTO = setTimeout(() => { qIndex++; showQuestion(); }, 1100);
  }

  function endQuiz() {
    clearTimers();
    const total = questions.length, pct = total ? Math.round(score / total * 100) : 0;
    let grade = 'ضعيف', color = '#E74C3C';
    if (pct >= 90) { grade = 'ممتاز'; color = '#2ECC71'; }
    else if (pct >= 75) { grade = 'جيد جدًا'; color = '#2ECC71'; }
    else if (pct >= 60) { grade = 'جيد'; color = '#E67E22'; }
    const hist = store.get('quiz:history', []) || [];
    hist.push({ date: new Date().toISOString(), score, total, percentage: pct });
    store.set('quiz:history', hist.slice(-20));
    const stripTags = h => h.replace(/<[^>]*>/g, '');
    root.innerHTML = `<div class="stack">${head('نتيجة الاختبار')}
      <div class="card stack" style="text-align:center">
        <div class="qz-score" style="color:${color};border-color:${color}">${AR(pct)}٪</div>
        <h2 style="color:${color};margin:0">${grade}</h2>
        <p style="margin:0">أجبت على <strong>${AR(score)}</strong> من <strong>${AR(total)}</strong> إجابة صحيحة</p>
        ${mistakes.length ? `<p class="muted" style="margin:0">عدد الأخطاء: ${AR(mistakes.length)}</p>` : '<p style="color:#2ECC71;margin:0">إجابة كاملة صحيحة، ما شاء الله!</p>'}
        <div class="row"><button class="btn primary" type="button" id="qz-retry" style="flex:1">إعادة الاختبار</button>
        <button class="btn" type="button" id="qz-new" style="flex:1">اختبار جديد</button></div>
        <a class="btn" href="#/">العودة للرئيسية</a>
      </div>
      ${mistakes.length ? `<div class="card stack"><h3>مراجعة الأخطاء</h3>${mistakes.map((m, i) => `<div class="qz-mistake">
          <div class="qz-m-prompt">${m.q.prompt}</div>
          <div>إجابتك: <strong class="qz-wrong-t">${m.user >= 0 ? stripTags(m.q.answers[m.user]) : 'انتهى الوقت'}</strong></div>
          <div>الصحيحة: <strong class="qz-right-t">${stripTags(m.q.answers[m.correct])}</strong></div>
        </div>`).join('')}</div>` : ''}
    </div>`;
    $('#qz-retry').onclick = () => startQuiz();
    $('#qz-new').onclick = () => renderSetup1();
  }

  renderSetup1();
  return () => { stopped = true; clearTimers(); };
}

/* =====================================================================
   Profile ("ملفي"): account, settings, developer, privacy, about
   ===================================================================== */
const GOOGLE_CLIENT_ID = '124871052169-t1q5cfaln855act6btprksv24bbvgllm.apps.googleusercontent.com';   // Google OAuth Web Client ID — "Sign in with Google"
const APP_VERSION = '1.3.8';
const DEV = { name: 'Ali Haj Hussain', phone: '+963956783552', phoneShown: '+963 956 783 552',
  insta: 'https://www.instagram.com/b_xl.rs' };

const UIC = {
  user: svg('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c.9-3.6 3.9-5.6 7.5-5.6s6.6 2 7.5 5.6"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.8 1.8M16.7 16.7l1.8 1.8M18.5 5.5l-1.8 1.8M7.3 16.7l-1.8 1.8"/>'),
  code: svg('<path d="M8.5 7L3.5 12l5 5M15.5 7l5 5-5 5M13.6 5l-3.2 14"/>'),
  shield: svg('<path d="M12 3l7.5 2.7v5.6c0 4.5-3 8.2-7.5 9.7-4.5-1.5-7.5-5.2-7.5-9.7V5.7z"/><path d="M9 12l2.2 2.2L15.5 10"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.4"/>'),
  chev: svg('<path d="M15 5l-7 7 7 7"/>'),
  wa: svg('<path d="M20 11.5a8 8 0 0 1-11.9 7L4 19.5l1.1-3.9A8 8 0 1 1 20 11.5z"/><path d="M9.3 8.8c.2-.4.5-.4.8-.3l.7 1.6c.1.3-.3.7-.5.9.6 1.1 1.5 2 2.7 2.6.2-.2.6-.7.9-.6l1.6.8c.2.2.2.5-.1.9-.5.7-1.4 1-2.3.7-2.7-.8-4.5-2.7-5.1-5-.1-.7 0-1.2.3-1.6z" stroke-width="1.2"/>'),
  ig: svg('<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.7" cy="7.3" r=".6"/>')
};
const googleG = '<svg viewBox="0 0 24 24" class="gsvg" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.3-1.6 3.8-5.5 3.8a6 6 0 1 1 0-12c1.9 0 3.2.8 3.9 1.5l2.7-2.6A9.7 9.7 0 0 0 12 2a10 10 0 1 0 0 20c5.8 0 9.6-4 9.6-9.8 0-.7-.1-1.2-.2-1.7z"/></svg>';

function jwtPayload(t) {
  const b = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(decodeURIComponent(atob(b).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')));
}
function loadGIS() {
  return new Promise((res, rej) => {
    if (window.google && google.accounts && google.accounts.id) return res();
    const sc = document.createElement('script');
    sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
    sc.onload = () => res(); sc.onerror = () => rej(new Error('gis'));
    document.head.appendChild(sc);
  });
}
function googleSignIn() {
  /* Native app: use the system Google account sheet (Google blocks sign-in
     inside the app's WebView). The native side calls back with the ID token
     via window.__anaGoogleToken / __anaGoogleError below. */
  try {
    const b = window.AnaMuslim;
    if (b && typeof b.googleSignIn === 'function') { b.googleSignIn(); return; }
  } catch { /* fall through to the web flow below */ }
  if (!GOOGLE_CLIENT_ID) {
    openDialog('تسجيل الدخول بحساب Google', `
      <p style="margin:0;line-height:1.9">زر تسجيل الدخول جاهز في التطبيق، لكنه يحتاج إلى <b>معرّف عميل Google (Client ID)</b> يُنشئه مطوّر التطبيق من Google Cloud Console ويضعه في الإعدادات البرمجية. بعد ذلك يعمل الدخول مباشرة.</p>
      <p class="muted dlg-note">الخطوات مكتوبة في ملف README داخل المشروع. حتى ذلك الحين يعمل التطبيق كاملًا بدون حساب.</p>`);
    return;
  }
  openDialog('تسجيل الدخول بحساب Google', '<div id="g-btn-host" style="display:flex;justify-content:center;min-height:48px"><span class="muted">جارٍ التحميل…</span></div><p class="muted dlg-note">نقرأ اسمك وبريدك وصورتك فقط لعرضها في ملفك، وتبقى على جهازك.</p>', async d => {
    try {
      await loadGIS();
      google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: resp => {
          try {
            const p = jwtPayload(resp.credential);
            store.set('user', { name: p.name || p.given_name || 'مستخدم', email: p.email || '', picture: p.picture || '' });
            closeDialog(); toast('تم تسجيل الدخول'); route();
          } catch { toast('تعذّر قراءة بيانات الحساب'); }
        }
      });
      const host = $('#g-btn-host', d); host.innerHTML = '';
      google.accounts.id.renderButton(host, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', width: 280 });
    } catch { const h = $('#g-btn-host', d); if (h) h.innerHTML = '<span class="muted">تعذّر الاتصال بخدمة Google. تحقق من الإنترنت.</span>'; }
  });
}
/* Called by the native Android app with the Google ID token (JWT) after the
   system account sheet. Same payload handling as the web GIS callback. */
window.__anaGoogleToken = tok => {
  try {
    const p = jwtPayload(tok);
    store.set('user', { name: p.name || p.given_name || 'مستخدم', email: p.email || '', picture: p.picture || '' });
    closeDialog(); toast('تم تسجيل الدخول'); route();
  } catch { toast('تعذّر قراءة بيانات الحساب'); }
};
/* Called by the native Android app when sign-in fails; empty message means
   the user cancelled the account sheet (stay silent then). */
window.__anaGoogleError = msg => { if (msg) toast(msg); };
function googleSignOut() {
  store.set('user', null);
  try { if (window.google && google.accounts && google.accounts.id) google.accounts.id.disableAutoSelect(); } catch { /* ignore */ }
  toast('تم تسجيل الخروج'); route();
}

function subPage(root, title, body, extra = '') {
  root.innerHTML = `<div class="stack sub-page">
    <a class="back" href="#/profile">‹ ملفي</a>
    <h1>${title}</h1>${extra}${body}</div>`;
}

function viewProfile(root) {
  const u = store.get('user', null);
  const row = (href, ic, t, sub) => `<a class="prof-row" href="${href}"><span class="set-ic">${ic}</span><span class="prof-t"><strong>${t}</strong><small class="muted">${sub}</small></span><span class="chev">${UIC.chev}</span></a>`;
  root.innerHTML = `<div class="stack prof">
    <section class="prof-card">
      <div class="prof-av">${u && safeHttpsUrl(u.picture) ? `<img src="${esc(safeHttpsUrl(u.picture))}" alt="" referrerpolicy="no-referrer">` : UIC.user}</div>
      <div class="prof-name">${u ? esc(u.name) : 'أهلًا بك في أنا مسلم SYR'}</div>
      <div class="prof-mail muted">${u ? esc(u.email) : 'سجّل الدخول لإظهار اسمك وصورتك في ملفك'}</div>
      ${u ? '<button class="btn" id="g-out" type="button">تسجيل الخروج</button>'
          : `<button class="g-btn" id="g-in" type="button">${googleG}<span>تسجيل الدخول بحساب Google</span></button>`}
    </section>
    <nav class="prof-list" aria-label="أقسام">
      ${row('#/settings', UIC.gear, 'الإعدادات', 'المظهر والألوان، الموقع، الأذان، القرآن')}
      ${row('#/developer', UIC.code, 'مطوّر التطبيق', 'تواصل مع المطوّر')}
      ${row('#/privacy', UIC.shield, 'سياسة الخصوصية', 'كيف نتعامل مع بياناتك')}
      ${row('#/about', UIC.info, 'عن التطبيق', `الإصدار ${APP_VERSION} والمصادر`)}
    </nav>
  </div>`;
  const gi = $('#g-in'); if (gi) gi.onclick = googleSignIn;
  const go = $('#g-out'); if (go) go.onclick = googleSignOut;
}

function viewDeveloper(root) {
  const msg = encodeURIComponent('السلام عليكم، أريد الاستفسار عن خدمة تطوير (تطبيق / موقع / لعبة).');
  subPage(root, 'مطوّر التطبيق', `
    <section class="dev-card">
      <div class="dev-av" aria-hidden="true">A</div>
      <div class="dev-name">Ali Haj Hussain</div>
      <p class="dev-line">تم تطوير التطبيق في سوريا، إدلب، بواسطة <b>Ali Haj Hussain</b>.</p>
    </section>
    <section class="set-card">
      <p style="margin:0;line-height:2">إذا كنت تريد خدمة مثل: <b>بناء تطبيقات</b> أو <b>مواقع</b> أو <b>ألعاب</b>، يمكنك التواصل مع المطوّر عبر:</p>
      <a class="contact wa" href="https://wa.me/${DEV.phone.replace('+', '')}?text=${msg}" target="_blank" rel="noopener noreferrer">${UIC.wa}<span><strong>واتساب</strong><small dir="ltr">${DEV.phoneShown}</small></span></a>
      <a class="contact ig" href="${DEV.insta}" target="_blank" rel="noopener noreferrer">${UIC.ig}<span><strong>إنستغرام</strong><small dir="ltr">@b_xl.rs</small></span></a>
    </section>`);
}

function viewPrivacy(root) {
  const sec = (t, b) => `<section class="set-card"><h2 class="pv-h">${t}</h2>${b}</section>`;
  subPage(root, 'سياسة الخصوصية', `
    <p class="muted" style="margin:0">آخر تحديث: ١٤ كانون الأول ٢٠٢٦</p>
    ${sec('باختصار', '<p>تطبيق «أنا مسلم SYR» مجاني، لا يحتوي إعلانات ولا أدوات تتبّع أو تحليلات، وليس له خادم يجمع بياناتك. معظم ما تفعله يبقى على جهازك.</p>')}
    ${sec('ما الذي يُحفظ على جهازك', '<p>تُحفظ في تخزين المتصفح المحلي على جهازك فقط: إعداداتك (الثيم، القارئ، الأذان، طريقة الحساب)، المدينة أو الموقع الذي اخترته، العلامات في المصحف وآخر موضع قراءة، وتقدّم التسبيح والأذكار. لا يُرسَل شيء من هذا إلى أي خادم تابع للتطبيق.</p>')}
    ${sec('الموقع', '<p>إذا سمحت للتطبيق بالموقع فإنه يُستخدم لحساب مواقيت الصلاة على جهازك. ولعرض اسم الحي والمدينة والمحافظة، تُرسَل إحداثياتك عند طلب الموقع إلى خدمة <b>Nominatim</b> التابعة لـ <b>OpenStreetMap</b>، وتخضع تلك الخدمة لسياسة الخصوصية الخاصة بها. لا نرسل موقعك إلى خادم تابع للتطبيق، ولا نبيعه أو نشاركه لأغراض إعلانية. إذا لم ترغب بإرسال إحداثياتك إلى OpenStreetMap، اختر مدينة أو منطقة يدويًا بدل استخدام GPS.</p>')}
    ${sec('الإشعارات', '<p>تُستخدم لتنبيهك وقت الصلاة، وتُدار محليًا على جهازك. يمكنك إيقافها من التطبيق أو من إعدادات المتصفح.</p>')}
    ${sec('خدمات خارجية', '<p>عند تشغيل التلاوة أو الأذان أو عرض صورة الحرم يطلب جهازك الملفات مباشرة من: <b>everyayah.com</b> و<b>cdn.mp3quran.net</b> و<b>cdn.aladhan.com</b> و<b>archive.org</b> و<b>commons.wikimedia.org</b> و<b>api.alquran.cloud</b> و<b>api.quran.com</b> و<b>nominatim.openstreetmap.org</b> (لتحويل إحداثيات GPS إلى اسم مكان عند طلب الموقع فقط). هذه المواقع قد ترى عنوان الـIP ونوع المتصفح كأي طلب ويب عادي، وتخضع لسياساتها الخاصة. لا نشارك معها أي بيانات عنك.</p>')}
    ${sec('تسجيل الدخول بحساب Google (اختياري)', '<p>عند تفعيله نقرأ اسمك وبريدك وصورتك لنعرضها في صفحة ملفي فقط، وتبقى محفوظة على جهازك ولا نرسلها لأي خادم. «تسجيل الخروج» يحذفها من جهازك. عملية الدخول نفسها تجري عند Google وفق سياستها.</p>')}
    ${sec('حذف بياناتك', '<p>اضغط «تسجيل الخروج» لحذف بيانات الحساب، أو امسح بيانات الموقع من إعدادات المتصفح لحذف كل ما حُفظ في التطبيق.</p>')}
    ${sec('الأطفال', '<p>لا نجمع بيانات عن أي شخص، بمن فيهم الأطفال.</p>')}
    ${sec('التواصل', '<p>لأي استفسار عن الخصوصية تواصل مع المطوّر من صفحة <a href="#/developer" style="color:var(--accent)">مطوّر التطبيق</a>.</p>')}`);
}

function viewAbout(root) {
  const li = t => `<li>${t}</li>`;
  subPage(root, 'عن التطبيق', `
    <section class="dev-card">
      <div class="dev-av" aria-hidden="true">أ</div>
      <div class="dev-name">أنا مسلم SYR</div>
      <p class="dev-line">القرآن الكريم، مواقيت الصلاة والأذان، التقويم الهجري، الأذكار والأدعية والتسبيح في تطبيق واحد.<br><span class="muted">الإصدار ${APP_VERSION}</span></p>
    </section>
    <section class="set-card"><h2 class="pv-h">ماذا يقدّم</h2><ul class="pv-list">
      ${li('مصحف بصفحاته الـ٦٠٤ مع تلاوة آية بآية بأصوات ١٨ قارئًا')}
      ${li('تلاوات كاملة لسور القرآن بأصوات ٢٦ قارئًا')}
      ${li('مواقيت الصلاة والأذان بعدة أصوات وإشعارات')}
      ${li('تقويم هجري وميلادي بالمناسبات الإسلامية')}
      ${li('أذكار وأدعية وتسبيح بسبحة الحبات')}</ul></section>
    <section class="set-card"><h2 class="pv-h">المصادر والتراخيص</h2><ul class="pv-list">
      ${li('نص القرآن: مشروع Tanzil عبر حزمة quran-json')}
      ${li('ترقيم صفحات المصحف: حزمة quran-meta')}
      ${li('حساب المواقيت: مكتبة Adhan JS (MIT)')}
      ${li('التلاوات: everyayah.com وmp3quran.net')}
      ${li('تسجيلات الأذان: AlAdhan.com (Islamic Network)، وحقوقها لمؤذّنيها')}
      ${li('الأذكار والأدعية: «حصن المسلم» عبر مجموعة rn0x/Adhkar-json')}
      ${li('صور الرئيسية: مكة المكرمة — المسجد الحرام (Tab59، ملكية عامة)؛ القدس — قبة الصخرة والمسجد الأقصى (Godot13، CC BY-SA 4.0)؛ وصور إدلب (برج الساعة ليلًا ونهارًا) وحمص (برج الساعة) ودمشق (السيف الدمشقي والجامع الأموي) من صور المستخدم. كل صورة تُلوَّن حسب وقت الصلاة (دافئة عند المغرب، داكنة ليلًا) وليست صورة مختلفة لكل وقت.')}
      ${li('خط الواجهة: خط النظام، وخط المصحف: Amiri Quran (SIL OFL)')}</ul></section>
    <p class="muted" style="font-size:13px;margin:0">النصوص الدينية منقولة من مصادر مفتوحة، فيُرجى مراجعتها على مصادرها المعتمدة. إذا وجدت خطأ، تواصل مع المطوّر.</p>`);
}

/* =====================================================================
   Boot
   ===================================================================== */
applyTheme();
applyFont();
setIcons({ '#pl-bm': IC.bm, '#pl-copy': IC.copy, '#pl-close': IC.close, '#pl-prevs': IC.prevSurah, '#pl-prev': IC.prevAyah, '#pl-play': IC.play, '#pl-next': IC.nextAyah, '#pl-nexts': IC.nextSurah });
paintAppbar();
$('#ab-loc').onclick = openLocationSheet;
$('#ab-bell').onclick = openNotifSheet;
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', applyTheme);
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  // when a new version of the app takes over, reload once so the update shows immediately
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js').then(reg => { reg.update().catch(() => {}); }).catch(() => { /* offline support unavailable */ });
}
/* The Quran (1.3MB) is NOT loaded at boot: it loads on demand when the
   Quran, adhkar/duas or recitation pages open. After the first tap or key
   press we warm it up in idle time, so opening the Quran later feels instant. */
let quranPreloadDone = false;
function preloadQuranIdle() {
  if (quranPreloadDone) return;
  quranPreloadDone = true;
  const run = () => loadQuran().catch(() => { /* retried when opened */ });
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 10000 });
  else setTimeout(run, 3000);
}
['pointerdown', 'keydown'].forEach(ev => window.addEventListener(ev, preloadQuranIdle, { once: true, passive: true }));
route();
scheduleAdhan();
/* Native app (أنا مسلم SYR) splash: dismiss it once the site has loaded.
   No-op in a normal browser — window.AnaMuslim exists only inside the app. */
window.addEventListener('load', () => { try { window.AnaMuslim?.webReady?.(); } catch { } }, { once: true });
