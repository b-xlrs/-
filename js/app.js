'use strict';

/* =====================================================================
   نُور – Quran & Adhan PWA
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
/* "now" – supports ?at=HH:MM to preview how the app looks at another time of day */
let CLOCK_OFFSET = 0;
(() => {
  const m = location.search.match(/[?&]at=(\d{1,2}):(\d{2})/);
  if (m) { const d = new Date(); d.setHours(+m[1], +m[2], 0, 0); CLOCK_OFFSET = d - Date.now(); }
})();
const nowD = () => new Date(Date.now() + CLOCK_OFFSET);
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const store = {
  get(k, d) { try { const v = localStorage.getItem('noor:' + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('noor:' + k, JSON.stringify(v)); } catch { /* storage full or blocked */ } }
};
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
  { n: 'مكة المكرمة', lat: 21.4225, lng: 39.8262, tz: 'Asia/Riyadh', m: 'UmmAlQura' },
  { n: 'المدينة المنورة', lat: 24.4709, lng: 39.6122, tz: 'Asia/Riyadh', m: 'UmmAlQura' },
  { n: 'الرياض', lat: 24.7136, lng: 46.6753, tz: 'Asia/Riyadh', m: 'UmmAlQura' },
  { n: 'القدس', lat: 31.7683, lng: 35.2137, tz: 'Asia/Jerusalem', m: 'MuslimWorldLeague' },
  { n: 'دمشق', lat: 33.5138, lng: 36.2765, tz: 'Asia/Damascus', m: 'MuslimWorldLeague' },
  { n: 'بيروت', lat: 33.8938, lng: 35.5018, tz: 'Asia/Beirut', m: 'MuslimWorldLeague' },
  { n: 'عمّان', lat: 31.9454, lng: 35.9284, tz: 'Asia/Amman', m: 'MuslimWorldLeague' },
  { n: 'بغداد', lat: 33.3152, lng: 44.3661, tz: 'Asia/Baghdad', m: 'MuslimWorldLeague' },
  { n: 'القاهرة', lat: 30.0444, lng: 31.2357, tz: 'Africa/Cairo', m: 'Egyptian' },
  { n: 'دبي', lat: 25.2048, lng: 55.2708, tz: 'Asia/Dubai', m: 'Dubai' },
  { n: 'الدوحة', lat: 25.2854, lng: 51.531, tz: 'Asia/Qatar', m: 'Qatar' },
  { n: 'الكويت', lat: 29.3759, lng: 47.9774, tz: 'Asia/Kuwait', m: 'Kuwait' },
  { n: 'إسطنبول', lat: 41.0082, lng: 28.9784, tz: 'Europe/Istanbul', m: 'Turkey' },
  { n: 'أنقرة', lat: 39.9334, lng: 32.8597, tz: 'Europe/Istanbul', m: 'Turkey' },
  { n: 'أضنة', lat: 37.0, lng: 35.3213, tz: 'Europe/Istanbul', m: 'Turkey' },
  { n: 'غازي عنتاب', lat: 37.0662, lng: 37.3833, tz: 'Europe/Istanbul', m: 'Turkey' },
  { n: 'الجزائر', lat: 36.7538, lng: 3.0588, tz: 'Africa/Algiers', m: 'MuslimWorldLeague' },
  { n: 'الرباط', lat: 34.0209, lng: -6.8416, tz: 'Africa/Casablanca', m: 'MuslimWorldLeague' },
  { n: 'تونس', lat: 36.8065, lng: 10.1815, tz: 'Africa/Tunis', m: 'MuslimWorldLeague' },
  { n: 'لندن', lat: 51.5072, lng: -0.1276, tz: 'Europe/London', m: 'MuslimWorldLeague' },
  { n: 'برلين', lat: 52.52, lng: 13.405, tz: 'Europe/Berlin', m: 'MuslimWorldLeague' },
  { n: 'نيويورك', lat: 40.7128, lng: -74.006, tz: 'America/New_York', m: 'NorthAmerica' }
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
  'Hudhaify_128kbps': 'علي الحذيفي'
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
  'Hudhaify_128kbps': 'إمام المسجد النبوي، مرتّل'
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
  { t: 'لَا إِلَٰهَ إِلَّا ٱللَّهُ', target: 100 },
  { t: 'أَسْتَغْفِرُ ٱللَّهَ', target: 100 },
  { t: 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِٱللَّهِ', target: 100 },
  { t: 'ٱللَّهُمَّ صَلِّ وَسَلِّمْ عَلَىٰ نَبِيِّنَا مُحَمَّدٍ', target: 100 }
];

/* ---------- settings ---------- */
const DEFAULTS = {
  method: 'MuslimWorldLeague',
  madhab: 'shafi',
  adhan: { fajr: true, dhuhr: true, asr: true, maghrib: true, isha: true },
  adhanSound: true,
  reciter: 'Alafasy_128kbps',
  fontSize: 30,
  bism: true,
  continueSurah: false,
  theme: 'dark',
  themeV: 2,
  heroMode: 'photo',
  adhanId: 'a9'
};
const S = Object.assign({}, DEFAULTS, store.get('settings', {}));
S.adhan = Object.assign({}, DEFAULTS.adhan, S.adhan);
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

function applyTheme() {
  const r = document.documentElement;
  if (S.theme === 'auto') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', S.theme);
  const dark = S.theme === 'dark' || (S.theme === 'auto' && !matchMedia('(prefers-color-scheme: light)').matches);
  $('meta[name="theme-color"]').setAttribute('content', dark ? '#082824' : '#E8EEE8');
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
  p.madhab = S.madhab === 'hanafi' ? adhan.Madhab.Hanafi : adhan.Madhab.Shafi;
  return new adhan.PrayerTimes(c, date, p);
}

/** Next prayer (incl. sunrise). Rolls over to tomorrow's fajr after isha. */
function nextPrayer(now = nowD()) {
  const T = calc(now);
  for (const p of PRAYERS) if (T[p.k] > now) return { ...p, at: T[p.k], today: true, T };
  const T2 = calc(addDays(now, 1));
  return { ...PRAYERS[0], at: T2.fajr, today: false, T };
}

/* =====================================================================
   Adhan: scheduling, sound, notifications
   ===================================================================== */
/* Adhan recordings: streamed from the official "Download Adhans" page of AlAdhan.com (Islamic Network) */
const ADHAN_CDN = 'https://cdn.aladhan.com/audio/adhans/';
const ADHANS = [
  { id: 'a9', name: 'مشاري راشد العفاسي', note: 'التسجيل الأول', url: ADHAN_CDN + 'a9.mp3' },
  { id: 'a7', name: 'مشاري راشد العفاسي', note: 'تسجيل آخر', url: ADHAN_CDN + 'a7.mp3' },
  { id: 'a4', name: 'مشاري راشد العفاسي', note: 'تسجيل دبي وان', url: ADHAN_CDN + 'a4.mp3' },
  { id: 'a11', name: 'منصور الزهراني', note: '', url: ADHAN_CDN + 'a11-mansour-al-zahrani.mp3' },
  { id: 'a1', name: 'أحمد النفيس', note: '', url: ADHAN_CDN + 'a1.mp3' },
  { id: 'a2', name: 'الحافظ مصطفى أوزجان', note: 'تركيا', url: ADHAN_CDN + 'a2.mp3' },
  { id: 'local', name: 'ملف أذان خاص بي', note: 'ضع ملفك في assets/audio/adhan.mp3', url: 'assets/audio/adhan.mp3' },
  { id: 'chime', name: 'نغمة تنبيه قصيرة', note: 'تعمل بدون إنترنت', chime: true }
];
const adhanById = id => ADHANS.find(a => a.id === id) || ADHANS[0];
const adhanAudio = new Audio();
adhanAudio.preload = 'none';
const ADH = { id: null, loading: false, preview: false };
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

function showAdhanBar(show, label = '') {
  let bar = $('#adhanbar');
  if (!show) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'adhanbar';
    bar.className = 'adhan-bar';
    bar.innerHTML = '<span></span><button class="btn small" type="button">إيقاف الأذان</button>';
    bar.querySelector('button').addEventListener('click', stopAdhan);
    document.body.appendChild(bar);
  }
  bar.querySelector('span').textContent = label;
}

async function playAdhan(label = 'الأذان', id = S.adhanId, preview = false) {
  stopAdhan();
  const a = adhanById(id);
  if (a.chime) { chime(); return; }
  ADH.id = a.id; ADH.loading = true; ADH.preview = preview;
  adhanEvent();
  adhanAudio.src = new URL(a.url, document.baseURI).href;
  try {
    await adhanAudio.play();
    showAdhanBar(true, label);
  } catch (e) {
    if (e && e.name === 'AbortError') return;   // stopped while loading
    ADH.id = null; ADH.loading = false; adhanEvent();
    chime();
    toast(a.id === 'local' ? 'لم أجد الملف assets/audio/adhan.mp3، شُغّلت نغمة التنبيه.' : 'تعذّر تحميل الأذان. تحقق من الاتصال بالإنترنت. شُغّلت نغمة التنبيه.');
  }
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
  if (S.adhanSound) playAdhan('أذان ' + p.n);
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
  const wait = Math.min(nx.at - now, 3 * 3600 * 1000);
  adhanTimer = setTimeout(() => {
    if (Date.now() >= +nx.at - 1500) { lastFired = +nx.at; fireAdhan(nx.k); }
    scheduleAdhan();
  }, wait);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleAdhan(); });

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
  else if (h === '#/qibla') { tab = 'today'; fn = () => viewQibla(root); }
  else if (h === '#/tasbih') { tab = 'today'; fn = () => viewTasbih(root); }
  else if (h === '#/adhans') { tab = 'settings'; fn = () => viewAdhans(root); }
  else if (h === '#/settings') { tab = 'settings'; fn = () => viewSettings(root); }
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
const TOOL_ICONS = {
  recite: '<svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="7" rx="1.6"/><rect x="17" y="13" width="4" height="7" rx="1.6"/><path d="M10 11v4M12 9v8M14 11v4"/></svg>',
  qibla: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M15.6 8.4l-2.1 5.1-5.1 2.1 2.1-5.1z"/></svg>',
  tasbih: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.6"/></svg>',
  quran: '<svg viewBox="0 0 24 24"><path d="M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z"/><path d="M12 6v13"/></svg>',
  adhkar: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="3.4"/><path d="M9 2.5v1.6M9 13.9v1.6M2.5 9h1.6M13.9 9h1.6M4.4 4.4l1.1 1.1M12.5 12.5l1.1 1.1M13.6 4.4l-1.1 1.1M5.5 12.5l-1.1 1.1"/><path d="M20 14.5A5.5 5.5 0 1 1 13.5 8a4.3 4.3 0 0 0 6.5 6.5z"/></svg>',
  duas: '<svg viewBox="0 0 24 24"><path d="M3 11c0 5 4 9 9 9s9-4 9-9"/><path d="M7 11c0-3 2-5 5-5s5 2 5 5"/><path d="M12 2.5v2.6"/></svg>'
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
    <div class="hero-photo" id="hero-photo"></div>
    <div class="hero-info">
      <div class="hero-date"><b>${hijri}</b> · ${greg}</div>
      <div class="hero-lbl" id="nx-lbl"></div>
      <div class="hero-name" id="nx-name"></div>
      <div class="hero-clock" id="nx-clock"></div>
      <div class="hero-at" id="nx-at"></div>
    </div>
  </section>
  <div class="stack home-body">
    ${loc.fallback ? `<div class="notice"><span>الأوقات حسب ${loc.n}. حدّد موقعك لأوقات أدق.</span>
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

  // real photo of the Haram (own file first, then Wikimedia Commons); the drawn scene stays underneath as fallback
  const heroEl = $('#hero');
  if (S.heroMode === 'photo') {
    if (HERO_OK) applyHeroPhoto(heroEl, HERO_OK);
    else tryPhotos(HERO_PHOTOS, url => { if (url) { HERO_OK = url; if (heroEl.isConnected) applyHeroPhoto(heroEl, url); } });
  }

  const strip = $('#cal-strip');
  requestAnimationFrame(() => {
    const t = $('.ds-day.today', strip);
    if (t) { const y = window.scrollY; t.scrollIntoView({ inline: 'center', block: 'nearest' }); window.scrollTo(0, y); }
  });

  const startKey = dayKey(now0);
  let lastMinute = -1;
  function paint(now) {
    const T = calc(now), nx = nextPrayer(now);
    if (!$('#hero').classList.contains('has-photo')) $('#scene').innerHTML = HaramScene.render(HaramScene.skyState(sceneInput(now)));
    $('#p-list').innerHTML = rowsHTML(now, T, nx);
    const curP = [...PRAYERS].reverse().find(p => T[p.k] <= now);
    $('#cur-phase').textContent = !curP ? 'قبل الفجر' : curP.k === 'sunrise' ? 'بعد الشروق' : 'وقت ' + curP.n;
    applyPhase();
  }
  function tick() {
    const now = nowD();
    if (dayKey(now) !== startKey) { route(); return; }
    const nx = nextPrayer(now);
    const s = Math.max(0, Math.floor((nx.at - now) / 1000));
    $('#nx-lbl').textContent = nx.k === 'sunrise' ? 'متبقي على الشروق' : `متبقي على صلاة ${nx.n}`;
    $('#nx-name').textContent = nx.n + (nx.today ? '' : ' (غدًا)');
    $('#nx-clock').textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s % 3600 / 60))}:${pad(s % 60)}`;
    $('#nx-at').innerHTML = 'الساعة ' + fmtTimeHtml(nx.at);
    const minute = Math.floor(+now / 60000);
    if (minute !== lastMinute) { lastMinute = minute; paint(now); }
  }
  tick();
  const iv = setInterval(tick, 1000);
  return () => { clearInterval(iv); root.classList.remove('home'); };
}

function useMyLocation(done) {
  if (!navigator.geolocation) { toast('المتصفح لا يدعم تحديد الموقع'); return; }
  toast('جارٍ تحديد الموقع…');
  navigator.geolocation.getCurrentPosition(
    pos => {
      setLoc({ n: 'موقعي الحالي', lat: pos.coords.latitude, lng: pos.coords.longitude, tz: null });
      toast('تم تحديث الموقع');
      done && done();
    },
    () => toast('تعذّر تحديد الموقع. اختر مدينتك يدويًا من الإعدادات.'),
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 3600000 }
  );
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
const isBm = (s, a) => (store.get('bookmarks', [])).includes(bmKey(s, a));

let READER = null;      // set by the page view while it is open
function showPlayer() {
  stopSurahPlayer(true);
  $('#player').hidden = false;
  document.body.classList.add('has-player');
  const s = QURAN[P.s - 1];
  $('#pl-title').textContent = surahName(s);
  $('#pl-sub').textContent = 'الآية ' + AR(P.a);
  $('#pl-bm').textContent = isBm(P.s, P.a) ? '★' : '☆';
  $('#pl-play').textContent = P.playing ? '⏸' : '▶';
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
      el.scrollIntoView({ block: 'center', behavior: reset || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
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
$('#pl-bm').onclick = () => {
  const list = store.get('bookmarks', []);
  const k = bmKey(P.s, P.a);
  const i = list.indexOf(k);
  if (i >= 0) { list.splice(i, 1); toast('أُزيلت العلامة'); } else { list.push(k); toast('تم حفظ العلامة'); }
  store.set('bookmarks', list);
  $('#pl-bm').textContent = i >= 0 ? '☆' : '★';
  const el = $(`.sheet .ay[data-s="${P.s}"][data-a="${P.a}"]`);
  if (el) el.classList.toggle('bm', i < 0);
};
$('#pl-copy').onclick = async () => {
  const s = QURAN[P.s - 1];
  const txt = `${s.v[P.a - 1]} ﴿${AR(P.a)}﴾\n[${surahName(s)} – الآية ${AR(P.a)}]`;
  try { await navigator.clipboard.writeText(txt); toast('تم نسخ الآية'); } catch { toast('تعذّر النسخ'); }
};

/* ---------- View: Quran index + search ---------- */
async function viewQuran(root) {
  const q = await loadQuran();
  const last = store.get('last', null);
  const bms = store.get('bookmarks', []);

  let seg = store.get('qseg', 'surah');
  root.innerHTML = `<div class="q-bar">
      <h1>القرآن الكريم</h1>
      <div class="seg" role="tablist" aria-label="تقسيم المصحف">
        <button role="tab" id="seg-surah" type="button">السور</button>
        <button role="tab" id="seg-juz" type="button">الأجزاء</button>
      </div>
    </div>
    <div class="stack">
    <div class="search-bar" id="sbar"><input id="q" type="search" placeholder="ابحث باسم السورة أو رقمها أو بنص آية" aria-label="بحث" autocomplete="off"></div>
    <div id="res"></div></div>`;

  const res = $('#res');
  const surahItem = s => `<li><a href="#/surah/${s.id}">
      <div class="s-num"><span>${AR(s.id)}</span></div>
      <div class="s-grow"><div class="s-name">${s.n}</div><div class="s-meta">${s.t}</div></div>
      <div class="s-meta">${s.ty === 1 ? 'مكية' : 'مدنية'}، ${AR(s.v.length)} آية</div></a></li>`;

  function renderDefault() {
    let html = '';
    if (last) {
      const s = q[last.s - 1];
      html += `<a class="resume" href="#/surah/${last.s}/${last.a}"><div class="small">تابع القراءة</div>
        <div class="big">${surahName(s)}، الآية ${AR(last.a)}</div></a>`;
    }
    if (bms.length) {
      html += '<h2 class="sec">العلامات المحفوظة</h2>' + bms.slice().reverse().map(k => {
        const [si, ai] = k.split(':').map(Number);
        return `<a class="ayah-hit" href="#/surah/${si}/${ai}"><div class="q">${q[si - 1].v[ai - 1]}</div><div class="r">${surahName(q[si - 1])}، الآية ${AR(ai)}</div></a>`;
      }).join('');
      html += '<h2 class="sec">السور</h2>';
    }
    html += `<ul class="surah-list">${q.map(surahItem).join('')}</ul>`;
    res.innerHTML = html;
  }

  function buildIndex() {
    if (AYAH_INDEX) return;
    AYAH_INDEX = [];
    q.forEach(s => s.v.forEach((t, i) => AYAH_INDEX.push({ s: s.id, a: i + 1, n: norm(t).replace(/ا/g, '') })));
  }

  function search(term) {
    const t = norm(term).toLowerCase().replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d));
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
          `<a class="ayah-hit" href="#/surah/${x.s}/${x.a}"><div class="q">${q[x.s - 1].v[x.a - 1]}</div><div class="r">${surahName(q[x.s - 1])}، الآية ${AR(x.a)}</div></a>`).join('');
      }
    }
    res.innerHTML = html || '<p class="muted">لا نتائج. جرّب كلمة أخرى.</p>';
  }

  function renderJuz() {
    res.innerHTML = `<ul class="surah-list juz-list">${PAGES.j.map((id, i) => {
      const [sn, an] = ayahAt(id);
      const sr = q[sn - 1];
      const pg = pageOf(sn, an);
      const words = sr.v[an - 1].replace(/[\u06DE\u06E9]/g, '').trim().split(' ').slice(0, 5).join(' ');
      return `<li><a href="#/page/${pg}">
        <div class="s-num"><span>${AR(i + 1)}</span></div>
        <div class="s-grow"><div class="s-name">الجزء ${AR(i + 1)}</div>
          <div class="j-snip">${words} …</div>
          <div class="s-meta">من ${surahName(sr)}، الآية ${AR(an)}</div></div>
        <div class="s-meta">صفحة ${AR(pg)}</div></a></li>`;
    }).join('')}</ul>`;
  }
  function paintSeg() {
    $('#seg-surah').setAttribute('aria-selected', seg === 'surah');
    $('#seg-juz').setAttribute('aria-selected', seg === 'juz');
    $('#sbar').hidden = seg !== 'surah';
    if (seg === 'juz') renderJuz(); else search($('#q').value);
  }
  $('#seg-surah').onclick = () => { seg = 'surah'; store.set('qseg', seg); paintSeg(); };
  $('#seg-juz').onclick = () => { seg = 'juz'; store.set('qseg', seg); paintSeg(); window.scrollTo(0, 0); };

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
        <div class="rt-title"><strong id="rt-sura"></strong><span id="rt-juz" class="muted"></span></div>
        <div class="row"><button id="fs-" aria-label="تصغير الخط">أ-</button><button id="fs+" aria-label="تكبير الخط">أ+</button></div>
      </div>
      <input id="pg-range" type="range" min="1" max="604" step="1" dir="rtl" aria-label="الانتقال إلى صفحة">
    </div>
    <div id="sent-top"></div>
    <div id="pages"></div>
    <div id="sent-bot"></div>`;

  const list = $('#pages'), sentTop = $('#sent-top'), sentBot = $('#sent-bot'), range = $('#pg-range'), bar = $('.reader-bar');
  let first = 0, last = 0, cur = 0, ticking = false, moved = false, persistT = 0;
  const MAXP = 24;
  const barH = () => bar.offsetHeight;

  function pageHTML(pn) {
    const a0 = PAGES.p[pn - 1], a1 = pn < 604 ? PAGES.p[pn] - 1 : 6236;
    const bms = store.get('bookmarks', []);
    const chunks = [];
    let flow = '';
    for (let id = a0; id <= a1; id++) {
      const [sn, an] = ayahAt(id);
      const sr = q[sn - 1];
      if (an === 1) {
        if (flow) { chunks.push(`<p class="flow">${flow}</p>`); flow = ''; }
        chunks.push(`<div class="sura-banner" data-sura="${sn}">${surahName(sr)}</div>`);
        if (sn !== 1 && sn !== 9) chunks.push(`<div class="bism">${BISM}</div>`);
      }
      flow += `<span class="ay${bms.includes(bmKey(sn, an)) ? ' bm' : ''}" data-s="${sn}" data-a="${an}">${sr.v[an - 1]} <span class="mk">﴿${AR(an)}﴾</span></span> `;
    }
    if (flow) chunks.push(`<p class="flow">${flow}</p>`);
    const [fs] = ayahAt(a0);
    return `<article class="sheet" data-p="${pn}">
      <header class="sheet-head"><span>${surahName(q[fs - 1])}</span><span>الجزء ${AR(juzOfId(a0))}</span></header>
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

  return () => {
    READER = null;
    root.classList.remove('reader');
    clearTimeout(persistT);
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
      <div class="muted" style="font-size:13px">المواقيت حسب ${loc.n}</div>`;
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
    warn: 'تلاوات هذا القارئ المتوفرة هنا ١٢ سورة فقط، ومصدرها خارجي (archive.org)، فقد لا تعمل دائمًا.' }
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
    <div class="pl-info"><strong id="sp-title"></strong><span id="sp-sub"></span></div>
    <div class="sp-seek"><span id="sp-cur" class="num">0:00</span>
      <input id="sp-range" type="range" min="0" max="1000" value="0" dir="rtl" aria-label="موضع التشغيل">
      <span id="sp-dur" class="num">0:00</span></div>
    <div class="pl-btns">
      <button id="sp-prev" aria-label="السورة السابقة">⏮</button>
      <button id="sp-back" aria-label="رجوع عشر ثوانٍ">↺</button>
      <button id="sp-play" class="main" aria-label="تشغيل">▶</button>
      <button id="sp-fwd" aria-label="تقديم عشر ثوانٍ">↻</button>
      <button id="sp-next" aria-label="السورة التالية">⏭</button>
      <button id="sp-rate" aria-label="سرعة التشغيل">1×</button>
      <button id="sp-close" aria-label="إغلاق">✕</button>
    </div>`;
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
  $('#sp-title').textContent = sr ? surahName(sr) : '';
  $('#sp-sub').textContent = SP.rec.name;
  $('#sp-play').textContent = SP.playing ? '⏸' : '▶';
  $('#sp-rate').textContent = SP.rate + '×';
}

function playSurah(rec, n) {
  hidePlayer(); sample.pause();
  const el = ensureSP();
  SP.rec = rec; SP.n = n;
  sAudio.src = recUrl(rec, n);
  sAudio.playbackRate = SP.rate;
  sAudio.play().catch(() => toast('تعذّر تشغيل هذه التلاوة. تحقق من اتصال الإنترنت.'));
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
    <div class="rec-list">${RECITALS.map((r, i) => `
      <a class="rec rec-link" href="#/recitations/${r.id}">
        <div class="rec-av" style="--hs:${(i % 5) * 5}" aria-hidden="true">${r.name.charAt(0)}</div>
        <div><h3>${r.name}</h3><p>${r.note}، ${AR(r.surahs.length)} سورة</p></div>
      </a>`).join('')}</div>
    <a class="btn" href="#/reciters" style="text-align:center;text-decoration:none">قرّاء المصحف المرتّل (آية بآية) ›</a>
  </div>`;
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
    ${rec.warn ? `<div class="notice"><span>${rec.warn}</span></div>` : ''}
    <ul class="surah-list" id="rec-surahs">${rec.surahs.map(n => { const s = q[n - 1]; return `<li>
      <button class="sr" data-n="${n}" type="button">
        <div class="s-num"><span>${AR(n)}</span></div>
        <div class="s-grow"><div class="s-name">${s.n}</div><div class="s-meta">${s.ty === 1 ? 'مكية' : 'مدنية'}، ${AR(s.v.length)} آية</div></div>
        <span class="sr-play" aria-hidden="true">▶</span></button></li>`; }).join('')}</ul>
  </div>`;

  const paint = () => $$('.sr', root).forEach(b => {
    const on = SP.rec === rec && SP.n === +b.dataset.n;
    b.classList.toggle('on', on);
    $('.sr-play', b).textContent = on && SP.playing ? '⏸' : '▶';
  });
  const tap = n => {
    if (SP.rec === rec && SP.n === n) { if (sAudio.paused) sAudio.play().catch(() => {}); else sAudio.pause(); }
    else playSurah(rec, n);
  };
  $('#rec-surahs').addEventListener('click', e => { const b = e.target.closest('.sr'); if (b) tap(+b.dataset.n); });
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
    <a class="rec-banner" href="#/recitations"><span class="mi">${TOOL_ICONS.recite}</span><span><strong>التلاوات الكاملة</strong><span class="muted">رعد الكردي، إسلام صبحي، هزاع البلوشي، عبد الرحمن مسعد</span></span></a>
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
   View: Qibla
   ===================================================================== */
function viewQibla(root) {
  if (loc.fallback) {
    root.innerHTML = `<div class="stack"><a class="back" href="#/">‹ الرئيسية</a><h1>اتجاه القبلة</h1>
      <div class="card stack"><p style="margin:0">لحساب اتجاه القبلة نحتاج إلى موقعك.</p>
      <button class="btn primary" id="geo" type="button">استخدم موقعي</button>
      <a class="btn" href="#/settings" style="text-align:center;text-decoration:none">اختر مدينة يدويًا</a></div></div>`;
    $('#geo').onclick = () => useMyLocation(() => route());
    return;
  }
  const bearing = adhan.Qibla(new adhan.Coordinates(loc.lat, loc.lng));
  const marks = [];
  for (let d = 0; d < 360; d += 15) {
    const long = d % 90 === 0;
    marks.push(`<line class="t" x1="160" y1="${long ? 12 : 12}" x2="160" y2="${long ? 26 : 20}" transform="rotate(${d} 160 160)"/>`);
  }
  root.innerHTML = `<div class="stack">
    <a class="back" href="#/">‹ الرئيسية</a>
    <h1>اتجاه القبلة</h1>
    <div class="compass" id="compass">
      <svg viewBox="0 0 320 320" role="img" aria-label="بوصلة القبلة">
        <path class="fixed-pointer" d="M160 -8 l11 18 h-22z"/>
        <g id="dial">
          <circle class="ring" cx="160" cy="160" r="150"/>
          ${marks.join('')}
          <text class="n" x="160" y="52">ش</text>
          <text class="n" x="284" y="166">ق</text>
          <text class="n" x="160" y="288">ج</text>
          <text class="n" x="36" y="166">غ</text>
          <g transform="rotate(${bearing.toFixed(2)} 160 160)">
            <path class="q-marker" d="M160 62 l12 24 h-24z"/>
            <rect class="q-marker" x="150" y="92" width="20" height="20" rx="3"/>
          </g>
        </g>
      </svg>
    </div>
    <div class="qibla-deg"><b class="num">${AR(Math.round(bearing))}°</b><span>من الشمال الحقيقي باتجاه عقارب الساعة</span></div>
    <button class="btn primary" id="enable-compass" type="button">تشغيل البوصلة</button>
    <p class="muted" id="compass-msg">وجّه الجهاز أفقيًا، وعندما يتطابق المربع الذهبي مع السهم الأخضر في الأعلى فأنت باتجاه القبلة. تحتاج هذه الميزة إلى حساس بوصلة في الجهاز.</p>
  </div>`;

  const dial = $('#dial'), comp = $('#compass'), msg = $('#compass-msg');
  let heading = null, aligned = false, listening = false;

  function apply(h) {
    heading = h;
    dial.setAttribute('transform', `rotate(${(-h).toFixed(1)} 160 160)`);
    const diff = ((bearing - h + 540) % 360) - 180;
    const ok = Math.abs(diff) < 4;
    comp.classList.toggle('aligned', ok);
    if (ok && !aligned && navigator.vibrate) navigator.vibrate(40);
    aligned = ok;
  }
  const onAbs = e => { if (e.alpha != null) apply((360 - e.alpha) % 360); };
  const onRel = e => { if (e.webkitCompassHeading != null) apply(e.webkitCompassHeading); };

  async function start() {
    if (listening) return;
    try {
      if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
        const r = await DeviceOrientationEvent.requestPermission();
        if (r !== 'granted') { msg.textContent = 'لم يُسمح بالوصول إلى حساس البوصلة.'; return; }
      }
    } catch { msg.textContent = 'تعذّر تفعيل البوصلة.'; return; }
    window.addEventListener('deviceorientationabsolute', onAbs, true);
    window.addEventListener('deviceorientation', onRel, true);
    listening = true;
    $('#enable-compass').hidden = true;
    msg.textContent = 'حرّك الجهاز على شكل رقم ٨ لمعايرة البوصلة إن بدت القراءة غير دقيقة.';
    setTimeout(() => { if (heading === null) msg.textContent = 'لم يصل أي قراءة من الحساس. استخدم الزاوية الظاهرة أعلاه مع بوصلة خارجية.'; }, 2500);
  }
  $('#enable-compass').onclick = start;

  return () => {
    window.removeEventListener('deviceorientationabsolute', onAbs, true);
    window.removeEventListener('deviceorientation', onRel, true);
  };
}

/* =====================================================================
   View: Tasbih
   ===================================================================== */
function viewTasbih(root) {
  const st = Object.assign({ idx: 0, counts: {}, target: 0 }, store.get('tasbih', {}));
  const save = () => store.set('tasbih', st);
  const targetOf = i => st.target || DHIKR[i].target;

  root.innerHTML = `<div class="stack">
    <a class="back" href="#/">‹ الرئيسية</a>
    <h1>التسبيح</h1>
    <div class="chips" id="dhikr-chips" role="group" aria-label="اختيار الذكر"></div>
    <div class="dhikr-text" id="dhikr-text"></div>
    <button class="tasbih-btn" id="tap" type="button" aria-label="عدّ تسبيحة"><span><span id="cnt" class="num"></span><small id="of"></small></span></button>
    <div class="bar" aria-hidden="true"><i id="prog"></i></div>
    <div class="row between">
      <label class="field" style="flex:1">العدد المستهدف
        <select id="target"><option value="0">حسب الذكر</option><option value="33">٣٣</option><option value="99">٩٩</option><option value="100">١٠٠</option><option value="1000">١٠٠٠</option></select>
      </label>
      <button class="btn" id="reset" type="button" style="align-self:flex-end">تصفير</button>
    </div>
  </div>`;

  const chips = $('#dhikr-chips');
  chips.innerHTML = DHIKR.map((d, i) => `<button class="chip" data-i="${i}" aria-pressed="${i === st.idx}">${d.t}</button>`).join('');
  $('#target').value = String(st.target);

  function paint() {
    const c = st.counts[st.idx] || 0, t = targetOf(st.idx);
    $('#dhikr-text').textContent = DHIKR[st.idx].t;
    $('#cnt').textContent = String(c);
    $('#of').textContent = 'من ' + AR(t);
    $('#prog').style.width = Math.min(100, c / t * 100) + '%';
    $$('.chip', chips).forEach(b => b.setAttribute('aria-pressed', +b.dataset.i === st.idx));
  }
  chips.onclick = e => {
    const b = e.target.closest('.chip');
    if (!b) return;
    st.idx = +b.dataset.i; save(); paint();
  };
  $('#target').onchange = e => { st.target = +e.target.value; save(); paint(); };
  $('#reset').onclick = () => { st.counts[st.idx] = 0; save(); paint(); };
  $('#tap').onclick = () => {
    const t = targetOf(st.idx);
    const c = (st.counts[st.idx] || 0) + 1;
    st.counts[st.idx] = c;
    save(); paint();
    if (navigator.vibrate) navigator.vibrate(c === t ? [60, 40, 60] : 12);
    if (c === t) toast('بلغت العدد المستهدف. تقبّل الله');
  };
  paint();
}

/* =====================================================================
   View: Settings
   ===================================================================== */
function viewSettings(root) {
  const opts = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${v}</option>`).join('');
  const cityOpts = CITIES.map((c, i) => `<option value="${i}">${c.n}</option>`).join('');

  root.innerHTML = `<div class="stack">
    <h1>الإعدادات</h1>

    <section class="card set-group">
      <h2>الموقع ومواقيت الصلاة</h2>
      <div class="row between"><span>الموقع الحالي</span><strong id="cur-loc">${loc.n}${loc.fallback ? ' (افتراضي)' : ''}</strong></div>
      <button class="btn primary" id="geo" type="button">استخدم موقعي</button>
      <a class="btn" href="#/qibla" style="text-align:center;text-decoration:none">اتجاه القبلة</a>
      <label class="field">أو اختر مدينة
        <select id="city"><option value="">— اختر —</option>${cityOpts}</select></label>
      <label class="field">طريقة الحساب
        <select id="method">${opts(METHODS, S.method)}</select></label>
      <label class="field">المذهب (وقت العصر)
        <select id="madhab"><option value="shafi" ${S.madhab === 'shafi' ? 'selected' : ''}>الجمهور (شافعي، مالكي، حنبلي)</option><option value="hanafi" ${S.madhab === 'hanafi' ? 'selected' : ''}>حنفي</option></select></label>
    </section>

    <section class="card set-group">
      <h2>الأذان</h2>
      <div class="switch-row"><label for="sound">تشغيل صوت الأذان</label><input class="switch" type="checkbox" id="sound" ${S.adhanSound ? 'checked' : ''}></div>
      <a class="pick-row" href="#/adhans"><span><strong>صوت الأذان</strong><span class="muted" id="adhan-cur">${adhanById(S.adhanId).name}${adhanById(S.adhanId).note ? '، ' + adhanById(S.adhanId).note : ''}</span></span><span aria-hidden="true">‹</span></a>
      <div class="row"><button class="btn" id="notif" type="button">تفعيل الإشعارات</button>
        <button class="btn" id="test" type="button">تجربة الأذان</button></div>
      <p class="muted" style="margin:0;font-size:14px">يعمل الأذان والإشعار في وقت الصلاة عندما يكون التطبيق مفتوحًا أو يعمل في الخلفية. المتصفحات لا تسمح بتنبيهات مضمونة والتطبيق مغلق تمامًا.</p>
    </section>

    <section class="card set-group">
      <h2>القرآن</h2>
      <label class="field">القارئ
        <select id="reciter">${opts(RECITERS, S.reciter)}</select></label>
      <label class="field">حجم الخط: <span id="fs-val">${AR(S.fontSize)}</span>
        <input type="range" id="fs" min="20" max="54" step="2" value="${S.fontSize}"></label>
      <div class="switch-row"><label for="bism">قراءة البسملة قبل أول آية في السورة</label><input class="switch" type="checkbox" id="bism" ${S.bism ? 'checked' : ''}></div>
      <div class="switch-row"><label for="cont">متابعة التشغيل إلى السورة التالية</label><input class="switch" type="checkbox" id="cont" ${S.continueSurah ? 'checked' : ''}></div>
    </section>

    <section class="card set-group">
      <h2>المظهر</h2>
      <label class="field">صورة الصفحة الرئيسية
        <select id="hero"><option value="photo">صورة حقيقية للحرم (تُحمَّل من الإنترنت)</option><option value="scene">رسم يتغير مع وقت الصلاة</option></select></label>
      <label class="field">السمة
        <select id="theme"><option value="auto">تلقائي حسب الجهاز</option><option value="dark">داكن</option><option value="light">فاتح</option></select></label>
    </section>

    <p class="muted" style="font-size:13px">نص المصحف من مشروع Tanzil عبر حزمة quran-json، وحساب المواقيت بمكتبة Adhan، والتلاوات من everyayah.com وmp3quran.net، وتسجيلات الأذان من AlAdhan.com (Islamic Network)، والأذكار والأدعية من «حصن المسلم» (مجموعة rn0x/Adhkar-json). صورة الحرم: Tab59 وAl Jazeera English عبر Wikimedia Commons (CC BY-SA 2.0).</p>
  </div>`;

  $('#theme').value = S.theme;
  $('#hero').value = S.heroMode;
  const bind = (id, fn) => $('#' + id).addEventListener('change', e => { fn(e.target); saveS(); });

  $('#geo').onclick = () => useMyLocation(() => { $('#cur-loc').textContent = loc.n; });
  bind('city', el => {
    const c = CITIES[+el.value];
    if (!c) return;
    chooseCity(+el.value); $('#method').value = c.m;
    $('#cur-loc').textContent = c.n;
    toast('تم تحديد المدينة وطريقة الحساب');
  });
  bind('method', el => { S.method = el.value; scheduleAdhan(); });
  bind('madhab', el => { S.madhab = el.value; scheduleAdhan(); });
  bind('sound', el => { S.adhanSound = el.checked; });
  bind('reciter', el => { S.reciter = el.value; });
  bind('bism', el => { S.bism = el.checked; });
  bind('cont', el => { S.continueSurah = el.checked; });
  bind('theme', el => { S.theme = el.value; applyTheme(); });
  bind('hero', el => { S.heroMode = el.value; toast('يُطبَّق في الصفحة الرئيسية'); });
  $('#fs').addEventListener('input', e => { S.fontSize = +e.target.value; $('#fs-val').textContent = AR(S.fontSize); applyFont(); saveS(); });
  $('#notif').onclick = async () => { toast((await askNotifications()) ? 'الإشعارات مفعّلة' : 'لم يتم تفعيل الإشعارات'); };
  $('#test').onclick = () => { notify('تجربة الأذان', 'هكذا سيظهر التنبيه'); playAdhan('تجربة الأذان'); };
}

/* ---------- hero photo ---------- */
const HERO_PHOTOS = [
  'assets/img/hero.jpg',
  'https://commons.wikimedia.org/wiki/Special:FilePath/Mosqu%C3%A9e_Masjid_el_Haram_%C3%A0_la_Mecque.jpg?width=1280',
  'https://commons.wikimedia.org/wiki/Special:FilePath/Al-Haram_mosque_-_Flickr_-_Al_Jazeera_English.jpg?width=1280'
];
let HERO_OK = null;
function tryPhotos(list, done) {
  const next = i => {
    if (i >= list.length) return done(null);
    const im = new Image();
    const to = setTimeout(() => { im.onload = im.onerror = null; next(i + 1); }, 7000);
    im.onload = () => { clearTimeout(to); done(list[i]); };
    im.onerror = () => { clearTimeout(to); next(i + 1); };
    im.referrerPolicy = 'no-referrer';
    im.src = list[i];
  };
  next(0);
}
function applyHeroPhoto(h, url) {
  const abs = new URL(url, document.baseURI).href;   // absolute, so the CSS variable never resolves against css/
  $('#hero-photo', h).style.backgroundImage = `url("${abs}")`;
  h.classList.add('has-photo');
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
function openDialog(title, html, mount) {
  closeDialog();
  const d = document.createElement('div');
  d.id = 'dlg';
  d.innerHTML = `<div class="dlg-bg"></div><section class="dlg-pn" role="dialog" aria-modal="true" aria-label="${title}">
    <div class="dlg-grab"></div>
    <div class="dlg-hd"><h2>${title}</h2><button class="dlg-x" type="button" aria-label="إغلاق">✕</button></div>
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
function openLocationSheet() {
  openDialog('الموقع', `
    <div class="dlg-row"><span class="muted">الموقع الحالي</span><strong>${loc.n}${loc.fallback ? ' (افتراضي)' : ''}</strong></div>
    <button class="btn primary ico-btn" id="dl-geo" type="button">${PIN}استخدم موقعي الحالي</button>
    <label class="field">أو اختر مدينة
      <select id="dl-city"><option value="">— اختر —</option>${CITIES.map((c, i) => `<option value="${i}">${c.n}</option>`).join('')}</select></label>
    <p class="muted dlg-note">طريقة الحساب: ${METHODS[S.method]}. يمكن تغييرها من الإعدادات.</p>`, d => {
    $('#dl-geo', d).onclick = () => useMyLocation(() => { closeDialog(); route(); });
    $('#dl-city', d).onchange = e => { if (e.target.value === '') return; chooseCity(+e.target.value); toast('تم تحديد المدينة وطريقة الحساب'); closeDialog(); route(); };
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
    $('#dn-sound', d).addEventListener('change', e => { S.adhanSound = e.target.checked; saveS(); });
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
  const all = await loadAdhkar(), q = await loadQuran();
  const cats = all.filter(c => c.k === kind);
  if (kind === 'd') cats.unshift(quranDuas(q));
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
    return `<a class="adk-card${done ? ' done' : ''}" href="${base}/${c.i}"><b>${c.t}</b><small>${AR(n)} ${n === 1 ? 'نص' : 'نصوص'}${done ? ' ✓' : ''}</small></a>`;
  };
  const paint = term => {
    const t = norm(term || '');
    const list = t ? cats.filter(c => norm(c.t).includes(t) || c.v.some(i => norm(i.t).includes(t))) : cats;
    grid.innerHTML = list.length ? list.map(card).join('') : '<p class="muted">لا نتائج. جرّب كلمة أخرى.</p>';
  };
  let tm;
  $('#adk-q').addEventListener('input', e => { clearTimeout(tm); tm = setTimeout(() => paint(e.target.value), 150); });
  paint('');
}

async function viewAdhkarCat(root, kind, id) {
  const all = await loadAdhkar(), q = await loadQuran();
  const cat = id === 'q' ? quranDuas(q) : all.find(c => String(c.i) === id);
  const base = kind === 'a' ? '#/adhkar' : '#/duas';
  if (!cat) { location.hash = base; return; }
  const key = kind + ':' + cat.i;
  const st = adkStore.get();
  const counts = (st.p[key] || []).slice();
  while (counts.length < cat.v.length) counts.push(0);

  root.innerHTML = `<div class="stack">
    <a class="back" href="${base}">‹ ${kind === 'a' ? 'الأذكار' : 'الأدعية'}</a>
    <h1 class="adk-title">${cat.t}</h1>
    <div class="adk-prog"><div class="bar" aria-hidden="true"><i id="adk-bar"></i></div><span id="adk-txt" class="muted"></span><button class="btn small" id="adk-reset" type="button">إعادة</button></div>
    <div class="adk-list" id="adk-list">${cat.v.map((it, i) => `
      <article class="adk-item" data-i="${i}">
        <p class="adk-text">${it.t}</p>
        ${it.r ? `<div class="adk-ref">${it.r}</div>` : ''}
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
    <div><h1>اختيار الأذان</h1><p class="muted" style="margin:6px 0 0">جرّب كل أذان قبل أن تختاره. المختار هو الذي يُشغَّل وقت الصلاة.</p></div>
    <div class="adhan-list">${ADHANS.map(a => `
      <div class="adhan-item" data-id="${a.id}">
        <button class="adhan-play" type="button" aria-label="تجربة ${a.name}"><span class="ic">▶</span></button>
        <div class="adhan-info"><strong>${a.name}</strong><small>${a.note || ''}</small></div>
        <button class="adhan-sel" type="button"></button>
      </div>`).join('')}</div>
    <p class="muted" style="font-size:12.5px;margin:0">التسجيلات تُبَثّ من موقع AlAdhan.com (Islamic Network)، وتحتاج اتصالًا بالإنترنت. بدون اتصال تُشغَّل نغمة التنبيه القصيرة. الأذان العادي لا يتضمّن «الصلاة خير من النوم» الخاصة بالفجر.</p>
  </div>`;
  const paint = () => $$('.adhan-item', root).forEach(el => {
    const id = el.dataset.id, on = ADH.id === id, sel = S.adhanId === id;
    el.classList.toggle('playing', on);
    el.classList.toggle('sel', sel);
    $('.ic', el).textContent = on ? (ADH.loading ? '…' : '■') : '▶';
    $('.adhan-sel', el).textContent = sel ? '✓ المختار' : 'اختيار';
  });
  root.addEventListener('click', e => {
    const item = e.target.closest('.adhan-item');
    if (!item) return;
    const id = item.dataset.id, a = adhanById(id);
    if (e.target.closest('.adhan-play')) {
      if (ADH.id === id) stopAdhan(); else playAdhan('تجربة: ' + a.name, id, true);
    } else if (e.target.closest('.adhan-sel')) {
      S.adhanId = id; saveS(); paint(); toast('تم اختيار: ' + a.name);
    }
  });
  window.addEventListener('adhanchange', paint);
  paint();
  return () => { window.removeEventListener('adhanchange', paint); if (ADH.preview) stopAdhan(); };
}

/* =====================================================================
   Boot
   ===================================================================== */
applyTheme();
applyFont();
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
loadQuran().catch(() => { /* retried when opened */ });
route();
scheduleAdhan();
