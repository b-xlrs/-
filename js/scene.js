'use strict';

/* =====================================================================
   Hero scene: the Haram courtyard with the Kaaba, drawn as SVG.
   The sky, sun, moon, stars and lamps follow the real prayer times:
   Maghrib gives a sunset sky, Isha a night sky, and so on.
   ===================================================================== */
(function () {
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const toHex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

  /* sky keyframes: top / middle / horizon colour, how lit the stone is (0..1),
     how many lamps are on, how many stars show */
  const KEYS = {
    night:     { top: '#050918', mid: '#0B1533', hor: '#1B2A4C', light: 0.06, lamps: 1,   stars: 1 },
    dawn:      { top: '#0E1436', mid: '#3A3A7C', hor: '#B9708E', light: 0.32, lamps: 0.8, stars: 0.35 },
    sunrise:   { top: '#35568F', mid: '#E58C6C', hor: '#FFC684', light: 0.72, lamps: 0.2, stars: 0 },
    noon:      { top: '#1F6FC4', mid: '#5FA9E6', hor: '#CDE6F6', light: 1,    lamps: 0,   stars: 0 },
    afternoon: { top: '#2F6FB8', mid: '#86B4DC', hor: '#F1D8A0', light: 0.94, lamps: 0,   stars: 0 },
    sunset:    { top: '#262A68', mid: '#CC5468', hor: '#FF9F47', light: 0.5,  lamps: 0.55, stars: 0.08 },
    dusk:      { top: '#10173E', mid: '#583B7B', hor: '#D26A5B', light: 0.22, lamps: 0.95, stars: 0.6 }
  };

  function paletteAt(frames, t) {
    if (t <= frames[0].t) return { ...KEYS[frames[0].k] };
    for (let i = 0; i < frames.length - 1; i++) {
      const a = frames[i], b = frames[i + 1];
      if (t >= a.t && t <= b.t) {
        const f = (t - a.t) / (b.t - a.t || 1), A = KEYS[a.k], B = KEYS[b.k];
        return {
          top: mix(A.top, B.top, f), mid: mix(A.mid, B.mid, f), hor: mix(A.hor, B.hor, f),
          light: lerp(A.light, B.light, f), lamps: lerp(A.lamps, B.lamps, f), stars: lerp(A.stars, B.stars, f)
        };
      }
    }
    return { ...KEYS[frames[frames.length - 1].k] };
  }

  /**
   * times: { now, fajr, sunrise, dhuhr, asr, maghrib, isha, prevMaghrib, prevIsha, nextFajr } (ms)
   * Returns the sky state used both for drawing and for the app's colour theme.
   */
  function skyState(x) {
    const t = x.now;
    const frames = [
      { t: x.prevIsha, k: 'night' },
      { t: x.fajr, k: 'night' },
      { t: x.fajr + (x.sunrise - x.fajr) * 0.55, k: 'dawn' },
      { t: x.sunrise, k: 'sunrise' },
      { t: x.dhuhr, k: 'noon' },
      { t: x.asr, k: 'afternoon' },
      { t: x.maghrib, k: 'sunset' },
      { t: (x.maghrib + x.isha) / 2, k: 'dusk' },
      { t: x.isha, k: 'night' },
      { t: x.nextFajr, k: 'night' }
    ];
    const pal = paletteAt(frames, t);

    let phase = 'night';
    if (t >= x.fajr && t < x.sunrise) phase = 'dawn';
    else if (t >= x.sunrise && t < x.dhuhr) phase = 'morning';
    else if (t >= x.dhuhr && t < x.asr) phase = 'noon';
    else if (t >= x.asr && t < x.maghrib) phase = 'afternoon';
    else if (t >= x.maghrib && t < (x.maghrib + x.isha) / 2) phase = 'sunset';
    else if (t >= (x.maghrib + x.isha) / 2 && t < x.isha) phase = 'dusk';

    // sun path from sunrise to maghrib
    const p = (t - x.sunrise) / (x.maghrib - x.sunrise);
    const sun = (p > -0.04 && p < 1.04) ? { p: clamp(p, -0.04, 1.04) } : null;

    // moon path through the night
    const qStart = t >= x.maghrib ? x.maghrib : x.prevMaghrib;
    const qEnd = t >= x.maghrib ? x.nextFajr : x.fajr;
    const q = (t - qStart) / (qEnd - qStart);
    const moon = (q >= -0.02 && q <= 1.02 && t < x.sunrise + 1 || t >= x.maghrib) ? { q: clamp(q, 0, 1) } : null;

    return { ...pal, phase, sun, moon };
  }

  /* ---------- small drawing helpers ---------- */
  function rng(seed) { let s = seed; return () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296; }

  function minaret(cx, topY, baseY, c) {
    const H = baseY - topY, w = H / 19;
    const y = f => baseY - H * f;
    const { stone, dark, gold, lamp } = c;
    return `<g>
      <rect x="${cx - w * 1.5}" y="${y(0.17)}" width="${w * 3}" height="${H * 0.17}" fill="${stone}"/>
      <rect x="${cx - w * 0.5}" y="${y(0.17)}" width="${w}" height="${H * 0.17}" fill="${dark}" opacity=".35"/>
      <rect x="${cx - w * 1.05}" y="${y(0.56)}" width="${w * 2.1}" height="${H * 0.39}" fill="${stone}"/>
      <rect x="${cx + w * 0.1}" y="${y(0.56)}" width="${w * 0.95}" height="${H * 0.39}" fill="${dark}" opacity=".3"/>
      <rect x="${cx - w * 1.6}" y="${y(0.585)}" width="${w * 3.2}" height="${H * 0.03}" fill="${stone}"/>
      <rect x="${cx - w * 1.6}" y="${y(0.585)}" width="${w * 3.2}" height="${H * 0.03}" fill="${dark}" opacity=".25"/>
      <rect x="${cx - w * 0.85}" y="${y(0.81)}" width="${w * 1.7}" height="${H * 0.25}" fill="${stone}"/>
      <rect x="${cx + w * 0.05}" y="${y(0.81)}" width="${w * 0.8}" height="${H * 0.25}" fill="${dark}" opacity=".3"/>
      <rect x="${cx - w * 1.35}" y="${y(0.835)}" width="${w * 2.7}" height="${H * 0.028}" fill="${stone}"/>
      <rect x="${cx - w * 0.6}" y="${y(0.92)}" width="${w * 1.2}" height="${H * 0.11}" fill="${stone}"/>
      <path d="M${cx - w * 0.9} ${y(0.92)} Q${cx - w * 0.5} ${y(0.97)} ${cx} ${y(1.0)} Q${cx + w * 0.5} ${y(0.97)} ${cx + w * 0.9} ${y(0.92)} Z" fill="${stone}"/>
      <path d="M${cx} ${y(0.92)} L${cx + w * 0.9} ${y(0.92)} Q${cx + w * 0.5} ${y(0.97)} ${cx} ${y(1.0)} Z" fill="${dark}" opacity=".3"/>
      <line x1="${cx}" y1="${y(1.0)}" x2="${cx}" y2="${y(1.07)}" stroke="${gold}" stroke-width="${w * 0.14}"/>
      <circle cx="${cx}" cy="${y(1.035)}" r="${w * 0.26}" fill="${gold}"/>
      <rect x="${cx - w * 0.22}" y="${y(0.46)}" width="${w * 0.44}" height="${H * 0.06}" rx="${w * 0.2}" fill="${lamp}" opacity="${c.lampA}"/>
      <rect x="${cx - w * 0.22}" y="${y(0.28)}" width="${w * 0.44}" height="${H * 0.06}" rx="${w * 0.2}" fill="${lamp}" opacity="${c.lampA}"/>
      <rect x="${cx - w * 1.5}" y="${y(0.585)}" width="${w * 3}" height="${H * 0.008}" fill="${lamp}" opacity="${c.lampA}"/>
      <rect x="${cx - w * 1.25}" y="${y(0.835)}" width="${w * 2.5}" height="${H * 0.008}" fill="${lamp}" opacity="${c.lampA}"/>
    </g>`;
  }

  function dome(cx, baseY, r, c) {
    return `<g><path d="M${cx - r} ${baseY} A${r} ${r * 0.95} 0 0 1 ${cx + r} ${baseY} Z" fill="${c.stone}"/>
      <path d="M${cx} ${baseY - r * 0.95} A${r} ${r * 0.95} 0 0 1 ${cx + r} ${baseY} L${cx} ${baseY} Z" fill="${c.dark}" opacity=".28"/>
      <line x1="${cx}" y1="${baseY - r * 0.95}" x2="${cx}" y2="${baseY - r * 1.25}" stroke="${c.gold}" stroke-width="1.2"/>
      <circle cx="${cx}" cy="${baseY - r * 1.2}" r="1.5" fill="${c.gold}"/></g>`;
  }

  function render(state, opts = {}) {
    const W = 400, Hh = 340, HOR = 252;
    const s = state;
    const lit = s.light;
    const stoneDay = '#E4DAC7', stoneNight = '#1A2236';
    const hazeK = 0.28 + (1 - lit) * 0.1;
    const stone = mix(mix(stoneNight, stoneDay, lit), s.hor, hazeK);
    const far = mix(stone, s.hor, 0.35);
    const dark = mix(stone, '#0A0C14', 0.55);
    const gold = mix('#8F7338', '#E8C46A', 0.35 + lit * 0.45);
    const lamp = '#FFD58C';
    const lampA = (s.lamps * 0.8).toFixed(2);
    const hole = mix(mix('#2B2620', '#3A332A', lit), '#0A0C14', 0.35);
    const floorTop = mix(mix('#252B3C', '#D8D0BE', lit), s.hor, 0.32);
    const floorBot = mix(mix('#303749', '#F1EBDD', lit), s.hor, 0.18);
    const C = { stone, dark, gold, lamp, lampA };
    const CF = { stone: far, dark: mix(far, '#0A0C14', 0.45), gold, lamp, lampA };
    const night = 1 - lit;

    /* stars */
    let stars = '';
    if (s.stars > 0.02) {
      const r = rng(7);
      for (let i = 0; i < 46; i++) {
        const x = r() * W, y = r() * 170, rr = 0.5 + r() * 1.1, o = (0.35 + r() * 0.65) * s.stars;
        stars += `<circle class="star" style="animation-delay:${(r() * 4).toFixed(1)}s" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${rr.toFixed(2)}" fill="#fff" opacity="${o.toFixed(2)}"/>`;
      }
    }

    /* sun */
    let sunSvg = '', sunGlow = '';
    if (s.sun) {
      const p = s.sun.p;
      const x = 44 + 312 * p;
      const alt = Math.max(0, Math.sin(Math.PI * clamp(p, 0, 1)));
      const y = HOR - 8 - alt * 150;
      const col = mix('#FF8A2E', '#FFF1C2', smooth(0, 0.6, alt));
      const r = 17 + (1 - alt) * 9;
      sunGlow = `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(120 + (1 - alt) * 70).toFixed(0)}" fill="url(#gSun)" opacity="${(0.55 + (1 - alt) * 0.4).toFixed(2)}"/>`;
      sunSvg = `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${col}"/>`;
    }

    /* moon (crescent) */
    let moonSvg = '';
    if (s.moon && night > 0.45) {
      const q = s.moon.q;
      const x = 52 + 296 * q, y = HOR - 20 - Math.sin(Math.PI * q) * 135;
      const a = smooth(0.45, 0.8, night);
      moonSvg = `<g opacity="${a.toFixed(2)}">
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="46" fill="url(#gMoon)"/>
        <mask id="mn"><rect x="${x - 30}" y="${y - 30}" width="60" height="60" fill="#000"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="13" fill="#fff"/><circle cx="${(x + 6.5).toFixed(1)}" cy="${(y - 3).toFixed(1)}" r="11.5" fill="#000"/></mask>
        <rect x="${x - 30}" y="${y - 30}" width="60" height="60" fill="#F7EFD2" mask="url(#mn)"/></g>`;
    }

    /* clouds */
    const cloudCol = mix(s.hor, lit > 0.6 ? '#FFFFFF' : '#8E86B0', 0.45);
    const cloud = (x, y, k, o) => `<g opacity="${o}" fill="${cloudCol}"><ellipse cx="${x}" cy="${y}" rx="${46 * k}" ry="${7 * k}"/><ellipse cx="${x + 22 * k}" cy="${y - 5 * k}" rx="${28 * k}" ry="${7 * k}"/><ellipse cx="${x - 24 * k}" cy="${y - 3 * k}" rx="${24 * k}" ry="${5.5 * k}"/></g>`;
    const clouds = cloud(86, 128, 1.05, 0.5) + cloud(312, 96, 0.8, 0.42) + cloud(236, 160, 0.7, 0.34);

    /* arcade facade: two storeys of pointed arches */
    const facade = `
      <rect x="0" y="196" width="${W}" height="${HOR - 196}" fill="${stone}"/>
      <rect x="0" y="193" width="${W}" height="4" fill="${dark}" opacity=".35"/>
      <rect x="0" y="217" width="${W}" height="2.5" fill="${dark}" opacity=".3"/>
      <rect x="0" y="199" width="${W}" height="17" fill="url(#pArch2)"/>
      <rect x="0" y="221" width="${W}" height="${HOR - 221}" fill="url(#pArch1)"/>
      <rect x="0" y="199" width="${W}" height="17" fill="url(#pLit2)" opacity="${lampA}"/>
      <rect x="0" y="221" width="${W}" height="${HOR - 221}" fill="url(#pLit1)" opacity="${lampA}"/>`;

    const lamps = [];
    const skylineFar = `
      <rect x="0" y="206" width="${W}" height="${HOR - 206}" fill="${far}"/>
      ${dome(96, 206, 17, CF)}${dome(304, 206, 17, CF)}${dome(200, 206, 20, CF)}`;

    /* Kaaba, bilinear mapping on each face */
    const L = [[166, 246], [218, 251], [218, 309], [166, 301]]; // TL TR BR BL
    const R = [[218, 251], [255, 247], [255, 302], [218, 309]];
    const pt = (q, u, v) => {
      const top = [q[0][0] + (q[1][0] - q[0][0]) * u, q[0][1] + (q[1][1] - q[0][1]) * u];
      const bot = [q[3][0] + (q[2][0] - q[3][0]) * u, q[3][1] + (q[2][1] - q[3][1]) * u];
      return [top[0] + (bot[0] - top[0]) * v, top[1] + (bot[1] - top[1]) * v];
    };
    const poly = (q, u1, u2, v1, v2) => [pt(q, u1, v1), pt(q, u2, v1), pt(q, u2, v2), pt(q, u1, v2)].map(p => p.map(n => n.toFixed(1)).join(',')).join(' ');
    const kaabaL = mix('#202026', '#2E2E36', lit * 0.5), kaabaR = mix('#121216', '#1A1A20', lit * 0.5);
    const hizam = mix('#9B7A32', '#E7C468', 0.4 + lit * 0.4);
    const glow = night * 0.7 + 0.15;
    let folds = '';
    for (let i = 1; i < 9; i++) { const u = i / 9; const a = pt(L, u, 0.3), b = pt(L, u, 1); folds += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#000" stroke-opacity=".28" stroke-width=".7"/>`; }
    for (let i = 1; i < 6; i++) { const u = i / 6; const a = pt(R, u, 0.3), b = pt(R, u, 1); folds += `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#000" stroke-opacity=".3" stroke-width=".7"/>`; }
    const bandText = (q) => { const a = pt(q, 0.04, 0.215), b = pt(q, 0.96, 0.215); return `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" stroke="#4A3A12" stroke-width="2.6" stroke-dasharray="1.6 1.2" opacity=".75"/>`; };
    const kaaba = `
      <g>
        <polygon points="166,246 202,243 255,247 218,251" fill="${mix('#2a2a30', '#44444d', lit * 0.5)}"/>
        <polygon points="${L.map(p => p.join(',')).join(' ')}" fill="url(#gKL)"/>
        <polygon points="${R.map(p => p.join(',')).join(' ')}" fill="${kaabaR}"/>
        ${folds}
        <polygon points="${poly(L, 0, 1, 0.14, 0.29)}" fill="${hizam}"/>
        <polygon points="${poly(R, 0, 1, 0.14, 0.29)}" fill="${mix(hizam, '#000', 0.28)}"/>
        ${bandText(L)}${bandText(R)}
        <polygon points="${poly(L, 0.58, 0.9, 0.47, 0.83)}" fill="${hizam}"/>
        <polygon points="${poly(L, 0.63, 0.85, 0.52, 0.8)}" fill="${mix(hizam, '#2A1D08', 0.55)}"/>
        <polygon points="${poly(L, 0, 1, 0.9, 1)}" fill="#000" opacity=".25"/>
        <polygon points="${L.map(p => p.join(',')).join(' ')}" fill="${gold}" opacity="${(glow * 0.12).toFixed(2)}"/>
      </g>`;

    /* pilgrims around the Kaaba, drawn on ellipses so they read as tawaf */
    const cx0 = 212, cy0 = 304;
    const rg = rng(11);
    let back = '', front = '';
    [[72, 12, 15], [94, 16, 21], [120, 21, 27], [150, 27, 33]].forEach(([rx, ry, n], ri) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rg() * 0.12;
        const x = cx0 + Math.cos(a) * rx + (rg() - 0.5) * 3, y = cy0 + Math.sin(a) * ry + (rg() - 0.5) * 1.2;
        const k = 0.8 + (y - 285) / 60;
        const dot = `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(1.15 * k).toFixed(2)}" ry="${(2.2 * k).toFixed(2)}" fill="${rg() > 0.9 ? '#2B2B30' : '#F1ECDF'}" opacity="${(0.55 + 0.35 * lit).toFixed(2)}"/>
          <ellipse cx="${x.toFixed(1)}" cy="${(y - 2.5 * k).toFixed(1)}" rx="${(0.75 * k).toFixed(2)}" ry="${(0.75 * k).toFixed(2)}" fill="#6B4E36" opacity=".75"/>`;
        if (Math.sin(a) < 0) back += dot; else front += dot;
      }
    });

    /* plaza */
    const plaza = `
      <rect x="0" y="${HOR}" width="${W}" height="${Hh - HOR}" fill="url(#gFloor)"/>
      <ellipse cx="${cx0}" cy="${cy0}" rx="165" ry="31" fill="none" stroke="${mix(floorTop, '#000', 0.15)}" stroke-width="1" opacity=".5"/>
      <ellipse cx="${cx0}" cy="${cy0}" rx="135" ry="25" fill="none" stroke="${mix(floorTop, '#000', 0.15)}" stroke-width="1" opacity=".4"/>
      <ellipse cx="${cx0}" cy="${cy0 + 2}" rx="62" ry="10" fill="${mix(floorBot, '#fff', 0.35)}" opacity="${(0.4 + lit * 0.3).toFixed(2)}"/>
      <ellipse cx="${cx0}" cy="${cy0 + 3}" rx="44" ry="6" fill="#000" opacity=".3"/>
      <ellipse cx="200" cy="${HOR + 4}" rx="230" ry="26" fill="url(#gHorGlow)" opacity="${(0.35 + (1 - lit) * 0.25).toFixed(2)}"/>`;

    const lampPools = night > 0.25 ? `<ellipse cx="${cx0}" cy="${cy0 + 4}" rx="150" ry="26" fill="url(#gPool)" opacity="${(smooth(0.25, 0.8, night) * 0.9).toFixed(2)}"/>` : '';

    const minarets = [
      minaret(34, 44, 196, C), minaret(104, 76, 198, CF), minaret(296, 76, 198, CF), minaret(366, 44, 196, C)
    ].join('');

    const svg = `<svg class="scene-svg" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="gSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${s.top}"/><stop offset=".5" stop-color="${s.mid}"/><stop offset="1" stop-color="${s.hor}"/>
    </linearGradient>
    <radialGradient id="gSun"><stop offset="0" stop-color="#FFE3A3" stop-opacity=".95"/><stop offset=".25" stop-color="${mix(s.hor, '#FFB05A', 0.6)}" stop-opacity=".55"/><stop offset="1" stop-color="${s.hor}" stop-opacity="0"/></radialGradient>
    <radialGradient id="gMoon"><stop offset="0" stop-color="#EDE6FF" stop-opacity=".5"/><stop offset="1" stop-color="#EDE6FF" stop-opacity="0"/></radialGradient>
    <radialGradient id="gHorGlow"><stop offset="0" stop-color="${mix(s.hor, '#fff', 0.2)}" stop-opacity=".9"/><stop offset="1" stop-color="${s.hor}" stop-opacity="0"/></radialGradient>
    <radialGradient id="gPool"><stop offset="0" stop-color="#FFD58C" stop-opacity=".75"/><stop offset="1" stop-color="#FFD58C" stop-opacity="0"/></radialGradient>
    <linearGradient id="gFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${floorTop}"/><stop offset="1" stop-color="${floorBot}"/></linearGradient>
    <linearGradient id="gKL" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${mix(kaabaL, '#000', 0.2)}"/><stop offset=".6" stop-color="${kaabaL}"/><stop offset="1" stop-color="${mix(kaabaL, '#000', 0.12)}"/></linearGradient>
    <pattern id="pArch1" width="20" height="31" patternUnits="userSpaceOnUse"><path d="M4 31V15Q4 7 10 3Q16 7 16 15V31Z" fill="${hole}" opacity=".9"/></pattern>
    <pattern id="pArch2" width="14" height="17" patternUnits="userSpaceOnUse"><path d="M3.5 17V9Q3.5 4 7 1.5Q10.5 4 10.5 9V17Z" fill="${hole}" opacity=".85"/></pattern>
    <pattern id="pLit1" width="20" height="31" patternUnits="userSpaceOnUse"><path d="M5.5 31V16Q5.5 9.5 10 6Q14.5 9.5 14.5 16V31Z" fill="${lamp}"/></pattern>
    <pattern id="pLit2" width="14" height="17" patternUnits="userSpaceOnUse"><path d="M5 17V10Q5 6 7 4Q9 6 9 10V17Z" fill="${lamp}"/></pattern>
  </defs>
  <rect width="${W}" height="${Hh}" fill="url(#gSky)"/>
  ${stars}${sunGlow}${clouds}${moonSvg}${sunSvg}
  ${skylineFar}
  ${minarets}
  ${facade}
  ${plaza}
  ${lampPools}
  ${back}
  ${kaaba}
  ${front}
</svg>`;
    const P = opts.id || 'hs-';
    return svg.replace(/id="([^"]+)"/g, `id="${P}$1"`).replace(/url\(#([^)]+)\)/g, `url(#${P}$1)`);
  }

  window.HaramScene = { skyState, render };
})();
