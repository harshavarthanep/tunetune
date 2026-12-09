/* Tune Tune v2 — free music player
   YouTube Music catalog: direct (desktop/Android app) or public Piped/Invidious mirrors (browser)
   Also: Audius (free full songs), Deezer chart, Radio Browser (live radio), LRCLIB (lyrics)
   Everything runs inside this private scope so nothing collides with browser globals. */
(() => {
'use strict';

const TITLE = 'Tune Tune';
const APP = 'TuneTune';
const VER = '1.1';
const LOGO_MARK = '<g fill="currentColor"><path class="lg-a1" d="M18.5 18H60L53.5 31H18.5a6.5 6.5 0 0 1 0-13Z"/><rect class="lg-a2" x="28" y="24" width="13" height="44" rx="6.5"/><path class="lg-b1" d="M52 40H81.5a6.5 6.5 0 0 1 0 13H45.5Z"/><rect class="lg-b2" x="60" y="46" width="13" height="38" rx="6.5"/><g class="lg-n"><ellipse cx="29" cy="70" rx="12.5" ry="9.5" transform="rotate(-25 29 70)"/></g></g>';
const logoSvg = (cls = '') => `<svg class="tt-logo ${cls}" viewBox="0 0 100 100" aria-hidden="true">${LOGO_MARK}</svg>`;
// ✏️ OPTIONAL — paste your music-server address between the quotes (e.g. 'https://tunetune.yourname.workers.dev')
// so EVERYONE who opens your website gets clean, ad-free JioSaavn audio with no setup.
const BUILT_IN_SERVER = '';
/* ✏️ OWNER SWITCHES — change here, upload app.js, then rebuild the Android and desktop apps
   These two switches ONLY turn YOUR OWN backup servers on or off. FREE sources are never switched off by them:
   the free public relays, the free JioSaavn servers, the free YouTube mirrors (Piped / Invidious) and Audius are
   always used, first, whatever these say — so “Test music sources” shows the same free routes either way.
   RELAYS_ON        true  → your Relay Relay servers in tunetune-sources.json → backupServers are used
                            (entries whose link has /proxy?url={url}, or that have "type": "relay")
                    false → your Relay Relay servers are skipped and not shown
   WORKERS_ON       true  → your Cloudflare Worker servers are used: the other "backupServers" in
                            tunetune-sources.json, the tunetune-config.json musicServer and "My server" in Settings
                    false → no Worker of yours is used or shown anywhere (Settings, Now Playing, the ••• menu)
                    With both off, songs come from the free sources only, then the YouTube player.
                    Neither switch touches relay-notice.js — messages and promotions from Relay Relay keep working.
   SHOW_SERVER_URLS false → Settings shows only the names of relays and servers (default)
                    true  → names with their addresses, like before
   EQ_OFF_ON_CLOSE  true  → the equalizer switches itself off whenever the app is closed and opened again;
                            people turn it on again inside the equalizer when they want it
                    false → the equalizer stays on until the person turns it off
   VOICE_SEARCH_ON  false → no microphone button anywhere (Search, Songs, Car Mode) — the default
                    true  → the mic shows on devices that support voice search
   LISTEN_SERVER    ''    → Listen Together works directly, no server: the shared link carries the songs and a clock,
                            so friends start at the same moment (the default)
                    'https://ntfy.sh' (free) or your own ntfy server → Settings → Music & Audio shows “Live sync for
                            Listen Together”; only when that is turned on do pause, skip and seek follow the host live */
const RELAYS_ON = true;
const WORKERS_ON = true;
const SHOW_SERVER_URLS = false;
const EQ_OFF_ON_CLOSE = true;
const VOICE_SEARCH_ON = false;
const LISTEN_SERVER = '';
const named = (name, host) => (SHOW_SERVER_URLS && host ? `${name} (${host})` : name);
const hostHint = host => (SHOW_SERVER_URLS && host ? host + ' · ' : '');
// ✏️ Links shown in Settings → More from H24 Creationz
const PRODUCTS_URL = 'https://harshavarthanep.github.io/products/';
const GITHUB_URL = 'https://github.com/harshavarthanep';
const TAGLINE = 'YouTube Music-style search · JioSaavn-quality sound · Apple Music-style design';
const KEY = 'tunetune.v1';
const YEAR = new Date().getFullYear();
const IS_IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
if (IS_IOS) document.documentElement.classList.add('ios');   // iPhone / iPad: lighter effects that Safari draws without flicker
const IS_CAP = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
const IS_DESKTOP = !!window.ttDesktop;
const NATIVE = IS_CAP || IS_DESKTOP;
// phones only: a computer has no vibration motor or torch, and iPhone browsers can't control them
const IS_ANDROID = (IS_CAP && !IS_IOS) || /Android/i.test(navigator.userAgent);
const CAN_TORCH = IS_ANDROID && !IS_DESKTOP && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
const CAN_BUZZ = IS_ANDROID && !IS_DESKTOP && typeof navigator.vibrate === 'function';
/* Home Server: the desktop app streams clean YouTube Music audio to phones, tablets and browsers */
const Server = {
  base: '', ok: false, p: null,
  candidates() {
    const c = [];
    try { const st = JSON.parse(localStorage.getItem('tunetune.v1') || '{}'); if (st.settings && st.settings.server) c.push(String(st.settings.server).replace(/\/+$/, '')); } catch (e) { }
    if (/^https?:$/.test(location.protocol) && !/\.github\.io$/.test(location.hostname)) c.push(location.origin);
    return [...new Set(c)];
  },
  detect(force) {
    if (NATIVE) return Promise.resolve(false);
    if (this.p && !force) return this.p;
    this.p = (async () => {
      for (const b of this.candidates()) {
        try {
          const c = new AbortController(); const t = setTimeout(() => c.abort(), 3500);
          const r = await fetch(b + '/api/ping', { signal: c.signal }); clearTimeout(t);
          const j = r.ok ? await r.json() : null;
          if (j && j.tunetune) { this.base = b; this.ok = true; return true; }
        } catch (e) { }
      }
      this.ok = false; this.base = ''; return false;
    })();
    return this.p;
  },
};
const DIRECT = () => NATIVE || Server.ok;

/* ================= utils ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const enc = encodeURIComponent;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uniq = a => [...new Set(a.filter(Boolean))];
const uid = () => (window.crypto && crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const fmt = s => {
  if (!isFinite(s) || s < 0) s = 0;
  s = Math.floor(s);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
};
const fmtBytes = b => { if (b == null) return '—'; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; } return b.toFixed(i > 1 ? 1 : 0) + ' ' + u[i]; };
const compact = n => { n = +n || 0; return n >= 1e6 ? (n / 1e6).toFixed(1).replace(/\.0$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K' : String(n); };
const hue = s => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h) % 360; };
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const argb = n => '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0');
const softErr = m => Object.assign(new Error(m), { soft: true });
const LOG = [];
const warn = (...a) => { LOG.push(`${new Date().toLocaleTimeString()} ${a.map(x => (x && x.message) || String(x)).join(' ').slice(0, 200)}`); if (LOG.length > 60) LOG.shift(); try { console.warn(...a); } catch (e) { } };

async function fetchT(url, opts = {}, ms = 12000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  const outer = opts.signal; const stop = () => c.abort();
  if (outer) { if (outer.aborted) c.abort(); else outer.addEventListener('abort', stop, { once: true }); }
  try { return await fetch(url, { ...opts, signal: c.signal }); } finally { clearTimeout(t); if (outer) outer.removeEventListener('abort', stop); }
}
async function getJSON(url, ms = 12000, opts) {
  const r = await fetchT(url, opts, ms);
  if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { status: r.status });
  return r.json();
}
const hardFail = e => !e.soft && (!e.status || e.status >= 500 || e.status === 429 || e.status === 403);
function limiter(n) {
  let active = 0; const q = [];
  const pump = () => {
    while (active < n && q.length) {
      const { fn, res, rej } = q.shift(); active++;
      Promise.resolve().then(fn).then(res, rej).finally(() => { active--; pump(); });
    }
  };
  return fn => new Promise((res, rej) => { q.push({ fn, res, rej }); pump(); });
}
const lim = limiter(4);
const mem = new Map();
const PC = {
  k: 'tunetune.cache', d: null, tm: 0,
  load() { if (!this.d) { try { this.d = JSON.parse(localStorage.getItem(this.k) || '{}') || {}; } catch (e) { this.d = {}; } } return this.d; },
  get(key) { const e = this.load()[key]; return e && Date.now() - e.t < 7 * 864e5 ? e : null; },
  set(key, v) { this.load()[key] = { t: Date.now(), v }; clearTimeout(this.tm); this.tm = setTimeout(() => this.flush(), 1200); },
  flush() {
    const d = this.load(); const keys = () => Object.keys(d).sort((a, b) => d[a].t - d[b].t);
    let ks = keys(); while (ks.length > 180) delete d[ks.shift()];
    let txt = JSON.stringify(d); while (txt.length > 1500000 && Object.keys(d).length) { delete d[keys()[0]]; txt = JSON.stringify(d); }
    try { localStorage.setItem(this.k, txt); } catch (e) { }
  },
  clear() { this.d = {}; try { localStorage.removeItem(this.k); } catch (e) { } },
};
const PERSIST = /^(lt:|ycs:|svr:|ys:|yy:|yp:|ya:|yl:|yr:|yc:|it:|dz:|ptop|pq:|pe:|pqe:|rd:|au:)/;
const inflight = new Map(); let BYPASS = false;
function refresh(key, ttl, fn) {
  if (inflight.has(key)) return inflight.get(key);
  const pr = Promise.resolve().then(fn).then(v => {
    if (!(Array.isArray(v) && !v.length)) { mem.set(key, { t: Date.now(), v }); if (PERSIST.test(key)) PC.set(key, v); }
    return v;
  }).finally(() => inflight.delete(key));
  inflight.set(key, pr); return pr;
}
// background refreshes run two at a time; while only your servers can answer, saved copies are kept for up to 6 h
const bgLim = (() => { let f; return x => (f || (f = limiter(2)))(x); })();
const bgOk = t => { try { return !(typeof Src !== 'undefined' && Src.freeDown && Src.freeDown() && Date.now() - t < 6 * 3600e3); } catch (e) { return true; } };
async function cached(key, ttl, fn) {
  if (BYPASS) return refresh(key, ttl, fn);
  const c = mem.get(key);
  if (c && Date.now() - c.t < ttl) return c.v;
  if (!c && PERSIST.test(key)) {
    const p = PC.get(key);
    if (p && p.v && (!Array.isArray(p.v) || p.v.length)) {
      mem.set(key, { t: p.t, v: p.v });
      if (Date.now() - p.t > ttl && bgOk(p.t)) bgLim(() => refresh(key, ttl, fn)).catch(() => { });
      return p.v;
    }
  }
  if (c && c.v) { if (bgOk(c.t)) bgLim(() => refresh(key, ttl, fn)).catch(() => { }); return c.v; }
  return refresh(key, ttl, fn);
}
function jsonp(url, timeout = 10000, mode = 'deezer') {
  return new Promise((res, rej) => {
    const cb = '__tt' + Date.now() + Math.floor(Math.random() * 1e5);
    const s = document.createElement('script');
    const tm = setTimeout(() => { done(); rej(new Error('timeout')); }, timeout);
    function done() { clearTimeout(tm); try { delete window[cb]; } catch (e) { window[cb] = undefined; } s.remove(); }
    window[cb] = d => { done(); d && d.error ? rej(new Error(d.error.message || 'error')) : res(d); };
    s.onerror = () => { done(); rej(new Error('load')); };
    s.src = url + (url.includes('?') ? '&' : '?') + (mode === 'deezer' ? 'output=jsonp&' : '') + 'callback=' + cb;
    document.head.appendChild(s);
  });
}

/* ================= icons ================= */
const P = (d, w = 2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const svg = inner => `<svg class="ic" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${inner}</svg>`;
const NEXT_D = 'M2.8 6.2v11.6c0 .7.8 1.1 1.3.7L12 12.7v-1.4L4.1 5.5c-.5-.4-1.3 0-1.3.7zM12 6.2v11.6c0 .7.8 1.1 1.3.7l7.9-5.8c.5-.35.5-1.05 0-1.4l-7.9-5.8c-.5-.4-1.3 0-1.3.7z';
const REP_D = 'M4 11V9a3 3 0 0 1 3-3h13M17 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H4M7 21l-3-3 3-3';
const SPEAKER = '<path d="M3.5 9.5h3.2L11 5.8v12.4l-4.3-3.7H3.5z"/>';
const I = {
  play: svg('<path d="M7 5.4v13.2c0 .8.9 1.3 1.6.9l10.9-6.6c.6-.4.6-1.3 0-1.7L8.6 4.5C7.9 4.1 7 4.6 7 5.4z"/>'),
  pause: svg('<rect x="6" y="4.5" width="4.2" height="15" rx="1.2"/><rect x="13.8" y="4.5" width="4.2" height="15" rx="1.2"/>'),
  next: svg(`<path d="${NEXT_D}"/>`),
  prev: svg(`<g transform="matrix(-1 0 0 1 24 0)"><path d="${NEXT_D}"/></g>`),
  shuffle: svg(P('M3 7h3.5c2 0 3.2 1 4.3 2.8l2.4 4.4C14.3 16 15.5 17 17.5 17H21M3 17h3.5c1.4 0 2.4-.5 3.2-1.4M14.3 8.4C15 7.5 16 7 17.5 7H21M18 4l3 3-3 3M18 14l3 3-3 3')),
  // Smart Shuffle: the shuffle arrows with a little spark — it mixes in new songs you might like
  shuffleSmart: svg(P('M2.5 7h3.2c2 0 3.1 1 4.2 2.8l2.3 4.4C13.3 16 14.5 17 16.4 17H21M2.5 17h3.2c1.4 0 2.3-.5 3.1-1.4M18 14l3 3-3 3', 1.9) + '<path d="M17.5 2.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z" fill="currentColor"/>'),
  repeat: svg(P(REP_D)),
  repeat1: svg(P(REP_D) + P('M10.8 10.6l1.6-1.1v5', 1.8)),
  heart: svg(P('M12 20.3s-7.4-4.5-9.3-9C1.4 8.1 3.4 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.6 0 5.6 3.6 4.3 6.8-1.9 4.5-9.3 9-9.3 9z', 1.9)),
  heartFill: svg('<path d="M12 20.3s-7.4-4.5-9.3-9C1.4 8.1 3.4 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.6 0 5.6 3.6 4.3 6.8-1.9 4.5-9.3 9-9.3 9z"/>'),
  more: svg('<circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/>'),
  search: svg(P('M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13zM15.5 15.5L21 21', 2.2)),
  home: svg(P('M12 21.5a9.5 9.5 0 1 0 0-19 9.5 9.5 0 0 0 0 19z', 1.9) + '<path d="M10 8.4v7.2c0 .5.5.8.9.5l5.6-3.6c.4-.25.4-.75 0-1L10.9 7.9c-.4-.3-.9 0-.9.5z"/>'),
  explore: svg(P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 1.9) + '<path d="M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z"/>'),
  radio: svg('<circle cx="12" cy="12" r="2.2"/>' + P('M8.2 8.2a5.4 5.4 0 0 0 0 7.6M15.8 8.2a5.4 5.4 0 0 1 0 7.6M5.3 5.3a9.5 9.5 0 0 0 0 13.4M18.7 5.3a9.5 9.5 0 0 1 0 13.4')),
  library: svg('<rect x="3.5" y="4" width="3.4" height="16" rx="1"/><rect x="9" y="4" width="3.4" height="16" rx="1"/><path d="M14.5 5.4l3.2-.9 3.9 14.5-3.2.9z"/>'),
  chevDown: svg(P('M5 9l7 7 7-7', 2.6)),
  chevL: svg(P('M15 5l-7 7 7 7', 2.6)),
  chevR: svg(P('M9 5l7 7-7 7', 2.2)),
  plus: svg(P('M12 5v14M5 12h14', 2.4)),
  pladd: svg(P('M4 6.5h11M4 11.5h11M4 16.5h7M18 13v7M14.5 16.5h7', 2)),
  minus: svg(P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12h8', 1.9)),
  download: svg(P('M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14')),
  dlok: svg('<circle cx="12" cy="12" r="10"/><path d="M12 7v9M8 12.5l4 4 4-4" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  queue: svg(P('M4 6h16M4 11h16M4 16h9') + '<path d="M16 14v7l5-3.5z"/>'),
  playNext: svg(P('M4 6h10M4 11h10M4 16h6') + '<path d="M15 13v7l5.5-3.5z"/>'),
  lyrics: svg(P('M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9.5L5 20.5V17H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM8 9.5h8M8 12.5h5', 1.9)),
  timer: `<svg class="ic tmr" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13.5" r="8"/><path d="M9.5 2.8h5M12 2.8v2.7M18.6 6.9l1.2-1.2"/><path class="tm-hand" d="M12 13.5V9"/></svg>`,
  eq: svg(P('M5 3v18M12 3v18M19 3v18', 1.5) + '<circle cx="5" cy="15" r="2.6"/><circle cx="12" cy="8" r="2.6"/><circle cx="19" cy="13" r="2.6"/>'),
  share: svg(P('M12 3v12M8 7l4-4 4 4M7 10H6a1.5 1.5 0 0 0-1.5 1.5v8A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-8A1.5 1.5 0 0 0 18 10h-1')),
  trash: svg(P('M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5')),
  gear: `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M10.3 2.6h3.4l.5 2.6a7.3 7.3 0 0 1 1.9 1.1l2.5-.9 1.7 2.9-2 1.7a7.4 7.4 0 0 1 0 2.2l2 1.7-1.7 2.9-2.5-.9a7.3 7.3 0 0 1-1.9 1.1l-.5 2.6h-3.4l-.5-2.6a7.3 7.3 0 0 1-1.9-1.1l-2.5.9-1.7-2.9 2-1.7a7.4 7.4 0 0 1 0-2.2l-2-1.7 1.7-2.9 2.5.9a7.3 7.3 0 0 1 1.9-1.1z"/><circle cx="12" cy="12" r="3"/></svg>`,
  music: svg(P('M9 18V6l11-2v12') + '<circle cx="6.5" cy="18" r="2.6"/><circle cx="17.5" cy="16" r="2.6"/>'),
  x: svg(P('M6 6l12 12M18 6L6 18', 2.6)),
  folder: svg(P('M3.5 7V18a1.5 1.5 0 0 0 1.5 1.5h14a1.5 1.5 0 0 0 1.5-1.5V9a1.5 1.5 0 0 0-1.5-1.5h-7L10 5H5A1.5 1.5 0 0 0 3.5 6.5z')),
  upload: svg(P('M12 15V4M7.5 8.5L12 4l4.5 4.5M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5')),
  save: svg(P('M6 3h9l4 4v13a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM12 10v7M9 14l3 3 3-3')),
  clock: svg(P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7.5V12l3 2')),
  playlist: svg(P('M4 6h11M4 11h11M4 16h6M18.5 18V8.5l3-1') + '<circle cx="16.5" cy="18" r="2.2"/>'),
  volLow: svg(SPEAKER + P('M14.5 9.5a3.5 3.5 0 0 1 0 5')),
  volHigh: svg(SPEAKER + P('M14.5 9.5a3.5 3.5 0 0 1 0 5M17.5 6.5a8 8 0 0 1 0 11')),
  ext: svg(P('M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5')),
  user: svg(P('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1.3-3.6 4.2-5.3 7.5-5.3s6.2 1.7 7.5 5.3')),
  grip: svg(P('M5 9h14M5 15h14')),
  infinity: svg(P('M12 12c-2-2.7-3.6-4-5.5-4a4 4 0 0 0 0 8c1.9 0 3.5-1.3 5.5-4zm0 0c2 2.7 3.6 4 5.5 4a4 4 0 0 0 0-8c-1.9 0-3.5 1.3-5.5 4z')),
  speed: svg(P('M4.5 17a8.5 8.5 0 1 1 15 0M12 13l4-4') + '<circle cx="12" cy="13" r="1.6"/>'),
  globe: svg(P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z', 1.7)),
  pulse: svg(P('M3 12h4l2.5-6 5 12 2.5-6H21')),
  mic: svg(P('M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3', 1.9)),
  check: svg(P('M5 12.5l4.5 4.5L19 7.5', 2.4)),
  back15: svg(P('M12 4.5a7.5 7.5 0 1 1-7.5 7.5', 1.8) + '<path d="M12 1.6v5.6L8.5 4.4z"/><text x="12" y="15.4" font-size="7" font-weight="800" text-anchor="middle" font-family="system-ui,sans-serif">15</text>'),
  fwd30: svg(P('M12 4.5a7.5 7.5 0 1 0 7.5 7.5', 1.8) + '<path d="M12 1.6v5.6l3.5-2.8z"/><text x="12" y="15.4" font-size="7" font-weight="800" text-anchor="middle" font-family="system-ui,sans-serif">30</text>'),
  bars: svg('<rect x="4" y="12" width="3.5" height="8" rx="1"/><rect x="10.25" y="7" width="3.5" height="13" rx="1"/><rect x="16.5" y="3.5" width="3.5" height="16.5" rx="1"/>'),
  link: svg(P('M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1')),
  ban: svg(P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM5.6 5.6l12.8 12.8')),
  chevUp: svg(P('M5 15l7-7 7 7', 2.4)),
  info: svg(P('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.5', 2)),
  expand: svg(P('M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7', 2)),
  translate: svg(P('M4 5h9M8.5 3v2M6 5c.6 3 2.6 5.6 5 7M11 5c-.8 3.6-3.3 6.6-6.5 8.5M13 20l4-9 4 9M14.4 17h5.2', 1.8)),
  disco: `<svg class="ic disco" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 1.8v3.4"/><circle cx="11" cy="13.6" r="7.4"/><path d="M3.8 11.2h14.4M3.6 14.6h14.8M5 17.9h12" opacity=".55"/><g class="db-mer" opacity=".55"><path d="M8.2 6.8c-1.8 4-1.8 9.6 0 13.6M13.8 6.8c1.8 4 1.8 9.6 0 13.6M11 6.2v14.8"/></g><path class="db-spark" d="M19.6 2.6v3.6M17.8 4.4h3.6" stroke-width="1.6"/><path class="db-spark s2" d="M21.2 9.4v1.8M20.3 10.3h1.8" stroke-width="1.4"/></svg>`,
  torch: svg(P('M8 3h8l-1.5 5h-5zM9.5 8h5v4l-1 9h-3l-1-9zM12 12v3', 1.8)),
  edit: svg(P('M4 20h4L19 9l-4-4L4 16zM14 6l4 4', 1.8)),
  pin: svg(P('M9 3h6l-1 6 3 3v2H7v-2l3-3zM12 14v7', 1.8)),
  offline: svg(P('M12 3v9.5M8 8.8l4 3.7 4-3.7', 2) + P('M5 15.5c1.6 2.3 4.1 3.7 7 3.7s5.4-1.4 7-3.7', 2)),
  wave: svg(P('M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4', 2.2)),
  eye: svg(P('M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z', 1.8) + P('M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 1.8)),
  user2: svg(P('M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.5 20.5c1-3.8 4-5.5 7.5-5.5s6.5 1.7 7.5 5.5', 1.9)),
  copy: svg(P('M9 9h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1')),
  car: svg(P('M5 17h14M6.5 17v2M17.5 17v2M4 13l2-6a2 2 0 0 1 2-1.5h8A2 2 0 0 1 18 7l2 6v4H4z') + '<circle cx="7.5" cy="14" r="1.2"/><circle cx="16.5" cy="14" r="1.2"/>'),
  cast: svg(P('M5 18a3 3 0 0 1 3 3M5 14a7 7 0 0 1 7 7M5 10a11 11 0 0 1 11 11M3 7V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3')),
  airplay: svg(P('M6 17H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-1') + '<path d="M12 14l5 7H7z"/>'),
  server: svg(P('M4 4h16v6H4zM4 14h16v6H4zM7.5 7h.01M7.5 17h.01', 2)),
  sparkle: svg('<path d="M12 2.5l1.9 5.6 5.6 1.9-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.9z"/>'),
  phone: svg(P('M8 2.5h8a1.5 1.5 0 0 1 1.5 1.5v16a1.5 1.5 0 0 1-1.5 1.5H8A1.5 1.5 0 0 1 6.5 20V4A1.5 1.5 0 0 1 8 2.5zM11 18.5h2')),
  wifiOff: svg(P('M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0M3 3l18 18') + '<circle cx="12" cy="19" r="1.3"/>'),
};
const BARS = '<span class="bars"><i></i><i></i><i></i></span>';
const skipIcon = (n, back) => svg(P(back ? 'M12 4.5a7.5 7.5 0 1 1-7.5 7.5' : 'M12 4.5a7.5 7.5 0 1 0 7.5 7.5', 1.8) + (back ? '<path d="M12 1.6v5.6L8.5 4.4z"/>' : '<path d="M12 1.6v5.6l3.5-2.8z"/>') + `<text x="12" y="15.4" font-size="7" font-weight="800" text-anchor="middle" font-family="system-ui,sans-serif">${n}</text>`);

/* placeholder artwork */
const phCache = new Map();
function ph(t) {
  const key = (t && (t.title || '') + (t.artist || '')) || 'x';
  if (phCache.has(key)) return phCache.get(key);
  const h = hue(key);
  const s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},68%,62%)"/><stop offset="1" stop-color="hsl(${(h + 48) % 360},74%,40%)"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><path d="M42 66V36l26-6v30" fill="none" stroke="rgba(255,255,255,.85)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><circle cx="36" cy="66" r="7" fill="rgba(255,255,255,.85)"/><circle cx="62" cy="60" r="7" fill="rgba(255,255,255,.85)"/></svg>`;
  const url = 'data:image/svg+xml,' + encodeURIComponent(s);
  phCache.set(key, url);
  return url;
}
const artCache = new Map();
function artOf(t, big) {
  if (!t) return ph();
  return artCache.get(t.id) || (big ? (t.artLarge || t.art) : t.art) || ph(t);
}
document.addEventListener('load', e => { const el = e.target; if (el && el.tagName === 'IMG') el.classList.add('ld'); }, true);
const revealImgs = () => requestAnimationFrame(() => $$('img:not(.ld)').forEach(i => { if (i.complete) i.classList.add('ld'); }));
setInterval(revealImgs, 1500);
document.addEventListener('error', e => {
  const el = e.target;
  if (!el || el.tagName !== 'IMG' || el.dataset.fb) return;
  const src = el.getAttribute('src') || '';
  if (/\/(maxresdefault|hq720)\.jpg/.test(src)) { el.src = src.replace(/(maxresdefault|hq720)\.jpg/, 'mqdefault.jpg'); return; }
  el.dataset.fb = '1'; el.classList.remove('logo'); el.src = ph({ title: src });
}, true);

/* ================= state ================= */
const DEFAULTS = {
  liked: [], playlists: [], history: [], searches: [], downloads: [], locals: [], blocked: [], artists: [],
  pod: { follows: [], prog: {} }, stats: { plays: {}, days: {} }, colls: [],
  settings: { theme: 'auto', accent: '#ff375f', eqOn: false, eq: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], eqPreset: 'Flat', eqCustom: [], eqPins: [], eqBoost: 0, eqPre: 0, eqBass: 0, eqTreble: 0, eqLoud: false, eqWidth: 1, autoplay: true, country: '', volume: 1, langs: null, quality: 'auto', mirror: '', server: '', saavn: '', proxy: '', ytPlayer: true, engine: 'auto', normalize: true, hideAppCard: false, apkUrl: '',
    crossfade: 0, preload: true, podSpeed: 1, podBack: 15, podFwd: 30, startTab: 'home', zoom: 1, motion: true, animBg: true, badge: true, haptics: true,
    pauseHistory: false, hideExplicit: false, smartDl: false, lyricsSize: 'm', tapSound: false, crown: false, partyStyle: 'disco', partyBuzz: false, autoSave: true, autoSaveMax: 30, landCar: true, ownSrc: false, remindDays: 3,
    homeSongs: true, homePods: true, homePins: true, podMine: true, exploreSongs: true, explorePods: true, exploreRadio: true, offSongs: true, offPods: true,
    karaoke: false, karaokeLyr: true, cleanFirst: true,
    homeSections: { mixes: true, langs: true, chart: true, following: true, radio: false, podcasts: true, free: true, moods: true } },
};
const S = (() => {
  const base = JSON.parse(JSON.stringify(DEFAULTS));
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    const out = { ...base, ...raw, settings: { ...base.settings, ...(raw.settings || {}) } };
    for (const k of ['liked', 'playlists', 'history', 'searches', 'downloads', 'locals', 'blocked', 'artists', 'cached', 'colls']) if (!Array.isArray(out[k])) out[k] = [];
    // damaged entries (from an odd backup file or an old version) are dropped instead of breaking a page later
    for (const k of ['liked', 'history', 'downloads', 'locals']) out[k] = out[k].filter(t => t && typeof t === 'object' && t.id);
    out.playlists = out.playlists.filter(p => p && typeof p === 'object').map(p => ({ ...p, id: String(p.id || 'pl' + Math.random().toString(36).slice(2, 9)), name: String(p.name || 'Playlist'), tracks: Array.isArray(p.tracks) ? p.tracks.filter(t => t && typeof t === 'object' && t.id) : [] }));
    if (!out.srvOff2) { out.settings.ownSrc = false; out.srvOff2 = 1; }   // “My server” starts off for everyone (once); people turn it on when they need it
    out.colls = out.colls.filter(m => m && m.id && Array.isArray(m.items) && (m.kind === 'artists' || m.kind === 'shows'));
    if (!out.pod || typeof out.pod !== 'object') out.pod = { follows: [], prog: {} };
    if (!Array.isArray(out.pod.follows)) out.pod.follows = []; if (!out.pod.prog || typeof out.pod.prog !== 'object') out.pod.prog = {};
    if (!out.stats || typeof out.stats !== 'object') out.stats = { plays: {}, days: {} };
    if (!out.stats.plays || typeof out.stats.plays !== 'object') out.stats.plays = {}; if (!out.stats.days || typeof out.stats.days !== 'object') out.stats.days = {};
    if (!Array.isArray(out.settings.eq) || out.settings.eq.length !== 10) out.settings.eq = base.settings.eq.slice();
    out.settings.homeSections = { ...base.settings.homeSections, ...(out.settings.homeSections || {}) };
    return out;
  } catch (e) { return base; }
})();
let saveT, RESET = false;
function save() {
  clearTimeout(saveT); if (RESET) return;
  saveT = setTimeout(() => { if (RESET) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Storage is full — remove some downloads'); } }, 250);
}
const KEEP = ['arts', 'yv', 'enc', 'hq', 'su', 'albumId', 'year', 'svSu', 'id', 'source', 'sid', 'uid', 'title', 'artist', 'handle', 'album', 'art', 'artLarge', 'duration', 'full', 'genre', 'url', 'live', 'preview', 'explicit', 'plays', 'permalink', 'home', 'hasArt', 'ytId', 'podId', 'date', 'added', 'desc', 'codec', 'bitrate', 'fmt', 'q', 'sr', 'bits', 'ch', 'kbps', 'lossless', 'lang', 'label', 'copy'];
const clean = t => { const o = {}; for (const k of KEEP) if (t[k] !== undefined && t[k] !== null && t[k] !== '') o[k] = t[k]; return o; };
const isLiked = id => S.liked.some(t => t.id === id);
const isDl = id => String(id).startsWith('lc:') || S.downloads.some(t => t.id === id);
const LANG_CODES = { en: 'English', hi: 'Hindi', ta: 'Tamil', te: 'Telugu', ml: 'Malayalam', kn: 'Kannada', pa: 'Punjabi', bn: 'Bengali', mr: 'Marathi', gu: 'Gujarati', or: 'Odia', as: 'Assamese', ur: 'Urdu',
  si: 'Sinhala', ne: 'Nepali', ko: 'Korean', ja: 'Japanese', zh: 'Chinese', es: 'Spanish', pt: 'Portuguese', fr: 'French', de: 'German', it: 'Italian', ar: 'Arabic', tr: 'Turkish', ru: 'Russian',
  id: 'Indonesian', ms: 'Malay', th: 'Thai', vi: 'Vietnamese', fil: 'Filipino', tl: 'Filipino', fa: 'Persian', sw: 'Swahili', el: 'Greek', nl: 'Dutch', pl: 'Polish', uk: 'Ukrainian', he: 'Hebrew', af: 'Afrikaans' };
const IOS_STANDALONE = IS_IOS && (navigator.standalone || matchMedia('(display-mode: standalone)').matches);
function iosHeal() {
  if (!IOS_STANDALONE) return;
  const app = document.getElementById('app'), v = document.getElementById('view'); if (!app) return;
  const st = v ? v.scrollTop : 0;
  app.style.display = 'none'; void app.offsetHeight; app.style.display = '';
  if (v) v.scrollTop = st; try { window.scrollTo(0, 0); } catch (e) { }
}
if (IOS_STANDALONE) {
  document.addEventListener('focusout', e => { if (e.target && e.target.matches && e.target.matches('input,textarea')) setTimeout(iosHeal, 350); });
  addEventListener('orientationchange', () => setTimeout(iosHeal, 500));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(iosHeal, 250); });
  addEventListener('pageshow', () => setTimeout(iosHeal, 250));
  setTimeout(iosHeal, 1500);
}
function deviceLangs() {
  const out = []; for (const l of (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'en'])) { const n = LANG_CODES[String(l).toLowerCase().split('-')[0]]; if (n && !out.includes(n)) out.push(n); }
  if (!out.length) out.push('English'); return out;
}
const myLangs = () => (Array.isArray(S.settings.langs) && S.settings.langs.length ? S.settings.langs : deviceLangs());
function langSuggest() {
  const mine = new Set(myLangs()), no = new Set(S.langNo || []), c = {};
  for (const t of (S.history || []).slice(0, 120)) { const L = t && t.lang; if (L && !mine.has(L) && !no.has(L) && LANGS.some(x => x[0] === L)) c[L] = (c[L] || 0) + 1; }
  const best = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return best && best[1] >= 8 ? best[0] : '';
}
const isTrack = x => !!x && !x.kind;

function toggleLike(t) {
  const i = S.liked.findIndex(x => x.id === t.id);
  if (i >= 0) { S.liked.splice(i, 1); toast(t.live ? 'Station removed' : 'Removed from Favorites'); }
  else { S.liked.unshift(clean(t)); toast(t.live ? 'Station saved' : 'Added to Favorites', { label: 'Undo', ms: 3500, fn: () => { S.liked = S.liked.filter(x => x.id !== t.id); save(); UI.like && UI.like(); toast('Removed'); } }); if (S.settings.smartDl && canDownload(t) && !isDl(t.id)) download(t, true); }
  save(); UI.like();
  const e = cv(); if (e.v === 'library' || (e.v === 'coll' && ['liked', 'stations'].includes(e.k))) softRender();
}
// YouTube videos (from Search → Include YouTube) are kept in Recently Played with a mark, and shown on Home and
// in Recently Played only while that switch is on — switch it off and they disappear, switch it on and they're back.
// They never shape mixes, Replay or autoplay.
const ytVis = t => !t || !t.yv || !!S.settings.ytSearch;
const hist = () => S.history.filter(ytVis);
function addHistory(t) {
  if (S.settings.pauseHistory || !t || !t.id) return;
  S.history = S.history.filter(x => x.id !== t.id);
  S.history.unshift(clean(t));
  if (S.history.length > 150) S.history.length = 150;
  save();
}
function saveSearch(q) {
  q = (q || '').trim(); if (q.length < 2) return;
  S.searches = [q, ...S.searches.filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 12); save();
}

/* ================= IndexedDB ================= */
const DB = {
  db: null,
  open() {
    if (this.db) return Promise.resolve(this.db);
    return new Promise((res, rej) => {
      const r = indexedDB.open('tunetune', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('blobs');
      r.onsuccess = () => { this.db = r.result; res(this.db); };
      r.onerror = () => rej(r.error);
    });
  },
  async tx(mode, fn) {
    const db = await this.open();
    return new Promise((res, rej) => {
      const t = db.transaction('blobs', mode); const rq = fn(t.objectStore('blobs'));
      t.oncomplete = () => res(rq && rq.result); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  },
  get(k) { return this.tx('readonly', s => s.get(k)); },
  put(k, v) { return this.tx('readwrite', s => s.put(v, k)); },
  del(k) { return this.tx('readwrite', s => s.delete(k)); },
};

/* ================= catalogs ================= */
const LANGS = [['Hindi', 'हिन्दी'], ['Tamil', 'தமிழ்'], ['Telugu', 'తెలుగు'], ['Malayalam', 'മലയാളം'], ['Kannada', 'ಕನ್ನಡ'], ['Punjabi', 'ਪੰਜਾਬੀ'],
  ['Bengali', 'বাংলা'], ['Marathi', 'मराठी'], ['Gujarati', 'ગુજરાતી'], ['Bhojpuri', 'भोजपुरी'], ['Odia', 'ଓଡ଼ିଆ'], ['Assamese', 'অসমীয়া'], ['Urdu', 'اردو'],
  ['Sinhala', 'සිංහල'], ['Nepali', 'नेपाली'], ['English', 'English'], ['Korean', '한국어'], ['Japanese', '日本語'], ['Chinese', '中文'], ['Spanish', 'Español'],
  ['Portuguese', 'Português'], ['French', 'Français'], ['German', 'Deutsch'], ['Italian', 'Italiano'], ['Arabic', 'العربية'], ['Turkish', 'Türkçe'],
  ['Russian', 'Русский'], ['Indonesian', 'Indonesia'], ['Malay', 'Melayu'], ['Thai', 'ไทย'], ['Vietnamese', 'Tiếng Việt'], ['Filipino', 'Filipino'],
  ['Persian', 'فارسی'], ['Swahili', 'Kiswahili'], ['Greek', 'Ελληνικά'], ['Dutch', 'Nederlands'], ['Polish', 'Polski'], ['Ukrainian', 'Українська'],
  ['Hebrew', 'עברית'], ['Afrikaans', 'Afrikaans']];
const MOODS = ['Chill', 'Romance', 'Party', 'Workout', 'Focus', 'Sleep', 'Feel good', 'Sad', 'Devotional', 'Throwback', 'Road trip', 'Rainy day', 'Lo-fi', 'Dance'];
const YT_GENRES = ['Pop', 'Hip-Hop', 'Rock', 'EDM', 'Indie', 'R&B', 'Jazz', 'Classical', 'K-Pop', 'Latin', 'Metal', 'Country', 'Reggae', 'Blues', 'Folk', 'Ghazal', 'Carnatic', 'Sufi', 'Instrumental', 'Soundtrack'];
const GENRES = [['Electronic', 262], ['Hip-Hop/Rap', 18], ['Pop', 330], ['R&B/Soul', 290], ['Lo-Fi', 200], ['Rock', 2], ['Alternative', 170], ['Ambient', 188],
  ['Jazz', 38], ['Acoustic', 100], ['House', 302], ['Latin', 14], ['Classical', 222], ['Devotional', 48], ['World', 142], ['Soundtrack', 240]];
const RTAGS_BASE = [['pop', 'Pop'], ['lofi', 'Lo-Fi'],
  ['chillout', 'Chill'], ['jazz', 'Jazz'], ['classical', 'Classical'], ['rock', 'Rock'], ['hiphop', 'Hip-Hop'], ['dance', 'Dance'], ['80s', '80s Hits'], ['90s', '90s Hits'],
  ['kpop', 'K-Pop'], ['latin', 'Latin'], ['ambient', 'Ambient'], ['country', 'Country'], ['devotional', 'Devotional'], ['news', 'News'], ['talk', 'Talk']];
const COUNTRIES = [['', 'Automatic'], ['IN', 'India'], ['US', 'United States'], ['GB', 'United Kingdom'], ['SG', 'Singapore'], ['AE', 'United Arab Emirates'], ['AU', 'Australia'], ['CA', 'Canada'],
  ['DE', 'Germany'], ['FR', 'France'], ['ES', 'Spain'], ['IT', 'Italy'], ['NL', 'Netherlands'], ['JP', 'Japan'], ['KR', 'South Korea'], ['MY', 'Malaysia'], ['ID', 'Indonesia'],
  ['PH', 'Philippines'], ['LK', 'Sri Lanka'], ['BR', 'Brazil'], ['MX', 'Mexico'], ['ZA', 'South Africa'], ['NG', 'Nigeria']];
const ACCENTS = ['#ff375f', '#fa2d48', '#ff9f0a', '#30d158', '#40c8e0', '#0a84ff', '#5e5ce6', '#bf5af2', '#8e8e93'];
const EQ_F = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const EQ_L = ['31', '62', '125', '250', '500', '1K', '2K', '4K', '8K', '16K'];
const PRESET_BASE = {
  Flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0], 'Bass Boost': [6, 5, 4, 2, 0, 0, 0, 0, 0, 0], 'Bass Reducer': [-6, -5, -4, -2, 0, 0, 0, 0, 0, 0],
  'Treble Boost': [0, 0, 0, 0, 0, 1, 2, 4, 5, 6], Vocal: [-2, -2, -1, 1, 3, 4, 3, 1, 0, -1], Pop: [-1, 1, 3, 4, 3, 0, -1, -1, 1, 2],
  Rock: [4, 3, 2, 0, -1, -1, 1, 2, 3, 4], 'Hip-Hop': [5, 4, 1, 3, -1, -1, 1, 0, 2, 3], Electronic: [5, 4, 1, 0, -2, 2, 1, 1, 4, 5],
  Jazz: [3, 2, 1, 2, -1, -1, 0, 1, 2, 3], Classical: [4, 3, 2, 1, -1, -1, 0, 2, 3, 4], Acoustic: [4, 4, 3, 1, 2, 2, 3, 3, 2, 1],
  Loudness: [6, 4, 0, 0, -2, 0, -1, -3, 5, 1], 'Spoken Word': [-3, -1, 0, 1, 3, 4, 4, 3, 1, -2], 'Late Night': [3, 2, 1, 0, -1, -1, 0, 1, 2, 1],
  'Deep Bass': [9, 7, 5, 2, 0, 0, 0, 0, 0, 0], Headphones: [3, 2, 0, -1, 0, 1, 2, 3, 3, 2], 'Small Speakers': [-4, -2, 2, 3, 3, 2, 1, 1, 2, 1], Car: [4, 3, 2, 0, -1, 0, 1, 2, 3, 3],
  Party: [5, 4, 2, 0, 0, 1, 2, 3, 3, 4], Cinematic: [3, 2, 1, 0, 1, 2, 3, 2, 1, 1], Podcast: [-3, -2, 0, 2, 4, 4, 3, 1, -1, -3],
};
// Presets are a bit stronger than the usual ±6 dB so you can clearly hear them; a limiter at the end stops any distortion.
const PRESETS = Object.fromEntries(Object.entries(PRESET_BASE).map(([k, v]) => [k, v.map(x => Math.max(-12, Math.min(12, Math.round(x * 1.4 * 2) / 2)))]));
const eqCustom = () => (Array.isArray(S.settings.eqCustom) ? S.settings.eqCustom : (S.settings.eqCustom = []));
const eqPins = () => (Array.isArray(S.settings.eqPins) ? S.settings.eqPins : (S.settings.eqPins = []));
const eqFind = n => PRESETS[n] ? { n, eq: PRESETS[n] } : eqCustom().find(c => c.n === n) || null;
const eqName = () => S.settings.eqPreset || 'Flat';
function detectCC() {
  if (S.settings.country) return S.settings.country;
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { }
  const map = { 'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Singapore': 'SG', 'Asia/Dubai': 'AE', 'Europe/London': 'GB', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Australia/Sydney': 'AU', 'Asia/Colombo': 'LK', 'Asia/Kuala_Lumpur': 'MY' };
  if (map[tz]) return map[tz];
  const r = (navigator.language || '').split('-')[1];
  return r && r.length === 2 ? r.toUpperCase() : 'US';
}
function countryName(cc) {
  const f = COUNTRIES.find(c => c[0] === cc); if (f && cc) return f[1];
  try { return new Intl.DisplayNames([navigator.language || 'en'], { type: 'region' }).of(cc); } catch (e) { return cc; }
}

/* ================= Audius / Deezer / Radio / Lyrics ================= */
const okTrack = x => x && !x.is_delete && x.is_streamable !== false && !x.stream_conditions;
const Audius = {
  host: '', hp: null,
  discover() {
    if (this.host) return Promise.resolve(this.host);
    if (!this.hp) this.hp = (async () => {
      try { const j = await getJSON('https://api.audius.co', 8000); const l = (j && j.data) || []; if (l.length) this.host = l[Math.floor(Math.random() * l.length)]; } catch (e) { }
      if (!this.host) this.host = 'https://api.audius.co';
      return this.host;
    })();
    return this.hp;
  },
  async get(path, params = {}) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const host = (await this.discover()).replace(/\/$/, '');
      const u = new URL(host + '/v1' + path);
      Object.entries({ ...params, app_name: APP }).forEach(([k, v]) => { if (v !== undefined && v !== '') u.searchParams.set(k, v); });
      try { return (await getJSON(u.toString())).data; }
      catch (e) { if (attempt) throw e; this.host = ''; this.hp = null; }
    }
  },
  map(t) {
    const a = t.artwork || {};
    return { id: 'au:' + t.id, source: 'audius', sid: t.id, uid: t.user && t.user.id, title: t.title, artist: (t.user && t.user.name) || 'Unknown artist', handle: t.user && t.user.handle,
      art: a['480x480'] || a['150x150'] || '', artLarge: a['1000x1000'] || a['480x480'] || '', duration: t.duration, genre: t.genre, plays: t.play_count, permalink: t.permalink };
  },
  tracks(list) { return (list || []).filter(okTrack).map(x => this.map(x)); },
  streamUrl(t) { return `${(this.host || 'https://api.audius.co').replace(/\/$/, '')}/v1/tracks/${enc(t.sid)}/stream?app_name=${APP}`; },
  trending(genre = '', time = 'week') { return cached('au:tr:' + genre + time, 3e5, async () => this.tracks(await this.get('/tracks/trending', { genre, time }))); },
  underground() { return cached('au:ug', 3e5, async () => this.tracks(await this.get('/tracks/trending/underground'))); },
  search(q) { return cached('au:s:' + q, 3e5, async () => this.tracks(await this.get('/tracks/search', { query: q }))); },
  userTracks(id) { return cached('au:ut:' + id, 3e5, async () => this.tracks(await this.get(`/users/${enc(id)}/tracks`, { sort: 'plays', limit: 50 }))); },
};
const Deezer = {
  map(t) {
    return { id: 'dz:' + t.id, source: 'deezer', sid: t.id, title: t.title_short || t.title, artist: (t.artist && t.artist.name) || '', album: (t.album && t.album.title) || '',
      art: (t.album && t.album.cover_medium) || '', artLarge: (t.album && (t.album.cover_xl || t.album.cover_big)) || '', duration: t.duration, full: t.duration, url: t.preview, explicit: !!t.explicit_lyrics };
  },
  chart() { return cached('dz:chart', 6e5, async () => ((await jsonp('https://api.deezer.com/chart/0/tracks?limit=60')).data || []).map(this.map)); },
  async refresh(t) { const d = await jsonp('https://api.deezer.com/track/' + t.sid); return d && d.preview; },
};
// stations this device can really play: playlist files (.pls, .m3u…) aren't streams, HLS needs Safari or Android,
// and iPhone/iPad can't play Ogg or FLAC streams
let hlsOk = null;
const HLS_OK = () => { if (hlsOk === null) { try { hlsOk = !!document.createElement('audio').canPlayType('application/vnd.apple.mpegurl'); } catch (e) { hlsOk = false; } } return hlsOk; };
function radioPlayable(s) {
  const u = String(s.url_resolved || s.url || '').toLowerCase().split(/[?#]/)[0];
  if (/\.(pls|m3u|asx|xspf|wax|ram)$/.test(u)) return false;
  if ((+s.hls === 1 || /\.m3u8$/.test(u)) && !HLS_OK()) return false;
  if (IS_IOS && /OGG|VORBIS|FLAC/i.test(String(s.codec || ''))) return false;
  return true;
}
const Radio = {
  bases: ['https://de1.api.radio-browser.info', 'https://fi1.api.radio-browser.info', 'https://de2.api.radio-browser.info', 'https://nl1.api.radio-browser.info'], bi: 0,
  async get(path) {
    let err;
    for (let k = 0; k < this.bases.length; k++) {
      const idx = (this.bi + k) % this.bases.length;
      try { const j = await getJSON(this.bases[idx] + path, 10000); this.bi = idx; return j; } catch (e) { err = e; }
    }
    throw err;
  },
  map(s) {
    const tags = (s.tags || '').split(',').map(x => x.trim()).filter(Boolean).slice(0, 2);
    return { id: 'rd:' + s.stationuuid, source: 'radio', sid: s.stationuuid, title: (s.name || 'Radio').trim(), artist: [s.country || s.countrycode, ...tags].filter(Boolean).join(' · ') || 'Live radio',
      art: s.favicon || '', url: s.url_resolved || s.url, live: true, home: s.homepage, codec: s.codec || '', bitrate: +s.bitrate || 0, tags: s.tags || '' };
  },
  list(path) {
    return cached('rd:' + path, 3e5, async () => {
      const j = await this.get(path); const seen = new Set();
      return (j || []).filter(s => {
        const u = s.url_resolved || s.url || '';
        if (!u.startsWith('https://') && !NATIVE && location.protocol === 'https:') return false;
        if (!radioPlayable(s)) return false;
        const k = (s.name || '').trim().toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true;
      }).map(s => this.map(s));
    });
  },
  top() { return this.list('/json/stations/topclick/150?hidebroken=true'); },
  country(cc) { return this.list(`/json/stations/bycountrycodeexact/${cc}?hidebroken=true&order=clickcount&reverse=true&limit=150`); },
  tag(t) { return this.list(`/json/stations/bytagexact/${enc(t)}?hidebroken=true&order=clickcount&reverse=true&limit=150`); },
  search(q) { return this.list(`/json/stations/search?name=${enc(q)}&hidebroken=true&order=clickcount&reverse=true&limit=80`); },
  click(t) { fetch(this.bases[this.bi] + '/json/url/' + t.sid).catch(() => { }); },
};
function parseLRC(s) {
  const out = [];
  for (const line of String(s).split(/\r?\n/)) {
    const tags = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (!tags.length) continue;
    const text = line.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of tags) out.push({ t: +m[1] * 60 + +m[2], text });
  }
  return out.sort((a, b) => a.t - b.t);
}
const Lyrics = {
  c: new Map(),
  async get(t) {
    if (this.c.has(t.id)) return this.c.get(t.id);
    const name = tidyTitle(t.title).replace(/\s*[([][^)\]]*(feat|ft\.|prod|remaster)[^)\]]*[)\]]/ig, '').split(/\s[|–-]\s/)[0].trim();
    const artist = (t.artist || '').split(/,|&| feat\.?| ft\.?| x /i)[0].trim();
    let r = null;
    try {
      const u = new URL('https://lrclib.net/api/get');
      u.searchParams.set('track_name', name); u.searchParams.set('artist_name', artist);
      const d = t.full || t.duration; if (d) u.searchParams.set('duration', Math.round(d));
      const res = await fetchT(u.toString(), {}, 10000); if (res.ok) r = await res.json();
    } catch (e) { }
    if (!r || (!r.syncedLyrics && !r.plainLyrics && !r.instrumental)) {
      try {
        const res = await fetchT('https://lrclib.net/api/search?q=' + enc(`${name} ${artist}`), {}, 10000);
        if (res.ok) { const arr = await res.json(); r = arr.find(x => x.syncedLyrics) || arr[0] || null; }
      } catch (e) { }
    }
    const out = { synced: r && r.syncedLyrics ? parseLRC(r.syncedLyrics) : null, plain: (r && r.plainLyrics) || '', instrumental: !!(r && r.instrumental) };
    this.c.set(t.id, out);
    return out;
  },
};

/* ================= YouTube Music engine ================= */
function tidyTitle(s) {
  const o = String(s || '');
  const r = o.replace(/\s*[([](?:official|lyric|lyrics|lyrical|audio|video|full video|full song|hd|4k|hq|visuali[sz]er|music video|video song|explicit)[^)\]]*[)\]]/ig, '').replace(/\s{2,}/g, ' ').trim();
  return r || o;
}
const tidyArtist = s => String(s || '').replace(/\s*-\s*Topic$/i, '').replace(/VEVO$/, '').trim();
const toSec = s => { if (typeof s === 'number') return s; const p = String(s || '').trim().split(':').map(Number); if (!p.length || p.length > 3 || p.some(isNaN)) return 0; return p.reduce((a, b) => a * 60 + b, 0); };
function sq(u, s) { if (!u) return ''; if (u.startsWith('//')) u = 'https:' + u; if (/googleusercontent|ggpht/.test(u) && /=[^=/]*$/.test(u)) return u.replace(/=[^=/]*$/, `=w${s}-h${s}-l90-rj`); return u; }
// all of a song's artists as [name, id] pairs — stored only when there's more than one (the first is uid)
function artsOf(list) {
  if (!Array.isArray(list)) return undefined;
  const out = list.map(a => [decodeEnt(String(a[0] || '')).trim(), String(a[1] || '')]).filter(a => a[0]).slice(0, 12);
  return out.length > 1 ? out : undefined;
}
function mkYt(o) {
  if (!o || !o.id) return null;
  const art = o.art && !/i\.ytimg\.com|ytimg\.googleusercontent/.test(o.art) ? o.art : '';
  return clean({ id: 'yt:' + o.id, source: 'yt', sid: o.id, title: tidyTitle(o.title) || 'Untitled', artist: tidyArtist(o.artist) || 'Unknown artist', album: o.album || '',
    duration: toSec(o.duration) || 0, uid: o.uid || '', arts: artsOf(o.arts),
    art: art ? sq(art, 226) : `https://i.ytimg.com/vi/${o.id}/mqdefault.jpg`, artLarge: art ? sq(art, 720) : `https://i.ytimg.com/vi/${o.id}/maxresdefault.jpg` });
}
const CAN_OPUS = (() => { try { return !!document.createElement('audio').canPlayType('audio/webm; codecs="opus"'); } catch (e) { return false; } })();
function pickAudio(list) {
  let l = list.filter(f => f.url && /audio\/(mp4|webm)/.test(f.mime || ''));
  if (!CAN_OPUS || IS_IOS) { const m = l.filter(f => /mp4/.test(f.mime)); if (m.length) l = m; }
  if (!l.length) l = list.filter(f => f.url);
  if (!l.length) return null;
  l.sort((a, b) => (+a.bitrate || 0) - (+b.bitrate || 0));
  const q = S.settings.quality === 'auto' || !S.settings.quality ? (slowNet() ? 'saver' : 'high') : S.settings.quality;
  const p = q === 'saver' ? l[0] : q === 'normal' ? l[Math.floor((l.length - 1) / 2)] : l[l.length - 1];
  return { url: p.url, mime: p.mime || '', bitrate: +p.bitrate || 0 };
}
function qLabel(mime, bitrate) {
  const m = String(mime || ''); const codec = /opus|webm/.test(m) ? 'OPUS' : /mp4a|audio\/mp4|m4a/.test(m) ? 'AAC' : /mpeg|mp3/.test(m) ? 'MP3' : /flac/.test(m) ? 'FLAC' : 'Audio';
  const k = Math.round((+bitrate || 0) / 1000);
  return k ? `${codec} · ${k} kbps` : codec;
}
function fmtLabel(f) {
  const x = String(f || '').toLowerCase();
  if (/flac/.test(x)) return 'Lossless · FLAC'; if (/wav/.test(x)) return 'Lossless · WAV'; if (/alac/.test(x)) return 'Lossless · ALAC';
  if (/mpeg|mp3/.test(x)) return 'MP3'; if (/mp4|m4a|aac/.test(x)) return 'AAC'; if (/ogg|opus|webm/.test(x)) return 'OPUS';
  return 'Audio';
}
function expOf(u) { try { const e = +new URL(u, location.href).searchParams.get('expire'); if (e) return e * 1000; } catch (e) { } return Date.now() + 2 * 3600e3; }

/* --- InnerTube (YouTube Music's own API): used when the app runs without browser CORS limits (desktop/Android app) --- */
const txt = o => !o ? '' : typeof o === 'string' ? o : (o.simpleText || (o.runs || []).map(r => r.text).join(''));
function walk(o, fn) {
  if (!o || typeof o !== 'object') return;
  if (Array.isArray(o)) { for (const x of o) walk(x, fn); return; }
  if (fn(o) === false) return;
  for (const k in o) { const v = o[k]; if (v && typeof v === 'object') walk(v, fn); }
}
function findKey(o, key) {
  let out;
  walk(o, n => { if (out !== undefined) return false; if (Object.prototype.hasOwnProperty.call(n, key)) { out = n[key]; return false; } });
  return out;
}
function bestThumb(o) { const th = findKey(o || {}, 'thumbnails'); return Array.isArray(th) && th.length ? th[th.length - 1].url : ''; }
const pageTypeOf = ep => String(findKey(ep || {}, 'pageType') || '');
const LABEL_SKIP = /^(song|video|single|ep|album|playlist|artist|episode|podcast|profile|station|community playlist)$/i;
function artistRuns(runs) {
  const ar = runs.filter(x => /ARTIST|USER_CHANNEL/.test(pageTypeOf(x.navigationEndpoint)));
  const bid = x => ((x.navigationEndpoint || {}).browseEndpoint || {}).browseId || '';
  return { name: ar.map(x => x.text).join(', '), id: ar[0] ? bid(ar[0]) : '', all: ar.map(x => [x.text, bid(x)]) };
}
function itItem(key, r) {
  if (key === 'playlistPanelVideoRenderer') {
    if (!r.videoId) return null;
    const by = (r.longBylineText || r.shortBylineText || {}).runs || [];
    const a = artistRuns(by);
    return mkYt({ id: r.videoId, title: txt(r.title), artist: a.name || (by[0] && by[0].text) || '', uid: a.id, arts: a.all, duration: txt(r.lengthText), art: bestThumb(r.thumbnail) });
  }
  let title = '', runs = [], ep = null;
  if (key === 'musicTwoRowItemRenderer') { title = txt(r.title); runs = (r.subtitle && r.subtitle.runs) || []; ep = r.navigationEndpoint; }
  else {
    const cols = (r.flexColumns || []).map(c => (c.musicResponsiveListItemFlexColumnRenderer || {}).text).filter(Boolean);
    title = txt(cols[0]);
    const tr = cols[0] && cols[0].runs && cols[0].runs[0];
    ep = (tr && tr.navigationEndpoint) || r.navigationEndpoint;
    for (const c of cols.slice(1)) { if (runs.length) runs.push({ text: ' • ' }); runs.push(...(c.runs || [])); }
    for (const f of (r.fixedColumns || [])) { const t = txt((f.musicResponsiveListItemFixedColumnRenderer || {}).text); if (t) runs.push({ text: ' • ' }, { text: t }); }
  }
  ep = ep || r.navigationEndpoint || {};
  const browse = ep.browseEndpoint || (r.navigationEndpoint && r.navigationEndpoint.browseEndpoint);
  const pt = pageTypeOf(browse);
  const art = bestThumb(r.thumbnailRenderer || r.thumbnail);
  const parts = runs.map(x => x.text).join('').split(' • ').map(s => s.trim()).filter(Boolean);
  if (browse && browse.browseId && pt && !/WATCH/.test(pt)) {
    const kind = /ARTIST|USER_CHANNEL/.test(pt) ? 'artist' : /ALBUM/.test(pt) ? 'album' : 'playlist';
    const wp = findKey(r.overlay || {}, 'watchPlaylistEndpoint') || findKey(r.menu || {}, 'watchPlaylistEndpoint');
    return { kind, id: browse.browseId, title, sub: parts.filter(p => !LABEL_SKIP.test(p)).join(' · '), art: sq(art, 400), plId: wp && wp.playlistId, source: 'yt' };
  }
  const watch = ep.watchEndpoint || findKey(r.overlay || {}, 'watchEndpoint') || r.playlistItemData || {};
  if (!watch.videoId) return null;
  const a = artistRuns(runs);
  const album = (runs.find(x => /ALBUM/.test(pageTypeOf(x.navigationEndpoint))) || {}).text || '';
  const dur = parts.find(p => /^\d+(:\d{2})+$/.test(p)) || '';
  const artist = a.name || parts.find(p => !LABEL_SKIP.test(p) && !/^\d/.test(p) && !/views|plays/i.test(p)) || '';
  return mkYt({ id: watch.videoId, title, artist, uid: a.id, arts: a.all, album, duration: dur, art });
}
const SHELF_KEYS = ['musicCarouselShelfRenderer', 'musicShelfRenderer', 'musicPlaylistShelfRenderer', 'gridRenderer', 'playlistPanelRenderer'];
const ITEM_KEYS = ['musicResponsiveListItemRenderer', 'musicTwoRowItemRenderer', 'playlistPanelVideoRenderer'];
function itShelves(j) {
  const out = [];
  walk(j, n => {
    for (const sk of SHELF_KEYS) {
      const s = n[sk]; if (!s || typeof s !== 'object') continue;
      const items = [];
      for (const c of (s.contents || s.items || [])) for (const ik of ITEM_KEYS) if (c && c[ik]) { try { const it = itItem(ik, c[ik]); if (it) items.push(it); } catch (e) { } }
      if (items.length) out.push({ title: txt(s.title) || txt(findKey(s.header || {}, 'title')) || '', items });
      return false;
    }
  });
  return out;
}
function findHeader(j) {
  let h = null;
  walk(j, n => {
    if (h) return false;
    for (const k of Object.keys(n)) if (/HeaderRenderer$/.test(k) && !/Shelf|Carousel|Card|Section|Tab|Chip/.test(k) && n[k] && n[k].title) { h = n[k]; return false; }
  });
  return h;
}
const CLIENTS = [
  { name: 'ANDROID_VR', id: 28, ver: '1.62.27', ua: 'com.google.android.apps.youtube.vr.oculus/1.62.27 (Linux; U; Android 12L; eureka-user Build/SQ3A.220605.009.A1) gzip',
    extra: { androidSdkVersion: 32, deviceMake: 'Oculus', deviceModel: 'Quest 3', osName: 'Android', osVersion: '12L' } },
  { name: 'IOS', id: 5, ver: '20.10.4', ua: 'com.google.ios.youtube/20.10.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)',
    extra: { deviceMake: 'Apple', deviceModel: 'iPhone16,2', osName: 'iPhone', osVersion: '18.3.2.22D82' } },
  { name: 'ANDROID', id: 3, ver: '20.10.38', ua: 'com.google.android.youtube/20.10.38 (Linux; U; Android 14) gzip',
    extra: { androidSdkVersion: 34, osName: 'Android', osVersion: '14' } },
];
const SEARCH_PARAMS = { songs: 'EgWKAQIIAWoKEAkQBRAKEAMQBA==', albums: 'EgWKAQIYAWoKEAkQChAFEAMQBA==', artists: 'EgWKAQIgAWoKEAkQChAFEAMQBA==',
  playlists: 'EgeKAQQoADgBagoQCRAKEAUQAxAE', community: 'EgeKAQQoAEABagoQCRAKEAUQAxAE', videos: 'EgWKAQIQAWoKEAkQBRAKEAMQBA==' };
const IT = {
  ok: null, p: null, failAt: 0,
  ver() { const d = new Date(Date.now() - 21 * 864e5); const z = n => String(n).padStart(2, '0'); return `1.${d.getUTCFullYear()}${z(d.getUTCMonth() + 1)}${z(d.getUTCDate())}.01.00`; },
  call(ep, body, q = '') {
    return lim(async () => {
      const url = Server.ok ? `${Server.base}/api/ytm/${ep}?prettyPrint=false${q}` : `https://music.youtube.com/youtubei/v1/${ep}?prettyPrint=false${q}`;
      const r = await fetchT(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ context: { client: { clientName: 'WEB_REMIX', clientVersion: this.ver(), hl: 'en', gl: detectCC() } }, ...body }),
      }, 12000);
      if (!r.ok) throw Object.assign(new Error('YTM ' + r.status), { status: r.status });
      return r.json();
    });
  },
  // Browsers block YouTube's API (CORS), so the direct engine only runs inside the desktop/Android apps.
  probe() {
    if (this.ok === true) return Promise.resolve(true);
    if (!NATIVE && !Server.ok) return Server.detect().then(ok => { if (!ok) { this.ok = false; return false; } this.ok = null; this.failAt = 0; return this.probe(); });
    if (this.ok === false && Date.now() - this.failAt < 120000) return Promise.resolve(false);
    if (!this.p) this.p = this.call('music/get_search_suggestions', { input: 'hello' }).then(() => (this.ok = true), () => { this.ok = false; this.failAt = Date.now(); return false; }).finally(() => { this.p = null; });
    return this.p;
  },
  async search(q, f) { const j = await this.call('search', { query: q, params: SEARCH_PARAMS[f] }); return itShelves(j).flatMap(s => s.items); },
  async suggest(q) {
    const j = await this.call('music/get_search_suggestions', { input: q }); const out = [];
    walk(j, n => { if (n.searchSuggestionRenderer) { out.push(txt(n.searchSuggestionRenderer.suggestion)); return false; } });
    return out.filter(Boolean);
  },
  async home() {
    return cached('it:home', 6e5, async () => {
      const j = await this.call('browse', { browseId: 'FEmusic_home' }); let sh = itShelves(j);
      try {
        const c = findKey(j, 'nextContinuationData');
        if (c && c.continuation) sh = sh.concat(itShelves(await this.call('browse', {}, `&ctoken=${enc(c.continuation)}&continuation=${enc(c.continuation)}&type=next`)));
      } catch (e) { }
      return sh;
    });
  },
  charts(gl) { return cached('it:ch:' + gl, 6e5, async () => itShelves(await this.call('browse', { browseId: 'FEmusic_charts', formData: { selectedValues: [gl] } }))); },
  moods() {
    return cached('it:moods', 36e5, async () => {
      const j = await this.call('browse', { browseId: 'FEmusic_moods_and_genres' }); const groups = [];
      walk(j, n => {
        if (!n.gridRenderer) return;
        const g = n.gridRenderer;
        const items = (g.items || []).map(i => i.musicNavigationButtonRenderer).filter(Boolean)
          .map(b => ({ title: txt(b.buttonText), params: ((b.clickCommand && b.clickCommand.browseEndpoint) || {}).params, color: b.solid && b.solid.leftStripeColor })).filter(x => x.params && x.title);
        if (items.length) groups.push({ title: txt(findKey(g.header || {}, 'title')) || 'Moods & genres', items });
        return false;
      });
      return groups;
    });
  },
  category(params) { return cached('it:cat:' + params, 6e5, async () => itShelves(await this.call('browse', { browseId: 'FEmusic_moods_and_genres_category', params }))); },
  async coll(c) {
    let id = c.id;
    if (c.kind === 'playlist' && !/^(VL|MPRE|UC|FE)/.test(id)) id = 'VL' + id;
    const j = await this.call('browse', { browseId: id });
    const sh = itShelves(j); const hd = findHeader(j) || {};
    const art = bestThumb(hd.thumbnail || hd.foregroundThumbnail || hd) || c.art;
    const title = txt(hd.title) || c.title;
    if (c.kind === 'artist') {
      const songs = sh.find(s => s.items.some(isTrack));
      return { title, art: sq(art, 720), sub: c.sub || 'Artist', tracks: songs ? songs.items.filter(isTrack) : [], shelves: sh.filter(s => s !== songs && s.items.some(x => !isTrack(x))) };
    }
    const sub = [txt(hd.straplineTextOne), txt(hd.subtitle), txt(hd.secondSubtitle)].filter(Boolean).join(' · ') || c.sub || '';
    const hdArtist = txt(hd.straplineTextOne) || (txt(hd.subtitle).split(' • ')[1] || '');
    const tracks = []; const seen = new Set();
    for (const s of sh) for (const t of s.items) if (isTrack(t) && !seen.has(t.id)) { seen.add(t.id); tracks.push(t); }
    tracks.forEach(t => {
      if (c.kind === 'album' && art && /i\.ytimg/.test(t.art)) { t.art = sq(art, 226); t.artLarge = sq(art, 720); }
      if (t.artist === 'Unknown artist' && hdArtist) t.artist = hdArtist;
      if (c.kind === 'album' && !t.album) t.album = title;
    });
    if (!tracks.length) throw softErr('empty collection');
    return { title, art: sq(art, 720), sub, tracks };
  },
  async next(id) {
    const j = await this.call('next', { videoId: id, playlistId: 'RDAMVM' + id, isAudioOnly: true, tunerSettingValue: 'AUTOMIX_SETTING_NORMAL' });
    const out = [];
    walk(j, n => { if (n.playlistPanelVideoRenderer) { const it = itItem('playlistPanelVideoRenderer', n.playlistPanelVideoRenderer); if (it) out.push(it); return false; } });
    return out.filter(x => x.sid !== id);
  },
  async player(videoId) {
    let last;
    for (const c of CLIENTS) {
      try {
        const headers = { 'Content-Type': 'application/json', 'X-YouTube-Client-Name': String(c.id), 'X-YouTube-Client-Version': c.ver };
        if (IS_CAP) headers['User-Agent'] = c.ua; else if (IS_DESKTOP) headers['X-TT-UA'] = c.ua;
        const body = { context: { client: { clientName: c.name, clientVersion: c.ver, hl: 'en', gl: detectCC(), ...c.extra } }, videoId, contentCheckOk: true, racyCheckOk: true };
        const r = Server.ok && !NATIVE
          ? await fetchT(`${Server.base}/api/player`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ client: c.name, body }) }, 15000)
          : await fetchT('https://www.youtube.com/youtubei/v1/player?prettyPrint=false', { method: 'POST', headers, body: JSON.stringify(body) }, 12000);
        if (!r.ok) throw new Error('player ' + r.status);
        const j = await r.json();
        const st = j.playabilityStatus && j.playabilityStatus.status;
        if (st !== 'OK') throw new Error(st || 'unplayable');
        const wrap = u => (Server.ok && !NATIVE ? `${Server.base}/api/stream?c=${c.name}&u=${enc(u)}` : u);
        const fm = ((j.streamingData && j.streamingData.adaptiveFormats) || []).filter(f => f.url && /^audio\//.test(f.mimeType || ''))
          .map(f => ({ url: wrap(f.url), mime: f.mimeType, bitrate: f.averageBitrate || f.bitrate || 0 }));
        const p = pickAudio(fm);
        if (p) return { ...p, via: Server.ok && !NATIVE ? 'server' : 'direct', exp: expOf(fm[0].url.includes('/api/stream') ? decodeURIComponent(fm[0].url.split('&u=')[1] || '') : fm[0].url), loud: +((j.playerConfig && j.playerConfig.audioConfig && j.playerConfig.audioConfig.loudnessDb) || 0) };
        throw new Error('no audio formats');
      } catch (e) { last = e; }
    }
    throw last || new Error('direct failed');
  },
};

/* --- public mirrors (Piped & Invidious): used in the browser --- */
const PIPED_DEFAULT = ['https://pipedapi.kavin.rocks', 'https://pipedapi.adminforge.de', 'https://api.piped.private.coffee', 'https://pipedapi.reallyaweso.me',
  'https://pipedapi.leptons.xyz', 'https://pipedapi.nosebs.ru', 'https://piped-api.lunar.icu', 'https://pipedapi.drgns.space', 'https://pipedapi.ducks.party', 'https://pipedapi.r4fo.com',
  'https://pipedapi-libre.kavin.rocks', 'https://pipedapi.owo.si', 'https://piped-api.codespace.cz', 'https://pipedapi.darkness.services', 'https://pipedapi.orangenet.cc', 'https://api.piped.yt', 'https://piped-api.privacy.com.de'];
const INV_DEFAULT = ['https://inv.nadeko.net', 'https://invidious.nerdvpn.de', 'https://yt.chocolatemoo53.com', 'https://invidious.tiekoetter.com', 'https://yewtu.be', 'https://invidious.privacyredirect.com', 'https://iv.ggtyler.dev',
  'https://invidious.jing.rocks', 'https://invidious.f5.si', 'https://inv.tux.pizza'];
const Mirrors = {
  piped: PIPED_DEFAULT.slice(), inv: INV_DEFAULT.slice(), fails: new Map(), best: {}, loaded: null,
  init() {
    try {
      const c = JSON.parse(localStorage.getItem('tunetune.mirrors') || 'null');
      if (c) { if (c.best) this.best = c.best; if (Date.now() - c.t < 864e5) { this.piped = uniq([...(c.piped || []), ...this.piped]); this.inv = uniq([...(c.inv || []), ...this.inv]); } }
    } catch (e) { }
  },
  load() {
    if (this.loaded) return this.loaded;
    this.loaded = (async () => {
      const [p, v] = await Promise.allSettled([getJSON('https://piped-instances.kavin.rocks/', 6000), getJSON('https://api.invidious.io/instances.json?sort_by=type,users', 6000)]);
      if (p.status === 'fulfilled' && Array.isArray(p.value)) {
        const l = p.value.filter(x => x && x.api_url).sort((a, b) => (b.uptime_24h || 0) - (a.uptime_24h || 0)).map(x => x.api_url.replace(/\/+$/, ''));
        this.piped = uniq([...l, ...this.piped]);
      }
      if (v.status === 'fulfilled' && Array.isArray(v.value)) {
        const l = v.value.filter(x => x && x[1] && x[1].api && x[1].cors && x[1].type === 'https').map(x => (x[1].uri || 'https://' + x[0]).replace(/\/+$/, ''));
        this.inv = uniq([...l, ...this.inv]);
      }
      this.persist();
    })().catch(() => { });
    return this.loaded;
  },
  all(kind) {
    const custom = S.settings.mirror ? [S.settings.mirror.replace(/\/+$/, '')] : [];
    return uniq([...custom, this.best[kind], ...this[kind], ...(BK[kind] || []), ...(CFG[kind] || [])].filter(Boolean));
  },
  // working mirrors first (the one that answered last at the very top); dead ones wait (remembered across restarts)
  order(kind) {
    const now = Date.now(), L = this.all(kind);
    const down = b => now - (this.fails.get(b) || 0) < 6e5 || Health.bad('m:' + b);
    const okAt = b => (Health.load()['m:' + b] || {}).ok || 0;
    const up = L.filter(b => !down(b)), dn = L.filter(down);
    const head = up.filter(b => b === this.best[kind]), known = up.filter(b => b !== this.best[kind] && okAt(b)).sort((a, b) => okAt(b) - okAt(a)), rest = up.filter(b => b !== this.best[kind] && !okAt(b));
    return [...head, ...known, ...rest, ...dn];
  },
  good(kind, b) { this.fails.delete(b); Health.ok('m:' + b); if (this.best[kind] !== b) { this.best[kind] = b; this.persist(); } },
  bad(kind, b) { this.fails.set(b, Date.now()); Health.fail('m:' + b); if (this.best[kind] === b) { delete this.best[kind]; this.persist(); } },
  // Settings → Test music sources: every YouTube mirror, so you can see which ones answer from this device
  async diagnose() {
    await Promise.race([this.load(), sleep(4000)]);
    const one = (kind, b) => getJSON(b + (kind === 'piped' ? '/suggestions?query=hello' : '/api/v1/search/suggestions?q=hello'), 8000)
      .then(j => { if (!j || j.error) throw softErr('empty'); this.good(kind, b); return `✓ ${hostOf(b)} (${kind === 'piped' ? 'Piped' : 'Invidious'})`; },
        e => { this.fails.set(b, Date.now()); Health.fail('m:' + b, Health.isBusy(e)); return `✗ ${hostOf(b)} (${kind === 'piped' ? 'Piped' : 'Invidious'})`; });
    const L = [...this.all('piped').slice(0, 60).map(b => ['piped', b]), ...this.all('inv').slice(0, 60).map(b => ['inv', b])];
    const out = []; for (let i = 0; i < L.length; i += 10) out.push(...await Promise.all(L.slice(i, i + 10).map(([k, b]) => one(k, b))));
    return out;
  },
  persist() { try { localStorage.setItem('tunetune.mirrors', JSON.stringify({ t: Date.now(), piped: this.piped.slice(0, 25), inv: this.inv.slice(0, 25), best: this.best })); } catch (e) { } },
};
async function viaMirror(kind, path, tries = 4) {
  await Promise.race([Mirrors.load(), sleep(2500)]);
  // two mirrors at once, one more every 2.5 s — a dead mirror no longer costs 9 s before the next is asked
  const L = Mirrors.order(kind).slice(0, Math.max(tries * 2, 4));
  if (!L.length) throw new Error('No mirror available');
  return race(L, async (b, signal) => {
    try {
      const j = await lim(() => (signal.aborted ? Promise.reject(softErr('cancelled')) : getJSON(b + path, 9000, { signal })));
      if (!j || j.error) throw softErr((j && j.error) || 'empty');
      Mirrors.good(kind, b); return j;
    } catch (e) { if (!signal.aborted && hardFail(e)) Mirrors.bad(kind, b); throw e; }
  }, 2, 2500);
}
const idFrom = (url, key) => { const m = String(url || '').match(new RegExp(key + '([\\w-]+)')); return m ? m[1] : ''; };
function pipedTrack(it) {
  if (!it || (it.type && it.type !== 'stream')) return null;
  const id = idFrom(it.url, 'v='); if (!id) return null;
  return mkYt({ id, title: it.title, artist: it.uploaderName, duration: it.duration > 0 ? it.duration : 0, uid: idFrom(it.uploaderUrl, '/channel/') });
}
function pipedColl(it, kind) {
  if (!it) return null;
  if (it.type === 'playlist') { const id = idFrom(it.url, 'list='); return id ? { kind: kind || 'playlist', id, plId: id, title: it.name, sub: tidyArtist(it.uploaderName || ''), art: it.thumbnail, source: 'yt' } : null; }
  if (it.type === 'channel') { const id = idFrom(it.url, '/channel/'); return id ? { kind: 'artist', id, title: tidyArtist(it.name), sub: it.subscribers > 0 ? compact(it.subscribers) + ' subscribers' : 'Artist', art: it.thumbnail, source: 'yt' } : null; }
  return null;
}
function invTrack(v) { if (!v || (v.type && v.type !== 'video')) return null; return mkYt({ id: v.videoId, title: v.title, artist: v.author, duration: v.lengthSeconds, uid: v.authorId }); }
function invColl(p) {
  if (!p) return null;
  if (p.type === 'playlist') return { kind: 'playlist', id: p.playlistId, plId: p.playlistId, title: p.title, sub: p.author || '', art: p.playlistThumbnail || (p.videos && p.videos[0] ? `https://i.ytimg.com/vi/${p.videos[0].videoId}/mqdefault.jpg` : ''), source: 'yt' };
  if (p.type === 'channel') { const th = (p.authorThumbnails || []).slice(-1)[0]; return { kind: 'artist', id: p.authorId, title: tidyArtist(p.author), sub: p.subCount ? compact(p.subCount) + ' subscribers' : 'Artist', art: th ? sq(th.url, 400) : '', source: 'yt' }; }
  return null;
}
async function firstOk(fns) {
  let err;
  for (const f of fns) {
    try { const r = await f(); if (r && (!Array.isArray(r) || r.length)) return r; }
    catch (e) { err = e; }
  }
  if (err) throw err;
  return [];
}
/* ---- JioSaavn: full songs up to 320 kbps with album art — plays in any browser (lock screen too), no YouTube involved ---- */
// Free community JioSaavn servers (open-source jiosaavn-api deployments). Shape A = /api/search/songs?query=…, B = /search/songs?query=…&page=1
const SAAVN_DEFAULT = [{ base: 'https://saavnx.vercel.app/api', shape: 'A' }, { base: 'https://saavn.sumit.co/api', shape: 'A' }, { base: 'https://shnwazdev-jiosaavn-apii.vercel.app/api', shape: 'A' },
  { base: 'https://jio.shnwaz.dev/api', shape: 'A' }, { base: 'https://saavn.dev/api', shape: 'A' },
  { base: 'https://jiosaavn-api-privatecvc2.vercel.app', shape: 'B' }, { base: 'https://saavn.me', shape: 'B' }, { base: 'https://jiosaavn-api-codyandersan.vercel.app', shape: 'B' }];
const decodeEnt = x => String(x || '').replace(/&(quot|amp|#039|#39|apos|lt|gt);/g, (m, k) => ({ quot: '"', amp: '&', '#039': "'", '#39': "'", apos: "'", lt: '<', gt: '>' }[k]));
const https = u => String(u || '').replace(/^http:/, 'https:');
const hostOf = u => { try { return new URL(String(u).replace('{url}', '')).host; } catch (e) { return String(u || '').replace(/^https?:\/\//, '').split(/[/?#]/)[0]; } };
const tagRoute = (arr, r) => { if (r) for (const t of arr || []) if (t && typeof t === 'object') t._r = r; return arr; };
// Hedged race: asks the best few candidates at once, then one more every `step` ms (and another as soon as one fails).
// The first good answer wins and the rest are cancelled — as fast as asking everyone, but with a list of 100 free
// sources it never fires 100 requests at once (saves data, battery and the free services' rate limits).
function race(list, fn, width = 4, step = 1200) {
  list = (list || []).filter(x => x != null);
  if (!list.length) return Promise.reject(new Error('unavailable'));
  const ac = new AbortController();
  return new Promise((resolve, reject) => {
    let i = 0, live = 0, done = false, t = 0; const errs = [];
    const end = () => { done = true; clearTimeout(t); ac.abort(); };
    const fail = () => { end(); reject(errs.find(x => x && x.soft) || errs[0] || new Error('unavailable')); };
    const next = () => {
      if (done) return;
      if (i >= list.length) { if (!live) fail(); return; }
      const x = list[i++]; live++;
      Promise.resolve().then(() => fn(x, ac.signal)).then(v => { live--; if (!done) { end(); resolve(v); } }, e => { live--; errs.push(e); next(); });
    };
    const tick = () => { if (done || i >= list.length) return; next(); t = setTimeout(tick, step); };
    for (let k = 0; k < Math.min(width, list.length); k++) next();
    t = setTimeout(tick, step);
  });
}
// Like firstOk, but remembers whether a source actually answered ("no results" is soft and stops the search for backups).
async function firstOkSoft(fns) {
  const errs = [];
  for (const f of fns) {
    try { const r = await f(); if (r && (!Array.isArray(r) || r.length)) return r; errs.push(softErr('empty')); }
    catch (e) { errs.push(e); }
  }
  if (errs.length && errs.every(e => e && e.skip)) throw errs[0];
  throw errs.find(e => e && e.soft) || errs.filter(e => !e.skip).pop() || softErr('empty');
}
const SvC = {
  fails: new Map(), best: null,
  list(tier = 'free') {
    if (tier === 'own') return S.settings.saavn && Src.on() ? [{ base: S.settings.saavn.replace(/\/+$/, ''), shape: '?' }] : [];
    if (tier === 'backup') return [...BK.saavn, ...CFG.saavn].filter((x, i, a) => a.findIndex(y => y.base === x.base) === i && !SAAVN_DEFAULT.some(y => y.base === x.base));
    if (tier !== 'free') return [];
    return SAAVN_DEFAULT;
  },
  isBad(b) { return Health.bad('s:' + b.base); },
  down(tier = 'free') { const L = this.list(tier); return !L.length || L.every(b => this.isBad(b)); },
  order(tier) {
    const L = this.list(tier); const o = L.filter(b => !this.isBad(b)).concat(L.filter(b => this.isBad(b)));
    const i = o.findIndex(b => b.base === this.best); if (i > 0) o.unshift(o.splice(i, 1)[0]);
    return o;
  },
  // When a free JioSaavn server can't be reached straight from the browser (blocked, or it doesn't allow other sites),
  // it is asked through a free relay instead — a relay plus a server often works when neither works alone.
  async get(pathA, pathB, tier = 'free') {
    try { return await this.get0(pathA, pathB, tier); }
    catch (e) { if (e.skip || e.soft || tier !== 'free') throw e; return this.relayed(pathA, pathB, e); }
  },
  rb: (() => { try { return localStorage.getItem('tunetune.svrelay') || ''; } catch (e) { return ''; } })(),
  async relayed(pathA, pathB, err0) {
    const rel = [...JSA.order('free'), ...JSA.order('backup')].filter(p => p.id !== 'direct' && !JSA.bad(p)).slice(0, 5);
    const srv = [...this.list('free'), ...this.list('backup')].slice(0, 5);
    if (!rel.length || !srv.length) throw err0;
    const pairs = []; for (const b of srv) for (const p of rel) pairs.push([p, b]);
    const k = pairs.findIndex(([p, b]) => p.id + '|' + b.base === this.rb); if (k > 0) pairs.unshift(pairs.splice(k, 1)[0]);
    const res = await race(pairs.slice(0, 16), async ([p, b], signal) => {
      const sh = b.shape === 'B' ? 'B' : 'A', path = sh === 'A' ? pathA : pathB; if (!path) throw softErr('n/a');
      const j = await JSA.attempt(p, b.base + path, signal);
      if (!j || j.success === false || (j.status && String(j.status).toUpperCase() !== 'SUCCESS') || j.data == null) throw new Error('no data');
      return { data: j.data, shape: sh, p, b };
    }, 3, 1500).catch(() => { throw err0; });   // never a “not found”: the next tier still gets its turn
    const key = res.p.id + '|' + res.b.base; if (key !== this.rb) { this.rb = key; try { localStorage.setItem('tunetune.svrelay', key); } catch (e) { } }
    Src.note('free', res.b.base);
    return { data: res.data, shape: res.shape, route: { tier: 'free', relay: res.b.base } };
  },
  async get0(pathA, pathB, tier = 'free') {
    if (!this.list(tier).length) throw Object.assign(new Error('not set up'), { skip: true });
    if (this.down(tier)) throw new Error('JioSaavn servers are busy');
    const one = async (inst, signal) => {
      let err = new Error('JioSaavn unavailable');
      for (const sh of inst.shape === '?' ? ['A', 'B'] : [inst.shape]) {
        const path = sh === 'A' ? pathA : pathB; if (!path) continue;
        try {
          const j = await getJSON(inst.base + path, 6000, { signal });
          if (!j || j.success === false || (j.status && String(j.status).toUpperCase() !== 'SUCCESS') || j.data == null) throw softErr('no data');
          this.best = inst.base; Health.ok('s:' + inst.base); Src.note(tier, inst.base); if (tier === 'own') Src.count('own');
          return { data: j.data, shape: sh, route: { tier, relay: inst.base } };
        } catch (e) {
          err = e; if (signal && signal.aborted) throw e;
          const unsupported = e.status >= 400 && e.status < 500 && e.status !== 429;
          if (!e.soft && !unsupported) { Health.fail('s:' + inst.base, Health.isBusy(e)); break; }
        }
      }
      throw err;
    };
    const o = this.order(tier).filter(b => !this.isBad(b));
    const first = o[0] && o[0].base === this.best ? o.shift() : null;
    if (first) { try { return await lim(() => one(first)); } catch (e) { if (e.soft) throw e; } }
    if (!o.length) throw new Error('JioSaavn unavailable');
    return race(o, one);
  },
  img(x, q) {
    if (!x) return ''; if (typeof x === 'string') return https(x.replace(/\d+x\d+/, q));
    if (!Array.isArray(x) || !x.length) return '';
    const p = x.find(i => i.quality === q) || x[x.length - 1]; return https((p && (p.url || p.link)) || '');
  },
  names(t) {
    if (t.artists && Array.isArray(t.artists.primary) && t.artists.primary.length) return t.artists.primary.map(a => a.name).join(', ');
    return t.primaryArtists || t.singers || (t.more_info && t.more_info.singers) || '';
  },
  arts(t) {
    if (t.artists && Array.isArray(t.artists.primary)) return artsOf(t.artists.primary.filter(a => a && a.name).map(a => [a.name, a.id]));
    const n = String(t.primaryArtists || '').split(','), ids = String(t.primaryArtistsId || '').split(',');
    return artsOf(n.map((x, i) => [x, (ids[i] || '').trim()]));
  },
  artistId(t) { if (t.artists && t.artists.primary && t.artists.primary[0]) return String(t.artists.primary[0].id); return String(t.primaryArtistsId || '').split(',')[0].trim(); },
  track(t) {
    if (!t || !t.id) return null; const su = {};
    for (const d of (t.downloadUrl || t.download_url || [])) { const q = parseInt(d.quality, 10); const u = d.url || d.link; if (q && u) su[q] = https(u); }
    if (!Object.keys(su).length) return null;
    return clean({ id: 'sv:' + t.id, source: 'saavn', sid: String(t.id), title: decodeEnt(t.name || t.title), artist: decodeEnt(this.names(t)) || 'Unknown artist',
      album: decodeEnt((t.album && (t.album.name || (typeof t.album === 'string' ? t.album : ''))) || ''), albumId: String((t.album && t.album.id) || ''), uid: this.artistId(t), arts: this.arts(t),
      art: this.img(t.image, '150x150'), artLarge: this.img(t.image, '500x500'), duration: +t.duration || 0, year: t.year ? String(t.year) : '', explicit: !!(t.explicitContent || t.explicit_content), su,
      lang: t.language ? String(t.language).replace(/^./, c => c.toUpperCase()) : '', label: decodeEnt(t.label || ''), copy: decodeEnt(t.copyright || '') });
  },
  coll(x, kind) {
    if (!x || !x.id) return null;
    const by = x.artists && x.artists.primary ? x.artists.primary.map(a => a.name).join(', ') : (x.primaryArtists || x.artist || '');
    const sub = kind === 'artist' ? 'Artist' : decodeEnt(by || x.description || (x.songCount ? x.songCount + ' songs' : '') || x.language || (kind === 'album' ? 'Album' : 'Playlist'));
    return { kind, id: String(x.id), title: decodeEnt(x.name || x.title), sub: kind === 'album' && x.year ? `${sub} · ${x.year}` : sub, art: this.img(x.image, '500x500'), source: 'saavn' };
  },
  list_(d) { return (d && (d.results || d.songs || (Array.isArray(d) ? d : []))) || []; },
  tracks(d, r) { return tagRoute(this.list_(d).map(x => this.track(x)).filter(Boolean), r); },
  async songs(q, tier) { const { data, route } = await this.get(`/search/songs?query=${enc(q)}&limit=40`, `/search/songs?query=${enc(q)}&page=1&limit=40`, tier); return this.tracks(data, route); },
  async colls(q, kind, tier) { const { data } = await this.get(`/search/${kind}s?query=${enc(q)}&limit=30`, `/search/${kind}s?query=${enc(q)}&page=1&limit=30`, tier); return this.list_(data).map(x => this.coll(x, kind)).filter(Boolean); },
  async song(id, tier) { const { data, route } = await this.get(`/songs/${enc(id)}`, `/songs?id=${enc(id)}`, tier); return tagRoute([this.track((Array.isArray(data) ? data : [data])[0])], route)[0]; },
  async related(t, tier) {
    try { const { data, route } = await this.get(`/songs/${enc(t.sid)}/suggestions?limit=25`, null, tier); const r = this.tracks(data, route); if (r.length) return r; } catch (e) { if (e.skip) throw e; }
    const first = String(t.artist || '').split(',')[0].trim();
    const r = await this.songs(first ? `${first} hits` : t.title, tier); return r.filter(x => x.id !== t.id);
  },
  async collection(c, tier) {
    if (c.kind === 'album' || c.kind === 'playlist') {
      const { data, route } = await this.get(`/${c.kind}s?id=${enc(c.id)}&limit=150`, `/${c.kind}s?id=${enc(c.id)}`, tier);
      const tracks = this.tracks(data, route); if (!tracks.length) throw softErr('empty');
      const by = this.names(data) || data.primaryArtists || '';
      return { title: decodeEnt(data.name) || c.title, art: this.img(data.image, '500x500') || c.art, sub: decodeEnt([by || data.description || c.sub, data.year].filter(Boolean).join(' · ')), tracks };
    }
    const { data, route } = await this.get(`/artists/${enc(c.id)}`, `/artists?id=${enc(c.id)}`, tier);
    let tracks = tagRoute((data.topSongs || []).map(x => this.track(x)).filter(Boolean), route);
    if (!tracks.length) { try { const r = await this.get(`/artists/${enc(c.id)}/songs?sortBy=popularity&sortOrder=desc`, `/artists/${enc(c.id)}/songs?page=1`, tier); tracks = this.tracks(r.data, r.route); } catch (e) { } }
    const albums = (data.topAlbums || []).map(x => this.coll(x, 'album')).filter(Boolean);
    const singles = (data.singles || []).map(x => this.coll(x, 'album')).filter(Boolean);
    return { title: decodeEnt(data.name) || c.title, art: this.img(data.image, '500x500') || c.art, sub: data.followerCount ? compact(data.followerCount) + ' followers' : 'Artist', tracks,
      shelves: [albums.length && { title: 'Albums', items: albums }, singles.length && { title: 'Singles', items: singles }].filter(Boolean) };
  },
};

/* DES-ECB decrypt for JioSaavn's encrypted song links (verified against CryptoJS) */
const DES = (() => {
  const PC1 = [57,49,41,33,25,17,9,1,58,50,42,34,26,18,10,2,59,51,43,35,27,19,11,3,60,52,44,36,63,55,47,39,31,23,15,7,62,54,46,38,30,22,14,6,61,53,45,37,29,21,13,5,28,20,12,4];
  const PC2 = [14,17,11,24,1,5,3,28,15,6,21,10,23,19,12,4,26,8,16,7,27,20,13,2,41,52,31,37,47,55,30,40,51,45,33,48,44,49,39,56,34,53,46,42,50,36,29,32];
  const SH = [1,1,2,2,2,2,2,2,1,2,2,2,2,2,2,1];
  const IP = [58,50,42,34,26,18,10,2,60,52,44,36,28,20,12,4,62,54,46,38,30,22,14,6,64,56,48,40,32,24,16,8,57,49,41,33,25,17,9,1,59,51,43,35,27,19,11,3,61,53,45,37,29,21,13,5,63,55,47,39,31,23,15,7];
  const FP = [40,8,48,16,56,24,64,32,39,7,47,15,55,23,63,31,38,6,46,14,54,22,62,30,37,5,45,13,53,21,61,29,36,4,44,12,52,20,60,28,35,3,43,11,51,19,59,27,34,2,42,10,50,18,58,26,33,1,41,9,49,17,57,25];
  const E = [32,1,2,3,4,5,4,5,6,7,8,9,8,9,10,11,12,13,12,13,14,15,16,17,16,17,18,19,20,21,20,21,22,23,24,25,24,25,26,27,28,29,28,29,30,31,32,1];
  const PP = [16,7,20,21,29,12,28,17,1,15,23,26,5,18,31,10,2,8,24,14,32,27,3,9,19,13,30,6,22,11,4,25];
  const SB = [
    '14 4 13 1 2 15 11 8 3 10 6 12 5 9 0 7 0 15 7 4 14 2 13 1 10 6 12 11 9 5 3 8 4 1 14 8 13 6 2 11 15 12 9 7 3 10 5 0 15 12 8 2 4 9 1 7 5 11 3 14 10 0 6 13',
    '15 1 8 14 6 11 3 4 9 7 2 13 12 0 5 10 3 13 4 7 15 2 8 14 12 0 1 10 6 9 11 5 0 14 7 11 10 4 13 1 5 8 12 6 9 3 2 15 13 8 10 1 3 15 4 2 11 6 7 12 0 5 14 9',
    '10 0 9 14 6 3 15 5 1 13 12 7 11 4 2 8 13 7 0 9 3 4 6 10 2 8 5 14 12 11 15 1 13 6 4 9 8 15 3 0 11 1 2 12 5 10 14 7 1 10 13 0 6 9 8 7 4 15 14 3 11 5 2 12',
    '7 13 14 3 0 6 9 10 1 2 8 5 11 12 4 15 13 8 11 5 6 15 0 3 4 7 2 12 1 10 14 9 10 6 9 0 12 11 7 13 15 1 3 14 5 2 8 4 3 15 0 6 10 1 13 8 9 4 5 11 12 7 2 14',
    '2 12 4 1 7 10 11 6 8 5 3 15 13 0 14 9 14 11 2 12 4 7 13 1 5 0 15 10 3 9 8 6 4 2 1 11 10 13 7 8 15 9 12 5 6 3 0 14 11 8 12 7 1 14 2 13 6 15 0 9 10 4 5 3',
    '12 1 10 15 9 2 6 8 0 13 3 4 14 7 5 11 10 15 4 2 7 12 9 5 6 1 13 14 0 11 3 8 9 14 15 5 2 8 12 3 7 0 4 10 1 13 11 6 4 3 2 12 9 5 15 10 11 14 1 7 6 0 8 13',
    '4 11 2 14 15 0 8 13 3 12 9 7 5 10 6 1 13 0 11 7 4 9 1 10 14 3 5 12 2 15 8 6 1 4 11 13 12 3 7 14 10 15 6 8 0 5 9 2 6 11 13 8 1 4 10 7 9 5 0 15 14 2 3 12',
    '13 2 8 4 6 15 11 1 10 9 3 14 5 0 12 7 1 15 13 8 10 3 7 4 12 5 6 11 0 14 9 2 7 11 4 1 9 12 14 2 0 6 10 13 15 3 5 8 2 1 14 7 4 10 8 13 15 12 9 0 3 5 6 11',
  ].map(x => x.split(' ').map(Number));
  const bits = bytes => { const o = []; for (const b of bytes) for (let i = 7; i >= 0; i--) o.push((b >> i) & 1); return o; };
  const perm = (src, t) => t.map(i => src[i - 1]);
  const keyCache = new Map();
  function subkeys(key) {
    if (keyCache.has(key)) return keyCache.get(key);
    const k = perm(bits([...key].map(c => c.charCodeAt(0))), PC1); let C = k.slice(0, 28), D = k.slice(28); const out = [];
    for (let r = 0; r < 16; r++) { for (let s = 0; s < SH[r]; s++) { C.push(C.shift()); D.push(D.shift()); } out.push(perm(C.concat(D), PC2)); }
    keyCache.set(key, out); return out;
  }
  function f(R, K) {
    const e = perm(R, E).map((b, i) => b ^ K[i]); const s = [];
    for (let i = 0; i < 8; i++) { const c = e.slice(i * 6, i * 6 + 6); const v = SB[i][(c[0] * 2 + c[5]) * 16 + c[1] * 8 + c[2] * 4 + c[3] * 2 + c[4]]; s.push((v >> 3) & 1, (v >> 2) & 1, (v >> 1) & 1, v & 1); }
    return perm(s, PP);
  }
  function block(b64bits, K) {
    const b = perm(b64bits, IP); let L = b.slice(0, 32), R = b.slice(32);
    for (let r = 15; r >= 0; r--) { const fr = f(R, K[r]); const nR = L.map((x, i) => x ^ fr[i]); L = R; R = nR; }
    return perm(R.concat(L), FP);
  }
  return function decrypt(b64, key = '38346591') {
    const raw = atob(String(b64).trim()); const bytes = [...raw].map(c => c.charCodeAt(0)); if (!bytes.length || bytes.length % 8) throw new Error('bad length');
    const K = subkeys(key); const out = [];
    for (let i = 0; i < bytes.length; i += 8) { const bb = block(bits(bytes.slice(i, i + 8)), K); for (let j = 0; j < 8; j++) { let v = 0; for (let k = 0; k < 8; k++) v = v * 2 + bb[j * 8 + k]; out.push(v); } }
    const pad = out[out.length - 1]; if (pad > 0 && pad <= 8) out.length -= pad;
    return decodeURIComponent(escape(String.fromCharCode(...out)));
  };
})();

/* ============================================================================
   MUSIC SOURCES — the order Tune Tune tries them in:
     1. FREE  — JioSaavn through free public relays, free community JioSaavn servers,
                YouTube Music audio through public Piped / Invidious mirrors (no ads)
     1b. BACKUP SERVERS — tunetune-sources.json → backupServers, only after every free source failed
     2. YOUR SERVERS — only when “My server” is switched on, and only after the backup servers failed:
                your own server saved in the app first, then the musicServer in tunetune-config.json
     3. YOUTUBE PLAYER — the last resort for songs nothing else has
   tunetune-config.json (next to index.html, optional — see tunetune-config.example.json):
   {
     "musicServer":  "https://your-worker.workers.dev",              // used only when “My server” is on
     "relays":       ["https://some-cors-relay/?url={url}"],          // extra FREE relays ({url} = target)
     "saavnServers": ["https://some-jiosaavn-api.vercel.app/api"],    // extra FREE JioSaavn servers
     "piped":        ["https://pipedapi.example.com"],                // extra FREE YouTube mirrors (Piped)
     "invidious":    ["https://invidious.example.com"]                // extra FREE YouTube mirrors (Invidious)
   }
   ============================================================================ */
/* JioSaavn's own API (the one jiosaavn.com uses). Browsers can't call it directly, so requests go through
   free relay services; the app races them, keeps the one that answers first and cancels the rest. */
const JS_RELAYS = [
  { id: 'direct', wrap: u => u },   // the Android and desktop apps call JioSaavn themselves — no relay needed
  { id: 'cors.eu.org', wrap: u => `https://cors.eu.org/${u}` },
  { id: 'allorigins', wrap: u => `https://api.allorigins.win/raw?url=${enc(u)}` },
  { id: 'cors.lol', wrap: u => `https://api.cors.lol/?url=${enc(u)}` },
  { id: 'x2u', wrap: u => `https://cors.x2u.in/${u}` },
  { id: 'allorigins-get', wrap: u => `https://api.allorigins.win/get?url=${enc(u)}`, unwrap: j => parseLoose(j && j.contents) },
  { id: 'corsproxy.org', wrap: u => `https://corsproxy.org/?${enc(u)}` },
  { id: 'whateverorigin', wrap: u => `https://whateverorigin.org/get?url=${enc(u)}`, unwrap: j => parseLoose(j && j.contents) },
  { id: 'everyorigin', wrap: u => `https://everyorigin.jwvbremen.nl/get?url=${enc(u)}`, unwrap: j => parseLoose(j && (j.contents || j.html)) },
  { id: 'afeld', wrap: u => `https://jsonp.afeld.me/?url=${enc(u)}` },
  { id: 'zimjs', wrap: u => `https://cors.zimjs.com/${u}` },
  { id: 'sirjosh', wrap: u => `https://cors-get-proxy.sirjosh.workers.dev/?url=${enc(u)}` },
];
function parseLoose(txt) {
  txt = String(txt || '').trim(); const i = txt.search(/[[{]/); if (i < 0) return null;
  try { return JSON.parse(txt.slice(i)); } catch (e) { return null; }
}
// “…?url={url}” gets the link encoded; path style “…/{url}” or “…?{url}” gets it as is
const tplWrap = tpl => u => (tpl.includes('{url}') ? tpl.replace('{url}', /=\{url\}/.test(tpl) ? enc(u) : u) : tpl + enc(u));
function normServer(v) { v = String(v || '').trim(); if (!v) return ''; if (!/^https?:\/\//.test(v)) v = 'https://' + v; return v.includes('{url}') ? v : v.replace(/[?#].*$/, '').replace(/\/+$/, '') + '/?url={url}'; }
/* tunetune-config.json: extra free sources are always used; its musicServer only when “My server” is on */
const CFG = { p: null, found: false, server: '', servers: [], relays: [], saavn: [] };
/* tunetune-sources.json — BACKUP FREE SOURCES, always used (no switch): tried after the built-in free sources
   and before your own servers and the YouTube player. Add or remove entries any time; dead ones are skipped. */
const BK = { p: null, found: false, relays: [], saavn: [], piped: [], inv: [], servers: [] };
const TEST_URL = 'https://www.jiosaavn.com/api.php?x=1';   // used to spot list entries that repeat a built-in relay
// entries: a link or { "name": "…", "url": "…", "dailyCap": 3000 } — examples still containing XXXX are ignored
const srcEntries = x => (Array.isArray(x) ? x : x ? [x] : []).map(v => typeof v === 'object' && v ? { name: String(v.name || '').trim(), url: String(v.url || v.link || '').trim(), cap: Math.max(0, +v.dailyCap || 0), type: String(v.type || v.kind || '').toLowerCase() } : { name: '', url: String(v || '').trim(), cap: 0, type: '' }).filter(v => /^https?:\/\//.test(v.url) && !/XXXX|REPLACE/i.test(v.url));
/* uses per route per day on this device — a route with a dailyCap is skipped once it reaches it, until tomorrow */
const Use = {
  m: null,
  day() { return new Date().toISOString().slice(0, 10); },
  load() { if (!this.m) { try { this.m = JSON.parse(localStorage.getItem('tunetune.use') || 'null'); } catch (e) { } } if (!this.m || this.m.d !== this.day()) this.m = { d: this.day(), n: {} }; return this.m; },
  n(id) { return this.load().n[id] || 0; },
  add(id) { const m = this.load(); m.n[id] = (m.n[id] || 0) + 1; clearTimeout(this.t); this.t = setTimeout(() => { try { localStorage.setItem('tunetune.use', JSON.stringify(this.m)); } catch (e) { } }, 1500); },
  full(id, cap) { return cap > 0 && this.n(id) >= cap; },
};
function loadBackupSources(force) {
  if (BK.p && !force) return BK.p;
  BK.p = (async () => {
    try {
      const r = await fetchT('tunetune-sources.json?v=' + Math.floor(Date.now() / 3600e3), { cache: 'no-store' }, 4000); if (!r.ok) return;
      const j = await r.json(); if (!j || typeof j !== 'object') return; BK.found = true;
      BK.relays = srcEntries(j.relays).map(e => ({ id: 'backup ' + (e.name || hostOf(e.url)), name: e.name, host: hostOf(e.url), wrap: tplWrap(e.url) })).filter(x => !JS_RELAYS.some(b => b.wrap(TEST_URL) === x.wrap(TEST_URL))).filter((x, i, a) => a.findIndex(y => y.id === x.id) === i);
      BK.saavn = srcEntries(j.saavnServers).map(e => { const b = e.url.replace(/\/+$/, ''); return { base: b, name: e.name, shape: /\/api$/.test(b) ? 'A' : '?' }; });
      BK.piped = srcEntries(j.piped).map(e => e.url.replace(/\/+$/, ''));
      BK.inv = srcEntries(j.invidious).map(e => e.url.replace(/\/+$/, ''));
      // your own backup servers: used one by one, only after every free source failed
      // relay: a Relay Relay server (RELAYS_ON) — everything else is a Cloudflare Worker / Apps Script of yours (WORKERS_ON)
      BK.servers = srcEntries(j.backupServers).map((e, i) => ({ id: 'mine:' + i, name: e.name || ('Backup ' + (i + 1)), host: hostOf(e.url), cap: e.cap, url: normServer(e.url),
        relay: e.type ? e.type === 'relay' : /relay-relay|\/proxy\?url=\{url\}/i.test(e.url) || /^relay relay/i.test(e.name) }))
        .filter((x, i, a) => x.url && a.findIndex(y => y.url === x.url) === i);
    } catch (e) { }
  })();
  return BK.p;
}
const mineOn = s => (s.relay ? RELAYS_ON : WORKERS_ON);   // owner switches: your Relay Relay servers / your Workers
const SITE = { get server() { return Src.cfgServer(); } };
function loadSiteConfig(force) {
  if (CFG.p && !force) return CFG.p;
  CFG.p = (async () => {
    try {
      const r = await fetchT('tunetune-config.json?v=' + Math.floor(Date.now() / 3600e3), { cache: 'no-store' }, 4000); if (!r.ok) return;
      const j = await r.json(); if (!j || typeof j !== 'object') return; CFG.found = true;
      const arr = x => (Array.isArray(x) ? x : x ? [x] : []).map(v => String(v || '').trim()).filter(v => /^https?:\/\//.test(v));
      CFG.relays = arr(j.relays).map((tpl, i) => ({ id: 'free relay ' + hostOf(tpl), cfg: true, wrap: tplWrap(tpl) })).filter((x, i, a) => a.findIndex(y => y.id === x.id) === i);
      CFG.saavn = arr(j.saavnServers).map(b => { b = b.replace(/\/+$/, ''); return { base: b, shape: /\/api$/.test(b) ? 'A' : '?' }; });
      const p = arr(j.piped).map(b => b.replace(/\/+$/, '')), v = arr(j.invidious).map(b => b.replace(/\/+$/, ''));
      CFG.piped = p; CFG.inv = v;   // used after the built-in mirrors and the sources file
      CFG.servers = srcEntries([].concat(j.musicServer || j.server || [], j.musicServers || [])).map((e, i) => ({ id: 'config:' + i, name: e.name || (i ? 'musicServer ' + (i + 1) : 'musicServer'), host: hostOf(e.url), cap: e.cap, url: normServer(e.url) }))
        .filter((x, i, a) => x.url && a.findIndex(y => y.url === x.url) === i);
      CFG.server = CFG.servers[0] ? CFG.servers[0].url : '';
    } catch (e) { }
  })();
  return CFG.p;
}
const WORKER_CODE = "// Tune Tune music server \u2014 paste into a free Cloudflare Worker and press Deploy\nconst ALLOW = /(^|\\.)(jiosaavn\\.com|saavncdn\\.com|saavn\\.com|shnwaz\\.dev|sumit\\.co|saavn\\.dev|saavn\\.me)$/;\nconst CORS = {\n  'Access-Control-Allow-Origin': '*',\n  'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',\n  'Access-Control-Allow-Headers': '*',\n  'Access-Control-Expose-Headers': 'Content-Length, Content-Range, Accept-Ranges, Content-Type',\n};\nexport default {\n  async fetch(req) {\n    if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });\n    const target = new URL(req.url).searchParams.get('url');\n    if (!target) return new Response('Tune Tune relay is running', { headers: CORS });\n    let t;\n    try { t = new URL(target); } catch (e) { return new Response('Bad link', { status: 400, headers: CORS }); }\n    if (!ALLOW.test(t.hostname)) return new Response('Not allowed', { status: 403, headers: CORS });\n    const h = {\n      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',\n      'Accept': '*/*', 'Accept-Language': 'en-IN,en;q=0.9', 'Referer': 'https://www.jiosaavn.com/',\n    };\n    const range = req.headers.get('Range');\n    if (range) h['Range'] = range;\n    if (t.hostname.endsWith('jiosaavn.com')) h['Cookie'] = 'gdpr_acceptance=true; DL=english';\n    const media = t.hostname.endsWith('saavncdn.com');\n    const r = await fetch(t.toString(), { method: req.method, headers: h, cf: { cacheTtl: media ? 86400 : 300, cacheEverything: true } });\n    const out = new Headers(r.headers);\n    for (const k in CORS) out.set(k, CORS[k]);\n    out.delete('set-cookie');\n    return new Response(r.body, { status: r.status, headers: out });\n  },\n};\n";
/* Route health that survives restarts. A route that fails waits 10 min, then 20, 40 … up to 6 h before
   it is tried again in normal use; Health.recheck() quietly re-tests expired ones in the background. */
const Health = {
  m: null,
  load() { if (!this.m) { try { this.m = JSON.parse(localStorage.getItem('tunetune.health') || '{}') || {}; } catch (e) { this.m = {}; } } return this.m; },
  save() { clearTimeout(this.t); this.t = setTimeout(() => { try { localStorage.setItem('tunetune.health', JSON.stringify(this.m)); } catch (e) { } }, 1500); },
  wait(n) { return Math.min(90 * 60e3, 5 * 60e3 * Math.pow(2, Math.max(0, n - 1))); },   // 5 min, 10, 20, 40, 80 … at most 90 min
  bad(id) { const h = this.load()[id]; if (!h) return false; if (h.cool && Date.now() < h.cool) return true; return !!(h.n && Date.now() - h.at < this.wait(h.n)); },
  // “busy” (rate-limited, timed out, temporary server error) only pauses a route for 90 s — it is not dead
  fail(id, busy) {
    const m = this.load(), h = m[id] || { n: 0 };
    if (busy) { h.cool = Date.now() + 90e3; m[id] = h; this.save(); return; }
    h.strike = (h.strike || 0) + 1;
    if (h.strike < 2 && !h.n) { h.cool = Date.now() + 30e3; m[id] = h; this.save(); return; }   // first failure: try again in 30 s
    h.n = Math.min((h.n || 0) + 1, 12); h.at = Date.now(); delete h.cool; m[id] = h; this.save();
  },
  // while the app is in use and free routes are down, re-test them at most every 3 minutes (no background timers)
  nudge() { if (Date.now() - (this.lastNudge || 0) < 3 * 60e3) return; this.lastNudge = Date.now(); this.recheck(true).catch(() => { }); },
  isBusy(e) { const s = e && e.status; return s === 429 || s >= 500 || (e && (e.name === 'AbortError' || /abort|timeout|timed out/i.test(String(e.message || '')))); },
  ok(id) { const m = this.load(); if (m[id] && !m[id].n && Date.now() - (m[id].ok || 0) < 60e3) return; m[id] = { n: 0, at: Date.now(), ok: Date.now() }; this.save(); },
  state(id) { const h = this.load()[id]; return !h ? '' : (h.n || h.cool) ? (this.bad(id) ? 'down' : 'retry') : 'ok'; },
  clear() { this.m = {}; try { localStorage.removeItem('tunetune.health'); } catch (e) { } },
  // re-test routes that are down (a few at a time) — only while the app is open and in use
  async recheck(all) {
    if (this.busy || !navigator.onLine || document.hidden) return; this.busy = true;
    const want = id => { const s = this.state(id); return all ? s === 'down' || s === 'retry' : s === 'retry'; };
    try {
      const url = 'https://www.jiosaavn.com/api.php?' + new URLSearchParams({ __call: 'autocomplete.get', query: 'hits', _format: 'json', _marker: '0', api_version: '4', ctx: 'web6dot0' });
      const rel = [...JSA.relays('free'), ...JSA.relays('backup')].filter(p => (p.id !== 'direct' || NATIVE) && want('r:' + p.id)).slice(0, all ? 60 : 4);
      for (let i = 0; i < rel.length; i += 6) await Promise.all(rel.slice(i, i + 6).map(p => JSA.attempt(p, url).then(() => JSA.markOk(p), e => JSA.markBad(p, e))));
      const sv = [...SvC.list('free'), ...SvC.list('backup')].filter(b => want('s:' + b.base)).slice(0, all ? 20 : 3);
      await Promise.all(sv.map(b => getJSON(b.base + (b.shape === 'B' ? '/search/songs?query=hits&page=1&limit=1' : '/search/songs?query=hits&limit=1'), 6000).then(j => { if (j && j.data != null) this.ok('s:' + b.base); else this.fail('s:' + b.base); }, e => this.fail('s:' + b.base, this.isBusy(e)))));
    } finally { this.busy = false; }
  },
};
const JSA = {
  via: '', viaB: '', deadB: 0, fails: new Map(), deadUntil: 0, okAt: {},
  init() {
    try {
      const v = localStorage.getItem('tunetune.jsvia') || ''; this.via = this.relays('free').some(p => p.id === v) ? v : '';
      this.okAt = JSON.parse(localStorage.getItem('tunetune.jsok') || '{}') || {};
      localStorage.removeItem('tunetune.jsdead'); // every start re-checks the free relays
    } catch (e) { }
  },
  bad(p) {
    if (Use.full('r:' + p.id, p.cap) || Date.now() < (this.limitUntil[p.id] || 0)) return true;   // reached its cap or its own daily limit
    return p.srv ? Date.now() - (this.fails.get(p.id) || 0) < 60e3 : Health.bad('r:' + p.id);
  },
  limitUntil: {},
  markBad(p, e) {
    if (e && e.limit) { this.limitUntil[p.id] = Date.now() + 6 * 3600e3; return; }   // the relay said it reached its daily limit
    if (p.srv) this.fails.set(p.id, Date.now()); else Health.fail('r:' + p.id, Health.isBusy(e));
  },
  markOk(p) { if (p.srv) this.fails.delete(p.id); else Health.ok('r:' + p.id); },
  dead() { },   // each route's own health decides — no blanket pause (a relay back from a rate limit is used at once)
  async attempt(p, url, signal) {
    const gate = this.gates[p.id] || (this.gates[p.id] = limiter(2));
    return gate(() => this.attempt1(p, url, signal));
  },
  gates: {},
  async attempt1(p, url, signal) {
    const r = await fetchT(p.wrap(url), { signal }, p.id === 'direct' ? 5000 : p.srv ? 12000 : 8000);
    if (!r.ok) {
      let limit = false; if (r.status === 429) { try { limit = /"ttRelayError"\s*:\s*"limit"/.test(await r.text()); } catch (e) { } }
      throw Object.assign(new Error('HTTP ' + r.status), { status: r.status, limit });
    }
    let j = p.unwrap ? p.unwrap(await r.json()) : parseLoose(await r.text());
    if (j && j.ttRelayError) throw Object.assign(new Error('relay ' + j.ttRelayError), { status: 429, limit: j.ttRelayError === 'limit' });
    // relays that wrap the answer (“{contents: …}” or “{body: …}”) are unwrapped automatically
    if (j && !p.unwrap && typeof j === 'object' && !Array.isArray(j)) { const w = typeof j.contents === 'string' ? j.contents : typeof j.body === 'string' ? j.body : null; if (w != null) j = parseLoose(w); }
    if (!j || typeof j !== 'object') throw new Error('not JSON');
    // a relay that says OK but sends its own error text (“{error: '…'}”) failed — JioSaavn's own answers never look like this
    if (!Array.isArray(j) && typeof (j.error || j.Error) === 'string' && !j.results && !j.songs && !j.list && !j.data) throw Object.assign(new Error('relay error'), { status: 502 });
    return j;
  },
  relays(tier = 'free') {
    // free tiers are ALWAYS on — the owner switches only cover your own backup servers
    if (!WORKERS_ON && (tier === 'cfg' || tier === 'own')) return [];
    if (tier === 'free') return NATIVE ? JS_RELAYS : JS_RELAYS.filter(p => p.id !== 'direct');   // browsers always block direct calls
    if (tier === 'backup') return [...BK.relays, ...CFG.relays.filter(c => !BK.relays.some(b => b.host === hostOf(c.wrap('https://x.y/'))))];
    if (tier === 'mine') return BK.servers.filter(mineOn).map(s => ({ id: s.id, name: s.name, host: s.host, cap: s.cap, srv: true, wrap: tplWrap(s.url) }));
    if (tier === 'cfg') return Src.cfgServers().map(s => ({ id: s.id, name: s.name, host: s.host, cap: s.cap, srv: true, wrap: tplWrap(s.url) }));
    const s = tier === 'own' ? Src.ownServer() : '';
    return s ? [{ id: 'own', srv: true, wrap: tplWrap(s) }] : [];
  },
  order(tier = 'free') {
    const L = this.relays(tier), ok = p => !this.bad(p), via = tier === 'backup' ? this.viaB : this.via;
    const o = L.filter(ok).sort((a, b) => (this.okAt[b.id] || 0) - (this.okAt[a.id] || 0)).concat(L.filter(p => !ok(p)));
    const i = o.findIndex(p => p.id === via); if (i > 0) o.unshift(o.splice(i, 1)[0]);
    return o;
  },
  down() { return this.relays('free').every(p => this.bad(p)); },
  reset() { this.fails.clear(); this.deadUntil = 0; this.deadB = 0; },
  setVia(id) { if (this.via !== id) { this.via = id; try { localStorage.setItem('tunetune.jsvia', id); } catch (e) { } } },
  keepOk() { clearTimeout(this.okT); this.okT = setTimeout(() => { try { localStorage.setItem('tunetune.jsok', JSON.stringify(this.okAt)); } catch (e) { } }, 2000); },
  async call(params, tier = 'free', again) {
    const all = this.relays(tier);
    if (!all.length) throw Object.assign(new Error('not set up'), { skip: true });
    const url = 'https://www.jiosaavn.com/api.php?' + new URLSearchParams({ ...params, _format: 'json', _marker: '0', api_version: '4', ctx: 'web6dot0' });
    const done = (p, j) => {
      this.markOk(p); Src.count(tier); Use.add('r:' + p.id); if (tier === 'free') { this.setVia(p.id); this.okAt[p.id] = Date.now(); this.keepOk(); } else if (tier === 'backup') this.viaB = p.id;
      Src.note(tier, p.id); try { Object.defineProperty(j, '__r', { value: { tier, relay: p.id }, enumerable: false }); } catch (e) { } return j;
    };
    if (tier === 'cfg' || tier === 'own' || tier === 'mine') {   // your servers: one after another, in the order listed
      let err = new Error('server not answering');
      for (const p of all) {
        if (this.bad(p)) continue;
        try { return done(p, await lim(() => this.attempt(p, url))); }
        catch (e) { err = e; this.markBad(p, e); }
      }
      Src.fail(tier); throw err;
    }
    const isB = tier === 'backup';
    if (this.relays(tier).every(p => this.bad(p))) throw new Error('JioSaavn relays are busy');
    const fresh = this.order(tier).filter(p => !this.bad(p));
    if (!fresh.length) throw new Error('JioSaavn relays are busy');
    const known = fresh[0].id === (isB ? this.viaB : this.via) ? fresh.shift() : null;
    if (known) { try { return done(known, await lim(() => this.attempt(known, url))); } catch (e) { this.markBad(known, e); } }
    // another request is already searching for a working relay: wait for it instead of starting a second search
    if (isB) return this.raceRelays(fresh, url, done, all, true);
    if (this.racing && !again) { await this.racing.catch(() => { }); return this.call(params, tier, true); }
    let endRace; this.racing = new Promise(r => { endRace = r; }); this.racing.catch(() => { });
    try { return await this.raceRelays(fresh, url, done, all); } finally { this.racing = null; endRace(); }
  },
  async raceRelays(fresh, url, done) {
    // every relay that isn't known to be down is asked at once; the first good answer wins and the rest are cancelled
    try {
      const { j, p } = await race(fresh, (p, signal) => this.attempt(p, url, signal).then(j => ({ j, p }), e => { if (!signal.aborted) this.markBad(p, e); throw e; }));
      return done(p, j);
    } catch (e) { throw new Error('JioSaavn relays are busy'); }
  },
  async text(url, test) {
    const L = [...this.order('free'), ...this.order('backup')].filter(p => p.id !== 'direct' && !this.bad(p)).slice(0, 10);
    const get = async (p, signal) => {
      const r = await fetchT(p.wrap(url), { signal }, 10000); if (!r.ok) throw new Error('HTTP ' + r.status);
      const txt = p.unwrap ? String(((await r.json()) || {}).contents || '') : await r.text();
      if (!test(txt)) throw new Error('unexpected reply'); return txt;
    };
    if (!L.length) throw new Error('no relay');
    return race(L, get);
  },
  async diagnose() {
    const url = 'https://www.jiosaavn.com/api.php?' + new URLSearchParams({ __call: 'autocomplete.get', query: 'ilaiyaraaja', _format: 'json', _marker: '0', api_version: '4', ctx: 'web6dot0' });
    const list = [...this.relays('free').filter(p => p.id !== 'direct' || NATIVE).map(p => [p, '']), ...this.relays('backup').map(p => [p, ' (list)'])];
    const twice = p => this.attempt(p, url).catch(() => new Promise(r => setTimeout(r, 2000)).then(() => this.attempt(p, url)));   // one retry: a busy relay gets a second chance
    return Promise.all(list.map(([p, tag]) => twice(p).then(() => { this.markOk(p); return `✓ ${p.name || p.id}${tag}`; }, e => { this.markBad(p, e); return `✗ ${p.name || p.id}${tag} — ${String(e.message || e).slice(0, 22)}`; })));
  },
  img(u, size) { return https(String(u || '').replace(/\d{2,3}x\d{2,3}/, size)); },
  track(x) {
    if (!x || !x.id) return null; const mi = x.more_info || {};
    const encd = mi.encrypted_media_url || x.encrypted_media_url; if (!encd) return null;
    const am = mi.artistMap || x.artistMap || {}; const prim = (am.primary_artists || []).filter(a => a && a.name);
    const artist = prim.length ? prim.map(a => a.name).join(', ') : (x.primary_artists || mi.music || x.singers || String(x.subtitle || '').split(' - ')[0]);
    return clean({ id: 'sv:' + x.id, source: 'saavn', sid: String(x.id), title: decodeEnt(x.title || x.song), artist: decodeEnt(artist) || 'Unknown artist',
      album: decodeEnt(mi.album || x.album || ''), albumId: String(mi.album_id || x.albumid || ''), uid: String((prim[0] && prim[0].id) || String(x.primary_artists_id || '').split(',')[0] || ''), arts: artsOf(prim.map(a => [a.name, a.id])),
      art: this.img(x.image, '150x150'), artLarge: this.img(x.image, '500x500'), duration: +(mi.duration || x.duration) || 0, year: String(x.year || ''),
      explicit: String(x.explicit_content) === '1', enc: encd, hq: String(mi['320kbps'] || x['320kbps']) === 'true',
      lang: x.language ? String(x.language).replace(/^./, c => c.toUpperCase()) : '', label: decodeEnt(mi.label || x.label || ''), copy: decodeEnt(mi.copyright_text || x.copyright_text || '') });
  },
  coll(x, kind) {
    if (!x || !x.id) return null; const mi = x.more_info || {};
    const sub = kind === 'artist' ? 'Artist' : decodeEnt(x.subtitle || x.description || mi.music || mi.artist_name || (kind === 'album' ? 'Album' : 'Playlist'));
    return { kind, id: String(x.id), title: decodeEnt(x.title || x.name), sub, art: this.img(x.image, '500x500'), source: 'saavn' };
  },
  tracks(arr, r) { return tagRoute((Array.isArray(arr) ? arr : []).map(x => this.track(x)).filter(Boolean), r); },
  async songs(q, tier) { const j = await this.call({ __call: 'search.getResults', q, n: 40, p: 1 }, tier); const r = this.tracks(j.results, j.__r); if (!r.length) throw softErr('no results'); return r; },
  async colls(q, kind, tier) {
    const call = { album: 'search.getAlbumResults', artist: 'search.getArtistResults', playlist: 'search.getPlaylistResults' }[kind];
    const j = await this.call({ __call: call, q, n: 30, p: 1 }, tier); const r = (j.results || []).map(x => this.coll(x, kind)).filter(Boolean); if (!r.length) throw softErr('no results'); return r;
  },
  async song(id, tier) { const j = await this.call({ __call: 'song.getDetails', pids: id }, tier); const arr = j.songs || Object.values(j).filter(v => v && typeof v === 'object' && v.id); return this.tracks(arr.slice(0, 1), j.__r)[0] || null; },
  async related(t, tier) { const j = await this.call({ __call: 'reco.getreco', pid: t.sid }, tier); const r = this.tracks(Array.isArray(j) ? j : (j.songs || j.results || j.list), j.__r); if (!r.length) throw softErr('no suggestions'); return r.filter(x => x.id !== t.id); },
  async collection(c, tier) {
    if (c.kind === 'album' || c.kind === 'playlist') {
      const j = await this.call(c.kind === 'album' ? { __call: 'content.getAlbumDetails', albumid: c.id } : { __call: 'playlist.getDetails', listid: c.id, n: 150, p: 1 }, tier);
      const tracks = this.tracks(j.list || j.songs, j.__r); if (!tracks.length) throw softErr('empty');
      return { title: decodeEnt(j.title || j.name) || c.title, art: this.img(j.image, '500x500') || c.art, sub: decodeEnt([j.subtitle || j.header_desc || c.sub, j.year].filter(Boolean).join(' · ')), tracks };
    }
    const j = await this.call({ __call: 'artist.getArtistPageDetails', artistId: c.id, n_song: 50, n_album: 20, page: 0, category: '', sort_order: '' }, tier);
    const tracks = this.tracks(j.topSongs, j.__r); const albums = (j.topAlbums || []).map(x => this.coll(x, 'album')).filter(Boolean); const singles = (j.singles || []).map(x => this.coll(x, 'album')).filter(Boolean);
    if (!tracks.length && !albums.length) throw softErr('empty');
    return { title: decodeEnt(j.name) || c.title, art: this.img(j.image, '500x500') || c.art, sub: +j.follower_count ? compact(j.follower_count) + ' followers' : 'Artist', tracks,
      shelves: [albums.length && { title: 'Albums', items: albums }, singles.length && { title: 'Singles', items: singles }].filter(Boolean) };
  },
  async suggest(q, tier) {
    const j = await this.call({ __call: 'autocomplete.get', query: q }, tier); const out = [];
    for (const k of ['topquery', 'songs', 'artists', 'albums', 'playlists']) for (const x of ((j[k] && j[k].data) || [])) out.push(decodeEnt(x.title || x.name));
    return uniq(out).slice(0, 8);
  },
};

/* ================= source policy: free first, your servers only when switched on, YouTube last ================= */
const Src = {
  last: { tier: '', relay: '' }, state: { cfg: '', own: '' }, busy: false,
  on() { return WORKERS_ON && !!S.settings.ownSrc; },
  cfgServer() { return (this.cfgServers()[0] || {}).url || ''; },
  cfgServers() { return !this.on() ? [] : CFG.servers.length ? CFG.servers : BUILT_IN_SERVER ? [{ id: 'config:0', name: 'musicServer', host: hostOf(BUILT_IN_SERVER), url: normServer(BUILT_IN_SERVER) }] : []; },
  backup() { return this.has('backup') ? ['backup'] : []; },
  ownServer() { return this.on() ? (S.settings.proxy || '') : ''; },
  has(tier) { return tier === 'free' || (tier === 'mine' ? BK.servers.some(mineOn) : tier === 'backup' ? !!(JSA.relays('backup').length || SvC.list('backup').length) : tier === 'cfg' ? !!this.cfgServer() : tier === 'own' ? !!(this.ownServer() || (this.on() && S.settings.saavn)) : false); },
  tiers() { return ['free', 'backup', 'mine', ...this.servers()]; },
  servers() { return this.on() ? ['own', 'cfg'] : []; },
  // true when every free and backup route is known to be down right now (so your servers are asked at once)
  freeDown() {
    return JSA.relays('free').every(p => JSA.bad(p)) && JSA.relays('backup').every(p => JSA.bad(p)) && SvC.down('free') && (!SvC.list('backup').length || SvC.down('backup'));
  },
  // how often your servers were used today (Cloudflare's free plan has a daily limit)
  uses: null,
  count(tier) {
    if (tier !== 'cfg' && tier !== 'own') return;
    const d = new Date().toDateString(); let u = this.uses;
    if (!u) { try { u = JSON.parse(localStorage.getItem('tunetune.srvuse') || 'null'); } catch (e) { } }
    if (!u || u.d !== d) u = { d, cfg: 0, own: 0 };
    u[tier]++; this.uses = u;
    clearTimeout(this.uT); this.uT = setTimeout(() => { try { localStorage.setItem('tunetune.srvuse', JSON.stringify(u)); } catch (e) { } }, 2000);
  },
  usedToday(tier) {
    let u = this.uses; if (!u) { try { u = JSON.parse(localStorage.getItem('tunetune.srvuse') || 'null'); } catch (e) { } }
    return u && u.d === new Date().toDateString() ? (u[tier] || 0) : 0;
  },
  note(tier, relay) { this.last = { tier, relay, at: Date.now() }; if (tier !== 'free') this.state[tier] = 'ok'; },
  fail(tier) { if (tier !== 'free') this.state[tier] = 'down'; },
  // plain-language name of a route, e.g. “Free relay · corsproxy.io”
  describe(r) {
    if (!r || !r.tier) return '';
    if (r.tier === 'saved') return 'Link saved with the song — no server asked now';
    if (r.tier === 'yt') return 'YouTube player';
    if (r.tier === 'mine') { const s = BK.servers.find(x => x.id === r.relay); return s ? `Backup server · ${named(s.name, s.host)}` : 'Backup server'; }
    if (r.tier === 'cfg') { const s = CFG.servers.find(x => x.id === r.relay) || CFG.servers[0]; return s ? `Your server · ${named(s.name, s.host)}` : 'Your tunetune-config server'; }
    if (r.tier === 'backup') { if (/^https?:/.test(r.relay)) return `Free JioSaavn server (list) · ${hostOf(r.relay)}`; const b = BK.relays.find(x => x.id === r.relay); return `Free relay (list) · ${b ? (b.name ? named(b.name, b.host) : SHOW_SERVER_URLS ? b.host : 'relay') : String(r.relay).replace(/^backup |^free relay /, '')}`; }
    if (r.tier === 'own') return r.relay === 'own' ? 'Your own music server' : SHOW_SERVER_URLS ? `Your JioSaavn server · ${hostOf(r.relay)}` : 'Your JioSaavn server';
    if (r.relay === 'direct') return 'JioSaavn direct';
    if (r.relay === 'cdn') return 'Link saved with the song';
    if (/^https?:/.test(r.relay)) return `Free JioSaavn server · ${hostOf(r.relay)}`;
    return `Free relay · ${String(r.relay).replace(/^free relay /, '')}`;
  },
  kind(r) { return !r || !r.tier ? '' : r.tier === 'free' || r.tier === 'backup' || r.tier === 'saved' ? 'free' : 'server'; },
  async set(on, quiet) {
    S.settings.ownSrc = !!on; save(); buzz();
    JSA.relays('cfg').forEach(p => JSA.fails.delete(p.id)); JSA.fails.delete('own'); this.state = { cfg: '', own: '' };
    UI.ownPill(); refreshSrcViews();
    if (!on) { if (!quiet) toast('My server off — free sources, then YouTube'); return; }
    await loadSiteConfig();
    if (!this.has('cfg') && !this.has('own')) { toast('On — add your server to use it', { label: 'Set up', ms: 6000, fn: openServerGuide }); return; }
    toast('Checking your servers…');
    const ok = await this.check(); UI.ownPill(); refreshSrcViews();
    const yt = Player.cur && Player.via === 'embed';
    if (ok) toast(yt ? `${this.describe(this.okRoute)} works — switching to clean audio` : `Ready — ${this.describe(this.okRoute)} is the backup before YouTube`);
    else toast('Your servers aren’t answering — YouTube stays the backup', { label: 'Check', ms: 6000, fn: () => go('advanced') });
    if (ok && yt) Player.cleanRetry();
  },
  // your own server first, then the tunetune-config servers — returns the first tier that answers
  async check() {
    this.busy = true; let ok = '';
    for (const tier of ['own', 'cfg']) {
      if (!this.has(tier)) continue;
      try {
        if (tier === 'own' && !this.ownServer()) { await SvC.songs('hits', 'own'); this.okRoute = { tier, relay: S.settings.saavn }; }
        else { JSA.relays(tier).forEach(p => JSA.fails.delete(p.id)); const j = await JSA.call({ __call: 'autocomplete.get', query: 'hits' }, tier); this.okRoute = j.__r || { tier, relay: tier }; }
        this.state[tier] = 'ok'; ok = ok || tier; break;
      } catch (e) { this.state[tier] = 'down'; }
    }
    this.busy = false; return ok;
  },
  // every start: find a working free relay (usually one quick request); your servers are only checked if free ones fail
  async warm() {
    if (!navigator.onLine) return;
    try { await JSA.call({ __call: 'autocomplete.get', query: 'hits' }, 'free'); return; } catch (e) { }
    try { await SvC.songs('hits', 'free'); return; } catch (e) { }
    await loadBackupSources();
    if (this.has('backup')) { try { await Saavn.songs('hits', ['backup']); return; } catch (e) { } }
    if (this.on()) { await loadSiteConfig(); await this.check(); UI.ownPill(); }
  },
};
function refreshSrcViews() { const e = cv(); if (e && (e.v === 'advanced' || e.v === 'settings')) softRender(); const aq = document.getElementById('aqbox'); if (aq) { aq.dataset.k = ''; UI.state(); } }

/* One "Saavn" source for the rest of the app: every free route first, then your servers (if switched on) */
function bestMatch(t, list) {
  const title = tidyTitle(t.title).replace(/\s*[([].*?[)\]]/g, '').trim(); const art = tidyArtist(String(t.artist || '').split(/,|&/)[0]).trim();
  let best = null, bs = 0;
  for (const x of list || []) {
    const ts = matchScore(title, String(x.title).replace(/\s*[([].*?[)\]]/g, '')); const as = art ? matchScore(art, x.artist) : 60;
    const sc = ts + as * 0.6; if (ts >= 75 && (as >= 45 || ts === 100) && sc > bs) { bs = sc; best = x; }
  }
  return best;
}
const HEDGE_MS = 4500;   // head start the free routes get before your servers are asked too
const Saavn = {
  get best() { return Src.describe(Src.last); },
  set best(v) { },
  fails: { clear() { JSA.reset(); SvC.fails.clear(); } },
  down() { return JSA.down() && SvC.down('free') && !Src.on(); },
  // runs fn(tier) for each allowed tier in order; a soft “no results” answer stops early (your servers have the same catalog)
  async seq(fn, list) {
    let err = null;
    for (const tier of list) {
      if (tier === 'backup' || tier === 'mine') await loadBackupSources().catch(() => { });   // the list may still be loading right after start
      if (tier === 'cfg') await loadSiteConfig().catch(() => { });
      if (!Src.has(tier)) continue;
      try { const r = await fn(tier); if (r && (!Array.isArray(r) || r.length)) return r; }
      catch (e) { if (e.skip) continue; err = e; if (e.soft) break; }
    }
    throw err || Object.assign(new Error('JioSaavn unavailable'), { skip: true });
  },
  async run(fn, tiers) {
    const list = tiers || ['free', 'backup', 'mine', ...Src.servers()];
    const freeT = list.filter(t => t === 'free' || t === 'backup'), srvT = list.filter(t => t === 'mine' || t === 'own' || t === 'cfg');
    if (Src.freeDown()) Health.nudge();   // free routes are down: quietly re-test them (at most every 3 min, only while in use)
    // My server off: strictly one after another — backup servers only once every free source has failed (slow isn't failed)
    if (!freeT.length || !srvT.length || !Src.on()) return this.seq(fn, list);
    // free routes always go first; your servers are asked only if free ones are known to be down, fail, or are slow
    const freeP = this.seq(fn, freeT); freeP.catch(() => { });
    const head = Src.freeDown() ? 0 : HEDGE_MS;
    const early = await Promise.race([freeP.then(v => ({ v }), e => ({ e })), new Promise(r => setTimeout(() => r(null), head))]);
    if (early && 'v' in early) return early.v;
    if (early && early.e && early.e.soft) throw early.e;          // a free route answered: JioSaavn doesn't have it
    const srvP = this.seq(fn, srvT);
    if (early) return srvP;                                          // free routes already failed
    return Promise.any([freeP, srvP]).catch(e => { const errs = (e && e.errors) || []; throw errs.find(x => x && x.soft) || errs[0] || e; });
  },
  songs(q, tiers) { return this.run(tier => firstOkSoft([() => JSA.songs(q, tier), () => SvC.songs(q, tier)]), tiers); },
  colls(q, kind, tiers) { return this.run(tier => firstOkSoft([() => JSA.colls(q, kind, tier), () => SvC.colls(q, kind, tier)]), tiers); },
  song(id, tiers) { return this.run(tier => firstOkSoft([() => JSA.song(id, tier), () => SvC.song(id, tier)]), tiers); },
  related(t, tiers) { return this.run(tier => firstOkSoft([() => JSA.related(t, tier), () => SvC.related(t, tier)]), tiers); },
  collection(c, tiers) { return this.run(tier => firstOkSoft([() => JSA.collection(c, tier), () => SvC.collection(c, tier)]), tiers); },
  suggest(q, tiers) { return this.run(tier => JSA.suggest(q, tier), tiers); },
  // finds the same song on JioSaavn; throws a soft error when JioSaavn answered but doesn't have it
  async match(t, tiers) {
    const q = `${tidyTitle(t.title).replace(/\s*[([].*?[)\]]/g, '')} ${tidyArtist(String(t.artist || '').split(/,|&/)[0])}`;
    const m = bestMatch(t, await this.songs(q, tiers)); if (!m) throw softErr('not on JioSaavn'); return m;
  },
  async langTop(L) {
    const pls = await this.colls(`${L} top 50`, 'playlist').catch(() => []);
    for (const p of pls.slice(0, 2)) { try { const r = await this.collection(p); if (r.tracks.length) return r.tracks; } catch (e) { } }
    return this.songs(`${L} hits`);
  },
  urls(x) {
    if (!x) return {};
    if (x.su && Object.keys(x.su).length) return x.su;
    if (!x.enc) return {};
    let base = ''; try { base = https(DES(x.enc)); } catch (e) { return {}; }
    const su = {}; for (const q of [96, 160, 320]) { if (q === 320 && x.hq === false) continue; su[q] = base.replace(/_(12|48|96|160|320)(_p)?\.mp4/, `_${q}.mp4`); }
    x.su = su; return su;
  },
  pick(x) {
    const su = x && (x.enc || x.su) ? this.urls(x) : x;
    const q = S.settings.quality === 'auto' || !S.settings.quality ? (slowNet() ? 'saver' : 'high') : S.settings.quality;
    const ks = Object.keys(su || {}).map(Number).filter(Boolean).sort((a, b) => a - b); if (!ks.length) return null;
    const want = q === 'saver' ? 96 : q === 'normal' ? 160 : 320; const k = ks.filter(v => v <= want).pop() || ks[0];
    return { url: su[k], kbps: k };
  },
};

/* YouTube's own search page, read through a free relay — finds songs even when every mirror is down */
async function ytWebSearch(q) {
  const html = await JSA.text('https://www.youtube.com/results?hl=en&search_query=' + enc(q) + '&sp=EgIQAQ%3D%3D', t => t.includes('"videoRenderer"'));
  const out = [], seen = new Set(), re = /"videoRenderer":\{"videoId":"([\w-]{11})"/g; let m;
  while ((m = re.exec(html)) && out.length < 20) {
    const id = m[1]; if (seen.has(id)) continue; seen.add(id);
    let chunk = html.slice(m.index, m.index + 6000); const nx = chunk.indexOf('"videoRenderer"', 20); if (nx > 0) chunk = chunk.slice(0, nx);
    const title = (chunk.match(/"title":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/) || [])[1];
    const owner = (chunk.match(/"ownerText":\{"runs":\[\{"text":"((?:[^"\\]|\\.)*)"/) || [])[1];
    const len = (chunk.match(/"lengthText":\{.{0,400}?"simpleText":"([\d:]+)"/) || [])[1];
    if (!title) continue;
    const un = s => { try { return JSON.parse('"' + s + '"'); } catch (e) { return s; } };
    const dur = len ? len.split(':').reduce((a, x) => a * 60 + +x, 0) : 0;
    if (dur && (dur < 60 || dur > 1200)) continue;
    out.push(mkYt({ id, title: un(title), artist: un(owner || ''), duration: dur }));
  }
  if (!out.length) throw softErr('no results');
  return out.filter(Boolean);
}
const YT = {
  // YouTube-only search (no JioSaavn) — finds the YouTube copy of a JioSaavn or chart song
  ytSongs(q) {
    return cached('yy:' + q, 6e5, () => firstOk([
      async () => ((await IT.probe()) ? (await IT.search(q, 'songs')).filter(isTrack) : null),
      async () => ((await viaMirror('piped', `/search?q=${enc(q)}&filter=music_songs`)).items || []).map(pipedTrack).filter(Boolean),
      async () => ((await viaMirror('inv', `/api/v1/search?q=${enc(q)}&type=video`)) || []).map(invTrack).filter(Boolean),
      async () => (NATIVE ? null : ytWebSearch(q)),
    ]));
  },
  async ytMatch(t) {
    const r = await this.ytSongs(`${tidyTitle(t.title).replace(/\s*[([].*?[)\]]/g, '')} ${tidyArtist(String(t.artist || '').split(/,|&/)[0])}`);
    return bestMatch(t, r) || (r[0] && matchScore(tidyTitle(t.title), r[0].title) >= 50 ? r[0] : null);
  },
  songs(q) {
    return cached('ys:' + q, 6e5, () => firstOk([
      () => Saavn.songs(q),
      async () => ((await IT.probe()) ? (await IT.search(q, 'songs')).filter(isTrack) : null),
      async () => ((await viaMirror('piped', `/search?q=${enc(q)}&filter=music_songs`)).items || []).map(pipedTrack).filter(Boolean),
      async () => ((await viaMirror('inv', `/api/v1/search?q=${enc(q)}&type=video`)) || []).map(invTrack).filter(Boolean),
      async () => (NATIVE ? null : ytWebSearch(q)),
    ]));
  },
  playlists(q) {
    return cached('yp:' + q, 6e5, () => firstOk([
      () => Saavn.colls(q, 'playlist'),
      async () => ((await IT.probe()) ? (await IT.search(q, 'playlists')).filter(x => !isTrack(x)) : null),
      async () => ((await IT.probe()) ? (await IT.search(q, 'community')).filter(x => !isTrack(x)) : null),
      async () => ((await viaMirror('piped', `/search?q=${enc(q)}&filter=music_playlists`)).items || []).map(x => pipedColl(x)).filter(Boolean),
      async () => ((await viaMirror('inv', `/api/v1/search?q=${enc(q)}&type=playlist`)) || []).map(invColl).filter(Boolean),
    ]));
  },
  albums(q) {
    return cached('yl:' + q, 6e5, () => firstOk([
      () => Saavn.colls(q, 'album'),
      async () => ((await IT.probe()) ? (await IT.search(q, 'albums')).filter(x => !isTrack(x)) : null),
      async () => ((await viaMirror('piped', `/search?q=${enc(q)}&filter=music_albums`)).items || []).map(x => pipedColl(x, 'album')).filter(Boolean),
      async () => ((await viaMirror('inv', `/api/v1/search?q=${enc(q + ' album')}&type=playlist`)) || []).map(invColl).filter(Boolean),
    ]));
  },
  artists(q) {
    return cached('ya:' + q, 6e5, () => firstOk([
      () => Saavn.colls(q, 'artist'),
      async () => ((await IT.probe()) ? (await IT.search(q, 'artists')).filter(x => x.kind === 'artist') : null),
      async () => ((await viaMirror('piped', `/search?q=${enc(q)}&filter=music_artists`)).items || []).map(x => pipedColl(x)).filter(Boolean),
      async () => ((await viaMirror('inv', `/api/v1/search?q=${enc(q)}&type=channel`)) || []).map(invColl).filter(Boolean),
    ]));
  },
  related(t) {
    if (t.source === 'saavn') return cached('svr:' + t.sid, 6e5, () => Saavn.related(t));
    const id = t.sid;
    return cached('yr:' + id, 6e5, () => firstOk([
      async () => ((await IT.probe()) ? IT.next(id) : null),
      async () => ((await viaMirror('piped', `/streams/${id}`)).relatedStreams || []).filter(x => !x.duration || (x.duration > 60 && x.duration < 720)).map(pipedTrack).filter(Boolean),
      async () => ((await viaMirror('inv', `/api/v1/videos/${id}`)).recommendedVideos || []).filter(x => !x.lengthSeconds || x.lengthSeconds < 720).map(v => invTrack({ ...v, type: 'video' })).filter(Boolean),
    ]));
  },
  // YouTube only (Search → YouTube switch): its suggestions, videos, channels and playlists — never JioSaavn
  ytSuggest(q) {
    return cached('ygy:' + q, 3e5, () => firstOk([
      async () => ((await IT.probe()) ? IT.suggest(q) : null),
      async () => (await viaMirror('piped', `/suggestions?query=${enc(q)}`, 2)) || [],
      async () => ((await viaMirror('inv', `/api/v1/search/suggestions?q=${enc(q)}`, 2)).suggestions) || [],
    ]));
  },
  ytAll(q) {
    const one = fns => firstOk(fns).catch(() => []);
    return cached('yall:' + q, 6e5, async () => {
      const [videos, channels, lists] = await Promise.all([
        one([async () => ((await IT.probe()) ? (await IT.search(q, 'videos')).filter(isTrack) : null),
          async () => ((await viaMirror('piped', `/search?q=${enc(q)}&filter=videos`)).items || []).map(pipedTrack).filter(Boolean),
          async () => ((await viaMirror('inv', `/api/v1/search?q=${enc(q)}&type=video`)) || []).map(invTrack).filter(Boolean),
          async () => (NATIVE ? null : ytWebSearch(q))]),
        one([async () => ((await IT.probe()) ? (await IT.search(q, 'artists')).filter(x => x.kind === 'artist') : null),
          async () => ((await viaMirror('piped', `/search?q=${enc(q)}&filter=channels`)).items || []).map(x => pipedColl(x)).filter(Boolean),
          async () => ((await viaMirror('inv', `/api/v1/search?q=${enc(q)}&type=channel`)) || []).map(invColl).filter(Boolean)]),
        one([async () => ((await IT.probe()) ? (await IT.search(q, 'playlists')).filter(x => !isTrack(x)) : null),
          async () => ((await viaMirror('piped', `/search?q=${enc(q)}&filter=playlists`)).items || []).map(x => pipedColl(x)).filter(Boolean),
          async () => ((await viaMirror('inv', `/api/v1/search?q=${enc(q)}&type=playlist`)) || []).map(invColl).filter(Boolean)]),
      ]);
      if (!videos.length && !channels.length && !lists.length) throw softErr('empty');
      return { videos, channels, lists };
    });
  },
  suggest(q) {
    return cached('yg:' + q, 3e5, () => firstOk([
      () => Saavn.suggest(q),
      async () => ((await IT.probe()) ? IT.suggest(q) : null),
      async () => (await viaMirror('piped', `/suggestions?query=${enc(q)}`, 2)) || [],
      async () => ((await viaMirror('inv', `/api/v1/search/suggestions?q=${enc(q)}`, 2)).suggestions) || [],
    ]));
  },
  collection(c) {
    const main = () => this.collection0(c);
    if (c.kind !== 'artist') return main().then(r => { if (r && r.tracks && r.tracks.length) return r; throw softErr('empty'); }).catch(async e => {
      const name = String(c.title || '').replace(/\s*[-–|].*$/, '').replace(/\b(19|20)\d\d\b/g, '').replace(/so far/i, '').trim(); if (!name) throw e;
      const tracks = (await this.songs(name + (c.kind === 'album' ? '' : ' songs')).catch(() => [])).slice(0, 50); if (!tracks.length) throw e;
      return { title: c.title, art: c.art, sub: c.kind === 'album' ? 'Album' : 'Playlist', tracks, shelves: [] };
    });
    return cached('yca:' + c.id + c.title, 6e5, async () => {
      try { const r = await main(); if (r && r.tracks && r.tracks.length) return r; } catch (e) { }
      const name = String(c.title || '').trim(); if (!name) throw softErr('empty');
      const [a, b] = await Promise.all([this.songs(name).catch(() => []), this.songs(name + ' hits').catch(() => [])]);
      const seen = new Set(); const all = [...a, ...b].filter(t => !seen.has(t.id) && seen.add(t.id));
      const key = name.toLowerCase().split(/\s+/)[0];
      const mine = all.filter(t => String(t.artist || '').toLowerCase().includes(key));
      const tracks = (mine.length >= 6 ? mine : all).slice(0, 60); if (!tracks.length) throw softErr('empty');
      let albums = []; try { albums = (await this.albums(name)).slice(0, 12); } catch (e) { }
      return { title: name, art: c.art, sub: 'Artist', tracks, shelves: albums.length ? [{ title: 'Albums', items: albums }] : [] };
    });
  },
  collection0(c) {
    if (c.source === 'saavn') return cached('ycs:' + c.kind + c.id, 6e5, () => Saavn.collection(c));
    return cached('yc:' + c.kind + c.id, 6e5, () => firstOk([
      async () => ((await IT.probe()) ? IT.coll(c) : null),
      async () => {
        if (c.kind === 'artist') {
          const j = await viaMirror('piped', `/channel/${c.id}`);
          return { title: tidyArtist(j.name) || c.title, art: j.avatarUrl || c.art, sub: j.subscriberCount > 0 ? compact(j.subscriberCount) + ' subscribers' : c.sub, tracks: (j.relatedStreams || []).map(pipedTrack).filter(Boolean), shelves: [] };
        }
        const id = c.plId || (String(c.id).startsWith('VL') ? c.id.slice(2) : c.id);
        if (/^MPRE/.test(id)) throw softErr('album needs the direct engine');
        const j = await viaMirror('piped', `/playlists/${id}`);
        const tracks = (j.relatedStreams || []).map(pipedTrack).filter(Boolean); if (!tracks.length) throw softErr('empty');
        return { title: j.name || c.title, art: c.art || j.thumbnailUrl, sub: tidyArtist(j.uploader || '') || c.sub, tracks };
      },
      async () => {
        if (c.kind === 'artist') {
          const j = await viaMirror('inv', `/api/v1/channels/${c.id}`);
          return { title: tidyArtist(j.author) || c.title, art: c.art, sub: c.sub, tracks: (j.latestVideos || []).map(v => invTrack({ ...v, type: 'video' })).filter(Boolean), shelves: [] };
        }
        const id = c.plId || (String(c.id).startsWith('VL') ? c.id.slice(2) : c.id);
        const j = await viaMirror('inv', `/api/v1/playlists/${id}`);
        return { title: j.title || c.title, art: c.art, sub: j.author || c.sub, tracks: (j.videos || []).map(v => invTrack({ ...v, type: 'video' })).filter(Boolean) };
      },
    ]));
  },
  async match(t) {
    const r = await this.songs(`${t.title} ${t.artist}`);
    return r[0] || null;
  },
  langTop(L) { return cached('lt:' + L, 6e5, () => firstOk([() => Saavn.langTop(L), () => this.songs(`${L} top songs ${YEAR}`)])); },
};

/* --- audio stream resolver: direct → Piped → Invidious, with caching & expiry --- */
const Streams = {
  c: new Map(), pending: new Map(),
  get(id, avoid, budget = 30000) {
    avoid = avoid || new Set();
    const hit = this.c.get(id);
    if (hit && hit.exp > Date.now() + 90e3 && !avoid.has(hit.via)) return Promise.resolve(hit);
    const key = id + '|' + [...avoid].join(',');
    if (this.pending.has(key)) return this.pending.get(key);
    const p = this.resolve(id, avoid, budget).finally(() => this.pending.delete(key));
    this.pending.set(key, p);
    return p;
  },
  // Tries direct → Piped → Invidious within a time budget, so a dead mirror network never stalls playback.
  async resolve(id, avoid, budget) {
    let err = null, hard = false;
    const deadline = Date.now() + budget;
    const left = () => Math.max(1500, Math.min(10000, deadline - Date.now()));
    if (!avoid.has('direct') && !avoid.has('server') && await IT.probe()) { try { return this.put(id, await IT.player(id)); } catch (e) { err = e; hard = true; } }
    await Promise.race([Mirrors.load(), sleep(2000)]);
    for (const b of Mirrors.order('piped').slice(0, 5)) {
      const via = 'piped:' + b; if (avoid.has(via)) continue;
      if (Date.now() > deadline) break;
      const tl = left(); if (tl < 1500) break;
      try {
        const j = await getJSON(`${b}/streams/${id}`, tl);
        if (j.error) throw softErr(j.error);
        const p = pickAudio((j.audioStreams || []).filter(s => s.url && !s.videoOnly).map(s => ({ url: s.url, mime: s.mimeType || '', bitrate: s.bitrate || 0 })));
        if (!p) throw softErr('no audio');
        Mirrors.good('piped', b); return this.put(id, { ...p, via });
      } catch (e) { err = e; if (hardFail(e) && (e.status || tl >= 8000)) { hard = true; Mirrors.bad('piped', b); } else if (hardFail(e)) hard = true; }
    }
    for (const b of Mirrors.order('inv').slice(0, 4)) {
      const via = 'inv:' + b; if (avoid.has(via)) continue;
      if (Date.now() > deadline) break;
      const tl = left(); if (tl < 1500) break;
      try {
        const j = await getJSON(`${b}/api/v1/videos/${id}?local=true`, tl);
        if (j.error) throw softErr(j.error);
        const p = pickAudio((j.adaptiveFormats || []).filter(f => f.url && /^audio\//.test(f.type || '')).map(f => ({ url: f.url.startsWith('/') ? b + f.url : f.url, mime: f.type, bitrate: +f.bitrate || 0 })));
        if (!p) throw softErr('no audio');
        Mirrors.good('inv', b); return this.put(id, { ...p, via });
      } catch (e) { err = e; if (hardFail(e) && (e.status || tl >= 8000)) { hard = true; Mirrors.bad('inv', b); } else if (hardFail(e)) hard = true; }
    }
    const out = err || new Error('No stream available');
    if (!hard && err) out.soft = true;
    throw out;
  },
  put(id, s) { const v = { ...s, exp: s.exp || expOf(s.url) }; this.c.set(id, v); if (this.c.size > 200) this.c.delete(this.c.keys().next().value); return v; },
  drop(id) { if (id) this.c.delete(id); },
};
const ytIdOf = t => (t.source === 'yt' ? t.sid : t.ytId);
const slowNet = () => { const c = navigator.connection; return !!(c && (c.saveData || /^(slow-2g|2g|3g)$/.test(c.effectiveType || ''))); };

/* --- mirror health: after mirrors fail twice, skip them for 20 minutes so songs start instantly --- */
const MirrorHealth = {
  s: (() => { try { return JSON.parse(localStorage.getItem('tunetune.mh') || '{}'); } catch (e) { return {}; } })(),
  ok() { return !(this.s.until > Date.now()); },
  bad(strong) { this.s.fails = (this.s.fails || 0) + 1; if (strong || this.s.fails >= 2) { this.s.until = Date.now() + 20 * 60e3; this.s.fails = 0; } this.keep(); },
  good() { if (this.s.fails || this.s.until) { this.s = {}; this.keep(); } },
  keep() { try { localStorage.setItem('tunetune.mh', JSON.stringify(this.s)); } catch (e) { } },
};

/* --- the official YouTube player (embedded): plays any song YouTube allows, no mirrors needed --- */
const Embed = {
  api: null, player: null, readyP: null, ready: false, broken: false, state: -1, id: '', srcAttr: '', err: null,
  vol: 1, rate: 1, poll: 0, lastDur: 0, ls: {}, needTap: false, tapT: 0,
  addEventListener(ev, fn) { (this.ls[ev] = this.ls[ev] || []).push(fn); },
  emit(ev) { (this.ls[ev] || []).forEach(f => { try { f(); } catch (e) { warn(e); } }); },
  loadApi() {
    if (this.api) return this.api;
    this.api = new Promise((res, rej) => {
      if (window.YT && window.YT.Player) return res(window.YT);
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { if (typeof prev === 'function') { try { prev(); } catch (e) { } } res(window.YT); };
      const sc = document.createElement('script'); sc.src = 'https://www.youtube.com/iframe_api'; sc.async = true;
      sc.onerror = () => rej(new Error('YouTube player blocked'));
      document.head.appendChild(sc);
      setTimeout(() => rej(new Error('YouTube player timed out')), 15000);
    }).catch(e => { this.api = null; throw e; });
    return this.api;
  },
  async ensure() {
    if (this.ready) return;
    const YTA = await this.loadApi();
    if (!this.readyP) {
      this.readyP = new Promise((res, rej) => {
        const vars = { autoplay: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, playsinline: 1, rel: 0 };
        if (/^https?:/.test(location.origin)) vars.origin = location.origin;
        let host = $('#ytp'); if (!host) { const box = $('#ytbox'); box.innerHTML = '<div id="ytp"></div>'; }
        this.player = new YTA.Player('ytp', { width: '100%', height: '100%', host: 'https://www.youtube-nocookie.com', playerVars: vars, events: {
          onReady: () => { this.ready = true; try { this.player.setVolume(Math.round(this.vol * 100)); } catch (e) { } res(); },
          onStateChange: e => this.onState(e.data),
          onError: e => { this.err = { code: e.data }; this.stopPoll(); this.emit('error'); },
        } });
        setTimeout(() => { if (!this.ready) rej(new Error('YouTube player did not start')); }, 15000);
      }).catch(e => { this.readyP = null; try { this.player && this.player.destroy(); } catch (x) { } this.player = null; throw e; });
    }
    await this.readyP;
  },
  onState(st) {
    this.state = st;
    if (st === 1) { this.needTap = false; clearTimeout(this.tapT); UI.tapHint(false); this.startPoll(); this.emit('play'); this.emit('playing'); }
    else if (st === 2) { this.stopPoll(); this.emit('pause'); }
    else if (st === 0) { this.stopPoll(); this.emit('ended'); }
  },
  startPoll() {
    if (this.poll) return;
    this.poll = setInterval(() => {
      const d = this.duration;
      if (d && d !== this.lastDur) { this.lastDur = d; this.emit('durationchange'); }
      this.emit('timeupdate'); this.adCheck();
    }, 250);
  },
  stopPoll() { clearInterval(this.poll); this.poll = 0; },
  adCheck() {
    if (Player.el !== this) return;
    const ct = this.currentTime, now = Date.now(), d = this.duration, t = Player.cur;
    const moving = this.lastCt != null && Math.abs(ct - this.lastCt) > 0.08; this.lastCt = ct;
    if (this.state !== 1) { this.stuck = 0; return; }
    if (!moving) { if (!this.stuck) this.stuck = now; } else this.stuck = 0;
    const odd = d && t && t.duration > 90 && d < 75 && Math.abs(d - t.duration) > 30;
    if (odd || (this.stuck && now - this.stuck > 1600)) { this.okRun = 0; if (!this.ad) this.setAd(true); }
    else if (moving) { this.okRun = (this.okRun || 0) + 1; if (this.ad && this.okRun >= 6) this.setAd(false); }
  },
  setAd(on) {
    this.ad = on; const np = $('#np'); if (!np) return;
    np.classList.toggle('ytad', on); np.classList.toggle('ytfull', on || this.pinned); UI.ytPill();
    if (on && !npOpen && !this.adToast) { this.adToast = 1; toast('An ad is playing — open the player to see the Skip button'); }
  },
  resetAd() { this.ad = false; this.pinned = false; this.adToast = 0; this.stuck = 0; this.okRun = 0; this.lastCt = null; const np = $('#np'); if (np) np.classList.remove('ytad', 'ytfull'); UI.ytPill(); },
  async open(id, start, autoplay) {
    this.resetAd();
    this.err = null; this.id = id; this.srcAttr = 'youtube:' + id; this.state = -1; this.lastDur = 0;
    await this.ensure();
    if (this.id !== id) return;
    const opts = { videoId: id, startSeconds: Math.max(0, Math.floor(start || 0)) };
    if (autoplay) this.player.loadVideoById(opts); else this.player.cueVideoById(opts);
    try { this.player.setPlaybackRate(this.rate); this.player.setVolume(Math.round(this.vol * 100)); } catch (e) { }
    clearTimeout(this.tapT);
    if (autoplay) this.tapT = setTimeout(() => { if (this.id === id && (this.state === -1 || this.state === 5)) { this.needTap = true; UI.tapHint(true); } }, 5000);
  },
  play() { try { if (this.player && this.id) this.player.playVideo(); } catch (e) { } return Promise.resolve(); },
  pause() { try { if (this.player && this.state !== 2 && this.state !== 0) this.player.pauseVideo(); } catch (e) { } },
  stop() { this.stopPoll(); clearTimeout(this.tapT); this.needTap = false; UI.tapHint(false); this.srcAttr = ''; this.id = ''; this.state = -1; try { this.player && this.player.stopVideo(); } catch (e) { } },
  release() { this.stop(); try { this.player && this.player.destroy(); } catch (e) { } this.player = null; this.ready = false; this.readyP = null; const box = document.getElementById('ytbox'); if (box) box.innerHTML = '<div id="ytp"></div>'; },
  getAttribute(n) { return n === 'src' ? this.srcAttr : null; },
  removeAttribute() { this.stop(); },
  load() { },
  get src() { return this.srcAttr; },
  get paused() { return !(this.state === 1 || this.state === 3); },
  get ended() { return this.state === 0; },
  get readyState() { return this.state === 1 ? 4 : 0; },
  get error() { return this.err; },
  get currentTime() { try { return (this.player && this.player.getCurrentTime && this.player.getCurrentTime()) || 0; } catch (e) { return 0; } },
  set currentTime(v) { try { this.player.seekTo(v, true); } catch (e) { } },
  get duration() { try { const d = this.player && this.player.getDuration ? this.player.getDuration() : 0; return d > 0 ? d : NaN; } catch (e) { return NaN; } },
  get volume() { return this.vol; },
  set volume(v) { this.vol = v; try { this.player && this.player.setVolume(Math.round(v * 100)); } catch (e) { } },
  get playbackRate() { return this.rate; },
  set playbackRate(r) { this.rate = r; try { this.player && this.player.setPlaybackRate(r); } catch (e) { } },
  get defaultPlaybackRate() { return this.rate; },
  set defaultPlaybackRate(r) { },
};

/* ================= podcasts (Apple Podcasts directory — free, no key) ================= */
const Pod = {
  jp(url) { return jsonp(url, 12000, 'itunes'); },
  big: u => String(u || '').replace(/\/\d+x\d+(bb)?\.(jpg|png|webp)/, '/600x600bb.jpg'),
  show(r) { return { kind: 'podcast', id: String(r.collectionId || r.id), title: r.collectionName || r.name || r.trackName || 'Podcast', sub: r.artistName || '', art: this.big(r.artworkUrl600 || r.artworkUrl100 || ''), genre: r.primaryGenreName || '', feed: r.feedUrl || '', source: 'pod' }; },
  ep(e, show) {
    return { id: 'pd:' + e.trackId, source: 'podcast', sid: String(e.trackId), podId: String(e.collectionId || (show && show.id) || ''), title: e.trackName || 'Episode', artist: e.collectionName || (show && show.title) || '',
      art: e.artworkUrl160 || (show && show.art) || '', artLarge: e.artworkUrl600 || (show && show.art) || '', url: e.episodeUrl, duration: Math.round((e.trackTimeMillis || 0) / 1000),
      date: String(e.releaseDate || '').slice(0, 10), desc: String(e.description || e.shortDescription || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 700) };
  },
  search(q) { return cached('pq:' + q, 6e5, async () => ((await this.jp(`https://itunes.apple.com/search?media=podcast&entity=podcast&limit=40&country=${detectCC()}&term=${enc(q)}`)).results || []).map(r => this.show(r))); },
  searchEpisodes(q) {
    return cached('pqe:' + q, 6e5, async () => ((await this.jp(`https://itunes.apple.com/search?media=podcast&entity=podcastEpisode&limit=30&country=${detectCC()}&term=${enc(q)}`)).results || [])
      .map(r => this.ep(r, { id: String(r.collectionId), title: r.collectionName, art: this.big(r.artworkUrl600 || r.artworkUrl160 || '') })).filter(x => x.url));
  },
  // Top shows: Apple's chart (it moved to rss.marketingtools.apple.com in 2026 and the old address now redirects),
  // tried directly, then through the free relays, then — for India — a built-in list of the usual top shows looked up
  // live through iTunes, and only then a plain search.
  TOP_IN: ['1501941375', '888135469', '1532901566', '1754694834', '1518305061', '1406730235', '1568661777', '1539921547', '1692160971', '135067274'],
  top() {
    return cached('ptop2:' + detectCC(), 36e5, async () => {
      const cc = detectCC().toLowerCase(), path = `/api/v2/${cc}/podcasts/top/50/podcasts.json`;
      const urls = ['https://rss.marketingtools.apple.com' + path, 'https://rss.applemarketingtools.com' + path];
      const parse = j => ((j && j.feed && j.feed.results) || []).filter(x => x && x.id).map(x => this.show(x));
      for (const u of urls) { try { const r = parse(await getJSON(u, 8000)); if (r.length >= 5) return r; } catch (e) { } }
      try {
        const txt = await JSA.text(urls[0], t => /"results"\s*:\s*\[/.test(t));
        const r = parse(JSON.parse(txt)); if (r.length >= 5) return r;
      } catch (e) { }
      if (cc === 'in') {
        try {
          const j = await this.jp(`https://itunes.apple.com/lookup?id=${this.TOP_IN.join(',')}&entity=podcast&country=in`);
          const byId = new Map((j.results || []).filter(r => r.collectionId).map(r => [String(r.collectionId), this.show(r)]));
          const r = this.TOP_IN.map(id => byId.get(id)).filter(Boolean); if (r.length >= 5) return r;
        } catch (e) { }
      }
      return this.search('top podcasts');
    });
  },
  episodes(id) {
    return cached('pe:' + id, 9e5, async () => {
      const j = await this.jp(`https://itunes.apple.com/lookup?id=${enc(id)}&media=podcast&entity=podcastEpisode&limit=200&country=${detectCC()}`);
      const res = j.results || [];
      const sr = res.find(r => r.kind === 'podcast' || r.wrapperType === 'track') || null;
      const show = sr ? this.show(sr) : { kind: 'podcast', id, title: '', art: '', source: 'pod' };
      let eps = res.filter(r => r.wrapperType === 'podcastEpisode' || r.kind === 'podcast-episode').map(e => this.ep(e, show)).filter(e => e.url);
      // Apple's copy of a show can be months or years behind (and stops at 200 episodes). The show's own feed is
      // always current — the same one Spotify and every other app read — so it's merged in when it can be fetched.
      eps.sort((a, b) => b.date.localeCompare(a.date));
      const out = { show, eps };
      if (show.feed) {
        // waits a moment for the feed; a slow one still lands, and the open show page refreshes when it does
        const got = this.rss(show.feed, show).then(f => {
          const m = this.merge(out.eps, f); m.sort((a, b) => b.date.localeCompare(a.date));
          const grew = m.length !== out.eps.length || (m[0] && out.eps[0] && m[0].date !== out.eps[0].date);
          out.eps = m; return grew;
        }).catch(e => { warn('feed', e); return false; });
        const quick = await Promise.race([got, sleep(2500).then(() => null)]);
        if (quick === null) got.then(grew => { const e = cv(); if (grew && e && e.c && e.c.id === id && !npOpen) softRender(); });
      }
      return out;
    });
  },
  async rss(feed, show) {
    const isFeed = t => /<(rss|channel|feed)[\s>]/i.test(t) && /<item[\s>]/i.test(t);
    let xml = '';
    try { const r = await fetchT(feed, {}, 12000); if (r.ok) { const t = await r.text(); if (isFeed(t)) xml = t; } } catch (e) { }   // apps, and feeds that allow it
    if (!xml) xml = await JSA.text(feed, isFeed);   // everything else through a free relay
    const doc = new DOMParser().parseFromString(xml, 'text/xml');
    const tx = (el, sel) => { const n = el.getElementsByTagName(sel)[0]; return n ? (n.textContent || '').trim() : ''; };
    const dur = v => { if (!v) return 0; if (/^\d+$/.test(v)) return +v; const p = v.split(':').map(Number); return p.reduce((a, x) => a * 60 + (x || 0), 0); };
    const hash = str => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
    const chImg = (doc.getElementsByTagName('itunes:image')[0] || {}).getAttribute ? doc.getElementsByTagName('itunes:image')[0].getAttribute('href') : '';
    return [...doc.getElementsByTagName('item')].slice(0, 400).map(it => {
      const enc0 = it.getElementsByTagName('enclosure')[0], url = enc0 ? enc0.getAttribute('url') : '';
      if (!url) return null;
      const d = Date.parse(tx(it, 'pubDate')), img = it.getElementsByTagName('itunes:image')[0];
      const key = tx(it, 'guid') || url;
      return { id: 'pr:' + show.id + ':' + hash(key), source: 'podcast', sid: hash(key), podId: show.id, title: tx(it, 'title') || 'Episode', artist: show.title || '',
        art: (img && img.getAttribute('href')) || show.art || chImg || '', artLarge: (img && img.getAttribute('href')) || show.art || chImg || '', url: url.replace(/^http:\/\//, 'https://'),
        duration: dur(tx(it, 'itunes:duration')), date: isNaN(d) ? '' : new Date(d).toISOString().slice(0, 10),
        desc: (tx(it, 'description') || tx(it, 'itunes:summary')).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 700), _t: tx(it, 'title') };
    }).filter(Boolean);
  },
  // the feed's episodes join Apple's: an episode both have keeps Apple's id (so your progress and downloads stay put)
  merge(apple, feed) {
    if (!feed.length) return apple;
    const norm = x => String(x || '').toLowerCase().replace(/[^a-z0-9\u0080-\uffff]+/g, '');
    const byUrl = new Map(apple.map(e => [String(e.url).replace(/^https?:\/\//, '').split('?')[0], e])), byTitle = new Map(apple.map(e => [norm(e.title) + '|' + e.date, e]));
    const used = new Set(), out = [];
    for (const f of feed) {
      const a = byUrl.get(String(f.url).replace(/^https?:\/\//, '').split('?')[0]) || byTitle.get(norm(f.title) + '|' + f.date);
      if (a) { used.add(a.id); out.push({ ...f, id: a.id, sid: a.sid, art: a.art || f.art, artLarge: a.artLarge || f.artLarge, duration: f.duration || a.duration, desc: a.desc || f.desc }); }
      else out.push(f);
    }
    for (const a of apple) if (!used.has(a.id)) out.push(a);
    out.forEach(x => delete x._t);
    return out;
  },
};
const podProg = id => S.pod.prog[id];
/* when an episode is the last thing queued, the show's next episodes follow it — newer ones by default
   (yesterday's → today's), or older ones if you choose “Older first” */
const POD_SOLO = /^(Continue listening|Recently played|Recently played podcasts|Recently listened|Downloaded episodes|New episodes|Offline podcasts)$/;
async function podFollow(t, force) {
  const P = Player; if (!t || t.source !== 'podcast' || !t.podId) return;
  const tail = () => P.queue.slice(P.i + 1);
  if (P.cur !== t || (!force && tail().some(x => !x._af))) return;   // something else is already queued
  let r; try { r = await Pod.episodes(t.podId); } catch (e) { return; }
  if (P.cur !== t) return;
  const d = x => Date.parse(x.date || '') || 0, eps = (r.eps || []).slice().sort((a, b) => d(a) - d(b));
  const i = eps.findIndex(x => x.id === t.id || x.sid === t.sid); if (i < 0) return;
  const older = S.settings.podOrder === 'older';
  const next = (older ? eps.slice(0, i).reverse() : eps.slice(i + 1)).filter(x => !(podProg(x.id) || {}).done).slice(0, 15).map(x => ({ ...x, podId: x.podId || t.podId, _af: 1 }));
  P.queue = P.queue.slice(0, P.i + 1).concat(tail().filter(x => !x._af), next);
  if (typeof qRefresh === 'function') qRefresh(); else if (npOpen && npPanel === 'q') renderQueue();
}
function podRowLive(t) {
  const pf = podFrac(t); if (pf <= 0 || pf >= 1) return;
  $$('.row[data-id]').filter(r => r.dataset.id === t.id).forEach(r => {
    const tx = r.querySelector('.tx'); if (tx) { tx.classList.add('ep-prog'); tx.style.setProperty('--pf', (pf * 100).toFixed(1) + '%'); }
    const tw = r.querySelector('.tw'); if (!tw) return;
    let bar = tw.querySelector('.epbar i'); if (!bar) { tw.insertAdjacentHTML('beforeend', '<span class="epbar" aria-hidden="true"><i></i></span>'); bar = tw.querySelector('.epbar i'); }
    bar.style.width = (pf * 100).toFixed(1) + '%';
    const rs = r.querySelector('.rs'); if (rs && !r.closest('.qlist')) { const x = rs.querySelector('.badge') ? null : rs; if (x) x.textContent = (r.dataset.show ? t.artist + ' · ' : '') + podSub(t); }
  });
}
function podSave(t, pos, dur, done) {
  if (!t || t.source !== 'podcast') return;
  S.pod.prog[t.id] = { pos: done ? (dur || pos) : pos, dur: dur || t.duration || 0, at: Date.now(), done: !!done, t: clean(t) };
  const keys = Object.keys(S.pod.prog); if (keys.length > 300) { keys.sort((a, b) => S.pod.prog[a].at - S.pod.prog[b].at).slice(0, 50).forEach(k => delete S.pod.prog[k]); }
}

/* ================= listening stats (stay on this device) ================= */
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const Stats = {
  add(t, dt, counted) {
    const k = dayKey(); S.stats.days[k] = (S.stats.days[k] || 0) + dt;
    try { Wrapped.track(t, dt, counted, k); Sleepy.track(dt); } catch (e) { }
    if (t.live || t.source === 'podcast' || t.yv) return;
    const p = S.stats.plays[t.id] || (S.stats.plays[t.id] = { n: 0, s: 0, t: clean(t) });
    p.s += dt; p.last = Date.now(); if (counted) { p.n++; const Y = new Date().getFullYear(); p.y = p.y && typeof p.y === 'object' ? p.y : {}; p.y[Y] = (p.y[Y] || 0) + 1; }
    const keys = Object.keys(S.stats.plays);
    if (keys.length > 700) keys.sort((a, b) => (S.stats.plays[a].n - S.stats.plays[b].n) || (S.stats.plays[a].last - S.stats.plays[b].last)).slice(0, 100).forEach(x => delete S.stats.plays[x]);
    const days = Object.keys(S.stats.days); if (days.length > 120) days.sort().slice(0, days.length - 120).forEach(x => delete S.stats.days[x]);
  },
  top(n = 25) { return Object.values(S.stats.plays).filter(p => p.n > 0).sort((a, b) => b.n - a.n || b.s - a.s).slice(0, n); },
  artists(n = 10) {
    const m = new Map();
    for (const p of Object.values(S.stats.plays)) { const a = (p.t.artist || '').split(/,|&/)[0].trim(); if (!a || a === 'Unknown artist') continue; const x = m.get(a) || { name: a, n: 0, s: 0, seed: p.t, best: 0 }; x.n += p.n; x.s += p.s; if (p.n > x.best && (p.t.source === 'saavn' || p.t.source === 'yt' || p.t.ytId)) { x.best = p.n; x.seed = p.t; } m.set(a, x); }
    return [...m.values()].sort((a, b) => b.n - a.n || b.s - a.s).slice(0, n);
  },
  minutes(days) { let s = 0; for (let i = 0; i < days; i++) { const d = new Date(Date.now() - i * 864e5); s += S.stats.days[dayKey(d)] || 0; } return Math.round(s / 60); },
  streak() { let n = 0; for (let i = 0; i < 400; i++) { const d = new Date(Date.now() - i * 864e5); if ((S.stats.days[dayKey(d)] || 0) >= 60) n++; else if (i > 0) break; } return n; },
};
const hiddenTag = x => { const h = S.settings.hideTags; if (!h || !h.length || !x || x.source === 'podcast' || x.live) return false; const g = String(x.genre || '').toLowerCase(), l = String(x.lang || '').toLowerCase(); return h.some(k => k && (k === g || k === l)); };
const notBlocked = list => list.filter(x => !S.blocked.includes(x.id) && !hiddenTag(x));
function hideTagSheet(t) {
  const opts = [t.genre && ['genre', t.genre], t.lang && ['language', t.lang]].filter(Boolean);
  if (!opts.length) return toast('This song has no genre or language to hide');
  actionSheet({ head: textHead('Hide songs like this', 'They won’t show up in suggestions, Home or autoplay. Undo any time in Settings.'),
    acts: opts.map(([k, v]) => ({ label: `Hide ${k}: ${v}`, icon: 'ban', fn: () => { const L = S.settings.hideTags || (S.settings.hideTags = []); const x = String(v).toLowerCase(); if (!L.includes(x)) L.push(x); save(); toast(`Hidden: ${v}`, { label: 'Undo', fn: () => { S.settings.hideTags = (S.settings.hideTags || []).filter(y => y !== x); save(); } }); } })) });
}
const Haptic = {
  el: null,
  tap(ms = 8) {
    try {
      if (navigator.vibrate) { navigator.vibrate(ms); return; }
      if (!IS_IOS) return;
      if (!this.el) { const l = document.createElement('label'); l.className = 'hapt'; l.setAttribute('aria-hidden', 'true'); l.innerHTML = '<input type="checkbox" switch tabindex="-1">'; document.body.appendChild(l); this.el = l; }
      this.el.click();
    } catch (e) { }
  },
};
const buzz = () => { if (S.settings.haptics !== false) Haptic.tap(8); };
let fbCtx = null;
function clickSound(kind) {
  if (!S.settings.tapSound && !(kind === 'tick' && S.settings.crown)) return;
  try {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    if (!fbCtx || fbCtx.state === 'closed' || fbCtx.state === 'interrupted') { try { fbCtx && fbCtx.close(); } catch (e) { } fbCtx = new C(); }
    if (fbCtx.state !== 'running') fbCtx.resume().catch(() => { });
    const now = fbCtx.currentTime;
    const note = (f, at, dur, vol, type = 'sine') => { const o = fbCtx.createOscillator(), g = fbCtx.createGain(); o.type = type; o.frequency.setValueAtTime(f, now + at); g.gain.setValueAtTime(0.0001, now + at); g.gain.exponentialRampToValueAtTime(vol, now + at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, now + at + dur); o.connect(g); g.connect(fbCtx.destination); o.start(now + at); o.stop(now + at + dur + 0.03); };
    if (kind === 'tick') { note(3200, 0, 0.014, 0.035, 'triangle'); }
    else if (kind === 'done') { note(1046.5, 0, 0.16, 0.07); note(1568, 0.07, 0.22, 0.06); }
    else { note(1318.5, 0, 0.06, 0.06); note(2637, 0, 0.03, 0.02, 'triangle'); }
  } catch (e) { }
}
let streakTapAt = 0;
function feedback(kind = 'tap') { if (S.settings.haptics !== false) Haptic.tap(kind === 'done' ? 18 : kind === 'tick' ? 4 : 9); clickSound(kind); }
let crownPos = new WeakMap(), crownAt = 0;
document.addEventListener('visibilitychange', () => { if (!document.hidden && fbCtx && fbCtx.state !== 'running') fbCtx.resume().catch(() => { fbCtx = null; }); });
document.addEventListener('scroll', e => {
  if (!S.settings.crown) return; const el = e.target === document ? document.scrollingElement : e.target; if (!el || !el.classList) return;
  const horiz = el.matches && el.matches('.hs,.cg,.chips');
  const step = horiz ? Math.max(80, (el.firstElementChild && el.firstElementChild.getBoundingClientRect().width) || 140) : 58;
  const pos = Math.round((horiz ? el.scrollLeft : el.scrollTop) / step);
  if (crownPos.get(el) !== pos) { const had = crownPos.has(el); crownPos.set(el, pos); if (had && Date.now() - crownAt > 45) { crownAt = Date.now(); feedback('tick'); } }
}, { passive: true, capture: true });


/* ================= Android app: lock screen, notification, headphone & Bluetooth controls + background service =================
   TuneMediaPlugin (build/android-extra/java) shows the player the way Spotify does: cover art, a progress bar that moves
   on its own and can be dragged, previous / play-pause / next and a heart (podcasts: back / forward). We send one
   snapshot of what's playing whenever something changes; button presses come back as "action" events. */
const NativeMedia = {
  p: null, ready: false, key: '', last: null, at: 0, artKey: '', artData: '', artBusy: '', fixT: 0,
  init() {
    if (this.ready || !IS_CAP) return; this.ready = true;
    const C = window.Capacitor;
    // the Android app has no @capacitor/core bundle: native plugins sit on Capacitor.Plugins (registerPlugin may not exist)
    try { this.p = (C && C.Plugins && C.Plugins.TuneMedia) || (C && typeof C.registerPlugin === 'function' && C.isPluginAvailable && C.isPluginAvailable('TuneMedia') ? C.registerPlugin('TuneMedia') : null); } catch (e) { this.p = null; }
    if (!this.p || typeof this.p.update !== 'function') { this.p = null; warn('media controls: TuneMedia plugin missing'); return; }
    try { const r = this.p.addListener('action', e => this.act(e || {})); if (r && r.catch) r.catch(() => { }); } catch (e) { warn('media controls listener', e); }
  },
  act(e) {
    const P = Player, a = e.action;
    try {
      if (a === 'play') P.remotePlay();
      else if (a === 'pause') { if (P.loading && P.wantPlay) P.toggle(); else P.userPause(); }
      else if (a === 'toggle') P.toggle();
      else if (a === 'next') P.next();
      else if (a === 'prev') P.prev();
      else if (a === 'seekto' && e.seekTime != null) P.seek(+e.seekTime);
      else if (a === 'rewind') P.seek(P.pos() - (+S.settings.podBack || 15));
      else if (a === 'forward') P.seek(P.pos() + (+S.settings.podFwd || 30));
      else if (a === 'like' && P.cur) toggleLike(P.cur);
    } catch (err) { warn('media button', err); }
    // the lock screen shows the new state at once; a moment later the player's real state wins
    clearTimeout(this.fixT); this.fixT = setTimeout(() => this.sync(true), 900);
  },
  art(t) {
    const u = artOf(t, true) || '';
    if (/^https?:/.test(u)) return u.replace('/maxresdefault.jpg', '/hqdefault.jpg');
    if (/^data:image\/(png|jpe?g|webp)/.test(u)) return u.length < 600000 ? u : '';
    if (/^blob:/.test(u)) {   // a song on this phone, or a download: hand Android a small copy of its cover
      if (this.artKey === u) return this.artData;
      if (this.artBusy !== u) { this.artBusy = u; this.blobArt(u); }
    }
    return '';
  },
  blobArt(u) {
    const img = new Image(), done = data => { if (this.artBusy !== u) return; this.artBusy = ''; this.artKey = u; this.artData = data; if (data) this.sync(true); };
    img.onload = () => {
      try {
        const k = Math.min(1, 400 / Math.max(img.naturalWidth || 1, img.naturalHeight || 1)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k));
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); done(c.toDataURL('image/jpeg', 0.86));
      } catch (e) { done(''); }
    };
    img.onerror = () => done('');
    img.src = u;
  },
  sync(force) {
    if (!this.p) return;
    const P = Player, t = P.cur;
    if (!t) { if (this.last) { this.last = null; this.key = ''; this.call('stop'); } return; }
    const a = P.el, playing = P.loaded && !a.paused, busy = P.loading && P.wantPlay;
    if (playing || busy) this.played = true;
    if (!this.played) return;   // no lock-screen player for a song that was only restored, until it's played
    // while a new song is loading, the audio element still holds the old one's time and length
    if (!P.loading) this.newId = ''; else if (this.last && this.lastId !== t.id) this.newId = t.id;
    const fresh = P.loading && this.newId === t.id;
    const dur = P.durNow(fresh);
    const pod = t.source === 'podcast';
    const s = {
      title: t.title || '', artist: t.artist || '', album: t.live ? 'Live Radio' : (t.album || TITLE), art: this.art(t),
      state: playing || busy ? 'playing' : 'paused', position: Math.max(0, fresh ? (+P.resumeAt || 0) : (+P.pos() || 0)), duration: dur, rate: +a.playbackRate || 1,
      live: !!t.live, podcast: pod, liked: isLiked(t.id), likeable: !pod, back: +S.settings.podBack || 15, forward: +S.settings.podFwd || 30,
    };
    const key = [t.id, s.title, s.artist, s.album, s.art.length, s.art.slice(0, 160), s.state, Math.round(dur), s.live, s.liked, s.rate, s.back, s.forward].join('|');
    const now = Date.now(), L = this.last;
    const expect = L ? L.position + (L.state === 'playing' ? (now - this.at) / 1000 * L.rate : 0) : 0;
    // only when something changed, the position jumped (a seek, Previous restarting the song), or every 30 s to stay exact
    if (!force && key === this.key && Math.abs(expect - s.position) < 2 && now - this.at < 30000) return;
    this.key = key; this.last = s; this.at = now; this.lastId = t.id;
    this.call('update', s);
  },
  call(fn, arg) { try { const r = this.p[fn](arg); if (r && r.catch) r.catch(() => { }); } catch (e) { } },
};

/* ================= registries for on-screen lists ================= */
const REG = new Map(); let regN = 0;
function reg(tracks, meta = {}) {
  const k = 'l' + (++regN); REG.set(k, { tracks, meta });
  if (REG.size > 500) { const it = REG.keys(); for (let n = 0; n < 100; n++) REG.delete(it.next().value); }
  return k;
}
const REGC = new Map(); let regcN = 0;
function regc(c) {
  const k = 'c' + (++regcN); REGC.set(k, c);
  if (REGC.size > 800) { const it = REGC.keys(); for (let n = 0; n < 200; n++) REGC.delete(it.next().value); }
  return k;
}

/* ================= player ================= */
const SILENT = (() => {
  const n = 800, b = new ArrayBuffer(44 + n), v = new DataView(b);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, 8000, true); v.setUint32(28, 8000, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true); w(36, 'data'); v.setUint32(40, n, true);
  for (let i = 0; i < n; i++) v.setUint8(44 + i, 128);
  try { return URL.createObjectURL(new Blob([b], { type: 'audio/wav' })); } catch (e) { return ''; }
})();

/* Preloads the next song fully into memory on a good connection: instant, gap-free track changes and no buffering if the network drops */
const Pre = {
  m: new Map(), busy: null,
  get(id) { return this.m.get(id); },
  prune(keep) { const ids = new Set((keep || []).filter(Boolean).map(x => x.id)); for (const id of [...this.m.keys()]) if (!ids.has(id)) this.drop(id); },
  drop(id) { const e = this.m.get(id); if (e && e.url !== (Player.objUrl || '') && Player.el && Player.el.src !== e.url) URL.revokeObjectURL(e.url); this.m.delete(id); },
  async warm(t) {
    if (!S.settings.preload || this.busy || !t || t.live || slowNet() || isDl(t.id) || this.m.has(t.id) || t.source === 'local') return;
    if (!navigator.onLine) return;
    this.busy = (async () => {
      try {
        let src = '', q = '';
        if (t.source === 'audius') { await Audius.discover(); src = Audius.streamUrl(t); q = 'MP3 · 320 kbps'; }
        else if (t.source === 'podcast') { src = t.url; q = 'Podcast'; }
        else if (t.source === 'saavn') { const pk = Saavn.pick(t); if (!pk) return; src = pk.url; q = `AAC · ${pk.kbps} kbps`; }
        else {
          const yid = ytIdOf(t); if (!yid) return;
          if (S.settings.engine === 'player' || (!DIRECT() && !MirrorHealth.ok())) return;
          const st = await Streams.get(yid, new Set(), DIRECT() ? 20000 : 6000); src = st.url; q = qLabel(st.mime, st.bitrate);
        }
        const r0 = await fetchT(src, { method: 'GET', headers: { Range: 'bytes=0-0' } }, 8000).catch(() => null);
        const total = r0 ? +((r0.headers.get('content-range') || '').split('/')[1] || r0.headers.get('content-length') || 0) : 0;
        if (total > 30e6) return;
        const blob = await fetchMedia(src, '');
        if (!blob || blob.size < 20000) return;
        this.m.set(t.id, { url: URL.createObjectURL(blob), q, blob });
        while (this.m.size > 3) this.drop(this.m.keys().next().value);
      } catch (e) { } finally { this.busy = null; }
    })();
  },
};

const Player = {
  queue: [], i: -1, orig: null, shuffle: false, repeat: 'off', from: '',
  plain: null, fx: null, el: null, ctx: null, pre: null, filters: [],
  objUrl: null, ltok: 0, loaded: false, resumeAt: 0, rate: 1, vol: 1, isBlob: false, pendingSeek: 0,
  wantPlay: false, loading: false, srcAt: 0, lastProgress: 0, lastT: -1, resumeTries: 0, avoid: new Set(), attempts: 0, failRun: 0,
  via: '', previewMode: false, prefetched: false, extending: null, badCors: new Set(), waitOnline: false, embedId: '', userPaused: false, xfStarted: false, fading: null, quality: '', norm: 1, lastStatT: null, listened: 0, counted: false, lastPodSave: 0,
  sleepT: null, sleepAt: 0, sleepEnd: false, sleepSongs: 0,
  get cur() { return this.queue[this.i] || null; },

  init() {
    this.plainA = this.mk(false); this.plainB = this.mk(false); this.plain = this.plainA; this.el = this.plain;
    ['timeupdate', 'play', 'playing', 'pause', 'ended', 'error', 'loadedmetadata', 'durationchange'].forEach(ev => Embed.addEventListener(ev, () => { if (this.el === Embed) this.on(ev); }));
    this.setVol(S.settings.volume == null ? 1 : S.settings.volume, true);
    this.session(); this.restore();
    setInterval(() => this.persist(), 5000);
    setInterval(() => this.watch(), 4000);
    addEventListener('pagehide', () => this.persist());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.hiddenAt = Date.now();
      if (document.hidden && Party.tr) Party.torchOff();
      if (document.hidden && this.intrAt && Date.now() - this.intrAt < 3000) this.intrOk = true;
      if (!document.hidden && this.intrAt) this.intrTry();
      if (document.hidden) return this.persist();
      if (this.ctx && this.ctx.state !== 'running' && this.wantPlay) this.ctx.resume().catch(() => { });
      if (this.wantPlay && this.loaded && this.el !== Embed && this.el.paused && !this.loading && this.el.error) this.load(true, this.el.currentTime || this.resumeAt || 0, true);
    });
    try { navigator.mediaDevices && navigator.mediaDevices.addEventListener && navigator.mediaDevices.addEventListener('devicechange', () => { Player.devAt = Date.now(); }); } catch (e) { }
    addEventListener('focus', () => { if (this.intrAt) this.intrTry(); });
    addEventListener('pageshow', () => { if (this.ctx && this.ctx.state !== 'running' && this.wantPlay) this.ctx.resume().catch(() => { }); });
  },
  mk(fx) {
    const a = document.createElement('audio'); a.preload = 'auto'; if (fx) a.crossOrigin = 'anonymous';
    ['timeupdate', 'play', 'playing', 'pause', 'ended', 'error', 'loadedmetadata', 'durationchange'].forEach(ev => a.addEventListener(ev, () => { if (a === this.el && a.src !== SILENT) this.on(ev); }));
    return a;
  },
  on(ev) {
    const a = this.el, t = this.cur;
    if (ev === 'timeupdate') {
      const now = a.currentTime;
      if (this.seekWant != null && !a.seeking && (Math.abs(now - this.seekWant) < 1.5 || now > this.seekWant)) this.seekWant = null;   // the drag has landed — follow the real position again
      if (now !== this.lastT) { this.lastT = now; this.lastProgress = Date.now(); }
      if (t && !a.paused && this.lastStatT !== null) {
        const dt = now - this.lastStatT;
        if (dt > 0 && dt < 2.5) { this.listened += dt; const c = !this.counted && this.listened >= 30; if (c) { this.counted = true; setTimeout(() => Offline.keep(t), 1500); if (IS_CAP && !S.askedNotif) setTimeout(() => Native.askNotif(), 5000); else if (!IS_CAP && !S.askedNotif) setTimeout(() => Notify.offer(0), 6000); } Stats.add(t, dt, c); if (c) Eggs.century(); }
      }
      this.lastStatT = now;
      if (t && t.source === 'podcast' && Date.now() - this.lastPodSave > 5000) { this.lastPodSave = Date.now(); const pp = podProg(t.id); if (!(pp && pp.done && pp.manual)) { podSave(t, now, a.duration); podRowLive(t); } }
      UI.time(); this.ahead();
    } else if (ev === 'durationchange') UI.time();
    else if (ev === 'play') UI.state();
    else if (ev === 'playing') {
      if (this.userPaused && !this.wantPlay && a !== Embed) { try { a.pause(); } catch (e) { } UI.state(); return; }
      this.loading = false; this.resumeTries = 0; this.failRun = 0; this.wantPlay = true; this.lastProgress = Date.now(); if (this.intrAt) { this.stopIntr(); }
      const hr = new Date().getHours();
      if ((hr >= 23 || hr < 4) && !this.sleepAt && !this.sleepEnd && S.lastNightTip !== dayKey() && S.settings.nightTip !== false && !document.hidden) { S.lastNightTip = dayKey(); save(); setTimeout(() => toast(`Late night? Smart sleep in about ${Sleepy.minutes()} min`, { label: 'Set', ms: 6000, fn: () => { try { Player.sleep('smart'); UI.timerBtn(); } catch (e) { } } }), 2500); }
      if (this.seekWant != null && this.seekFor === (t && t.id) && this.el !== Embed && Math.abs((this.el.currentTime || 0) - this.seekWant) > 1.5) { try { this.el.currentTime = this.seekWant; } catch (e) { } }
      this.seekWant = null;
      try { this._seekOn = undefined; this.session(); this.seekBtns(!!(t && t.source === 'podcast')); } catch (e) { }
      if (t) { clearTimeout(this.metaT); this.metaT = setTimeout(() => { if (this.cur === t) { try { this.meta(t); } catch (e) { } } }, 600); }
      try { if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'; } catch (e) { }
      Focus.pausedBy = ''; Focus.want(true);
      if (/^(piped|inv):/.test(this.via)) MirrorHealth.good();
      UI.state(); UI.track(t);
    }
    else if (ev === 'pause') {
      if (!this.loading && !a.ended && this.wantPlay && !this.userPaused && this.cur && S.settings.autoResume !== false && a !== Embed) { this.interrupted(); UI.state(); return; }
      if (a === Embed && document.hidden && this.wantPlay && !this.userPaused && Date.now() - (this.hiddenAt || 0) < 2000) { setTimeout(() => { if (this.el === Embed && this.wantPlay) Embed.play(); }, 400); UI.state(); return; }
      if (a === Embed && document.hidden) { this.wantPlay = false; this.userPaused = true; UI.state(); return; }
      if (!this.loading && !a.ended) this.wantPlay = false; UI.state();
      if (!this.loading && !a.ended && !Focus.pausedBy) setTimeout(() => { if (!this.wantPlay) Focus.want(false); }, 1500);
    }
    else if (ev === 'loadedmetadata') {
      if (this.pendingSeek) { try { a.currentTime = this.pendingSeek; } catch (e) { } this.pendingSeek = 0; }
      a.playbackRate = t && t.live ? 1 : (t && t.source === 'podcast' ? (+S.settings.podSpeed || this.rate) : this.rate); UI.time();
    }
    else if (ev === 'ended') { if (t && t.source === 'podcast') podSave(t, a.duration || 0, a.duration || 0, true); this.ended(); }
    else if (ev === 'error') this.fail();
  },
  ahead() {
    const t = this.cur, a = this.el; if (!t || t.live) return;
    if (!this.prefetched && a.currentTime > 8) { this.prefetched = true; this.prefetch(); }
    if (a.currentTime > 20 && !this.preWarm) { this.preWarm = true; Pre.prune([this.queue[this.i - 1], t, this.queue[this.i + 1]]); Pre.warm(this.queue[this.i + 1]); }
    if (a.currentTime > 45 && !this.preWarmPrev) { this.preWarmPrev = true; const pv = this.queue[this.i - 1]; if (pv && !Offline.has(pv.id) && !isDl(pv.id) && !Pre.busy) Pre.warm(pv); }
    const cf = IS_IOS ? 0 : (+S.settings.crossfade || 0);
    // gapless (when crossfade is off): the next song, already loaded, is started ~90 ms before this one ends
    if (cf <= 0 && this.sleepEnd !== true && !this.sleepSongs && S.settings.gapless !== false && !IS_IOS && !this.xfStarted && !this.gapT && !this.loading && a === this.plain && !a.paused && isFinite(a.duration) && a.duration > 20 && a.duration - a.currentTime <= 1.5 && a.duration - a.currentTime > 0.1 && this.repeat !== 'one' && t.source !== 'podcast' && !t.live) {
      const n = this.queue[this.i + 1];
      if (n && !n.live && n.source !== 'podcast' && this.ready(n)) {
        const left = (a.duration - a.currentTime) / (a.playbackRate || 1), tok = this.ltok;
        this.gapT = setTimeout(() => {
          this.gapT = 0;
          if (this.ltok !== tok || this.el !== a || a.paused || this.xfStarted || this.queue[this.i + 1] !== n) return;
          this.xfStarted = true; this.xfSecs = 0.06; this.i++; this.load(true, 0, false, true);
        }, Math.max(0, left * 1000 - 90));
      }
    }
    if (cf > 0 && this.sleepEnd !== true && !this.sleepSongs && !this.xfStarted && !this.loading && a === this.plain && !a.paused && isFinite(a.duration) && a.duration > cf * 3 && a.duration - a.currentTime <= cf && this.repeat !== 'one' && t.source !== 'podcast') {
      const n = this.queue[this.i + 1];
      if (n && !n.live && n.source !== 'podcast' && this.ready(n)) { this.xfStarted = true; this.i++; this.load(true, 0, false, true); }
    }
    if ((S.settings.autoplay || this.station) && this.sleepEnd !== 'list' && t.source !== 'podcast' && this.repeat === 'off' && this.i >= this.queue.length - 1 && !this.extending && isFinite(a.duration) && a.duration - a.currentTime < 45) this.autoExtend();
  },
  ready(n) {
    if (Pre.get(n.id) || isDl(n.id) || n.source === 'local' || n.source === 'audius' || (n.source === 'saavn' && (n.su || n.enc))) return true;
    const y = ytIdOf(n); const h = y && Streams.c.get(y);
    return !!(h && h.exp > Date.now() + 60e3);
  },
  crossfade(old, nw, secs) {
    this.stopFade(); clearTimeout(this.gapT); this.gapT = 0;
    const target = clamp(this.vol * (this.norm || 1) * (this.duckMul == null ? 1 : this.duckMul), 0, 1), from = old.volume, t0 = Date.now(), dur = secs * 1000;
    nw.volume = 0;
    const iv = setInterval(() => {
      const p = clamp((Date.now() - t0) / dur, 0, 1);
      old.volume = from * (1 - p); nw.volume = target * Math.sin(p * Math.PI / 2);
      if (p >= 1) this.stopFade();
    }, 50);
    this.fading = { old, nw, iv, target };
  },
  stopFade() {
    const f = this.fading; if (!f) return; this.fading = null; clearInterval(f.iv);
    try { f.old.pause(); f.old.removeAttribute('src'); f.old.load(); } catch (e) { }
    try { f.nw.volume = f.target; } catch (e) { }
  },
  prefetch() {
    const n = this.queue[this.i + 1]; if (!n || n.live || isDl(n.id)) return;
    if (S.settings.engine === 'player' || (!DIRECT() && !MirrorHealth.ok())) return;
    if (n.source === 'yt') Streams.get(n.sid).catch(() => { });
    else if (n.source === 'deezer') {
      const go = id => Streams.get(id).catch(() => { });
      if (n.ytId) go(n.ytId); else YT.ytMatch(n).then(m => { if (m) { n.ytId = m.sid; go(m.sid); } }).catch(() => { });
    }
  },
  async fail() {
    const t = this.cur, a = this.el;
    if (!t || !a.getAttribute('src')) return;
    const pos = t.live ? 0 : (a.currentTime || this.pendingSeek || 0);
    if (a === this.fx && !this.isBlob) {
      try { this.badCors.add(new URL(a.src).host); } catch (e) { }
      if (!document.hidden) toast('Equalizer isn’t available for this stream — playing without it');
      return this.load(true, pos, true);
    }
    if (this.via === 'saavn' && !this.isBlob) {
      if (t.source === 'saavn' && this.attempts < 2) { this.attempts++; return this.load(true, pos, true); }
      this.avoid.add('saavn'); if (t.source !== 'saavn') delete t.svSu; this.attempts++; return this.load(true, pos, true);
    }
    if (this.via === 'preloaded') { Pre.drop(t.id); this.avoid.add('preloaded'); return this.load(true, pos, true); }
    if (this.isBlob) { toast('This saved file can’t be played'); return this.skipAfterFail(t); }
    const yid = ytIdOf(t);
    if (a === Embed) {
      const code = Embed.err && Embed.err.code;
      this.avoid.add('embed:' + this.embedId);
      if (this.attempts < 5) { this.attempts++; return this.load(true, [2, 100, 101, 150].includes(code) ? 0 : pos, true); }
    } else if (yid && !this.previewMode && this.attempts < 5) {
      this.attempts++;
      if (this.via) this.avoid.add(this.via);
      if (!DIRECT() && /^(piped|inv):/.test(this.via)) { MirrorHealth.bad(); this.avoid.add('streams'); }
      Streams.drop(yid);
      return this.load(true, pos, true);
    }
    if (t.source === 'deezer' && this.previewMode && this.attempts < 5) {
      this.attempts++;
      try { const u = await Deezer.refresh(t); if (u) { t.url = u; return this.load(true, 0, true); } } catch (e) { }
    }
    if ((t.source === 'audius' || t.live || t.source === 'podcast') && this.attempts < 1) {
      this.attempts++; if (t.source === 'audius') { Audius.host = ''; Audius.hp = null; }
      return this.load(true, pos, true);
    }
    if (!document.hidden) toast(t.live ? 'This station is offline right now' : `Can’t play “${t.title}” — moving on`);
    this.skipAfterFail(t);
  },
  skipAfterFail(t) {
    this.loading = false; UI.state();
    this.failRun++;
    if (this.failRun >= 6) {
      this.wantPlay = false; this.failRun = 0;
      toast('Music sources aren’t responding. Check your connection, then press play.');
      return;
    }
    if (this.i < this.queue.length - 1 || (S.settings.autoplay && !t.live)) setTimeout(() => { if (this.cur === t) this.next(true); }, 900);
  },
  async load(autoplay = true, startAt = 0, quiet = false, xfade = false) {
    const t = this.cur; if (!t) return;
    clearTimeout(this.gapT); this.gapT = 0;
    const tok = ++this.ltok; this.loaded = true;
    if (!quiet) {
      if (this.seekFor !== t.id) { this.seekWant = null; this.seekFor = null; this.resumeAt = startAt > 0 ? startAt : 0; }   // a new song starts where it should, not where the last one was dragged to
      this.attempts = 0; this.avoid = new Set(); this.via = ''; this.prefetched = false; this.previewMode = false; this.listened = 0; this.counted = false; addHistory(t);
      this.ytOnce = false; t.svRetry = 0; t._svNo = false;
      if (t.source === 'podcast') { const p0 = podProg(t.id); if (p0 && p0.manual) delete p0.manual; }
      if (t.source === 'podcast' && !startAt) { const pp = podProg(t.id); const d = pp && (pp.dur || t.duration); if (pp && !pp.done && pp.pos > 15 && (!d || pp.pos < d - 20)) startAt = pp.pos; }
    }
    this.lastStatT = null; this.norm = 1; this.quality = ''; this.srcPath = null; this.audioVia = ''; this.preWarm = false; this.preWarmPrev = false;
    if (!xfade) this.stopFade();
    if (autoplay) this.wantPlay = true;
    this.loading = true; this.waitOnline = false;
    UI.track(t); UI.state();
    let src = '', blob = false, embedId = '';
    const pre = !this.avoid.has('preloaded') && Pre.get(t.id);
    if (pre) { src = pre.url; blob = true; this.via = 'preloaded'; this.quality = pre.q; }
    if (!src && !isDl(t.id) && Offline.has(t.id)) {
      const b = await Offline.get(t.id); if (tok !== this.ltok) return;
      if (b) { if (this.objUrl) URL.revokeObjectURL(this.objUrl); this.objUrl = URL.createObjectURL(b); src = this.objUrl; blob = true; this.via = 'saved'; this.quality = (S.cached.find(x => x.id === t.id) || {}).q || fmtLabel(b.type); }
      else Offline.forget(t.id);
    }
    if (!src && (t.source === 'local' || isDl(t.id))) {
      try {
        const b = await DB.get(t.id); if (tok !== this.ltok) return;
        if (b) { if (this.objUrl) URL.revokeObjectURL(this.objUrl); this.objUrl = URL.createObjectURL(b); src = this.objUrl; blob = true; this.via = 'saved'; this.quality = t.source === 'local' ? fmtLabel(t.fmt || b.type) : (t.q || fmtLabel(b.type)); }
      } catch (e) { }
    }
    if (!src) {
      if (t.source === 'local') { toast('This file is no longer on this device'); return this.skipAfterFail(t); }
      if (!navigator.onLine) {
        this.loading = false; this.waitOnline = true; this.resumeAt = startAt;
        const n = offlineList().length;
        if (n) toast('You’re offline — this song isn’t saved', { label: 'Offline Mix', ms: 6000, fn: () => playOffline('mix') });
        else toast('You’re offline — it will start when you’re back online');
        UI.state(); return;
      }
      try {
        if (t.source === 'audius') { await Audius.discover(); src = Audius.streamUrl(t); this.via = 'audius'; this.quality = 'MP3 · 320 kbps'; }
        else if (t.source === 'radio') { src = t.url; this.via = 'radio'; this.quality = t.codec ? `${t.codec}${t.bitrate ? ' · ' + t.bitrate + ' kbps' : ''}` : 'Live'; }
        else if (t.source === 'podcast') { src = t.url; this.via = 'podcast'; this.quality = 'Podcast'; }
        else {
          if (this.previewMode && t.source === 'deezer' && t.url) { src = t.url; this.via = 'preview'; this.quality = 'Preview'; }
          else {
            const r = await this.resolve(t, tok);
            if (tok !== this.ltok) return;
            if (r === 'ask') { this.loading = false; this.wantPlay = false; UI.state(); askYouTube(t); return; }
            if (r && r.embedId) embedId = r.embedId;
            else if (r) { src = r.src; this.via = r.via; this.quality = r.quality; if (r.norm) this.norm = r.norm; this.srcPath = r.route || null; }
            if (!src && !embedId && t.source === 'deezer' && t.url) { this.previewMode = true; src = t.url; this.via = 'preview'; this.quality = 'Preview'; if (!document.hidden) toast('Full song unavailable right now — playing a 30-second preview'); }
            if (!src && !embedId) throw new Error('no playable source');
          }
        }
      } catch (e) {
        if (tok !== this.ltok) return;
        warn('stream', e);
        if (!t.svRetry && t.source !== 'local' && !t.live && t.source !== 'podcast' && navigator.onLine) {
          t.svRetry = 1; JSA.reset(); try { SvC.fails && SvC.fails.clear(); } catch (x) { }
          return this.load(autoplay, startAt, true);
        }
        if (!document.hidden) toast(`Can’t play “${t.title}” — moving on`);
        return this.skipAfterFail(t);
      }
      if (tok !== this.ltok) return;
    }
    if (embedId) {
      this.isBlob = false; this.embedId = embedId; this.via = 'embed'; this.quality = 'YouTube player'; this.srcPath = { tier: 'yt', relay: 'youtube' };
      if (this.cleanTry) { this.cleanTry = false; if (!document.hidden) toast('No clean copy of this song — staying on YouTube'); }
      else if (karaokeOn(t) && !document.hidden && t.id !== this.karSaid) { this.karSaid = t.id; toast('Karaoke isn’t available for this song — it plays through YouTube'); }
      if (!DIRECT() && /Android|iPhone|iPad/i.test(navigator.userAgent)) { try { if (!sessionStorage.getItem('tt.embedHint')) { sessionStorage.setItem('tt.embedHint', '1'); setTimeout(() => toast(releasesBase() ? 'This song uses YouTube’s player in the browser. For ad-free audio with the screen off, get the Android app in Settings.' : 'This song uses YouTube’s player in the browser, so ads can appear.'), 1500); } } catch (e) { } }
      this.route('embed');
      this.srcAt = Date.now(); this.lastProgress = Date.now(); this.lastT = -1; this.pendingSeek = 0;
      UI.track(t); this.meta(t);
      try { await Embed.open(embedId, startAt, autoplay); }
      catch (e) {
        if (tok !== this.ltok) return;
        Embed.broken = true; warn('embed', e);
        if (!document.hidden) toast('The YouTube player is blocked on this network or by an ad blocker');
        return this.skipAfterFail(t);
      }
      if (tok !== this.ltok) return;
      if (autoplay) this.play(); else { this.loading = false; UI.state(); }
      return;
    }
    if (!src) return this.skipAfterFail(t);
    this.isBlob = blob;
    const wantFx = (!!S.settings.eqOn && !IS_IOS) || Party.react() || karaokeOn(t);
    if (!blob && wantFx && /saavncdn\.com/.test(src)) {
      let h0 = ''; try { h0 = new URL(src).host; } catch (e) { }
      const srv = this.badCors.has(h0) && (JSA.relays('own')[0] || JSA.relays('cfg')[0]);
      if (srv) { src = srv.wrap(src); this.audioVia = srv.id; }
    }
    if (this.cleanTry && this.via === 'saavn') { this.cleanTry = false; if (!document.hidden) toast('Clean audio — ' + (Src.describe(this.srcPath) || 'JioSaavn').toLowerCase()); }
    let host = ''; try { host = new URL(src, location.href).host; } catch (e) { }
    const fx = !!(wantFx && !t.live && this.via !== 'preview' && (blob || !this.badCors.has(host)));
    let fadeFrom = null;
    if (xfade && !fx && this.el === this.plain && !this.el.paused) { fadeFrom = this.plain; this.plain = fadeFrom === this.plainA ? this.plainB : this.plainA; this.el = this.plain; }
    this.route(fx ? 'fx' : 'plain');
    if (this.fx && this.filters.length) this.applyEq();   // karaoke and EQ follow the song that's loading
    if (karaokeOn(t) && !document.hidden && t.id !== this.karSaid) { this.karSaid = t.id; toast(fx ? '🎤 Playing in karaoke' : 'Karaoke isn’t available for this song — playing normally'); }
    const a = this.el;
    this.pendingSeek = startAt > 0 ? startAt : 0; this.srcAt = Date.now(); this.lastProgress = Date.now(); this.lastT = -1;
    a.src = src; this.applyVol();
    a.defaultPlaybackRate = a.playbackRate = t.live ? 1 : (t.source === 'podcast' ? (+S.settings.podSpeed || this.rate) : this.rate);
    const xs = this.xfSecs; this.xfSecs = 0;
    if (fadeFrom) this.crossfade(fadeFrom, a, xs || +S.settings.crossfade || 6);
    this.xfStarted = false;
    UI.track(t); this.meta(t);
    if (t.source === 'podcast' && !quiet) setTimeout(() => podFollow(t), 1200);
    if (t.live && !quiet) Radio.click(t);
    if (autoplay) this.play(); else { this.loading = false; UI.state(); }
  },
  // Finds the cleanest way to play a song, always in this order:
  //   1. free — JioSaavn (free relays & community servers), YouTube Music audio (free mirrors / the apps' direct engine)
  //   2. your servers — only when “My server” is on: your own server, then the tunetune-config.json server
  //   3. the YouTube player
  async resolve(t, tok) {
    const stale = () => tok !== this.ltok, eng = S.settings.engine, noSv = this.avoid.has('saavn');
    const sv = (x, route) => { const pk = x && Saavn.pick(x); return pk ? { src: pk.url, via: 'saavn', quality: `AAC · ${pk.kbps} kbps`, route: route || { tier: 'free', relay: 'cdn' } } : null; };
    const own = async tiers => { // JioSaavn songs carry their own link; it is refreshed only after a failure
      if (t.source !== 'saavn' || noSv) return null;
      if (tiers && t._svNo) return null;   // JioSaavn already said it doesn't have this song — don't spend backup/server requests on it
      if (tiers || this.attempts > 0 || (!t.su && !t.enc)) {
        try { const f = await Saavn.song(t.sid, tiers || ['free']); if (f) { delete t.su; t.enc = f.enc; t.hq = f.hq; if (f.su) t.su = f.su; t._r = f._r; return sv(t, t._r); } }
        catch (e) { if (e.soft) t._svNo = true; }
        if (tiers || (!t.su && !t.enc)) return null;
        // the saved link just failed and the free sources couldn't refresh it: ask the backup sources and servers
        // (in their usual order) for a fresh link first; the saved link gets one more try just before YouTube
        if (this.attempts > 0) { savedLater = true; return null; }
      }
      return sv(t, { tier: 'saved', was: t._r || null });   // link saved with the song: nothing is asked from any server now
    };
    const match = async tiers => { // the same song on JioSaavn, for chart and YouTube songs
      if (noSv || t.source === 'saavn' || t._svNo) return null;
      if (t.svSu && !tiers) return sv(t.svSu, t._svr);
      try { const m = await Saavn.match(t, tiers || ['free']); t.svSu = Saavn.urls(m); t._svr = m._r; return sv(t.svSu, t._svr); }
      catch (e) { if (e.soft) t._svNo = true; return null; }
    };
    const streams = async yid => {
      if (!yid || eng === 'player' || this.avoid.has('streams') || !(DIRECT() || eng === 'audio' || MirrorHealth.ok())) return null;
      try {
        const s = await Streams.get(yid, this.avoid, DIRECT() ? 30000 : 6000);
        return { src: s.url, via: s.via, quality: qLabel(s.mime, s.bitrate), norm: S.settings.normalize && s.loud > 0 ? clamp(Math.pow(10, -s.loud / 20), 0.25, 1) : 0, route: { tier: 'free', relay: s.via } };
      } catch (e) { if (!DIRECT() && !e.soft) MirrorHealth.bad(true); this.avoid.add('streams'); return null; }
    };
    let r, yid = '', srvTried = false, savedLater = false;
    const servers = async () => {   // your own server first, then the tunetune-config musicServers last
      if (!Src.on() || srvTried) return null; srvTried = true;
      if ((r = await own(Src.servers()))) return r; if (stale()) return null;
      return match(Src.servers());
    };
    // 1 — free sources
    if ((r = await own())) return r; if (stale()) return null;
    if (t.source === 'deezer' && (r = await match())) return r; if (stale()) return null;
    // every free route is known to be down and YouTube's free audio isn't working either: ask your servers now, not after slow timeouts
    if (Src.freeDown() && !(DIRECT() || MirrorHealth.ok())) {
      await loadBackupSources().catch(() => { }); if (stale()) return null;
      if (Src.has('mine') && ((r = await own(['mine'])) || (r = await match(['mine'])))) return r; if (stale()) return null;
      if (Src.on()) { if ((r = await servers())) return r; if (stale()) return null; }
    }
    yid = ytIdOf(t);
    if (!yid) { try { const m = await YT.ytMatch(t); if (m) yid = t.ytId = m.sid; } catch (e) { } if (stale()) return null; }
    if ((r = await streams(yid))) return r; if (stale()) return null;
    if (t.source === 'yt' && (r = await match())) return r; if (stale()) return null;
    // 1b — backup free sources (tunetune-sources.json), always on
    await loadBackupSources().catch(() => { }); if (stale()) return null;
    if (Src.has('backup')) {
      if ((r = await own(['backup']))) return r; if (stale()) return null;
      if ((r = await match(['backup']))) return r; if (stale()) return null;
    }
    // 1c — your backup servers (tunetune-sources.json → backupServers), always on, only now that every free source failed
    if (Src.has('mine')) {
      if ((r = await own(['mine']))) return r; if (stale()) return null;
      if ((r = await match(['mine']))) return r; if (stale()) return null;
    }
    // 2 — your servers, only when switched on and every free source failed
    if ((r = await servers())) return r; if (stale()) return null;
    // the saved link once more (a short network hiccup), before falling back to the YouTube player
    if (savedLater && (t.su || t.enc) && (r = sv(t, { tier: 'saved', was: t._r || null }))) return r;
    // 3 — YouTube player
    if (yid && (eng === 'player' || (eng !== 'audio' && (S.settings.ytPlayer || this.ytOnce)))) { const id = await this.pickEmbed(t, yid); if (stale()) return null; if (id) return { embedId: id }; }
    if (yid && t.source === 'yt' && !document.hidden && eng !== 'audio' && !S.settings.ytPlayer && !this.ytOnce) return 'ask';
    return null;
  },
  // “My server” was just switched on while YouTube plays: look for clean audio for this song again, from the same spot
  cleanRetry() {
    const t = this.cur; if (!t || t.live || !['saavn', 'yt', 'deezer'].includes(t.source) || this.via !== 'embed') return;
    const pos = this.loaded ? (this.el.currentTime || 0) : (this.resumeAt || 0);
    this.avoid.delete('saavn'); t._svNo = false; t.svRetry = 0; this.cleanTry = true;
    this.load(this.wantPlay, pos, true);
  },
  async pickEmbed(t, yid) {
    if (Embed.broken) return '';
    const ok = id => id && !this.avoid.has('embed:' + id);
    if (ok(yid)) return yid;
    if (!t._altsFetched) {
      t._altsFetched = true;
      try { t._alts = (await YT.songs(`${t.title} ${t.artist}`)).map(x => x.sid).filter(id => id !== yid).slice(0, 4); } catch (e) { t._alts = []; }
    }
    return (t._alts || []).find(ok) || '';
  },
  async play() {
    this.wantPlay = true; this.userPaused = false;
    if (this.ctx && this.ctx.state !== 'running') { try { await Promise.race([this.ctx.resume(), sleep(350)]); } catch (e) { } }
    const el = this.el, tok = this.ltok; clearTimeout(this.playWd);
    this.playWd = setTimeout(() => {
      if (this.wantPlay && this.ltok === tok && this.el === el && el.paused && !this.loading && this.cur && navigator.onLine && this.wdTok !== tok && Date.now() - (this.wdAt || 0) > 15000) {
        this.wdTok = tok; this.wdAt = Date.now(); warn('play did not start — reloading at the same spot'); this.load(true, el.currentTime || this.resumeAt || 0, true);
      }
    }, el === Embed ? 6000 : 3500);
    try { await el.play(); }
    catch (e) {
      if (e && e.name === 'NotAllowedError') { clearTimeout(this.playWd); this.loading = false; UI.state(); if (!document.hidden) toast('Tap play to start'); }
    }
  },
  userPause() { this.stopIntr(); this.wantPlay = false; this.userPaused = true; if (Focus.pausedBy) Focus.pausedBy = ''; this.stopFade(); this.el.pause(); },
  focusPause() { this.stopIntr(); this.wantPlay = false; this.userPaused = false; try { this.el.pause(); } catch (e) { } UI.state(); },
  duck(on) { this.duckMul = on ? 0.25 : 1; this.applyVol(); },
  interrupted() {
    this.stopIntr(); this.intrAt = Date.now(); this.intrOk = document.hidden; this.wantPlay = false;
    this.intrT = setInterval(() => this.intrTry(), 2000);
  },
  intrTry() {
    if (!this.intrAt) return;
    if (this.userPaused || !this.cur || Date.now() - this.intrAt > 5 * 60e3 || Date.now() - (Player.devAt || 0) < 4000 && (Player.devAt || 0) > this.intrAt - 2000) { UI.state(); return this.stopIntr(); }
    if (!this.el.paused) return this.stopIntr();
    if (!this.intrOk) { if (Date.now() - this.intrAt > 3500) { UI.state(); this.stopIntr(); } return; }
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => { });
    const p = this.el.play(); if (p && p.catch) p.catch(() => { });
  },
  stopIntr() { clearInterval(this.intrT); this.intrT = 0; this.intrAt = 0; this.intrOk = false; },
  route(kind) {
    if (kind === 'fx' && !this.ensureFx()) kind = 'plain';
    const target = kind === 'fx' ? this.fx : kind === 'embed' ? Embed : this.plain;
    if (target !== this.el) {
      const old = this.el; this.el = target; try { target.volume = target === Embed ? this.vol : clamp(this.vol * (this.norm || 1), 0, 1); } catch (e) { }
      old.pause(); old.removeAttribute('src'); try { old.load(); } catch (e) { }
      if (old === Embed) Embed.release();
    }
    $('#np').classList.toggle('video', kind === 'embed');
  },
  ensureFx() {
    if (this.fx) return true;
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return false;
    try {
      const a = this.mk(true); const ctx = this.ctx = new C();
      const src = ctx.createMediaElementSource(a);
      this.pre = ctx.createGain(); src.connect(this.pre);
      let n = this.pre;
      this.filters = EQ_F.map((f, i) => {
        const b = ctx.createBiquadFilter();
        b.type = i === 0 ? 'lowshelf' : i === EQ_F.length - 1 ? 'highshelf' : 'peaking';
        b.frequency.value = f; b.Q.value = 1.1; n.connect(b); n = b; return b;
      });
      this.bass = ctx.createBiquadFilter(); this.bass.type = 'lowshelf'; this.bass.frequency.value = 90; n.connect(this.bass);
      this.treble = ctx.createBiquadFilter(); this.treble.type = 'highshelf'; this.treble.frequency.value = 9000; this.bass.connect(this.treble);
      this.comp = ctx.createDynamicsCompressor(); this.treble.connect(this.comp);
      const sp = ctx.createChannelSplitter(2), mg = ctx.createChannelMerger(2);
      this.wid = ['LL', 'LR', 'RL', 'RR'].map(() => ctx.createGain());
      this.comp.connect(sp);
      this.kLow = ctx.createBiquadFilter(); this.kLow.type = 'lowpass'; this.kLow.frequency.value = 160; this.kLow.Q.value = 0.7;
      this.kGain = ctx.createGain(); this.kGain.gain.value = 0; this.comp.connect(this.kLow); this.kLow.connect(this.kGain);
      this.kGain.connect(mg, 0, 0); this.kGain.connect(mg, 0, 1);
      sp.connect(this.wid[0], 0); sp.connect(this.wid[1], 1); sp.connect(this.wid[2], 0); sp.connect(this.wid[3], 1);
      this.wid[0].connect(mg, 0, 0); this.wid[1].connect(mg, 0, 0); this.wid[2].connect(mg, 0, 1); this.wid[3].connect(mg, 0, 1);
      this.master = ctx.createGain(); mg.connect(this.master);
      this.lim = ctx.createDynamicsCompressor(); this.master.connect(this.lim); this.lim.connect(ctx.destination);
      try { const L = this.lim; L.threshold.value = -1.5; L.knee.value = 0; L.ratio.value = 20; L.attack.value = 0.002; L.release.value = 0.09; } catch (e) { }
      try { this.an = ctx.createAnalyser(); this.an.fftSize = 1024; this.an.smoothingTimeConstant = 0.72; this.lim.connect(this.an); } catch (e) { this.an = null; }
      this.fx = a; a.volume = this.vol; this.applyEq(); return true;
    } catch (e) { warn('EQ unavailable', e); return false; }
  },
  applyEq() {
    if (!this.filters.length) return;
    const st = S.settings, g = st.eqOn ? st.eq : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    this.filters.forEach((f, i) => { f.gain.value = g[i] || 0; });
    const on = !!st.eqOn;
    this.bass.gain.value = on ? +st.eqBass || 0 : 0; this.treble.gain.value = on ? +st.eqTreble || 0 : 0;
    const peak = Math.max(0, ...g) + (on ? Math.max(0, +st.eqBass || 0) * 0.7 : 0);
    this.pre.gain.value = Math.pow(10, ((on ? +st.eqPre || 0 : 0) - peak * 0.35) / 20);
    const c = this.comp, loud = on && !!st.eqLoud;
    c.threshold.value = loud ? -26 : 0; c.knee.value = loud ? 24 : 0; c.ratio.value = loud ? 4 : 1; c.attack.value = 0.004; c.release.value = 0.22;
    this.master.gain.value = Math.pow(10, ((loud ? 5 : 0) + (on ? clamp(+st.eqBoost || 0, 0, 12) : 0)) / 20);
    const k = on ? clamp(+st.eqWidth || 1, 0, 2.2) : 1;
    this.wid[0].gain.value = (1 + k) / 2; this.wid[1].gain.value = (1 - k) / 2; this.wid[2].gain.value = (1 - k) / 2; this.wid[3].gain.value = (1 + k) / 2;
    const kar = karaokeOn(this.cur) && this.el === this.fx;
    if (kar) { this.wid[0].gain.value = 1; this.wid[1].gain.value = -1; this.wid[2].gain.value = -1; this.wid[3].gain.value = 1; this.master.gain.value *= 1.25; }
    if (this.kGain) this.kGain.gain.value = kar ? 0.9 : 0;
  },
  reroute() {
    const t = this.cur; if (!t || !this.loaded || this.el === Embed || this.via === 'embed') return;
    this.load(!this.el.paused, t.live ? 0 : (this.el.currentTime || 0), true);
  },
  toggle() {
    if (!this.cur) return;
    if (this.loading && this.wantPlay) {
      this.ltok++; this.wantPlay = false; this.loading = false; this.loaded = false;
      this.resumeAt = this.el.currentTime || this.pendingSeek || 0;
      if (this.el === Embed) Embed.stop(); else this.el.pause();
      UI.state(); return;
    }
    if (!this.loaded || this.waitOnline) return this.load(true, this.resumeAt, true);
    if (this.el.paused) this.play(); else this.userPause();
  },
  pos() { return this.seekWant != null && this.seekFor === (this.cur && this.cur.id) ? this.seekWant : (this.loaded ? (this.el.currentTime || 0) : (this.resumeAt || 0)); },
  seek(s) {
    const t = this.cur; if (!t || t.live) return;
    if (t.source === 'podcast') { const pp = podProg(t.id); if (pp && pp.manual) delete pp.manual; }
    if (!this.loaded) { this.resumeAt = Math.max(0, s); return this.load(true, this.resumeAt, true); }
    const a = this.el; const to = isFinite(a.duration) ? clamp(s, 0, Math.max(0, a.duration - 0.25)) : Math.max(0, s);
    this.seekWant = to; this.seekFor = t.id; this.resumeAt = to; try { a.currentTime = to; } catch (e) { }
    if (t.source === 'podcast') { try { (S.podProg || (S.podProg = {}))[t.id] = Math.floor(to); save(); } catch (e) { } }
    try { if ('mediaSession' in navigator && navigator.mediaSession.setPositionState && isFinite(a.duration) && a.duration > 0) navigator.mediaSession.setPositionState({ duration: a.duration, position: Math.min(to, a.duration), playbackRate: a.playbackRate || 1 }); } catch (e) { }
    UI.time();
  },
  playList(list, idx = 0, from = '', shuffle = null) {
    if (!list || !list.length) return;
    this.station = null;   // Mood radio / Language bridge set theirs again right after
    if (POD_SOLO.test(from || '') && list[idx] && list[idx].source === 'podcast') { list = [list[idx]]; idx = 0; }
    if (shuffle !== null) this.shuffle = shuffle;
    this.from = from; this.failRun = 0;
    if (!S.settings.mixPods) {
      const isPod = x => x && x.source === 'podcast', start = list[idx];
      if (start && list.some(isPod) && list.some(x => !isPod(x))) { const keep = list.filter(x => isPod(x) === isPod(start)); idx = Math.max(0, keep.indexOf(start)); list = keep; }
    }
    const L = list.map(x => ({ ...x }));
    if (this.shuffle) { this.orig = L.slice(); const first = L.splice(idx, 1)[0]; this.queue = [first, ...shuf(L)]; this.i = 0; }
    else { this.orig = null; this.queue = L; this.i = idx; }
    this.load(true); UI.modes(); qRefresh();
  },
  playNext(t) {
    if (!this.cur) return this.playList([t], 0, 'Queue');
    this.queue.splice(this.i + 1, 0, { ...t }); if (this.orig) this.orig.push({ ...t });
    toast('Playing next'); qRefresh();
  },
  enqueue(t) {
    if (!this.cur) return this.playList([t], 0, 'Queue');
    this.queue.push({ ...t }); if (this.orig) this.orig.push({ ...t });
    toast('Added to queue'); qRefresh();
  },
  noteSkip() {
    const t = this.cur; if (!t || t.live || t.source === 'podcast' || this.counted || !this.loaded) return;
    if ((this.el.currentTime || 0) < 10) { S.skips = S.skips || {}; S.skips[t.id] = (S.skips[t.id] || 0) + 1; }
    if (this.station && (this.el.currentTime || 0) < 30) Stations.skipped(this.station, t);
  },
  async next(auto = false) {
    if (!auto) this.noteSkip();
    if (!this.queue.length) return;
    if (this.i < this.queue.length - 1) { this.i++; return this.load(true); }
    if (this.repeat === 'all') { this.i = 0; return this.load(true); }
    if (await this.autoExtend() && this.i < this.queue.length - 1) { this.i++; return this.load(true); }
    if (auto) { this.wantPlay = false; this.el.pause(); try { this.el.currentTime = 0; } catch (e) { } UI.state(); }
    else toast('That’s the end of the queue');
  },
  autoExtend() {
    if (this.extending) return this.extending;
    this.extending = (async () => {
      const c = this.cur;
      if (!(S.settings.autoplay || this.station) || !c || c.live || c.source === 'podcast' || c.yv) return false;
      const recent = new Set((S.history || []).slice(0, 25).map(x => x.id));
      const skipped = x => ((S.skips || {})[x.id] || 0) >= 3 || recent.has(x.id);
      const have = new Set(this.queue.map(x => x.id));
      let pool = [];
      if (this.station) { try { pool = (await Stations.more(this.station)).filter(x => !have.has(x.id) && !skipped(x)); } catch (e) { } }
      const yid = ytIdOf(c);
      if (pool.length) { }
      else if (c.source === 'saavn') { try { pool = (await YT.related(c)).filter(x => !have.has(x.id) && !skipped(x) && x.source !== 'podcast'); } catch (e) { } }
      else if (yid) { try { pool = (await YT.related({ sid: yid })).filter(x => !have.has(x.id)); } catch (e) { } }
      if (!pool.length && c.source !== 'audius') {
        try { pool = shuf((await YT.songs(`${myLangs()[0]} top songs ${YEAR}`)).filter(x => !have.has(x.id))); } catch (e) { }
      }
      if (!pool.length) {
        try {
          let a = (await Audius.trending(c.source === 'audius' ? (c.genre || '') : '')).filter(x => !have.has(x.id));
          if (!a.length) a = (await Audius.trending()).filter(x => !have.has(x.id));
          pool = shuf(a);
        } catch (e) { }
      }
      pool = notBlocked(pool).slice(0, 20);
      if (!pool.length) return false;
      this.queue.push(...pool); if (this.orig) this.orig.push(...pool);
      if (!document.hidden) toast('Autoplay — similar songs added'); qRefresh();
      return true;
    })().finally(() => { this.extending = null; });
    return this.extending;
  },
  prevTrack() {
    if (this.i > 0) { this.i--; this.load(true); }
    else if (this.repeat === 'all' && this.queue.length > 1) { this.i = this.queue.length - 1; this.load(true); }
    else if (this.loaded) this.seek(0);
  },
  prev() {
    const t = this.cur; if (!t) return;
    if (!t.live && this.loaded && this.el.currentTime > 3) { this.el.currentTime = 0; return; }
    if (this.i > 0) { this.i--; this.load(true); }
    else if (!t.live && this.loaded) this.el.currentTime = 0;
  },
  jump(i) { if (i < 0 || i >= this.queue.length) return; this.i = i; this.load(true); qRefresh(); },
  removeAt(i) {
    if (i === this.i) return;
    const t = this.queue.splice(i, 1)[0]; if (i < this.i) this.i--;
    if (this.orig && t) { const k = this.orig.findIndex(x => x.id === t.id); if (k >= 0) this.orig.splice(k, 1); }
    qRefresh();
  },
  clearUpNext() { this.queue.length = this.i + 1; if (this.orig) this.orig = this.queue.slice(); qRefresh(); toast('Up Next cleared'); },
  setShuffle(on, silent) {
    if (!on && this.smart) { this.smart = false; if (this.orig) this.orig = this.orig.filter(x => !x.sm || x === this.cur); }
    this.shuffle = on; const c = this.cur;
    if (c) {
      if (on) { this.orig = this.queue.slice(); const rest = this.queue.filter((x, k) => k !== this.i); this.queue = [c, ...shuf(rest)]; this.i = 0; }
      else if (this.orig) { const k = this.orig.findIndex(x => x.id === c.id); this.queue = this.orig; this.i = k >= 0 ? k : 0; this.orig = null; }
    }
    UI.modes(); qRefresh(); UI.drive(); if (!silent) toast(on ? 'Shuffle on · tap again for Smart Shuffle' : 'Shuffle off');
  },
  // Smart Shuffle: your list, shuffled, with songs you might like mixed in (✦). Only JioSaavn and free sources — never YouTube.
  async setSmart(on) {
    this.smart = !!on;
    if (!on) { this.queue = this.queue.filter((x, k) => k <= this.i || !x.sm); if (this.orig) this.orig = this.orig.filter(x => !x.sm); UI.modes(); qRefresh(); toast('Shuffle on'); return; }
    UI.modes(); toast('Smart Shuffle — finding songs you might like');
    const seed = this.queue.slice(this.i, this.i + 8).filter(t => t && !t.live && t.source !== 'podcast' && !t.yv);
    const have = new Set(this.queue.map(x => x.id)), recs = [];
    for (const t of seed.slice(0, 3)) {
      let r = [];
      try { r = t.source === 'saavn' ? await Saavn.related(t) : await Saavn.songs(String(t.artist || '').split(/,|&/)[0].trim()); } catch (e) { }
      for (const x of r || []) if (x && x.id && x.source !== 'yt' && !x.live && !have.has(x.id) && !S.blocked.includes(x.id) && !hiddenTag(x)) { have.add(x.id); recs.push({ ...x, sm: 1 }); }
      if (recs.length >= 12 || !this.smart) break;
    }
    if (!this.smart) return;
    if (!recs.length) { toast('No new songs to mix in right now — plain shuffle stays on'); return; }
    const picks = shuf(recs).slice(0, 10); let at = this.i + 3;
    for (const x of picks) { at = Math.min(at, this.queue.length); this.queue.splice(at, 0, x); at += 3; }
    qRefresh(); toast(`Smart Shuffle added ${plural(picks.length, 'song')} you might like ✦`);
  },
  cycleRepeat() {
    this.repeat = this.repeat === 'off' ? 'all' : this.repeat === 'all' ? 'one' : 'off';
    UI.modes(); qRefresh(); toast(this.repeat === 'off' ? 'Repeat off' : this.repeat === 'all' ? 'Repeat all' : 'Repeat this song');
  },
  ended() {
    if (this.sleepEnd === true || (this.sleepEnd === 'list' && this.i >= this.queue.length - 1)) { this.sleepEnd = false; this.wantPlay = false; UI.state(); UI.timerBtn(); toast('Sleep timer — paused'); return; }
    if (this.sleepSongs > 0 && !(this.cur && this.cur.live)) { this.sleepSongs--; UI.timerBtn(); if (!this.sleepSongs) { this.wantPlay = false; UI.state(); toast('Sleep timer — paused'); return; } }
    if (this.repeat === 'one') { this.el.currentTime = 0; this.play(); return; }
    const t = this.cur;
    if (t && t.source === 'podcast' && t.podId && this.i >= this.queue.length - 1 && this.repeat === 'off') {   // the show's next episode, even if it wasn't loaded yet
      podFollow(t, true).then(() => { if (this.cur === t) this.next(true); });
      return;
    }
    this.next(true);
  },
  // Watchdog: restarts stalled streams, resumes after network drops, retries blocked starts.
  watch() {
    const t = this.cur, a = this.el; if (!t || !this.loaded) return;
    if (this.waitOnline) { if (navigator.onLine) { this.waitOnline = false; this.load(this.wantPlay, this.resumeAt || 0, true); } return; }
    if (!this.wantPlay || !navigator.onLine) return;
    if (a === Embed && Embed.needTap) return;
    const now = Date.now();
    if (this.loading) {
      if (a.getAttribute('src') && now - this.srcAt > 25000 && a.readyState < 3) { this.loading = false; this.fail(); }
      return;
    }
    if (a.paused && !a.ended) { if (this.resumeTries < 3) { this.resumeTries++; this.play(); } return; }
    if (!a.paused && now - this.lastProgress > 15000) { this.lastProgress = now; this.recover(); }
  },
  recover() {
    const t = this.cur; if (!t) return;
    const pos = t.live ? 0 : (this.el.currentTime || 0);
    const yid = ytIdOf(t);
    if (yid && !this.isBlob && this.el !== Embed) { Streams.drop(yid); if (this.via && !['direct', 'server'].includes(this.via)) this.avoid.add(this.via); }
    this.load(true, pos, true);
  },
  setVol(v, silent) {
    v = +v; this.vol = Number.isFinite(v) ? clamp(v, 0, 1) : 1; this.applyVol();   // a damaged or odd saved value never stops the app from opening
    S.settings.volume = this.vol; if (!silent) save();
  },
  applyVol() { const d = this.duckMul == null ? 1 : this.duckMul, v = clamp(this.vol * (this.norm || 1) * d, 0, 1); if (this.fading) { this.fading.target = v; } else { this.plain.volume = v; } if (this.fx) this.fx.volume = v; Embed.volume = clamp(this.vol * d, 0, 1); },
  setRate(r) { this.rate = r; if (this.cur && !this.cur.live) this.el.playbackRate = r; toast(`Speed ${r}×`); },
  sleep(min) {
    clearTimeout(this.sleepT); this.sleepT = null; this.sleepEnd = false; this.sleepAt = 0; this.sleepSongs = 0;
    if (this.smartV0 != null) { this.smartV0 = null; try { this.applyVol(); } catch (e) { } }
    this.sleepSmart = false;
    if (typeof min === 'string' && /^s\d+$/.test(min)) { this.sleepSongs = +min.slice(1); toast('Will pause ' + sleepSongsLabel(this.sleepSongs)); UI.timerBtn(); return; }
    this.sleepClock = false;
    if (min === 'end') { this.sleepEnd = true; toast('Will pause when the current one ends'); }
    else if (min === 'list') { this.sleepEnd = 'list'; toast('Will pause when the playlist ends'); }
    else if (min === 'smart') { const m = Sleepy.minutes(); this.sleepAt = Date.now() + m * 60000; this.sleepSmart = true; this.sleepT = setTimeout(() => this.fadeOut(), m * 60000); toast(`Smart sleep: fading out slowly over the next ${m} min`); }
    else if (min && typeof min === 'object' && min.at > Date.now()) {   // a clock time (and maybe a date)
      this.sleepAt = min.at; this.sleepClock = true; const ms = min.at - Date.now();
      if (ms < 2e9) this.sleepT = setTimeout(() => this.fadeOut(), ms);   // longer waits are caught by the check in UI.slp()
      toast(`Will pause ${clockWhen(min.at)}`);
    }
    else if (min > 0) { this.sleepAt = Date.now() + min * 60000; this.sleepT = setTimeout(() => this.fadeOut(), min * 60000); toast(`Sleep timer set for ${sleepMinLabel(min)}`); }
    else toast('Sleep timer off');
    UI.timerBtn();
  },
  fadeOut() {
    if (this.fading) return; this.fading = true; clearTimeout(this.sleepT);
    const a = this.el, smart = this.smartV0 != null, v0 = smart ? this.smartV0 : a.volume; let k = 0; const vStart = a.volume;
    const iv = setInterval(() => {
      k++; a.volume = Math.max(0, vStart * (1 - k / 20));
      if (k >= 20) { clearInterval(iv); this.fading = false; this.userPause(); a.volume = v0; this.smartV0 = null; if (smart) { try { this.applyVol(); } catch (e) { } } this.sleepSmart = false; this.sleepAt = 0; this.sleepClock = false; this.sleepT = null; UI.timerBtn(); }
    }, 150);
  },
  session() {
    NativeMedia.init();
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession; const h = (n, f) => { try { ms.setActionHandler(n, f); } catch (e) { } };
    h('play', () => this.remotePlay());
    h('pause', () => this.userPause());
    h('stop', () => this.userPause());
    h('previoustrack', () => this.prev());
    h('nexttrack', () => this.next());
    h('seekto', d => this.seek(d.seekTime));
    this.seekBtns(false);
  },
  seekBtns(on) {
    if (!('mediaSession' in navigator) || this._seekOn === on) return; this._seekOn = on;
    const ms = navigator.mediaSession; const h = (n, f) => { try { ms.setActionHandler(n, f); } catch (e) { } };
    // iPhone always draws “10” on its lock-screen skip buttons (web apps can't change that), so there they jump 10 s
    // to do what they show; everywhere else they follow Settings → Podcasts
    const back = () => IS_IOS ? 10 : (+S.settings.podBack || 15), fwd = () => IS_IOS ? 10 : (+S.settings.podFwd || 30);
    h('seekbackward', on ? () => this.seek(this.pos() - back()) : null);
    h('seekforward', on ? () => this.seek(this.pos() + fwd()) : null);
    // iPhone shows one pair of side buttons: for podcasts that pair is back / forward; elsewhere episodes can skip too
    h('previoustrack', on && IS_IOS ? null : () => this.prev());
    h('nexttrack', on && IS_IOS ? null : () => this.next());
  },
  remotePlay() {
    const a = this.el; this.stopIntr && this.stopIntr();
    if (!this.cur) return;
    if (!this.loaded || this.waitOnline) return this.toggle();
    if (a !== Embed && (a.error || !a.currentSrc || a.networkState === 3)) return this.load(true, this.seekWant != null ? this.seekWant : (a.currentTime || this.resumeAt || 0), true);
    if (this.seekWant != null && a !== Embed) { try { a.currentTime = this.seekWant; } catch (e) { } }
    this.wantPlay = true; this.userPaused = false;
    try { const p = a.play(); if (p && p.catch) p.catch(err => { if (!(err && err.name === 'NotAllowedError') && this.cur) this.load(true, a.currentTime || this.resumeAt || 0, true); }); } catch (e) { }
    if (this.ctx && this.ctx.state !== 'running') this.ctx.resume().catch(() => { });
    try { navigator.mediaSession.playbackState = 'playing'; } catch (e) { }
  },
  meta(t) {
    this.seekBtns(!!(t && t.source === 'podcast'));
    const art = artOf(t, true);
    NativeMedia.sync(true);
    if (!('mediaSession' in navigator) || !window.MediaMetadata) return;
    const artwork = art.startsWith('data:image/svg') ? [{ src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' }] : [{ src: art, sizes: '512x512' }, { src: artOf(t), sizes: '256x256' }];
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.live ? 'Live Radio' : (t.album || TITLE), artwork }); } catch (e) { }
  },
  // Song length for the lock screen and notification — the same one the in-app progress bar shows. Many streams
  // don't report a length (relays, some servers), so it falls back to the length from the search results.
  durNow(fresh) {
    const a = this.el, t = this.cur; if (!t || t.live) return 0;
    const real = !fresh && this.loaded && isFinite(a.duration) && a.duration > 0 ? a.duration : 0;
    return real || (+t.duration > 0 ? +t.duration : 0);
  },
  posState() {
    NativeMedia.sync();
    const d = this.durNow(); if (!d) return;
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    try { navigator.mediaSession.setPositionState({ duration: d, playbackRate: this.el.playbackRate || 1, position: clamp(+this.pos() || 0, 0, d) }); } catch (e) { }
  },
  // Saves where you are in the queue — only when something changed, and in its own small slot (not your whole library)
  persist() {
    if (RESET) return;
    const pos = Math.floor(this.loaded ? (this.el.currentTime || 0) : (this.resumeAt || 0));
    const qk = this.queue.length + ':' + this.i + ':' + (this.cur ? this.cur.id : '') + ':' + this.repeat + ':' + this.from + ':' + (this.qVer || 0);
    if (qk === this._pk && Math.abs(pos - (this._pp || 0)) < 3) return;
    try {
      if (!this.queue.length) localStorage.removeItem('tunetune.sess');
      else {
        if (qk !== this._pk || !this._pq) { const start = Math.max(0, this.i - 50); this._pq = { q: this.queue.slice(start, start + 300).map(clean), i: this.i - start, from: this.from, rep: this.repeat }; }
        localStorage.setItem('tunetune.sess', JSON.stringify({ ...this._pq, t: pos }));
      }
      this._pk = qk; this._pp = pos;
    } catch (e) { }
  },
  restore() {
    let s = null; try { s = JSON.parse(localStorage.getItem('tunetune.sess') || 'null'); } catch (e) { }
    if (!s && S.session) { s = S.session; delete S.session; save(); }   // older versions kept it inside the library
    if (!s || !Array.isArray(s.q) || !s.q.length) return;
    this.queue = s.q; this.i = clamp(s.i || 0, 0, s.q.length - 1);
    this.resumeAt = this.cur.live ? 0 : (s.t || 0); this.from = s.from || ''; this.repeat = s.rep || 'off'; this.loaded = false; this.wantPlay = false;
    UI.track(this.cur); UI.modes(); UI.time(); UI.state();
  },
};

/* ================= UI updates ================= */
let seeking = false, npOpen = false, npPanel = null, ignorePop = 0;
const wide = () => matchMedia('(min-width: 900px)').matches;
const UI = {
  lastPos: 0,
  track(t) {
    document.body.classList.toggle('has-track', !!t); if (!t) return;
    if (t.live) { try { Tuner.follow(t); } catch (e) { } }
    const art = artOf(t), big = artOf(t, true);
    const ma = $('#m-art'); if (ma.getAttribute('src') !== art) { delete ma.dataset.fb; ma.src = art; } ma.classList.toggle('logo', !!t.live);
    $('#m-t').textContent = t.title; $('#m-s').textContent = t.artist;
    const changed = this._lid !== t.id;
    let dir = 0;
    if (changed && this._lid) { if (this._lq === Player.queue) { if (Player.i === this._li + 1 || (this._li === Player.queue.length - 1 && Player.i === 0)) dir = 1; else if (Player.i === this._li - 1 || (this._li === 0 && Player.i === Player.queue.length - 1)) dir = -1; } }
    if (changed) { this._lid = t.id; this._li = Player.i; this._lq = Player.queue; }
    this.deck();
    if (t.source !== 'yt' && Player.via !== 'embed') $('#np').classList.remove('video');
    if (dir) {
      const m = $('#mini'); m.classList.remove('m-next', 'm-prev'); void m.offsetWidth; m.classList.add(dir > 0 ? 'm-next' : 'm-prev'); clearTimeout(this.mT); this.mT = setTimeout(() => m.classList.remove('m-next', 'm-prev'), 500);
      const np = $('#np'); np.classList.remove('t-next', 't-prev'); void np.offsetWidth; np.classList.add(dir > 0 ? 't-next' : 't-prev'); clearTimeout(this.tT); this.tT = setTimeout(() => np.classList.remove('t-next', 't-prev'), 500);
    }
    const ni = $('#np-img'); if (ni.getAttribute('src') !== big) { delete ni.dataset.fb; ni.classList.remove('ld'); ni.src = big; } ni.classList.toggle('logo', !!t.live);
    if (dir) Deck.arrive(dir);
    if (dir && document.getElementById('drive')) { const w = $('#dv-artw'); if (w) { w.classList.remove('in-r', 'in-l'); void w.offsetWidth; w.classList.add(dir > 0 ? 'in-r' : 'in-l'); setTimeout(() => w.classList.remove('in-r', 'in-l'), 520); } }
    this.dlMark();
    clearTimeout(this.artT); this.artT = setTimeout(() => {
      if (!Player.cur || Player.cur.id !== t.id) return;
      if (ni.complete && ni.naturalWidth) ni.classList.add('ld');
      else { const alt = (t.art && t.art !== big) ? t.art : ph(t); delete ni.dataset.fb; ni.src = alt; }
    }, 3500);
    $('#np-bg').style.backgroundImage = `url("${art.replace(/"/g, '%22')}")`; $('#np-bg2').style.backgroundImage = `url("${art.replace(/"/g, '%22')}")`;
    if (document.getElementById('drive')) this.drive();
    if (Party.on) Party.ui();
    $('#np-t').textContent = t.title;
    $('#np-a').textContent = t.artist + (Player.previewMode ? ' · Preview' : '');
    Marquee.all();
    this.karaoke && this.karaoke();
    $('#np-from').textContent = Player.from || TITLE;
    $('#np').classList.toggle('live', !!t.live);
    document.title = `${t.title} · ${t.artist}`;
    this.like(); this.rows();
    if (npOpen) panelRefresh();
  },
  like() {
    NativeMedia.sync();
    const t = Player.cur; const on = !!(t && isLiked(t.id)); const b = $('#np-like'); if (!b) return;
    const was = b.getAttribute('aria-pressed') === 'true';
    b.innerHTML = on ? I.heartFill : I.heart; b.setAttribute('aria-pressed', String(on));
    b.classList.toggle('liked', on);
    if (on && !was) { b.classList.remove('pop', 'heartpop'); void b.offsetWidth; b.classList.add('heartpop'); setTimeout(() => b.classList.remove('heartpop'), 700); }
    const dl = $('#dv-like'); if (dl) dl.innerHTML = on ? I.heartFill : I.heart;
  },
  state() {
    const playing = Player.loaded && !Player.el.paused;
    const busy = Player.loading && Player.wantPlay;
    document.body.classList.toggle('playing', playing);
    document.body.classList.toggle('buffering', busy);
    $('#np').classList.toggle('paused', !playing && !busy);
    const ic = playing || busy ? I.pause : I.play;
    $('#m-pp').innerHTML = ic; $('#np-pp').innerHTML = ic; const dv = $('#dv-pp'); if (dv) dv.innerHTML = ic;
    const lbl = playing || busy ? 'Pause' : 'Play';
    $('#m-pp').setAttribute('aria-label', lbl); $('#np-pp').setAttribute('aria-label', lbl);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing || busy ? 'playing' : 'paused';
    if (Party.on) Party.ui();
    if (window.ttDesktop && window.ttDesktop.playing) { const on = !!(playing || busy); if (on !== this.deskOn) { this.deskOn = on; window.ttDesktop.playing(on); } }
    NativeMedia.sync();
    $('#np').classList.toggle('pod', !!(Player.cur && Player.cur.source === 'podcast'));
    const qb = $('#np-qb'); if (qb) { const h = Player.cur ? badgeHTML(Player.cur) : ''; if (qb.dataset.h !== h) { qb.dataset.h = h; qb.innerHTML = h; const x = qInfo(Player.cur); qb.className = 'qbadge t-' + x.tier; this.fitChips(); } }
    const sp = $('#np-slp'); if (sp) { const on = !!(Player.sleepAt || Player.sleepEnd || Player.sleepSongs); if (sp.classList.contains('on') !== on) { sp.classList.toggle('on', on); UI.fitChips(); } if (on) { const left = Player.sleepSongs ? plural(Player.sleepSongs, 'song') : Player.sleepEnd ? (Player.sleepEnd === 'list' ? 'List end' : 'At end') : fmt(Math.max(0, (Player.sleepAt - Date.now()) / 1000)); const lb = sp.querySelector('span'); if (lb.textContent !== left) lb.textContent = left; } }
    const et = $('#np-eqt'); if (et) { const on = S.settings.eqOn && !IS_IOS && Player.cur && !Player.cur.live; const txt = on ? eqName() : ''; if (et.dataset.t !== txt + (Player.el === Player.fx)) { et.dataset.t = txt + (Player.el === Player.fx); et.innerHTML = on ? `${I.eq}<span>${esc(txt)}</span>` : ''; et.classList.toggle('na', on && Player.el !== Player.fx); et.title = on && Player.el !== Player.fx ? 'Equalizer isn’t available for this one' : 'Equalizer: ' + txt; this.fitChips(); } }
    const aq = $('#aqbox'); if (aq) { const k = (Player.cur && Player.cur.id) + '|' + Player.quality + '|' + Player.via + '|' + S.settings.eqOn + '|' + Src.on() + '|' + Src.describe(Player.srcPath); if (aq.dataset.k !== k) { aq.dataset.k = k; setHTML(aq, aqInner()); } }
  },
  slp() { if (Player.sleepAt && Date.now() >= Player.sleepAt && !Player.fading) Player.fadeOut();
    if (Player.sleepSmart && Player.sleepAt && !Player.fading) Sleepy.ramp();
    const sp = document.getElementById('np-slp'); if (!sp) return; const on = !!(Player.sleepAt || Player.sleepEnd || Player.sleepSongs); if (sp.classList.contains('on') !== on) { sp.classList.toggle('on', on); UI.fitChips(); } const b = document.getElementById('np-btimer'); if (b) b.classList.toggle('on', on); if (on) { const left = Player.sleepSongs ? plural(Player.sleepSongs, 'song') : Player.sleepEnd ? (Player.sleepEnd === 'list' ? 'List end' : 'At end') : fmt(Math.max(0, (Player.sleepAt - Date.now()) / 1000)); const lb = sp.querySelector('span'); if (lb && lb.textContent !== left) lb.textContent = left; } },
  time() {
    this.slp();
    const a = Player.el, t = Player.cur; if (!t) return;
    const cur = Player.seekWant != null && Player.seekFor === (Player.cur && Player.cur.id) ? Player.seekWant : Player.loaded ? a.currentTime : Player.resumeAt;
    const dur = Player.loaded && isFinite(a.duration) && a.duration ? a.duration : (t.duration || 0);
    if (t.live) { $('#m-prog').style.width = '0'; const mt = $('#m-time'); if (mt) mt.textContent = 'LIVE'; }
    else {
      const p = dur ? clamp(cur / dur, 0, 1) : 0;
      $('#m-prog').style.width = (p * 100) + '%';
      const mt = $('#m-time'); if (mt) mt.textContent = dur ? `${fmt(cur)} / ${fmt(dur)}` : '';
      if (!seeking) {
        const s = $('#np-seek'); s.value = Math.round(p * 1000); s.style.setProperty('--p', (p * 100) + '%');
        $('#np-cur').textContent = fmt(cur); $('#np-rem').textContent = '-' + fmt(Math.max(0, dur - cur));
      }
    }
    if (npOpen) lyrTick(cur);
    if (window.TTX) TTX.tick(t, cur);
    if (document.getElementById('drive') && !seeking) {
      const ds = $('#dv-seek'), p = dur ? clamp(cur / dur, 0, 1) : 0;
      if (ds) { ds.value = Math.round(p * 1000); ds.style.setProperty('--p', p * 100 + '%'); $('#dv-cur').textContent = t.live ? 'LIVE' : fmt(cur); $('#dv-rem').textContent = t.live ? '' : '-' + fmt(Math.max(0, dur - cur)); }
    }
    const now = Date.now(); if (now - this.lastPos > 1000) { this.lastPos = now; Player.posState(); }
  },
  modes() {
    const sh = $('#np-shuf'); sh.classList.toggle('on', Player.shuffle); sh.classList.toggle('smart', !!Player.smart); sh.setAttribute('aria-label', Player.smart ? 'Smart Shuffle — on' : Player.shuffle ? 'Shuffle on — tap for Smart Shuffle' : 'Shuffle');
    sh.innerHTML = Player.smart ? I.shuffleSmart : I.shuffle;
    const dv = $('#dv-shuf'); if (dv) { dv.classList.toggle('on', Player.shuffle); dv.innerHTML = Player.smart ? I.shuffleSmart : I.shuffle; }
    const r = $('#np-rep'); r.classList.toggle('on', Player.repeat !== 'off'); r.innerHTML = Player.repeat === 'one' ? I.repeat1 : I.repeat;
  },
  rows() {
    const id = Player.cur && Player.cur.id;
    $$('.row[data-id]').forEach(r => {
      const on = r.dataset.id === id;
      if (on === r.classList.contains('is-cur')) return;
      r.classList.toggle('is-cur', on);
      const rt = r.querySelector('.rt'); if (!rt) return;
      const b = rt.querySelector('.bars');
      if (on && !b) rt.insertAdjacentHTML('afterbegin', BARS);
      if (!on && b) b.remove();
    });
  },
  deck() {
    const q = Player.queue, i = Player.i, wrap = Player.repeat === 'all' && q.length > 1;
    const pv = i > 0 ? q[i - 1] : wrap ? q[q.length - 1] : null, nx = i < q.length - 1 ? q[i + 1] : wrap ? q[0] : null;
    for (const [id, t] of [['dk-prev', pv], ['dk-next', nx]]) {
      const el = document.getElementById(id); if (!el) continue;
      if (t) { const u = artOf(t, true); if (el.getAttribute('src') !== u) { delete el.dataset.fb; el.src = u; } el.classList.add('show'); el.classList.toggle('logo', !!t.live); el.title = t.title; }
      else el.classList.remove('show');
    }
  },
  ytPill() {
    const b = document.getElementById('yt-pill'); if (!b) return;
    b.innerHTML = Embed.ad ? `${I.expand}<span>Ad playing — press Skip when it appears</span>` : Embed.pinned ? `${I.expand}<span>Album art</span>` : `${I.expand}<span>Show video</span>`;
  },
  ownPill() {
    const on = Src.on(), st = on ? (Src.state.cfg === 'ok' || Src.state.own === 'ok' ? 'ok' : (Src.state.cfg === 'down' || Src.state.own === 'down') && !Src.busy ? 'down' : '') : '';
    for (const b of $$('.own-pill')) {
      b.classList.toggle('on', on); b.classList.toggle('busy', !!Src.busy); b.classList.toggle('down', st === 'down');
      b.setAttribute('aria-pressed', String(on));
      b.title = !on ? 'Off — free sources, then YouTube. Tap to try your server before YouTube.' : st === 'down' ? 'On — your servers aren’t answering right now' : 'On — your server is tried before YouTube';
    }
  },
  dlMark() {
    const t = Player.cur, el = $('#np-dl'), mm = $('#m-dl'); const on = t && t.source !== 'local' && (isDl(t.id) || Offline.has(t.id)); const auto = on && !isDl(t.id);
    [el, mm].forEach(x => { if (x) { x.classList.remove('on', 'auto'); } });
    const q = $('#np-dlq'); if (q) { q.classList.toggle('on', !!on); q.classList.toggle('auto', !!auto); const sp = q.querySelector('span'); if (sp) sp.textContent = auto ? 'Offline' : 'Downloaded'; }
    this.fitChips();
  },
  timerBtn() { $('#np-btimer').classList.toggle('on', !!(Player.sleepAt || Player.sleepEnd || Player.sleepSongs)); this.drive(); this.fitChips(); },
  // the chip row under the progress bar: when it runs out of room, labels give way to icons (times never get pushed out)
  karaoke() {
    const t = Player.cur, ok = !!t && !t.live && !['podcast', 'radio'].includes(t.source), on = ok && !!S.settings.karaoke;
    const c = $('#np-kar'); if (c) c.classList.toggle('on', on && Player.el === Player.fx);
    const d = $('#dv-kar'); if (d) { d.classList.toggle('on', on); d.hidden = !ok; }
    $$('.lyb.kar').forEach(b => b.classList.toggle('on', on));
    this.fitChips();
  },
  fitChips() {
    const c = $('#np-chips'); if (!c || !npOpen) return;
    cancelAnimationFrame(this.fitR); this.fitR = requestAnimationFrame(() => {
      c.classList.remove('t1', 't2');
      if (c.scrollWidth > c.clientWidth + 1) { c.classList.add('t1'); if (c.scrollWidth > c.clientWidth + 1) c.classList.add('t2'); }
    });
  },
  drive() {
    const t = Player.cur; if (!t || !$('#drive')) return;
    const da = $('#dv-art'); const u = artOf(t, true); if (da.getAttribute('src') !== u) { delete da.dataset.fb; da.src = u; }
    const q = Player.queue, i = Player.i, wrap = Player.repeat === 'all' && q.length > 1;
    const pv = i > 0 ? q[i - 1] : wrap ? q[q.length - 1] : null, nx = i < q.length - 1 ? q[i + 1] : wrap ? q[0] : null;
    [['dv-prev', pv], ['dv-next', nx]].forEach(([id, x]) => { const el = $('#' + id); if (!el) return; if (x) { const v = artOf(x, true); if (el.getAttribute('src') !== v) { delete el.dataset.fb; el.src = v; } el.classList.add('show'); } else el.classList.remove('show'); });
    if ($('#dv-t').dataset.mqt !== t.title) $('#dv-t').textContent = t.title;
    if ($('#dv-a').dataset.mqt !== t.artist) $('#dv-a').textContent = t.artist;
    Marquee.all();
    $('#dv-pp').innerHTML = Player.loaded && !Player.el.paused ? I.pause : I.play;
    $('#dv-back').innerHTML = skipIcon(skipSecs(-1), true); $('#dv-fwd').innerHTML = skipIcon(skipSecs(1), false);
    $('#dv-like').innerHTML = isLiked(t.id) ? I.heartFill : I.heart;
    $('#dv-shuf').classList.toggle('on', Player.shuffle); $('#dv-rep').classList.toggle('on', Player.repeat !== 'off'); $('#dv-rep').innerHTML = Player.repeat === 'one' ? I.repeat1 : I.repeat;
    $('#dv-sleep').classList.toggle('on', !!(Player.sleepAt || Player.sleepEnd || Player.sleepSongs));
    const n = Player.queue[Player.i + 1]; $('#dv-up').textContent = n ? `Up next · ${n.title} — ${n.artist}` : S.settings.autoplay && !t.live ? 'Up next · Autoplay will pick similar songs' : '';
    $('#drive').classList.toggle('live', !!t.live);
    this.karaoke();
  },
  tapHint(on) {
    $('#np').classList.toggle('needtap', !!on);
    if (on) { openNP(); toast('Tap the video once to start — your browser needs one tap'); }
  },
};
let toastT;
let toastFn = null;
function toast(m, act) {
  const t = $('#toast'); if (!t) return;
  if (/^(Added|Removed|Saved|Deleted|Downloaded|Cleared|Pinned|Unpinned|Renamed|Back in)/.test(String(m))) feedback('done');
  toastFn = act && act.fn ? act.fn : null;
  t.innerHTML = `<span>${esc(m)}</span>${act && act.fn ? `<button class="tact" data-a="toastact">${esc(act.label || 'Undo')}</button>` : ''}`;
  t.classList.toggle('act', !!toastFn); t.classList.add('on'); clearTimeout(toastT);
  toastT = setTimeout(() => { t.classList.remove('on'); toastFn = null; }, act && act.fn ? (act.ms || 5000) : (act && act.ms) || 2400);
}


/* ================= Party Mode: lights, waves, torch & vibration that move with the music ================= */
const PARTY_STYLES = [['disco', 'Disco'], ['waves', 'Waves'], ['lasers', 'Lasers'], ['rings', 'Rings'], ['calm', 'Calm']];
const Party = {
  on: false, raf: 0, tr: null, lastBeat: 0, avg: 0.2, lastTorch: 0, lastBuzz: 0, hue: 0, t0: 0, kick: 0, flash: 0, buf: null, lock: null, dots: null,
  react() { return false; },
  real() { return !!(Player.an && Player.el === Player.fx && Player.loaded && !Player.el.paused); },
  open() {
    if (this.on || !Player.cur) return; this.on = true; this.t0 = performance.now();
    const st = S.settings; st.partyStyle = st.partyStyle || 'disco';
    const d = document.createElement('div'); d.id = 'party';
    d.innerHTML = `<canvas id="pcv"></canvas><div class="p-glow"></div>
      <div class="p-top"><button class="p-x" data-a="partymin" aria-label="Minimise">${I.chevDown}</button><span class="p-tag" id="p-tag"></span><button class="p-x" data-a="partyx" aria-label="Close Party Mode">${I.x}</button></div>
      <div class="p-mid"><div class="p-disc" id="p-disc"><img id="p-art" alt=""><span class="p-hole"></span></div>
        <div class="p-t" id="p-t"></div><div class="p-a" id="p-a"></div></div>
      <div class="p-ctl"><button data-a="prev" aria-label="Previous">${I.prev}</button><button class="big" data-a="toggle" id="p-pp" aria-label="Play or pause">${I.pause}</button><button data-a="next" aria-label="Next">${I.next}</button></div>
      <div class="p-styles">${PARTY_STYLES.map(([k, l]) => `<button class="pchip ${st.partyStyle === k ? 'on' : ''}" data-a="pstyle" data-s="${k}">${l}</button>`).join('')}</div>
      <div class="p-opts">${CAN_TORCH ? `<button class="popt" data-a="ptorch" id="p-torch">${I.torch}Torch</button>` : ''}${CAN_BUZZ ? `<button class="popt ${S.settings.partyBuzz ? 'on' : ''}" data-a="pbuzz" id="p-buzz">${I.pulse}Vibrate</button>` : ''}</div>`;
    document.body.appendChild(d); requestAnimationFrame(() => d.classList.add('on'));
    this.ui(); this.size(); addEventListener('resize', this.onResize = () => this.size());
    try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { this.lock = l; }).catch(() => { }); } catch (e) { }
    if (Player.filters.length) Player.applyEq();
    if (!S.partySeen) { S.partySeen = 1; save(); setTimeout(() => toast('Flashing lights — pick “Calm” for gentle colours', { ms: 4500 }), 900); }
    const loop = now => { if (!this.on) return; this.frame(now); this.raf = requestAnimationFrame(loop); };
    this.raf = requestAnimationFrame(loop); buzz();
  },
  close() {
    if (!this.on) return; this.on = false; cancelAnimationFrame(this.raf); this.torchOff();
    removeEventListener('resize', this.onResize); try { this.lock && this.lock.release(); } catch (e) { } this.lock = null;
    try { if (document.fullscreenElement) document.exitFullscreen(); } catch (e) { }
    const d = $('#party'); if (d) { d.classList.remove('on'); setTimeout(() => d.remove(), 420); }
    if (Player.filters.length) Player.applyEq();
    if (IS_IOS && Player.el === Player.fx && Player.loaded) setTimeout(() => Player.reroute(), 300);
  },
  ui() {
    const t = Player.cur, d = $('#party'); if (!t || !d) return;
    const a = $('#p-art'), u = artOf(t, true); if (a.getAttribute('src') !== u) { delete a.dataset.fb; a.src = u; }
    $('#p-t').textContent = t.title; $('#p-a').textContent = t.artist;
    const playing = Player.loaded && !Player.el.paused; $('#p-pp').innerHTML = playing ? I.pause : I.play; d.classList.toggle('paused', !playing);
    $('#p-tag').textContent = Player.el === Embed ? 'Lights follow the beat' : this.real() ? 'Lights react to the music' : 'Lights follow the beat';
  },
  size() { const c = $('#pcv'); if (!c) return; const r = Math.min(2, devicePixelRatio || 1) * (innerWidth * innerHeight > 1.5e6 ? 0.6 : 0.8); c.width = Math.round(innerWidth * r); c.height = Math.round(innerHeight * r); this.dots = null; },
  levels(now) {
    if (this.real()) {
      const an = Player.an; if (!this.buf || this.buf.length !== an.frequencyBinCount) this.buf = new Uint8Array(an.frequencyBinCount);
      an.getByteFrequencyData(this.buf); const b = this.buf, avg = (a, z) => { let s2 = 0; for (let i = a; i < z; i++) s2 += b[i]; return s2 / (z - a) / 255; };
      let flux = 0; const pv = this.prevBuf || (this.prevBuf = new Uint8Array(b.length));
      for (let i = 1; i < 170; i++) { const d = b[i] - pv[i]; if (d > 0) flux += d * (i < 12 ? 1.6 : 1); } pv.set(b); flux /= 255 * 170;
      return { bass: avg(1, 7), mid: avg(7, 60), high: avg(60, 200), spec: b, real: true, flux };
    }
    const playing = Player.loaded && !Player.el.paused, t = (now - this.t0) / 1000, bpm = 118, ph = (t * bpm / 60) % 1;
    if (!playing) return { bass: 0.08, mid: 0.1 + 0.05 * Math.sin(t), high: 0.06, real: false };
    const kick = Math.pow(Math.max(0, Math.cos(ph * Math.PI * 2)), 8);
    return { bass: 0.15 + kick * 0.8, mid: 0.35 + 0.2 * Math.sin(t * 2.1) + 0.1 * Math.sin(t * 5.3), high: 0.25 + 0.2 * Math.abs(Math.sin(t * 7.7)), real: false };
  },
  beat(now) {
    this.kick = 1;
    const calm = S.settings.partyStyle === 'calm';
    if (!calm) this.flash = Math.min(0.16, this.flash + 0.12);
    if (this.tr && !calm && !document.hidden && now - this.lastTorch > 500) {
      if (Date.now() - this.torchAt > 5 * 60e3) { this.torchOff(); toast('Torch switched off after 5 minutes to keep your phone cool'); }
      else { this.lastTorch = now; const tr = this.tr; const bad = () => { this.torchErr = (this.torchErr || 0) + 1; if (this.torchErr >= 2) { this.torchOff(); toast('Torch stopped — this phone didn’t respond reliably'); } };
        tr.applyConstraints({ advanced: [{ torch: true }] }).catch(bad); setTimeout(() => { if (this.tr === tr) tr.applyConstraints({ advanced: [{ torch: false }] }).catch(bad); }, 80); }
    }
    if (S.settings.partyBuzz && now - this.lastBuzz > 300) { this.lastBuzz = now; Haptic.tap(calm ? 12 : 28); }
  },
  frame(now) {
    if (document.hidden) return;
    const L = this.levels(now), t = (now - this.t0) / 1000, style = S.settings.partyStyle || 'disco', calm = style === 'calm';
    this.avg = this.avg * 0.93 + L.bass * 0.07;
    this.mel = (this.mel || 0) * 0.9 + L.mid * 0.1;
    if (L.real) {
      const H = this.fh || (this.fh = []); H.push(L.flux); if (H.length > 43) H.shift();
      const m = H.reduce((a, b) => a + b, 0) / H.length, sd = Math.sqrt(H.reduce((a, b) => a + (b - m) * (b - m), 0) / H.length);
      if (L.flux > m + 1.45 * sd && L.flux > 0.012 && now - this.lastBeat > 240) { this.lastBeat = now; this.beat(now); }
    } else if (L.bass > this.avg * 1.28 && L.bass > 0.32 && now - this.lastBeat > 290) { this.lastBeat = now; this.beat(now); }
    const still = !(Player.loaded && !Player.el.paused); this.tq = (this.tq || 0) + (still ? 0 : 16);
    this.kick *= 0.88; this.flash *= 0.85; if (!still) this.hue = (this.hue + (calm ? 0.15 : 0.25 + L.bass * 1.2 + this.mel * 2.2)) % 360;
    const disc0 = document.getElementById('p-disc'); if (disc0) disc0.style.setProperty('--k', String((1 + this.kick * (calm ? 0.02 : 0.07) + L.bass * 0.03).toFixed(3)));
    const c = $('#pcv'); if (!c) return; const g = c.getContext && c.getContext('2d'); if (!g) return;
    const W = c.width, H = c.height; const tt = this.tq / 1000;
    const hsl = (h, sat, l, a) => `hsla(${(h % 360 + 360) % 360},${sat}%,${l}%,${a})`;
    g.globalCompositeOperation = 'source-over';
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, hsl(this.hue + 220, 60, 6 + L.bass * 6, 1)); bg.addColorStop(1, hsl(this.hue + 300, 70, 4 + L.mid * 6, 1));
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    let cx = W / 2, cy = H * 0.42; const R = Math.min(W, H);
    const dk = document.getElementById('p-disc'); if (dk) { const r = dk.getBoundingClientRect(), k = W / innerWidth; cx = (r.left + r.width / 2) * k; cy = (r.top + r.height / 2) * k; this.discR = r.width / 2 * k; }
    if (style === 'disco' || calm) {
      const n = calm ? 4 : 6;
      for (let i = 0; i < n; i++) {
        const a = tt * (calm ? 0.12 : 0.45) + i * (Math.PI * 2 / n), x = cx + Math.cos(a) * W * 0.36, y = cy + Math.sin(a * 1.3) * H * 0.3;
        const r = R * (calm ? 0.55 : 0.32 + L.bass * 0.25), gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, hsl(this.hue + i * (360 / n), 95, 60, calm ? 0.28 : 0.38 + L.mid * 0.3)); gr.addColorStop(1, hsl(this.hue + i * 60, 90, 50, 0));
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      if (!calm) {
        if (!this.dots) this.dots = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), s: 0.4 + Math.random(), p: Math.random() * 6 }));
        for (const d2 of this.dots) {
          const x = ((d2.x + tt * 0.03 * d2.s) % 1) * W, y = d2.y * H, tw = 0.5 + 0.5 * Math.sin(tt * 6 * d2.s + d2.p);
          g.fillStyle = hsl(this.hue + d2.p * 40, 100, 80, 0.15 + tw * L.high * 0.9); g.beginPath(); g.arc(x, y, R * 0.006 * (1 + d2.s), 0, Math.PI * 2); g.fill();
        }
      }
    } else if (style === 'waves') {
      for (let k = 0; k < 6; k++) {
        g.beginPath(); const amp = H * (0.04 + L.mid * 0.12 + this.kick * 0.035) * (1 - k * 0.08), base = H * (0.22 + k * 0.12);
        for (let x = 0; x <= W; x += 4) { const u = x / W; const y = base + Math.sin(u * Math.PI * (1.6 + k * 0.35) + tt * (0.9 + k * 0.22)) * amp * (0.75 + 0.25 * Math.sin(u * Math.PI)); x ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.strokeStyle = hsl(this.hue + k * 40, 95, 60, 0.35 + L.bass * 0.4); g.lineWidth = R * (0.004 + L.bass * 0.01); g.stroke();
      }
    } else if (style === 'lasers') {
      const n = 10, ox = [W * 0.1, W * 0.9], sweep = Math.sin(tt * 0.9) * 0.6;
      for (const o of ox) for (let i = 0; i < n; i++) {
        const a = -Math.PI / 2 + (i - n / 2) * 0.09 + sweep * (o < cx ? 1 : -1);
        g.strokeStyle = hsl(this.hue + i * 18 + (o < cx ? 0 : 160), 100, 60, 0.12 + L.high * 0.55); g.lineWidth = R * 0.004;
        g.beginPath(); g.moveTo(o, H); g.lineTo(o + Math.cos(a) * H * 1.4, H + Math.sin(a) * H * 1.4); g.stroke();
      }
    } else if (style === 'rings') {
      const spec = L.spec, N = 72, base = (this.discR || R * 0.2) * 1.12;
      for (let i = 0; i < N; i++) {
        const v = spec ? spec[2 + Math.floor(i * 1.6)] / 255 : (0.3 + 0.7 * Math.abs(Math.sin(tt * 3 + i * 0.4))) * (0.4 + L.bass * 0.6);
        const a = (i / N) * Math.PI * 2 + tt * 0.2, r1 = base + R * 0.02, r2 = r1 + R * (0.02 + v * 0.18);
        g.strokeStyle = hsl(this.hue + i * 5, 95, 62, 0.75); g.lineWidth = R * 0.008;
        g.beginPath(); g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2); g.stroke();
      }
      for (let k = 1; k <= 3; k++) { g.strokeStyle = hsl(this.hue + k * 90, 90, 60, 0.18 * (1 - this.kick * 0.5)); g.lineWidth = R * 0.003; g.beginPath(); g.arc(cx, cy, base * (1 + k * 0.5 + this.kick * 0.15 * k), 0, Math.PI * 2); g.stroke(); }
    }
    if (this.flash > 0.01) { g.globalCompositeOperation = 'source-over'; g.fillStyle = hsl(this.hue + 180, 100, 85, this.flash); g.fillRect(0, 0, W, H); }
    const gl = document.querySelector('#party .p-glow'); if (gl) { gl.style.setProperty('--h', String(Math.round(this.hue))); gl.style.setProperty('--gx', (cx / W * 100).toFixed(1) + '%'); gl.style.setProperty('--gy', (cy / H * 100).toFixed(1) + '%'); }
  },
  async torch() {
    if (this.tr) { this.torchOff(); toast('Torch off'); return; }
    try {
      const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      const tr = st.getVideoTracks()[0]; const cap = tr && tr.getCapabilities ? tr.getCapabilities() : {};
      if (!cap.torch) { st.getTracks().forEach(x => x.stop()); return toast('This browser can’t control the torch on this device'); }
      this.tr = tr; this.torchAt = Date.now(); this.torchErr = 0; const b = $('#p-torch'); if (b) b.classList.add('on'); toast('Torch flashes with the beat (switches off by itself after 5 minutes)');
    } catch (e) { toast('Allow camera access to flash the torch (only the light is used)'); }
  },
  torchOff() { if (this.tr) { try { this.tr.applyConstraints({ advanced: [{ torch: false }] }).catch(() => { }); } catch (e) { } try { this.tr.applyConstraints({ advanced: [{ torch: false }] }).catch(() => { }); this.tr.stop(); } catch (e) { } } this.tr = null; const b = $('#p-torch'); if (b) b.classList.remove('on'); },
};

/* ================= shell & now playing ================= */
const CAN_AIRPLAY = !!window.WebKitPlaybackTargetAvailabilityEvent;
const CAN_CAST = !CAN_AIRPLAY && typeof HTMLMediaElement !== 'undefined' && 'remote' in HTMLMediaElement.prototype && !IS_DESKTOP;
// Home · Songs · Search (in the centre) · Podcasts · Library — browsing (the old Explore tab) lives under the search bar, like Spotify and Apple Music
const TAB_DEF = { home: ['Home', 'home'], songs: ['Songs', 'music'], search: ['Search', 'search'], podcasts: ['Podcasts', 'mic'], radio: ['Radio', 'radio'], library: ['Library', 'library'] };
const TAB_ORDER = ['home', 'songs', 'search', 'podcasts', 'radio', 'library'];   // Radio sits before Library when it's switched on
const tabOn = k => (k !== 'songs' || S.settings.tabSongs !== false) && (k !== 'radio' || !!S.settings.tabRadio);
// your order from Settings → Arrange tabs; a tab it doesn't list yet goes back to its usual place
function tabOrder() {
  const mine = (Array.isArray(S.settings.tabOrder) ? S.settings.tabOrder : []).filter((k, i, a) => TAB_ORDER.includes(k) && a.indexOf(k) === i);
  const out = mine.slice();
  TAB_ORDER.forEach((k, i) => { if (out.includes(k)) return; const after = TAB_ORDER.slice(i + 1).find(x => out.includes(x)); out.splice(after ? out.indexOf(after) : out.length, 0, k); });
  return out;
}
const TABS = tabOrder().filter(tabOn).map(k => [k, ...TAB_DEF[k]]);
function splash() {
  if (!S.settings.motion || S.settings.splash === false || document.getElementById('splash')) return;
  const d = document.createElement('div'); d.id = 'splash';
  d.innerHTML = `<div class="sp-half top"></div><div class="sp-half bot"></div><div class="sp-in"><div class="sp-logo">${logoSvg('sp-mark')}</div><b class="sp-word">${esc(TITLE)}</b></div>`;
  document.body.appendChild(d);
  setTimeout(() => d.classList.add('open'), 820); setTimeout(() => d.remove(), 1500);
}
function buildShell() {
  $('#tabs').innerHTML = `<div class="brand" data-a="logotap"><img src="icons/icon-192.png" alt="">${TITLE}</div>` +
    TABS.map(([k, l, ic]) => `<button class="tab" data-tab="${k}">${I[ic]}<span>${l}</span></button>`).join('') +
    `<button class="tab tset" data-a="go" data-v="settings">${I.gear}<span>Settings</span></button>`;
  $('#mini').innerHTML = `<span class="m-aw"><img class="m-art" id="m-art" alt=""><span class="m-ring"></span></span><div class="m-txt"><div class="m-t" id="m-t">Not Playing</div><span class="dlbadge" id="m-dl">${I.dlok}</span><div class="m-s" id="m-s"></div></div>
    <span class="m-time" id="m-time"></span>
    <button class="ib m-pv" data-a="prev" aria-label="Previous">${I.prev}</button>
    <button class="ib" id="m-pp" data-a="toggle" aria-label="Play">${I.play}</button>
    <button class="ib" data-a="next" aria-label="Next">${I.next}</button><div class="m-prog" id="m-prog"></div>`;
  const v0 = Math.round((S.settings.volume == null ? 1 : S.settings.volume) * 100);
  $('#np').innerHTML = `<div class="np-bg" id="np-bg"></div><div class="np-bg np-bg2" id="np-bg2"></div><div class="np-shade"></div>
  <div class="np-in">
    <div class="np-top"><span class="grab"></span>
      <button class="np-ib" data-a="npclose" aria-label="Close Now Playing">${I.chevDown}</button>
      <div class="np-from"><span>Playing from</span><b id="np-from"></b></div>
      <button class="np-ib" data-a="npmore" aria-label="More options">${I.more}</button></div>
    <div class="np-stage">
      <div class="np-art" id="np-deck"><img class="dk dk-prev" id="dk-prev" alt="Previous" data-a="deckprev"><img id="np-img" alt=""><img class="dk dk-next" id="dk-next" alt="Next" data-a="decknext"><div class="burst" aria-hidden="true">${I.heartFill}</div><div id="ytbox"><div id="ytp"></div></div><button class="art-info" id="np-info" data-a="npinfo" aria-label="Song info">${I.info}</button><div class="yt-bar">${WORKERS_ON ? '<button class="own-pill" id="own-pill" data-a="ownsrc" aria-pressed="false" aria-label="My server"><span class="osw"><i></i></span><span class="own-l">My server</span></button>' : ''}<button class="yt-pill" id="yt-pill" data-a="ytfull">${I.expand}<span>Show video</span></button></div><p class="np-tap">Tap the video to start playing</p></div>
      <div class="ly-bar" id="ly-tools"></div><div class="np-panel" id="np-lyr"></div>
      <div class="np-panel" id="np-q"></div>
    </div>
    <div class="np-meta"><div class="np-tt"><div class="np-t" id="np-t"></div><span class="dlbadge" id="np-dl">${I.dlok}</span><div class="np-a" id="np-a" data-a="npartist"></div></div>
      <button class="np-ib" id="np-party" data-a="party" aria-label="Party Mode">${I.disco}</button><button class="np-ib" id="np-share" data-a="npshare" aria-label="Share">${I.share}</button><button class="np-ib" id="np-like" data-a="nplike" aria-label="Favorite">${I.heart}</button></div>
    <div class="scrub"><input class="rng" id="np-seek" type="range" min="0" max="1000" step="1" value="0" aria-label="Seek">
      <div class="times"><span id="np-cur">0:00</span><div class="tchips" id="np-chips"><span class="livepill">● LIVE</span><span class="qbadge" id="np-qb" data-a="aq" role="button" tabindex="0" aria-label="Audio quality"></span><button class="slpill" id="np-slp" data-a="sleep" aria-label="Sleep timer">${I.timer}<span></span></button><button class="eqtag" id="np-eqt" data-a="eq" aria-label="Equalizer"></button><button class="karpill" id="np-kar" data-a="karaoke" aria-label="Karaoke is on">${I.mic}<span>Karaoke</span></button><button class="dlpill" id="np-dlq" data-a="dlinfo" aria-label="Offline status">${I.offline}<span></span></button></div><span id="np-rem">-0:00</span></div></div>
    <div class="ctrl">
      <button class="np-ib c-s" id="np-shuf" data-a="shuffle" aria-label="Shuffle">${I.shuffle}</button>
      <button class="np-ib c-k" data-a="skipb" aria-label="Skip back">${skipIcon(S.settings.podBack || 15, true)}</button>
      <button class="np-ib c-m" data-a="prev" aria-label="Previous">${I.prev}</button>
      <button class="np-ib c-p" id="np-pp" data-a="toggle" aria-label="Play">${I.play}</button>
      <button class="np-ib c-m" data-a="next" aria-label="Next">${I.next}</button>
      <button class="np-ib c-k" data-a="skipf" aria-label="Skip forward">${skipIcon(S.settings.podFwd || 30, false)}</button>
      <button class="np-ib c-s" id="np-rep" data-a="repeat" aria-label="Repeat">${I.repeat}</button></div>
    ${IS_IOS ? '' : `<div class="vol">${I.volLow}<input class="rng" id="np-vol" type="range" min="0" max="100" value="${v0}" style="--p:${v0}%" aria-label="Volume">${I.volHigh}</div>`}
    <div class="np-bot">
      <button class="np-ib" id="np-blyr" data-a="panel" data-p="lyr" aria-label="Lyrics">${I.lyrics}</button>
      <button class="np-ib" id="np-beq" data-a="eq" aria-label="Equalizer">${I.eq}</button>
      <button class="np-ib" id="np-btimer" data-a="sleep" aria-label="Sleep timer">${I.timer}</button>
      ${CAN_AIRPLAY || CAN_CAST ? `<button class="np-ib" id="np-bcast" data-a="cast" aria-label="${CAN_AIRPLAY ? 'AirPlay' : 'Cast'}">${CAN_AIRPLAY ? I.airplay : I.cast}</button>` : ''}
      <button class="np-ib" id="np-bq" data-a="panel" data-p="q" aria-label="Queue">${I.queue}</button></div>
  </div>`;
}
const showEq = () => S.settings.btnEq !== undefined && S.settings.btnEq !== null ? !!S.settings.btnEq : false;   // hidden by default on every device — Settings → Player → Equalizer button shows it
function npButtons() {
  const np = $('#np'); if (!np) return; const s = S.settings;
  np.classList.toggle('no-party', s.btnParty === false);
  np.classList.toggle('no-eq', !showEq());
  np.classList.toggle('no-cast', s.btnCast === false);
  np.classList.toggle('no-info', s.btnInfo === false);
}
function openNP() {
  if (!Player.cur || npOpen) return;
  npOpen = true; setTimeout(() => { UI.fitChips(); Marquee.all(); }, 60); $('#np').classList.add('open'); document.body.classList.add('np-open'); history.pushState({ np: 1 }, '');
  UI.time(); panelRefresh();
  try { if (Tour.on) Tour.end(true); const a = $('#tourask'); if (a) a.remove(); Tour.onPage('np'); } catch (e) { }
}
function closeNP(fromPop) {
  if (!npOpen) return;
  npOpen = false; $('#np').classList.remove('open'); document.body.classList.remove('np-open');
  try { if (Tour.on === 'np') Tour.end(true); const a = $('#tourask.np'); if (a) a.remove(); } catch (e) { }
  if (!fromPop) { ignorePop++; history.back(); }
}
function togglePanel(p) {
  npPanel = wide() ? p : (npPanel === p ? null : p);
  const np = $('#np');
  np.classList.toggle('p-lyr', npPanel === 'lyr'); np.classList.toggle('p-q', npPanel === 'q');
  $('#np-blyr').classList.toggle('on', npPanel === 'lyr'); $('#np-bq').classList.toggle('on', npPanel === 'q');
  panelRefresh();
}
function panelRefresh() {
  const p = npPanel || (wide() ? 'lyr' : null);
  if (p === 'lyr') loadLyrics();
  if (p === 'q') renderQueue();
}
const qRefresh = () => { Player.qVer = (Player.qVer || 0) + 1; UI.deck(); if (npOpen && npPanel === 'q') renderQueue(); if ($('#drive')) UI.drive(); };
const npMsg = (ic, title, d) => `<div class="np-msg">${I[ic]}<b>${esc(title)}</b><p>${esc(d)}</p></div>`;

let lyrState = null, lyrIdx = -1, lyrHold = 0;
const INDIC = [[0x0900, 'hi', 'Hindi'], [0x0980, 'bn', 'Bengali'], [0x0A00, 'pa', 'Punjabi'], [0x0A80, 'gu', 'Gujarati'], [0x0B00, 'or', 'Odia'], [0x0B80, 'ta', 'Tamil'], [0x0C00, 'te', 'Telugu'], [0x0C80, 'kn', 'Kannada'], [0x0D00, 'ml', 'Malayalam']];
function lyrScript(txt) {
  const c = {}; for (const ch of String(txt || '')) { const cp = ch.codePointAt(0); if (cp >= 0x0900 && cp < 0x0D80) { const b = cp & 0xFF80; c[b] = (c[b] || 0) + 1; } }
  const best = Object.entries(c).sort((x, y) => y[1] - x[1])[0]; if (!best || best[1] < 6) return null;
  return INDIC.find(x => x[0] === +best[0]) || null;
}
const TL_V = { 5: 'a', 6: 'aa', 7: 'i', 8: 'ee', 9: 'u', 10: 'oo', 11: 'ru', 14: 'e', 15: 'e', 16: 'ai', 18: 'o', 19: 'o', 20: 'au' };
const TL_M = { 0x3E: 'aa', 0x3F: 'i', 0x40: 'ee', 0x41: 'u', 0x42: 'oo', 0x43: 'ru', 0x46: 'e', 0x47: 'e', 0x48: 'ai', 0x4A: 'o', 0x4B: 'o', 0x4C: 'au', 0x57: 'au' };
const TL_C = { 0x15: 'k', 0x16: 'kh', 0x17: 'g', 0x18: 'gh', 0x19: 'ng', 0x1A: 'ch', 0x1B: 'chh', 0x1C: 'j', 0x1D: 'jh', 0x1E: 'nj', 0x1F: 't', 0x20: 'th', 0x21: 'd', 0x22: 'dh', 0x23: 'n',
  0x24: 't', 0x25: 'th', 0x26: 'd', 0x27: 'dh', 0x28: 'n', 0x29: 'n', 0x2A: 'p', 0x2B: 'ph', 0x2C: 'b', 0x2D: 'bh', 0x2E: 'm', 0x2F: 'y', 0x30: 'r', 0x31: 'r', 0x32: 'l', 0x33: 'l', 0x34: 'zh', 0x35: 'v', 0x36: 'sh', 0x37: 'sh', 0x38: 's', 0x39: 'h' };
const TL_TAMIL = { 0x15: 'k', 0x1A: 's', 0x1F: 't', 0x24: 'th', 0x2A: 'p', 0x31: 'r', 0x1E: 'nj' };
function translit(str) {
  const out = []; const a = [...String(str || '')];
  for (let i = 0; i < a.length; i++) {
    const cp = a[i].codePointAt(0);
    if (cp < 0x0900 || cp >= 0x0D80) { out.push(a[i]); continue; }
    const base = cp & 0xFF80, o = cp - base, tamil = base === 0x0B80, deva = base === 0x0900;
    if (TL_V[o]) { out.push(TL_V[o]); continue; }
    if (o === 0x02) { out.push(tamil ? 'm' : 'n'); continue; } if (o === 0x03) { out.push(tamil ? 'k' : 'h'); continue; } if (o === 0x01) { out.push('n'); continue; }
    if (o >= 0x66 && o <= 0x6F) { out.push(String(o - 0x66)); continue; }
    if (o === 0x64 || o === 0x65) { out.push(o === 0x64 ? ',' : '.'); continue; }
    let c = (tamil && TL_TAMIL[o]) || TL_C[o];
    if (c) {
      let j = i + 1; if (a[j] && (a[j].codePointAt(0) - base) === 0x3C) j++;
      const nx = a[j] ? a[j].codePointAt(0) - base : -1, inBlock = a[j] && (a[j].codePointAt(0) & 0xFF80) === base;
      if (inBlock && nx === 0x4D) { out.push(c); i = j; continue; }
      if (inBlock && TL_M[nx]) { out.push(c + TL_M[nx]); i = j; if (a[i + 1] && (a[i + 1].codePointAt(0) - base) === 0x57) i++; continue; }
      const end = !a[j] || !/[\u0900-\u0D7F]/.test(a[j]);
      out.push(c + (deva && end && i > 0 ? '' : 'a')); i = j - 1; continue;
    }
  }
  return out.join('').replace(/\s+/g, ' ');
}
async function translateLines(lines, from) {
  const uniqL = [...new Set(lines.filter(x => x && x.trim()))]; const map = new Map(); const chunks = []; let cur = [];
  for (const l of uniqL) { if ((cur.join('\n') + '\n' + l).length > 420 && cur.length) { chunks.push(cur); cur = []; } cur.push(l); }
  if (cur.length) chunks.push(cur);
  for (const ch of chunks) {
    const j = await getJSON('https://api.mymemory.translated.net/get?' + new URLSearchParams({ q: ch.join('\n'), langpair: `${from}|en` }), 12000);
    const txt = j && j.responseData && j.responseData.translatedText; if (!txt || j.responseStatus >= 400 || /MYMEMORY WARNING|QUERY LENGTH/i.test(txt)) throw new Error('translation limit');
    const parts = txt.split(/\n/); if (parts.length === ch.length) ch.forEach((l, k) => map.set(l, decodeEnt(parts[k]).trim())); else map.set(ch.join('\n'), decodeEnt(txt));
  }
  return lines.map(l => map.get(l) || '');
}
function lyrBar(r) {
  const sc = lyrScript((r.synced || []).map(x => x.text).join(' ') || r.plain || ''); const m = S.settings.lyrMode || 'orig';
  const b = (k, label, ic) => `<button class="lyb ${m === k ? 'on' : ''}" data-a="lyrmode" data-m="${k}">${ic ? I[ic] : ''}${label}</button>`;
  const kt = Player.cur, kOk = S.settings.karaokeLyr !== false && kt && !kt.live && !['podcast', 'radio'].includes(kt.source);
  const sing = r.synced && r.synced.length ? `<button class="lyb sga" data-a="singopen" aria-label="Sing Along">${I.lyrics}<span>Sing Along</span></button>` : '';
  return `<div class="ly-bar"><button class="lyb lyc" data-a="copylyr" aria-label="Copy lyrics">${I.copy}<span>Copy</span></button>${sing}${window.TTX ? TTX.lyrButtons(r) : ''}${kOk ? `<button class="lyb kar ${S.settings.karaoke ? 'on' : ''}" data-a="karaoke" aria-label="Karaoke">${I.mic}<span>Karaoke</span></button>` : ''}${sc ? `<div class="lyseg" role="tablist">${b('orig', sc[2]) + b('latin', 'Aa English') + b('en', 'Translate', 'translate')}</div>` : ''}</div>`;
}
function lyrLine(r, k, text) {
  const m = S.settings.lyrMode || 'orig'; if (!text) return '♪';
  if (m === 'latin' && lyrScript(r.synced ? r.synced.map(x => x.text).join(' ') : r.plain)) return esc(translit(text));
  if (m === 'en' && r.tr && r.tr[k]) return `${esc(text)}<small class="ly-tr">${esc(r.tr[k])}</small>`;
  return esc(text);
}
function renderLyrics() {
  const box = $('#np-lyr'), r = lyrState; if (!box || !r) return;
  if (r.synced && r.synced.length) {
    $('#ly-tools').innerHTML = lyrBar(r).replace(/^<div class="ly-bar">|<\/div>$/g, '');
    box.innerHTML = `<div>${r.synced.map((l, k) => `<p class="ly" data-a="lyseek" data-t="${l.t}">${lyrLine(r, k, l.text)}</p>`).join('')}<p class="ly-src">Lyrics from LRCLIB${(S.settings.lyrMode === 'en' && r.tr) ? ' · translation by MyMemory' : ''}</p></div>`;
    lyrIdx = -1; lyrTick(Player.loaded ? Player.el.currentTime : 0, true);
  } else if (r.plain) {
    const L = r.plain.split('\n');
    $('#ly-tools').innerHTML = lyrBar(r).replace(/^<div class="ly-bar">|<\/div>$/g, '');
    box.innerHTML = `<div class="ly-plain">${L.map((l, k) => lyrLine(r, k, l) === '♪' ? '' : lyrLine(r, k, l)).join('\n')}</div><p class="ly-src">Lyrics from LRCLIB</p>`;
  }
}
async function loadLyrics() {
  const box = $('#np-lyr'); const t = Player.cur;
  if (!t) { box.innerHTML = ''; return; }
  if (lyrState && lyrState.id === t.id) return;
  lyrState = { id: t.id }; lyrIdx = -1; const tools = $('#ly-tools'); if (tools) tools.innerHTML = '';
  if (t.live) { box.innerHTML = npMsg('radio', 'Live radio', 'Lyrics aren’t available for live stations.'); return; }
  if (t.source === 'podcast') { if (tools) tools.innerHTML = ''; box.innerHTML = `<div class="ly-notes"><b>${esc(t.title)}</b><p class="ly-meta"><span>${esc([t.artist, fmtDate(t.date)].filter(Boolean).join(' · '))}</span>${t.desc ? `<button class="ly-copy" data-a="copylyr" aria-label="Copy notes">${I.copy}Copy</button>` : ''}</p><div class="ly-plain">${esc(t.desc || 'No episode notes for this one.')}</div>${t.desc ? `<p class="ly-src"><button class="ly-copy" data-a="copylyr">${I.copy}Copy notes</button></p>` : ''}</div>`; box.scrollTop = 0; return; }
  box.innerHTML = '<div class="np-msg"><div class="spin light"></div></div>';
  let r = null; try { r = await Lyrics.get(t); } catch (e) { }
  if (!Player.cur || Player.cur.id !== t.id) return;
  lyrState = { id: t.id, ...(r || {}) };
  if (r && ((r.synced && r.synced.length) || r.plain)) {
    renderLyrics(); if (!r.synced) box.scrollTop = 0;
    if (S.settings.lyrMode === 'en') lyrTranslate();
  } else if (r && r.instrumental) box.innerHTML = npMsg('music', 'Instrumental', 'No words — just the music.');
  else box.innerHTML = npMsg('lyrics', 'No lyrics yet', 'Lyrics for this song aren’t in the open lyrics library.');
}
function lyrTick(cur, force) {
  const s = lyrState; if (!s || !s.synced || Player.previewMode) return;
  const L = s.synced; let k = -1;
  for (let j = 0; j < L.length; j++) { if (L[j].t <= cur + 0.3) k = j; else break; }
  if (k === lyrIdx && !force) return;
  lyrIdx = k;
  const box = $('#np-lyr'); const ps = box.querySelectorAll('.ly');
  ps.forEach((p, j) => { p.classList.toggle('on', j === k); p.classList.toggle('past', j < k); });
  const el = ps[k];
  if (el && Date.now() > lyrHold && box.offsetParent !== null && box.scrollTo) box.scrollTo({ top: el.offsetTop - box.clientHeight * 0.32, behavior: force ? 'auto' : 'smooth' });
}

/* ================= Sing Along — full-screen lyrics that light up word by word with the song ================= */
// each word gets its share of the line (by letters), so the fill runs through the words in reading order
function singWords(text) {
  const parts = String(text).split(/(\s+)/), total = String(text).replace(/\s+/g, '').length || 1; let n = 0;
  return parts.map(w => {
    if (!w) return '';
    if (/^\s+$/.test(w)) return ' ';
    const a = n / total; n += w.length;
    return `<span class="sgw" data-s="${a.toFixed(4)}" data-e="${(n / total).toFixed(4)}">${esc(w)}</span>`;
  }).join('');
}
const Sing = {
  on: false, id: '', k: -2, raf: 0,
  async open() {
    const t = Player.cur; if (!t || t.live || t.source === 'podcast') return;
    if (!lyrState || lyrState.id !== t.id || (!lyrState.synced && !lyrState.plain && !lyrState.instrumental)) { lyrState = null; try { await loadLyrics(); } catch (e) { } }
    if (!lyrState || !lyrState.synced || !lyrState.synced.length) return toast('Sing Along needs lyrics that move with the song — this one doesn’t have them yet');
    let o = $('#sing'); if (!o) { o = document.createElement('div'); o.id = 'sing'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Sing Along'); document.body.appendChild(o); }
    this.on = true; this.build(); requestAnimationFrame(() => o.classList.add('open')); document.body.classList.add('sing-open');
    cancelAnimationFrame(this.raf); const loop = () => { if (!this.on) return; try { this.tick(); } catch (e) { } this.raf = requestAnimationFrame(loop); }; loop();
    buzz();
  },
  build() {
    const o = $('#sing'), t = Player.cur, r = lyrState; if (!o || !t) return;
    this.id = t.id; this.k = -2;
    const ok = r && r.id === t.id && r.synced && r.synced.length;
    o.innerHTML = `<img class="sg-bg" src="${esc(artOf(t, true))}" alt=""><div class="sg-top"><img class="sg-art" src="${esc(artOf(t))}" alt=""><div class="sg-t"><b>${esc(t.title)}</b><span>${esc(t.artist)}</span></div><button class="sg-x" data-a="singclose" aria-label="Close Sing Along">${I.x}</button></div>
      <div class="sg-lines" id="sg-lines">${ok ? r.synced.map(l => `<p class="sg-l${/[\u0590-\u08FF]/.test(l.text || '') ? ' rtl' : ''}" dir="auto" data-a="lyseek" data-t="${l.t}">${singWords(l.text || '♪')}</p>`).join('') + '<div class="sg-pad"></div>' : `<p class="sg-none">Finding lyrics…</p>`}</div>
      <div class="sg-bot"><button class="sg-b" data-a="prev" aria-label="Previous">${I.prev}</button><button class="sg-b sg-pp" id="sg-pp" data-a="toggle" aria-label="Play or pause">${I.pause}</button><button class="sg-b" data-a="next" aria-label="Next">${I.next}</button></div>`;
    this.hasLines = !!ok;
  },
  tick() {
    const t = Player.cur; if (!t) return this.close();
    const r = lyrState;
    if (t.id !== this.id) { this.build(); if (!lyrState || lyrState.id !== t.id) loadLyrics().catch(() => { }); }
    else if (!this.hasLines && r && r.id === t.id && r.synced && r.synced.length) this.build();
    else if (!this.hasLines && r && r.id === t.id && (r.plain || r.instrumental) && !r.synced) { const n = $('#sing .sg-none'); if (n && !n.dataset.x) { n.dataset.x = 1; n.textContent = 'This song’s lyrics don’t move with the music'; } }
    const pp = $('#sg-pp'), paused = !Player.loaded || Player.el.paused; if (pp && pp.dataset.p !== String(paused)) { pp.dataset.p = paused; pp.innerHTML = paused ? I.play : I.pause; }
    if (!r || r.id !== t.id || !r.synced) return;
    const cur = Player.pos(), L = r.synced; let k = -1;
    for (let j = 0; j < L.length; j++) { if (L[j].t <= cur + 0.15) k = j; else break; }
    const ps = $$('#sg-lines .sg-l'); if (!ps.length) return;
    if (k !== this.k) {
      this.k = k; ps.forEach((p, j) => { p.classList.toggle('on', j === k); p.classList.toggle('past', j < k); });
      this.ws = k >= 0 && ps[k] ? [...ps[k].querySelectorAll('.sgw')] : [];
      const el = ps[k], box = $('#sg-lines'); if (el && box) box.scrollTo({ top: el.offsetTop - box.clientHeight * 0.36, behavior: 'smooth' });
    }
    if (k >= 0 && ps[k]) {
      const end = L[k + 1] ? L[k + 1].t : L[k].t + 4; const f = clamp((cur - L[k].t) / Math.max(0.4, (end - L[k].t) * 0.92), 0, 1);
      // word by word, so a line that wraps onto two rows fills the first row before the second
      for (const w of this.ws || []) { const a = +w.dataset.s, b = +w.dataset.e, v = (clamp((f - a) / Math.max(0.0001, b - a), 0, 1) * 100).toFixed(1) + '%'; if (w._p !== v) { w._p = v; w.style.setProperty('--p', v); } }
    }
  },
  close() { if (!this.on) return; this.on = false; cancelAnimationFrame(this.raf); const o = $('#sing'); if (o) o.classList.remove('open'); document.body.classList.remove('sing-open'); },
};
/* ================= Your Tune Tune Wrapped — your listening as a story, made privately on this device ================= */
const Wrap = {
  i: 0, slides: [], t: 0,
  open() {
    const plays = Object.values(S.stats.plays || {}).filter(p => p.n > 0);
    if (!plays.length) return toast('Listen to a few songs first — your Wrapped builds itself as you play');
    // the year so far when this year's plays are known (Yearly Wrapped), otherwise the last few months as before
    let w = null; try { w = Wrapped.data(); if (!w.songs.length || w.mins < 1) w = null; } catch (e) { w = null; }
    const top = w ? w.songs : Stats.top(5), arts = w ? w.artists.map(a => ({ name: a.name, n: a.n, seed: a.t })) : Stats.artists(3), mins = w ? w.mins : Stats.minutes(120), week = Stats.minutes(7), streak = Stats.streak();
    const langs = new Map(); plays.forEach(p => { const l = String(p.t.lang || '').toLowerCase(); if (l) langs.set(l, (langs.get(l) || 0) + p.n); });
    const lang = w ? (w.lang ? [w.lang, w.langN] : null) : [...langs].sort((a, b) => b[1] - a[1])[0];
    const nice = x => String(x || '').replace(/^./, c => c.toUpperCase());
    const n = x => Number(x || 0).toLocaleString();
    const k = reg(top.map(x => x.t), { from: 'Your Wrapped' });
    this.slides = [
      { c: 'w1', html: `<small>${esc(TITLE)}</small><h2>${w ? `Your ${w.Y} Wrapped` : 'Your Wrapped'}</h2><p>${w ? 'Your year in music so far' : 'Your last few months of music'}, made privately on this device.</p><span class="w-hint">Tap to continue</span>` },
      { c: 'w2', html: `<small>You listened for</small><div class="w-big">${n(mins)}</div><h3>minutes</h3><p>${w && w.best ? `Your biggest day was ${new Date(w.best.d + 'T12:00').toLocaleDateString([], { day: 'numeric', month: 'long' })} — ${n(Math.round(w.best.s / 60))} minutes` : week ? `${n(week)} of them this week` : 'Every minute counted'}</p>` },
      arts[0] && { c: 'w3', html: `<small>Your top artist</small><img class="w-art round" src="${esc(artOf(arts[0].seed, true))}" alt=""><h2>${esc(arts[0].name)}</h2><p>${plural(arts[0].n, 'play')}${arts[1] ? ` · then ${esc(arts[1].name)}${arts[2] ? ' and ' + esc(arts[2].name) : ''}` : ''}</p>` },
      top.length && { c: 'w4', html: `<small>Your top songs</small><ol class="w-list">${top.map((x, i) => `<li><b>${i + 1}</b><img src="${esc(artOf(x.t))}" alt=""><div><div>${esc(x.t.title)}</div><span>${esc(x.t.artist)} · ${plural(x.n, 'play')}</span></div></li>`).join('')}</ol>` },
      lang && { c: 'w5', html: `<small>You mostly listened in</small><div class="w-big w-word">${esc(nice(lang[0]))}</div><p>${plural(lang[1], 'play')}</p>` },
      w && w.persona && { c: 'w3', html: `<small>Your listening time</small><div class="w-big w-word">${w.persona[1]}</div><h2>${esc(w.persona[0])}</h2><p>${esc(w.persona[2])}${w.pod ? ` · plus ${n(w.pod)} minutes of podcasts` : ''}</p>` },
      { c: 'w6', html: `<small>You played</small><div class="w-big">${n(w ? w.uniq : plays.length)}</div><h3>${(w ? w.uniq : plays.length) === 1 ? 'song' : 'different songs'}</h3><p>${streak > 1 ? `and listened ${streak} days in a row` : 'Keep listening — your streak starts today'}</p>` },
      { c: 'w7', end: true, html: `<small>That’s a wrap</small><h2>Thanks for listening</h2><p>Your Wrapped stays on this device. Come back any time — it updates as you listen.</p>
        <div class="w-btns">${top.length ? `<button class="w-btn pri" data-a="wrapplay" data-l="${k}">${I.play}Play your top songs</button>` : ''}<button class="w-btn" data-a="wrapshare">${I.share}Share</button>${w ? `<button class="w-btn" data-a="wrapimg">${I.upload}Share as a Picture</button>` : ''}<button class="w-btn" data-a="wrapclose">Done</button></div>` },
    ].filter(Boolean);
    this.share = `My ${w ? w.Y + ' ' : ''}${TITLE} Wrapped 🎧\n${n(mins)} minutes of music${arts[0] ? `\nTop artist: ${arts[0].name}` : ''}${top[0] ? `\nTop song: ${top[0].t.title} — ${top[0].t.artist}` : ''}`;
    let o = $('#wrap'); if (!o) { o = document.createElement('div'); o.id = 'wrap'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Your Wrapped'); document.body.appendChild(o); }
    o.innerHTML = `<div class="w-bars">${this.slides.map(() => '<i><b></b></i>').join('')}</div><button class="w-x" data-a="wrapclose" aria-label="Close">${I.x}</button><div class="w-stage" id="w-stage"></div>
      <button class="w-tap w-prev" data-a="wrapgo" data-d="-1" aria-label="Back"></button><button class="w-tap w-next" data-a="wrapgo" data-d="1" aria-label="Next"></button>`;
    requestAnimationFrame(() => o.classList.add('open')); document.body.classList.add('wrap-open');
    this.show(0);
  },
  show(i) {
    const o = $('#wrap'); if (!o) return;
    this.i = clamp(i, 0, this.slides.length - 1); const s = this.slides[this.i];
    $('#w-stage').innerHTML = `<div class="w-slide ${s.c}">${s.html}</div>`;
    $$('#wrap .w-bars i').forEach((b, j) => { b.className = j < this.i ? 'done' : j === this.i ? 'now' : ''; });
    o.classList.toggle('last', !!s.end);
    clearTimeout(this.t); if (!s.end) this.t = setTimeout(() => this.show(this.i + 1), 6000);
  },
  go(d) { if (this.i + d >= this.slides.length) return; this.show(this.i + d); },
  close() { clearTimeout(this.t); const o = $('#wrap'); if (o) { o.classList.remove('open'); setTimeout(() => { if (!o.classList.contains('open')) o.innerHTML = ''; }, 400); } document.body.classList.remove('wrap-open'); },
};
/* ================= Stations: Mood radio & Language bridge — endless queues that learn from skips ================= */
const vibeOf = t => {
  const x = `${t.title} ${t.album || ''} ${t.genre || ''}`.toLowerCase();
  const map = [[/love|kadhal|pyaar|ishq|prema|romant|heart|dil|kanmani/, 'romantic'], [/sad|pain|alone|broken|tears|dard|soogam|virah/, 'sad'],
    [/party|dance|kuthu|dj|club|mass|naach|thara|beat/, 'dance'], [/god|bhakti|devotional|krishna|shiva|murugan|amma|ganesh|ram|jesus|allah/, 'devotional'],
    [/rap|hip ?hop|trap/, 'rap'], [/lofi|lo-fi|chill|slowed|reverb/, 'lofi'], [/melody|unplugged|acoustic|soft/, 'melody']];
  for (const [re, v] of map) if (re.test(x)) return v;
  return 'melody';
};
const Stations = {
  recent() { return new Set((S.history || []).slice(0, 30).map(x => x.id)); },
  // artists skipped twice early on this station are left out from then on
  skipped(st, t) {
    const a = String(t.artist || '').split(',')[0].trim().toLowerCase(); if (!a) return;
    const k = st.kind + ':' + (st.m || st.L); S.stSkips = S.stSkips || {}; const m = S.stSkips[k] = S.stSkips[k] || {};
    m[a] = (m[a] || 0) + 1; const keys = Object.keys(S.stSkips); if (keys.length > 40) delete S.stSkips[keys[0]];
  },
  avoid(st, t) { const m = (S.stSkips || {})[st.kind + ':' + (st.m || st.L)] || {}; return (m[String(t.artist || '').split(',')[0].trim().toLowerCase()] || 0) >= 2; },
  queries(st) {
    st.page = (st.page || 0) + 1;
    if (st.kind === 'mood') {
      const L = myLangs(), m = st.m.toLowerCase(), pick = L[(st.page - 1) % L.length] || '';
      return [`${pick} ${m} songs`, m === 'throwback' ? `${pick} evergreen hits` : st.page % 2 ? `${m} songs ${YEAR}` : `best ${pick} ${m} hits`];
    }
    const v = st.vibe, L = st.L;
    return [[`${L} ${v} songs`, `${L} ${v} hits`, `new ${L} ${v} songs`, `${L} ${v} songs ${YEAR}`][(st.page - 1) % 4], `${L} ${v} hits`];
  },
  async more(st) {
    const qs = this.queries(st), rec = this.recent();
    const res = await Promise.allSettled(qs.map(q => YT.songs(q)));
    const seen = new Set(), out = [];
    for (const t of shuf(res.flatMap(r => r.status === 'fulfilled' ? r.value || [] : []))) {
      if (!t || t.live || t.source === 'podcast' || hiddenTag(t) || rec.has(t.id) || seen.has(t.id) || this.avoid(st, t) || ((S.skips || {})[t.id] || 0) >= 3) continue;
      seen.add(t.id); out.push(t);
    }
    return notBlocked(out).slice(0, 25);
  },
  async moodStart(m) {
    toast(`Tuning in to ${m} radio…`);
    const st = { kind: 'mood', m };
    let pool = []; try { pool = await this.more(st); } catch (e) { }
    if (!pool.length) return toast('Couldn’t start that station — check your connection');
    Player.playList(pool, 0, `${m} Radio`); Player.station = st; setTimeout(openNP, 250);
  },
  // the same feel in another language: dubbed / remade versions of this song first, then songs with the same vibe
  async bridge(t, L) {
    const vibe = vibeOf(t), st = { kind: 'bridge', L, vibe };
    toast(`Finding the same vibe in ${L}…`);
    const base = String(t.title).replace(/\(.*?\)|\[.*?\]|from .*$|-.*$/gi, '').trim();
    let same = [], pool = [];
    try { same = ((await YT.songs(`${base} ${L}`)) || []).filter(x => x.id !== t.id && x.source !== 'podcast' && (x.lang ? String(x.lang).toLowerCase() === L.toLowerCase() : true)).slice(0, 2); } catch (e) { }
    try { pool = await this.more(st); } catch (e) { }
    const have = new Set(same.map(x => x.id)), list = [...same, ...pool.filter(x => !have.has(x.id))];
    if (!list.length) return toast(`Couldn’t find ${L} songs right now`);
    Player.playList(list, 0, `${t.title} · in ${L}`); Player.station = st; setTimeout(openNP, 250);
  },
};
function bridgeSheet(t) {
  const cur = String(t.lang || '').toLowerCase(), mine = myLangs();
  const all = [...new Set([...mine, ...LANGS.map(l => l[0])])].filter(L => L.toLowerCase() !== cur).slice(0, 16);
  actionSheet({ head: textHead('Same vibe, another language', `“${t.title}” has a ${vibeOf(t)} vibe — pick a language to hear more like it`), acts: all.map(L => ({ label: L, icon: 'globe', fn: () => Stations.bridge(t, L) })) });
}
function moodRadioSheet() {
  actionSheet({ head: textHead('Mood Radio', 'Endless songs in your languages for a mood — skips teach it what you don’t like'),
    acts: MOODS.map(m => ({ label: m, icon: 'infinity', fn: () => Stations.moodStart(m) })) });
}

/* ================= Smart sleep: learns how long you usually listen at night, then fades out slowly ================= */
const Sleepy = {
  nightKey() { const d = new Date(), h = d.getHours(); if (h >= 21) return dayKey(d); if (h < 5) return dayKey(new Date(Date.now() - 864e5)); return ''; },
  track(dt) {
    const k = this.nightKey(); if (!k) return;
    S.stats.nights = S.stats.nights || {}; const n = S.stats.nights[k] || (S.stats.nights[k] = { s: 0, a: Date.now(), b: Date.now() });
    n.s += dt; n.b = Date.now();
    const ks = Object.keys(S.stats.nights); if (ks.length > 30) ks.sort().slice(0, ks.length - 30).forEach(x => delete S.stats.nights[x]);
  },
  // nights with at least 5 minutes of listening; the length is first-to-last play that night
  lens() { return Object.entries(S.stats.nights || {}).sort().slice(-14).map(([, n]) => n).filter(n => n.s >= 300).map(n => Math.max(n.s, (n.b - n.a) / 1000) / 60); },
  learned() { return this.lens().length >= 3; },
  minutes() {
    const L = this.lens().sort((a, b) => a - b); if (L.length < 3) return 30;
    const med = L[Math.floor(L.length / 2)]; return clamp(Math.round(med / 5) * 5, 15, 120);
  },
  // the last 3 minutes: volume eases down step by step (phones that don't allow volume changes just pause at the end)
  ramp() {
    const P = Player, left = (P.sleepAt - Date.now()) / 1000; if (left > 180 || left <= 0) return;
    const a = P.el; if (P.smartV0 == null) P.smartV0 = a.volume;
    try { a.volume = Math.max(0.05, P.smartV0 * (0.15 + 0.85 * left / 180)); } catch (e) { }
  },
};

/* ================= Listen Together ================= */
const packT = t => { const o = {}; SHARE_KEYS.forEach(([k, s2]) => { const v = t[k]; if (v === undefined || v === '' || v === false || v === 0) return; if ((k === 'art' || k === 'artLarge') && /^(data|blob):/.test(v)) return; o[s2] = v; }); return o; };
const unpackT = o => { const t = {}; SHARE_KEYS.forEach(([k, s2]) => { if (o[s2] !== undefined) t[k] = o[s2]; }); if (!t.artLarge) t.artLarge = t.art; return clean(t); };
const Together = {
  room: null,     // { role: 'host' | 'guest', at, list, b, topic, es }
  liveOk() { return !!LISTEN_SERVER && S.settings.ltLive === true; },
  sheet() {
    const r = this.room, live = this.liveOk();
    if (r && r.role === 'guest') return actionSheet({ head: textHead('Listening together', `With ${r.b || 'a friend'}${r.topic && live ? ' · live sync on' : ''}`), acts: [
      { label: 'Catch up — play in sync again', icon: 'repeat', fn: () => this.resync() },
      { label: 'Leave', icon: 'x', danger: true, fn: () => this.leave() }] });
    if (r && r.role === 'host') return actionSheet({ head: textHead('Listen Together is on', r.topic ? 'Live sync: pause, skip and seek follow you' : 'If you pause or skip, send a fresh link so friends catch up'), acts: [
      { label: 'Send the link again', icon: 'share', fn: () => this.start(true) },
      { label: 'End session', icon: 'x', danger: true, fn: () => this.leave() }] });
    actionSheet({ head: textHead('Listen Together', `Send a link — friends hear the same song at the same moment, wherever they are.${live ? ' Live sync is on.' : ''}`), acts: [
      { label: 'Start & share link', icon: 'share', fn: () => this.start() }] });
  },
  async start(again) {
    const P = Player; if (!P.cur) return toast('Play something first');
    if (!nameFirst()) return;
    const list = P.queue.slice(P.i, P.i + 40).filter(t => t && t.source !== 'local' && !t.live && !t.yv);
    if (!list.length || list[0].id !== P.cur.id) return toast('Songs from this device can’t be shared — pick one from search');
    const topic = this.room && this.room.role === 'host' && this.room.topic ? this.room.topic : (this.liveOk() ? 'tt-' + uid().replace(/-/g, '').slice(0, 20) : '');
    // sharing means playing: a paused song starts again so friends join a moving clock
    if (P.loaded && P.el.paused) { try { P.remotePlay(); } catch (e) { } }
    const pos = +P.pos() || 0;
    const data = { v: 1, b: (S.settings.name || '').trim(), at: Date.now() - pos * 1000, p: 0, pos, t: list.map(packT), k: topic };
    const url = `${appBase()}?lt=${await packStr(JSON.stringify(data))}`;
    this.room = { role: 'host', topic, at: data.at };
    if (topic) this.publish(true);
    shareOut({ title: 'Listen with me on Tune Tune', text: `🎧 Listen with me — “${P.cur.title}” is playing now\nTap to join in sync on Tune Tune`, url }, again ? 'Link copied' : 'Link copied — send it to friends');
  },
  async open(code) {
    let d; try { d = JSON.parse(await unpackStr(code)); } catch (e) { return toast('That Listen Together link is broken'); }
    const list = (d.t || []).map(unpackT).filter(t => t.id && t.title); if (!list.length) return toast('That session is empty');
    const who = d.b || 'a friend';
    actionSheet({ head: `<div class="sh col"><img src="${esc(artOf(list[0], true))}" alt="" style="width:120px;height:120px;border-radius:12px"><b>Listen with ${esc(who)}</b><div class="m-s">${esc(list[0].title)} · ${plural(list.length, 'song')}${d.k && LISTEN_SERVER ? ' · live' : ''}</div></div>`,
      acts: [{ label: (+d.pos || 0) > 2 ? `Play from ${fmt(+d.pos || 0)} — where it was shared` : 'Play from where it was shared', icon: 'play', fn: () => this.join(d, list, true) },
        { label: 'Join live — where they are now', icon: 'repeat', fn: () => this.join(d, list) },
        { label: 'Just play the songs', icon: 'playlist', fn: () => { Player.playList(list, 0, `With ${who}`); setTimeout(openNP, 250); } }] });
  },
  join(d, list, fromShare) {
    this.leave(true);
    this.room = { role: 'guest', at: d.at, p: d.p, pos: d.pos, list, b: d.b, topic: d.k && this.liveOk() ? d.k : '' };
    if (fromShare && !this.room.topic) {
      // start exactly where the link was shared — the same second every time, however late it's opened
      const at = Math.max(0, +d.pos || 0);
      Player.playList(list, 0, `With ${d.b || 'a friend'}`); setTimeout(openNP, 250);
      if (at > 1) this.seekWhenReady(list[0].id, () => at, false);
      this.room.at = Date.now() - at * 1000;   // “Catch up” in the menu now follows this start
      return toast(`Playing from ${fmt(at)} — where ${d.b || 'your friend'} shared it`);
    }
    this.resync();
    if (this.room.topic) this.listen();
    if (d.k && !this.room.topic) toast(LISTEN_SERVER ? 'Turn on Live sync in Settings → Playback to follow pauses and skips' : `Joined ${d.b || 'your friend'} — playing in sync`);
    else toast(`Joined ${d.b || 'your friend'} — playing in sync`);
  },
  // where the host is now: walk the songs from the start time using their lengths
  where() {
    const r = this.room; if (!r) return null;
    if (r.p) return { i: 0, pos: r.pos || 0, paused: true };
    let el = Math.max(0, (Date.now() - r.at) / 1000), i = 0;
    while (i < r.list.length - 1 && +r.list[i].duration > 0 && el > +r.list[i].duration) { el -= +r.list[i].duration; i++; }
    return { i, pos: el, start: Date.now() - el * 1000 };
  },
  resync() {
    const w = this.where(); if (!w) return;
    const r = this.room; Player.playList(r.list, w.i, `With ${r.b || 'a friend'}`); setTimeout(openNP, 250);
    this.seekWhenReady(r.list[w.i].id, () => { const x = this.where(); return x ? x.pos : 0; }, w.paused);
  },
  seekWhenReady(id, posFn, pause) {
    clearInterval(this.waitT); const t0 = Date.now();
    this.waitT = setInterval(() => {
      const P = Player; if (Date.now() - t0 > 25000 || !P.cur || P.cur.id !== id) return clearInterval(this.waitT);
      if (P.loaded && (P.el.currentTime || 0) > 0 && !P.loading) { clearInterval(this.waitT); try { P.seek(posFn()); if (pause) P.userPause(); } catch (e) { } }
    }, 250);
  },
  // live sync (only with LISTEN_SERVER set and the Settings switch on): the host posts small updates, guests follow
  publish(force) {
    const r = this.room; if (!r || r.role !== 'host' || !r.topic || !this.liveOk()) return;
    const P = Player, t = P.cur; if (!t) return;
    const st = { id: t.id, pos: +P.pos() || 0, at: Date.now(), p: P.loaded && !P.el.paused ? 0 : 1, q: packT(t) };
    const L = this.last, exp = L ? L.pos + (L.p ? 0 : (Date.now() - L.at) / 1000) : 0;
    if (!force && L && L.id === st.id && L.p === st.p && Math.abs(exp - st.pos) < 3 && Date.now() - (this.lastAt || 0) < 300000) return;
    if (!force && Date.now() - (this.lastAt || 0) < 1500) { clearTimeout(this.pubT); this.pubT = setTimeout(() => this.publish(), 1600); return; }
    this.last = st; this.lastAt = Date.now();
    fetch(`${LISTEN_SERVER.replace(/\/+$/, '')}/${r.topic}`, { method: 'POST', body: JSON.stringify(st) }).catch(() => { });
  },
  listen() {
    const r = this.room; if (!r || !r.topic || !window.EventSource) return;
    try {
      const es = new EventSource(`${LISTEN_SERVER.replace(/\/+$/, '')}/${r.topic}/sse?since=10m`); r.es = es;
      es.onmessage = ev => { try { const m = JSON.parse(ev.data); if (m.event === 'message' || m.message) this.follow(JSON.parse(m.message)); } catch (e) { } };
    } catch (e) { }
  },
  follow(st) {
    const r = this.room; if (!r || r.role !== 'guest' || !st || !st.id) return;
    const P = Player, target = () => st.pos + (st.p ? 0 : (Date.now() - st.at) / 1000);
    if (!P.cur || P.cur.id !== st.id) {
      const i = r.list.findIndex(x => x.id === st.id);
      if (i >= 0) P.playList(r.list, i, `With ${r.b || 'a friend'}`); else P.playList([unpackT(st.q || {})], 0, `With ${r.b || 'a friend'}`);
      return this.seekWhenReady(st.id, target, !!st.p);
    }
    if (Math.abs((+P.pos() || 0) - target()) > 2.5) P.seek(target());
    if (st.p && P.loaded && !P.el.paused) P.userPause(); else if (!st.p && P.el.paused) P.remotePlay();
  },
  leave(quiet) {
    const r = this.room; if (r && r.es) { try { r.es.close(); } catch (e) { } }
    clearInterval(this.waitT); this.room = null; this.last = null;
    if (!quiet && r) toast(r.role === 'host' ? 'Session ended' : 'You left the session');
  },
};

/* ================= Your Wrapped: the year in listening, as stories ================= */
const Wrapped = {
  track(t, dt, counted, k) {
    const d = new Date(), Y = d.getFullYear(); S.stats.yr = S.stats.yr || {};
    const y = S.stats.yr[Y] || (S.stats.yr[Y] = { s: 0, pod: 0, n: 0, dn: 0, ld: '', h: Array(24).fill(0), langs: {}, best: { d: '', s: 0 } });
    y.s += dt; y.h[d.getHours()] += dt; if (t.source === 'podcast') y.pod += dt;
    if (y.ld !== k) { y.ld = k; y.dn++; }
    const today = S.stats.days[k] || 0; if (today > (y.best.s || 0)) y.best = { d: k, s: today };
    if (counted && !t.live && t.source !== 'podcast') { y.n++; const L = String(t.lang || '').trim(); if (L) y.langs[L.toLowerCase()] = (y.langs[L.toLowerCase()] || 0) + 1; }
  },
  data(Y = new Date().getFullYear()) {
    const y = (S.stats.yr || {})[Y] || {};
    const daysSec = Object.entries(S.stats.days).filter(([k]) => k.startsWith(Y + '-')).reduce((a, [, v]) => a + v, 0);
    const secs = Math.max(y.s || 0, daysSec);
    const plays = Object.values(S.stats.plays).map(p => ({ p, n: p.y && p.y[Y] != null ? p.y[Y] : (p.last && new Date(p.last).getFullYear() === Y ? p.n : 0) })).filter(x => x.n > 0 && x.p.t);
    const songs = plays.sort((a, b) => b.n - a.n || b.p.s - a.p.s).slice(0, 5).map(x => ({ t: x.p.t, n: x.n }));
    const am = new Map();
    for (const x of plays) { const a = String(x.p.t.artist || '').split(/,|&/)[0].trim(); if (!a || /unknown/i.test(a)) continue; const v = am.get(a) || { name: a, n: 0, t: x.p.t }; v.n += x.n; am.set(a, v); }
    const artists = [...am.values()].sort((a, b) => b.n - a.n).slice(0, 3);
    const langs = { ...(y.langs || {}) }; if (!Object.keys(langs).length) for (const x of plays) { const L = String(x.p.t.lang || '').toLowerCase(); if (L) langs[L] = (langs[L] || 0) + x.n; }
    const lang = Object.entries(langs).sort((a, b) => b[1] - a[1])[0];
    const h = y.h || [], peak = h.length ? h.indexOf(Math.max(...h)) : -1;
    const persona = peak < 0 || !Math.max(...h) ? null : peak >= 22 || peak < 4 ? ['Night owl', '🌙', 'Your music came alive after dark'] : peak < 11 ? ['Early riser', '🌅', 'You started your days with music'] : peak < 17 ? ['Daytime groover', '☀️', 'Afternoons were your soundtrack time'] : ['Evening unwinder', '🌆', 'Evenings were made for your playlists'];
    const daysOn = y.dn || Object.keys(S.stats.days).filter(k => k.startsWith(Y + '-') && S.stats.days[k] >= 60).length;
    return { Y, mins: Math.round(secs / 60), pod: Math.round((y.pod || 0) / 60), songs, artists, lang: lang ? titleCase(lang[0]) : '', langN: lang ? lang[1] : 0, uniq: plays.length, persona, daysOn, best: y.best && y.best.d ? y.best : null };
  },
  // a picture of the year for stories (top songs, artists, minutes)
  async shareImg() {
    const w = this.data(), Y = w.Y;
    const lines = [[`My ${Y} on Tune Tune`, 64, 800], [`${w.mins.toLocaleString()} minutes`, 104, 900], ['Top songs', 44, 700], ...w.songs.slice(0, 5).map((x, i) => [`${i + 1}. ${x.t.title}`, 44, 500]),
      ...(w.artists.length ? [['Top artists', 44, 700], ...w.artists.slice(0, 3).map((a, i) => [`${i + 1}. ${a.name}`, 44, 500])] : []), ...(w.lang ? [[`Mostly in ${w.lang}`, 44, 600]] : [])];
    toast('Making your picture…');
    const blob = await Story.render({ bg: [hue(String(Y)), 300], lines, art: w.songs[0] && w.songs[0].t }).catch(() => null);
    if (!blob) return null;
    Story.out(blob, `tunetune-wrapped-${Y}.png`, (Wrap.share || `My ${Y} Wrapped on Tune Tune 🎧`));
    return true;
  },
};

/* ================= Song story cards: a shareable picture of what's playing (cover, title, a lyric line) ================= */
const Story = {
  loadImg(src) {
    return new Promise(res => {
      if (!src) return res(null);
      const im = new Image(); if (/^https?:/.test(src)) im.crossOrigin = 'anonymous';
      const done = ok => { clearTimeout(t); res(ok ? im : null); }, t = setTimeout(() => done(false), 7000);
      im.onload = () => done(true); im.onerror = () => done(false); im.src = src;
    });
  },
  wrap(g, text, maxW, maxLines) {
    const words = String(text).split(/\s+/), out = []; let line = '';
    for (const w of words) { const tryL = line ? line + ' ' + w : w; if (g.measureText(tryL).width > maxW && line) { out.push(line); line = w; } else line = tryL; }
    if (line) out.push(line);
    if (out.length > maxLines) { out.length = maxLines; out[maxLines - 1] = out[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
    return out;
  },
  // 1080×1920 (a phone story). Covers that can't be read by the page (some sites block it) are drawn as a soft gradient instead.
  async render({ t, lyric, bg, lines, art }) {
    const W = 1080, H = 1920, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const h1 = bg ? bg[0] : hue((t && t.title) || 'x'), h2 = (h1 + (bg ? bg[1] : 60)) % 360;
    const gr = g.createLinearGradient(0, 0, W, H); gr.addColorStop(0, `hsl(${h1} 70% 45%)`); gr.addColorStop(1, `hsl(${h2} 65% 18%)`); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const src = art || t; let im = null;
    if (src) {
      const u = artOf(src, true); im = await this.loadImg(u);
      if (!im && /^https?:/.test(u)) { try { const r = await fetchT(u, {}, 8000); if (r.ok) im = await this.loadImg(URL.createObjectURL(await r.blob())); } catch (e) { } }
    }
    if (im) {
      // soft background: the cover shrunk to a few pixels and stretched back up (a blur that works on every browser)
      try { const sm = document.createElement('canvas'); sm.width = 9; sm.height = 16; const sg = sm.getContext('2d'); sg.drawImage(im, 0, 0, 9, 16);
        g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(sm, -40, -40, W + 80, H + 80); g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(0, 0, W, H); } catch (e) { }
      try { g.getImageData(0, 0, 1, 1); } catch (e) { g.fillStyle = gr; g.fillRect(0, 0, W, H); im = null; }
    }
    const font = (s, w) => `${w} ${s}px -apple-system, "SF Pro Display", Inter, "Segoe UI", Roboto, sans-serif`;
    g.textAlign = 'center'; g.fillStyle = '#fff';
    if (lines) {   // a text card (Wrapped)
      let y = 300; if (im) { const S2 = 360; g.save(); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 50; g.drawImage(im, (W - S2) / 2, y, S2, S2); g.restore(); y += S2 + 110; }
      for (const [txt, size, weight] of lines) { g.font = font(size, weight); for (const l of this.wrap(g, txt, W - 160, 2)) { y += size; g.fillText(l, W / 2, y); y += size * 0.32; } y += size > 60 ? 40 : 12; }
    } else {
      const S2 = 780, x = (W - S2) / 2, y0 = 300;
      g.save(); g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 70; g.shadowOffsetY = 24;
      if (im) { g.beginPath(); if (g.roundRect) g.roundRect(x, y0, S2, S2, 36); else g.rect(x, y0, S2, S2); g.fill(); g.restore(); g.save(); g.beginPath(); if (g.roundRect) g.roundRect(x, y0, S2, S2, 36); else g.rect(x, y0, S2, S2); g.clip(); g.drawImage(im, x, y0, S2, S2); }
      else { g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(x, y0, S2, S2); g.font = font(300, 400); g.fillStyle = '#fff'; g.fillText('♪', W / 2, y0 + S2 / 2 + 100); }
      g.restore();
      let y = y0 + S2 + 130; g.fillStyle = '#fff';
      g.font = font(68, 800); for (const l of this.wrap(g, t.title, W - 140, 2)) { g.fillText(l, W / 2, y); y += 84; }
      g.font = font(44, 500); g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(this.wrap(g, t.artist || '', W - 160, 1)[0] || '', W / 2, y + 6); y += 110;
      if (lyric) { g.font = font(50, 600); g.fillStyle = '#fff'; for (const l of this.wrap(g, `“${lyric}”`, W - 180, 3)) { g.fillText(l, W / 2, y); y += 66; } }
    }
    g.textAlign = 'center'; g.fillStyle = 'rgba(255,255,255,.92)'; g.font = font(46, 800); g.fillText('Tune Tune', W / 2, H - 150);
    g.font = font(32, 500); g.fillStyle = 'rgba(255,255,255,.7)'; g.fillText('Free music · no account needed', W / 2, H - 98);
    return new Promise(res => c.toBlob(b => res(b), 'image/png'));
  },
  lyricNow(t) {
    try {
      if (!lyrState || lyrState.id !== t.id || !lyrState.synced || !lyrState.synced.length) return '';
      const p = +Player.pos() || 0; let k = -1; lyrState.synced.forEach((l, i) => { if (l.t <= p + 0.3) k = i; });
      for (let i = Math.max(0, k); i < lyrState.synced.length; i++) { const x = String(lyrState.synced[i].text || '').trim(); if (x && x !== '♪') return x; }
    } catch (e) { } return '';
  },
  async song(t) {
    if (!t) return; toast('Making your story card…');
    const blob = await this.render({ t, lyric: this.lyricNow(t) }).catch(() => null);
    if (!blob) return toast('Couldn’t make the card on this device');
    const name = `${t.title} - ${t.artist}`.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 80) + '.png';
    this.out(blob, name, `🎧 ${t.title} — ${t.artist}\nListen free on Tune Tune`, t);
  },
  // preview with Share (a picture where the device allows it) and Save
  out(blob, name, text, t) {
    const url = URL.createObjectURL(blob), file = (() => { try { return new File([blob], name, { type: 'image/png' }); } catch (e) { return null; } })();
    const canFile = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
    const link = t ? `${appBase()}?play=${enc((t.title + ' ' + (t.artist || '')).trim())}` : appBase();
    this.cur = { blob, url, name, text, file, canFile, link };
    actionSheet({ head: `<div class="sh col story-sh"><img class="story-img" src="${url}" alt="Story card preview"></div>`, cancel: 'Close', acts: [
      { label: canFile ? 'Share Picture' : 'Share Link', icon: 'share', fn: () => this.shareCur() },
      { label: 'Save Picture', icon: 'download', fn: () => this.saveCur() }] });
  },
  async shareCur() {
    const c = this.cur; if (!c) return;
    if (c.canFile) { try { await navigator.share({ files: [c.file], text: c.text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
    shareOut({ title: 'Tune Tune', text: c.text, url: c.link }, 'Link copied');
  },
  saveCur() {
    const c = this.cur; if (!c) return;
    const a = document.createElement('a'); a.href = c.url; a.download = c.name; document.body.appendChild(a); a.click(); a.remove(); toast('Saving the picture');
  },
};

/* ================= Offline Car Pack: your top 50, downloaded for the road — and a reset to free up space ================= */
const CarPack = {
  busy: false,
  picks() {
    const seen = new Set(), out = [];
    const add = t => { if (!t || seen.has(t.id) || !canDownload(t) || t.live || t.source === 'podcast') return; seen.add(t.id); out.push(t); };
    Stats.top(120).forEach(p => add(p.t)); KINDS.liked.get().forEach(add); dedupeSongs(hist()).forEach(add);
    return out.slice(0, 50);
  },
  ids() { return (S.carPack || []).filter(id => isDl(id)); },
  async sheet() {
    const L = this.picks(), have = L.filter(t => isDl(t.id)).length, todo = L.length - have, mine = this.ids().length;
    let free = ''; try { const est = navigator.storage && navigator.storage.estimate && await navigator.storage.estimate(); if (est && est.quota) free = ` · ${fmtBytes(Math.max(0, est.quota - est.usage))} free`; } catch (e) { }
    actionSheet({ head: textHead('Offline Car Pack', L.length ? `Your top ${L.length} songs saved for the road — they play with no signal. ${have} ready${free}.` : 'Play a few songs first — the Car Pack is made from what you listen to most.'),
      acts: [
        this.busy ? { label: 'Stop downloading', icon: 'x', fn: () => { this.stop = true; toast('Stopping after the current song'); } }
          : todo > 0 && { label: `Download Car Pack (${plural(todo, 'song')})`, icon: 'download', fn: () => this.run(L) },
        have > 0 && { label: 'Open Driving Mode', icon: 'car', fn: () => { Player.playList(L.filter(t => isDl(t.id)), 0, 'Car Pack'); setTimeout(openDrive, 300); } },
        mine > 0 && { label: `Reset Car Pack — free up space (${plural(mine, 'song')})`, icon: 'trash', danger: true, fn: () => this.reset() },
        S.downloads.length > 0 && { label: 'Remove all downloads', icon: 'trash', danger: true, fn: () => Actions.clearDl() },
      ].filter(Boolean) });
  },
  async run(L) {
    if (this.busy) return; this.busy = true; this.stop = false;
    const todo = L.filter(t => !isDl(t.id)); let done = 0, failed = 0; S.carPack = S.carPack || [];
    toast(`Car Pack: downloading ${plural(todo.length, 'song')}…`);
    const worker = async () => {
      while (todo.length && !this.stop) {
        const t = todo.shift();
        try { await download(t, true); if (isDl(t.id)) { done++; if (!S.carPack.includes(t.id)) S.carPack.push(t.id); } else failed++; } catch (e) { failed++; }
        if ((done + failed) % 5 === 0) toast(`Car Pack: ${done} downloaded…`, { ms: 1500 });
      }
    };
    await Promise.all([worker(), worker()]);
    this.busy = false; save(); refreshIfLib();
    if (!done) return toast(this.stop ? 'Car Pack stopped' : 'Couldn’t download the Car Pack — check your connection and try again');
    toast(`Car Pack ready — ${plural(done, 'song')} play offline${failed ? ` (${failed} couldn’t download)` : ''}`, { label: 'Drive', ms: 6000, fn: () => { const R = L.filter(t => isDl(t.id)); if (R.length) { Player.playList(R, 0, 'Car Pack'); setTimeout(openDrive, 300); } } });
  },
  reset() {
    const ids = this.ids(); if (!ids.length) return toast('Nothing to clear');
    confirmSheet('Reset Car Pack?', `${plural(ids.length, 'song')} downloaded for the Car Pack will be removed from this device. Songs you downloaded yourself stay.`, 'Free Up Space', async () => {
      const set = new Set(ids);
      for (const id of ids) { await DB.del(id).catch(() => { }); await DB.del('art:' + id).catch(() => { }); dropArt(id); }
      S.downloads = S.downloads.filter(x => !set.has(x.id)); S.carPack = []; save(); refreshIfLib(); toast('Car Pack cleared — space freed');
    });
  },
};
function renderQueue() {
  const box = $('#np-q'); const c = Player.cur; if (!c) { box.innerHTML = ''; return; }
  const up = Player.queue.slice(Player.i + 1);
  const pOff = Math.max(0, Player.i - 50), prev = Player.queue.slice(pOff, Player.i);
  const keepTop = box.dataset.cur === c.id ? box.scrollTop : null;
  const word = L => (L.length && L.every(x => x.source === 'podcast') ? 'episode' : 'song');
  const heart = t => t.live ? '' : `<button class="np-ib qlike ${isLiked(t.id) ? 'lk' : ''}" data-a="qlike" data-id="${esc(t.id)}" aria-label="${isLiked(t.id) ? 'Remove from favorites' : 'Add to favorites'}">${isLiked(t.id) ? I.heartFill : I.heart}</button>`;
  box.innerHTML = `${prev.length ? `<div class="q-h qprev-h"><div><b>Previously Played</b><small>${plural(prev.length, word(prev))} · tap one to play it again</small></div></div>
    <div id="qprev">${prev.map((t, k) => { const qi = pOff + k; return `<div class="qrow qprev" data-a="qjump" data-q="${qi}" role="button" tabindex="0"><img src="${esc(artOf(t))}" alt="" class="${t.live ? 'logo' : ''}" loading="lazy">
      <div class="qt"><div>${esc(t.title)}</div><div class="s">${esc(t.artist)}</div></div>${heart(t)}<button class="np-ib qx" data-a="qrm" data-q="${qi}" aria-label="Remove ${esc(t.title)} from Previously Played">${I.minus}</button></div>`; }).join('')}</div>` : ''}
    <div class="q-h qnow-h"><div><b>Now Playing</b></div></div>
    <div class="qrow qcur"><span class="qart"><img src="${esc(artOf(c))}" alt="" class="${c.live ? 'logo' : ''}"><span class="eqbars ${Player.loaded && !Player.el.paused ? '' : 'paused'}"><i></i><i></i><i></i></span></span>
      <div class="qt"><div>${esc(c.title)}</div><div class="s">${esc(c.artist)}</div></div>${heart(c)}</div>
    ${c.source === 'podcast' && c.podId ? `<div class="qchips qorder"><span>Next episodes</span><button class="qchip ${S.settings.podOrder !== 'older' ? 'on' : ''}" data-a="podorder" data-x="newer">Newer first</button><button class="qchip ${S.settings.podOrder === 'older' ? 'on' : ''}" data-a="podorder" data-x="older">Older first</button></div>` : ''}
    <div class="qchips">
      <button class="qchip ${Player.shuffle ? 'on' : ''} ${Player.smart ? 'smart' : ''}" data-a="shuffle">${Player.smart ? I.shuffleSmart + 'Smart Shuffle' : I.shuffle + 'Shuffle'}</button>
      <button class="qchip ${Player.repeat !== 'off' ? 'on' : ''}" data-a="repeat">${Player.repeat === 'one' ? I.repeat1 : I.repeat}Repeat</button>
      <button class="qchip ${S.settings.autoplay ? 'on' : ''}" data-a="autoplay">${I.infinity}Autoplay</button></div>
    <div class="q-h"><div><b>Playing Next</b><small>${up.length ? plural(up.length, word(up)) : 'Nothing queued'}${Player.from ? ' from ' + esc(Player.from) : ''}</small></div>${up.length ? `<div class="qbtns"><button class="qib" data-a="qsave" aria-label="Save as playlist" title="Save as playlist">${I.pladd}</button><button class="qib" data-a="qclearask" aria-label="Clear Playing Next" title="Clear Playing Next">${I.trash}</button></div>` : ''}</div>
    <div id="qlist">${up.map((t, k) => {
      const qi = Player.i + 1 + k;
      return `<div class="qrow qnext" data-q="${qi}"><img src="${esc(artOf(t))}" alt="" class="${t.live ? 'logo' : ''}" loading="lazy">
        <div class="qt" data-a="qjump" data-q="${qi}"><div>${esc(t.title)}</div><div class="s">${esc(t.artist)}</div></div>
        ${heart(t)}<button class="np-ib qx" data-a="qrm" data-q="${qi}" aria-label="Remove from queue">${I.minus}</button>
        <span class="qh" aria-label="Drag to reorder">${I.grip}</span></div>`;
    }).join('')}</div>
    ${!up.length && !c.live ? `<p class="qnote">${c.source === 'podcast' ? (c.podId ? 'If the show has a next episode, it plays when this one ends.' : 'Nothing else queued.') : S.settings.autoplay ? 'Autoplay keeps going with similar songs when this one ends.' : ''}</p>` : ''}`;
  revealImgs();
  if (keepTop !== null) box.scrollTop = keepTop;
  else {
    box.dataset.cur = c.id; const pr = box.querySelectorAll('.qprev'); const peek = pr.length ? pr[Math.max(0, pr.length - 2)] : null; const ch = box.querySelector('.qnow-h');
    const go = () => { const tgt = peek || ch; if (tgt) box.scrollTop = Math.max(0, tgt.offsetTop - (peek ? 34 : 6)); };
    go(); (window.requestAnimationFrame || (f => setTimeout(f, 16)))(go);
  }
}
let qd = null;
const qdBlock = e => { if (qd) e.preventDefault(); };
document.addEventListener('pointerdown', e => {
  const h = e.target.closest && e.target.closest('.qh'); if (!h) return;
  const row = h.closest('.qrow'); if (!row) return; e.preventDefault(); qStart(row, e, h);
});
function qStart(row, e, capEl) {
  const list = $('#qlist'); if (!row || !list || qd) return;
  document.addEventListener('touchmove', qdBlock, { passive: false });
  const rows = $$('#qlist .qrow'), idx = rows.indexOf(row);
  const step = rows.length > 1 ? Math.abs(rows[1].offsetTop - rows[0].offsetTop) || row.offsetHeight : row.offsetHeight;
  const sc = $('#np-q');
  qd = { row, rows, idx, to: idx, y0: e.clientY, y: e.clientY, id: e.pointerId, step, sc, st0: sc ? sc.scrollTop : 0 };
  row.classList.add('drag'); list.classList.add('dragging'); buzz();
  try { capEl.setPointerCapture(e.pointerId); } catch (err) { }
  const tick = () => {
    if (!qd) return;
    const b = qd.sc && qd.sc.getBoundingClientRect();
    if (b) { if (qd.y < b.top + 70) qd.sc.scrollTop -= 9; else if (qd.y > b.bottom - 70) qd.sc.scrollTop += 9; }
    qDragAt(qd.y); qd.raf = requestAnimationFrame(tick);
  };
  qd.raf = (window.requestAnimationFrame || (f => setTimeout(f, 16)))(tick);
}
function qDragAt(y) {
  if (!qd) return;
  const dy = y - qd.y0 + ((qd.sc ? qd.sc.scrollTop : 0) - qd.st0);
  qd.row.style.transform = `translateY(${dy}px) scale(1.02)`;
  const to = clamp(qd.idx + Math.round(dy / qd.step), 0, qd.rows.length - 1);
  if (to === qd.to) return; qd.to = to; buzz();
  qd.rows.forEach((r, k) => {
    if (r === qd.row) return; let sh = 0;
    if (qd.idx < to && k > qd.idx && k <= to) sh = -qd.step; else if (qd.idx > to && k >= to && k < qd.idx) sh = qd.step;
    r.style.transform = sh ? `translateY(${sh}px)` : '';
  });
}
document.addEventListener('pointermove', e => { if (qd && e.pointerId === qd.id) { qd.y = e.clientY; qDragAt(e.clientY); } });
function endDrag(e, cancel) {
  if (!qd || e.pointerId !== qd.id) return;
  const { idx, to, row, step } = qd; (window.cancelAnimationFrame || clearTimeout)(qd.raf); qd = null;
  document.removeEventListener('touchmove', qdBlock, { passive: false });
  const fin = !cancel ? to : idx;
  row.style.transition = 'transform .22s cubic-bezier(.2,.9,.25,1), box-shadow .22s'; row.style.transform = `translateY(${(fin - idx) * step}px)`; row.classList.add('settle');
  if (!cancel && to !== idx) {
    const up = Player.queue.slice(Player.i + 1); const t = up.splice(idx, 1)[0];
    if (t) { up.splice(to, 0, t); Player.queue = Player.queue.slice(0, Player.i + 1).concat(up); UI.deck(); buzz(); }
  }
  setTimeout(renderQueue, 230);
}
document.addEventListener('pointerup', e => endDrag(e, false));
document.addEventListener('pointercancel', e => endDrag(e, true));

/* ================= sheets ================= */
let sheetActs = [], sheetOpen = false, askRes = null, pickSel = null;
function openSheet(html) {
  const s = $('#sheet');
  s.innerHTML = `<div class="bd" data-a="sclose"></div><div class="sp" role="dialog" aria-modal="true">${html}</div>`;
  void s.offsetHeight; s.classList.add('open'); sheetOpen = true;
}
function closeSheet() {
  const s = $('#sheet'); s.classList.remove('open'); sheetOpen = false;
  if (askRes) { const r = askRes; askRes = null; r(null); }
  setTimeout(() => { if (!sheetOpen) s.innerHTML = ''; }, 420);
  if (needName && !String(S.settings.name || '').trim()) setTimeout(() => { if (!sheetOpen && !String(S.settings.name || '').trim()) nameSheet(true); }, 450);
}
function actionSheet({ head = '', acts = [], cancel = 'Cancel', group = false }) {
  let list = acts.filter(Boolean);
  if (group) {   // long menus: everyday actions first, the rest inside categories (a category with one item shows it directly)
    const top = [], cats = new Map(), all = list;
    list.forEach(a => { if (a.cat) { if (!cats.has(a.cat)) cats.set(a.cat, []); cats.get(a.cat).push(a); } else top.push(a); });
    const back = () => actionSheet({ head, acts: all, cancel, group: true });
    for (const [name, items] of cats) {
      if (items.length === 1) top.push(items[0]);
      else top.push({ label: name, icon: 'chevR', fn: () => actionSheet({ head: head + `<div class="sa-cat">${esc(name)}</div>`, acts: [{ label: 'Back', icon: 'chevL', fn: back }, ...items], cancel }) });
    }
    list = top;
  }
  sheetActs = list;
  openSheet(`<div class="sg">${head}${sheetActs.map((a, i) => `<button class="sa ${a.danger ? 'danger' : ''}" data-a="sa" data-i="${i}"><span>${esc(a.label)}</span>${a.icon ? I[a.icon] : ''}</button>`).join('')}</div>
    <button class="scancel" data-a="sclose">${esc(cancel)}</button>`);
}
const trackHead = t => `<div class="sh"><img src="${esc(artOf(t))}" alt="" class="${t.live ? 'logo' : ''}"><div class="sht"><div class="m-t">${esc(t.title)}</div><div class="m-s">${esc(t.artist)}</div></div></div>`;
const textHead = (t, d) => `<div class="sh col"><div class="m-t">${esc(t)}</div>${d ? `<div class="m-s">${esc(d)}</div>` : ''}</div>`;
function ask(title, placeholder, value = '', ok = 'Save') {
  return new Promise(res => {
    if (askRes) { const r = askRes; askRes = null; r(null); }
    openSheet(`<div class="sg form"><b class="ft">${esc(title)}</b><input class="tin" id="askin" placeholder="${esc(placeholder)}" value="${esc(value)}" maxlength="200" autocomplete="off">
      <div class="fbtns"><button class="fb" data-a="askc">Cancel</button><button class="fb pri" data-a="asko">${esc(ok)}</button></div></div>`);
    askRes = res;
    setTimeout(() => { const i = $('#askin'); if (i) { i.focus(); i.select(); } }, 380);
  });
}
function confirmSheet(title, msg, label, fn) { actionSheet({ head: textHead(title, msg), acts: [{ label, danger: true, fn }] }); }
const canDownload = t => ['audius', 'yt', 'deezer', 'podcast', 'saavn'].includes(t.source);
const MENU_CATS = [[/^Go to /, 'Go to'], [/Sing Along|Speed|Party Mode|Driving Mode|Karaoke|Equalizer|^AirPlay$|^Cast$|My server|Quality Badge|Audio Quality|Next episodes|Chorus|Learn the Words|Background Sounds|Floating Lyrics/, 'Player & sound'],
  [/Song Info|Copy Lyrics|Copy Song/, 'Info & copy'], [/YouTube Music|Spotify|Station Website/, 'Open in other apps'],
  [/^Remove|Move to Top|Save to Device|^Mark as|Hide songs|Don’t Recommend/, 'Manage'], [/Story Card|Listen Together|Dedicate/, 'Share & together']];
const menuCats = acts => acts.map(a => { if (!a || /^heart/.test(a.icon || '')) return a; const c = MENU_CATS.find(([re]) => re.test(a.label)); return c ? { ...a, cat: c[1] } : a; });
function trackMenu(t, meta = {}) {
  const liked = isLiked(t.id), dl = isDl(t.id), q = enc(`${t.title} ${t.artist}`);
  actionSheet({
    head: trackHead(t), group: true,
    acts: menuCats([
      !meta.np && { label: 'Play Next', icon: 'playNext', fn: () => Player.playNext(t) },
      !meta.np && { label: 'Add to Queue', icon: 'queue', fn: () => Player.enqueue(t) },
      !t.live && t.source !== 'local' && t.source !== 'podcast' && { label: 'Start Radio', icon: 'infinity', fn: () => startRadio(t) },
      !t.live && t.source !== 'local' && t.source !== 'podcast' && { label: 'Same Vibe in Another Language', icon: 'globe', fn: () => bridgeSheet(t) },
      t.source === 'podcast' && t.podId && { label: 'Go to Show', icon: 'mic', fn: () => { const open = () => go('coll', { k: 'pod', c: { kind: 'podcast', id: t.podId, title: t.artist, art: t.artLarge || t.art, source: 'pod' }, title: t.artist }); if (npOpen) { closeNP(); setTimeout(open, 380); } else open(); } },
      t.source === 'podcast' && { label: (podProg(t.id) || {}).done ? 'Mark as Unplayed' : 'Mark as Played', icon: 'check', fn: () => {
        const pp = podProg(t.id), wasDone = !!(pp && pp.done);
        if (wasDone) delete S.pod.prog[t.id]; else { podSave(t, t.duration, (pp && pp.dur) || t.duration, true); S.pod.prog[t.id].manual = true; }
        if (Player.cur && Player.cur.id === t.id) Player.lastPodSave = Date.now();
        save(); softRender(); buzz(); toast(wasDone ? 'Marked as unplayed' : 'Marked as played');
      } },
      { label: liked ? (t.live ? 'Remove Station' : 'Remove from Favorites') : (t.live ? 'Save Station' : 'Favorite'), icon: liked ? 'heartFill' : 'heart', fn: () => toggleLike(t) },
      !t.live && { label: 'Add to Playlist…', icon: 'playlist', fn: () => pickPlaylist(t) },
      canDownload(t) && !dl && { label: 'Download', icon: 'download', fn: () => download(t) },
      (dl || t.source === 'local') && { label: 'Save to Device', icon: 'save', fn: () => saveToDevice(t) },
      canDownload(t) && dl && { label: 'Remove Download', icon: 'trash', danger: true, fn: () => removeDownload(t) },
      t.source === 'local' && { label: 'Remove from This Device', icon: 'trash', danger: true, fn: () => confirmSheet('Remove this song?', 'It will be deleted from Tune Tune on this device.', 'Remove', () => removeLocal(t)) },
      meta.pl && meta.idx > 0 && { label: 'Move to Top', icon: 'chevUp', fn: () => moveInPlaylist(meta.pl, t, 0) },
      meta.pl && { label: 'Remove from Playlist', icon: 'minus', danger: true, fn: () => removeFromPlaylist(meta.pl, t) },
      (meta.hist || S.history.some(x => x.id === t.id) && meta.hist !== false) && { label: 'Remove from Recently Played', icon: 'clock', danger: true, fn: () => removeHistory(t) },
      t.source === 'podcast' && (podProg(t.id) && !podProg(t.id).done) && { label: 'Remove from Continue Listening', icon: 'x', fn: () => { delete S.pod.prog[t.id]; save(); softRender(); toast('Removed'); } },
      !t.live && t.source !== 'podcast' && songArtists(t).length > 1 ? { label: 'View Artists', icon: 'user', fn: () => artistsSheet(t) }
        : t.uid && ['yt', 'audius', 'saavn'].includes(t.source) && { label: 'Go to Artist', icon: 'user', fn: () => goArtist(t) },
      t.source === 'saavn' && t.albumId && { label: 'Go to Album', icon: 'music', fn: () => { const open = () => go('coll', { k: 'yt', c: { kind: 'album', id: t.albumId, title: t.album, art: t.artLarge, source: 'saavn' }, title: t.album }); if (npOpen) { closeNP(); setTimeout(open, 380); } else open(); } },
      meta.np && !t.live && { label: 'Playback Speed', icon: 'speed', fn: speedMenu },
      meta.np && { label: 'Party Mode — lights & DJ effects', icon: 'disco', fn: () => Actions.party() },
      meta.np && { label: 'Driving Mode', icon: 'car', fn: openDrive },
      meta.np && lyrState && lyrState.id === t.id && (lyrState.plain || (lyrState.synced && lyrState.synced.length)) && { label: 'Copy Lyrics', icon: 'lyrics', fn: copyLyrics },
      { label: 'Song Info', icon: 'info', fn: () => songInfo(t) },
      meta.np && { label: 'Audio Quality & Source', icon: 'wave', fn: openAQ },
      !t.live && t.source !== 'podcast' && (t.genre || t.lang) && { label: 'Hide songs like this…', icon: 'ban', fn: () => hideTagSheet(t) },
      meta.np && t.source === 'podcast' && t.podId && { label: S.settings.podOrder === 'older' ? 'Next episodes: older first — switch to newer' : 'Next episodes: newer first — switch to older', icon: 'repeat', fn: () => Actions.podorder(null, { x: S.settings.podOrder === 'older' ? 'newer' : 'older' }) },
      meta.np && !t.live && !['podcast', 'radio'].includes(t.source) && { label: S.settings.karaoke ? 'Karaoke: On — turn off' : 'Karaoke (sing along)', icon: 'mic', fn: karaokeToggle },
      meta.np && !showEq() && { label: 'Equalizer', icon: 'eq', fn: openEQ },
      meta.np && S.settings.btnCast === false && (CAN_AIRPLAY || CAN_CAST) && { label: CAN_AIRPLAY ? 'AirPlay' : 'Cast', icon: CAN_AIRPLAY ? 'airplay' : 'cast', fn: () => Actions.cast() },
      WORKERS_ON && meta.np && !t.live && !['local', 'podcast', 'audius'].includes(t.source) && { label: Src.on() ? 'My server: On — turn off' : 'My server: Off — use it before YouTube', icon: 'server', fn: () => Src.set(!Src.on()) },
      meta.np && { label: S.settings.badge ? 'Hide Quality Badge' : 'Show Quality Badge', icon: 'eye', fn: () => { S.settings.badge = !S.settings.badge; save(); applyTheme(); toast(S.settings.badge ? 'Quality badge shown' : 'Quality badge hidden'); } },
      !t.live && t.source !== 'podcast' && { label: 'Share as Story Card', icon: 'upload', fn: () => Story.song(t) },
      meta.np && !t.live && t.source !== 'local' && { label: Together.room ? 'Listen Together — in a session' : 'Listen Together', icon: 'user', fn: () => Together.sheet() },
      ...(window.TTX ? TTX.menuItems(t, meta) : []),
      { label: 'Copy Song & Artist', icon: 'copy', fn: () => copyText(`${t.title} — ${t.artist}`, 'Copied') },
      !t.live && !['local', 'podcast'].includes(t.source) && { label: 'Don’t Recommend This', icon: 'ban', fn: () => blockTrack(t) },
      !t.live && !['local', 'podcast'].includes(t.source) && { label: t.source === 'yt' ? 'Open in YouTube Music' : 'Find on YouTube Music', icon: 'ext', fn: () => window.open(t.source === 'yt' ? `https://music.youtube.com/watch?v=${t.sid}` : 'https://music.youtube.com/search?q=' + q, '_blank', 'noopener') },
      !t.live && !['local', 'podcast'].includes(t.source) && { label: 'Find on Spotify', icon: 'ext', fn: () => window.open('https://open.spotify.com/search/' + q, '_blank', 'noopener') },
      t.live && t.home && { label: 'Station Website', icon: 'ext', fn: () => window.open(t.home, '_blank', 'noopener') },
      meta.np && !t.live && t.source !== 'podcast' && { label: 'Sing Along', icon: 'lyrics', fn: () => Sing.open() },
      !t.live && { label: 'Share', icon: 'share', fn: () => share(t) },
    ]),
  });
}
function askYouTube(t) {
  actionSheet({
    head: textHead('No clean audio for this song', `“${t.title}” isn’t available on JioSaavn right now. You can play it with YouTube’s player (it may show ads and pauses when the screen locks).`),
    acts: [
      { label: 'Play with YouTube’s player', icon: 'play', fn: () => { Player.ytOnce = true; Player.load(true, 0, true); } },
      { label: 'Always use it as a backup', icon: 'check', fn: () => { S.settings.ytPlayer = true; save(); Player.load(true, 0, true); } },
      { label: 'Skip to the next song', icon: 'next', fn: () => Player.next() },
    ],
  });
}
function removeHistory(t) {
  const at = S.history.findIndex(x => x.id === t.id), gone = S.history.filter(x => x.id === t.id);
  S.history = S.history.filter(x => x.id !== t.id); save(); buzz();
  $$('.row[data-id], .card').forEach(el => { if (el.dataset.id === t.id && el.closest('[data-hist]')) el.remove(); });
  toast('Removed from Recently Played', { label: 'Undo', fn: () => { if (!gone.length || S.history.some(x => x.id === t.id)) return; S.history.splice(Math.max(0, at), 0, gone[0]); save(); softRender(); } }); const e = cv(); if (e.v === 'library' || e.v === 'home' || (e.v === 'coll' && e.k === 'history')) softRender();
}
function moveInPlaylist(id, t, to) {
  const p = S.playlists.find(x => x.id === id); if (!p) return;
  const i = p.tracks.findIndex(x => x.id === t.id); if (i < 0) return;
  const [x] = p.tracks.splice(i, 1); p.tracks.splice(to, 0, x); save(); softRender(); toast('Moved to top');
}
async function copyText(text, msg) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) { const ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (x) { } ta.remove(); }
  buzz(); toast(msg || 'Copied');
}
const kbpsOf = q => { const m = String(q || '').match(/(\d{2,4})\s*kbps/i); return m ? +m[1] : 0; };
function qInfo(t) {
  if (!t) return { tier: 'none', label: '' };
  const cur = Player.cur && Player.cur.id === t.id, q = cur ? Player.quality || '' : (t.q || '');
  const lossless = t.lossless || /lossless|flac|wav|alac|aiff/i.test((t.fmt || '') + ' ' + q);
  const kb = t.kbps || kbpsOf(q) || (t.source === 'saavn' && t.hq ? 320 : 0);
  if (lossless) {
    const hi = (t.bits || 0) > 16 || (t.sr || 0) > 48000;
    const spec = t.bits && t.sr ? `${t.bits}-bit / ${+(t.sr / 1000).toFixed(1)} kHz` : '';
    return { tier: hi ? 'hires' : 'lossless', label: hi ? 'Hi-Res Lossless' : 'Lossless', spec, kb, lossless: true };
  }
  if (t.live) return { tier: 'std', label: q || 'Live', kb };
  if (cur && Player.via === 'embed') return { tier: 'std', label: 'YouTube player', kb: 0 };
  if (t.source === 'podcast') return { tier: 'std', label: 'Podcast', kb };
  if (kb >= 256) return { tier: 'hq', label: 'High Quality', spec: (q.split('·')[0].trim() || 'AAC') + ' · ' + kb + ' kbps', kb };
  return { tier: 'std', label: q, kb };
}
// where the song in the player comes from — shown when you tap the quality badge
function srcInfo() {
  const t = Player.cur, v = Player.via; if (!t) return null;
  const mirror = v.replace(/^(piped|inv):/, '');
  if (v === 'embed') return { k: 'yt', title: 'YouTube player', sub: Src.on() ? 'Last resort — free sources and your servers didn’t have it' : 'Last resort — no free source had this song', rows: [['Music from', 'YouTube'], ['Ads', 'Possible (YouTube’s own)']] };
  if (v === 'saved') return { k: 'local', title: t.source === 'local' ? 'This device' : 'Downloaded', sub: 'Plays without internet', rows: [['Music from', t.source === 'local' ? 'Your file' : 'Saved on this device']] };
  if (v === 'preloaded') return { k: 'free', title: 'Preloaded', sub: 'Loaded in advance for a gap-free start', rows: [['Music from', { saavn: 'JioSaavn', yt: 'YouTube Music', deezer: 'JioSaavn / YouTube Music', audius: 'Audius' }[t.source] || 'Online']] };
  if (v === 'saavn') {
    const r = Player.srcPath, srv = Src.kind(r) === 'server', bk = r && r.tier === 'backup', saved = r && r.tier === 'saved';
    return { k: srv ? 'server' : 'free', title: srv ? (r.tier === 'mine' ? 'JioSaavn · backup server' : 'JioSaavn · your server') : bk ? 'JioSaavn · free (backup)' : 'JioSaavn · free',
      sub: saved ? 'Plays from this song’s own JioSaavn link — no relay or server needed' : srv ? (r.tier === 'mine' ? 'Free sources didn’t answer, so one of your backup servers found it' : 'Free sources didn’t answer, so your server found it') : bk ? 'The usual free sources were busy — a backup free source from tunetune-sources.json answered' : 'Clean, ad-free audio from a free source',
      rows: [['Music from', 'JioSaavn'], ['Found through', Src.describe(r) || 'Link saved with the song'], ['Audio stream', Player.audioVia === 'own' ? 'Your own server (for the equalizer)' : String(Player.audioVia).startsWith('config') ? 'Your tunetune-config server (for the equalizer)' : 'JioSaavn’s music CDN (normal — free, no server)']] };
  }
  if (/^piped:/.test(v)) return { k: 'free', title: 'YouTube Music audio · free', sub: 'Ad-free audio from a public mirror', rows: [['Music from', 'YouTube Music'], ['Through', 'Piped mirror · ' + hostOf(mirror)]] };
  if (/^inv:/.test(v)) return { k: 'free', title: 'YouTube Music audio · free', sub: 'Ad-free audio from a public mirror', rows: [['Music from', 'YouTube Music'], ['Through', 'Invidious mirror · ' + hostOf(mirror)]] };
  if (v === 'direct') return { k: 'free', title: 'YouTube Music audio · direct', sub: 'Ad-free audio fetched by the app itself', rows: [['Music from', 'YouTube Music'], ['Through', IS_DESKTOP ? 'Tune Tune desktop app' : 'Tune Tune Android app']] };
  if (v === 'server') return { k: 'free', title: 'YouTube Music audio · Home Server', sub: 'Ad-free audio from your computer', rows: [['Music from', 'YouTube Music'], ['Through', 'Home Server · ' + hostOf(Server.base)]] };
  if (v === 'audius') return { k: 'free', title: 'Audius · free', sub: 'Independent artists, free full songs', rows: [['Music from', 'Audius']] };
  if (v === 'radio') return { k: 'free', title: 'Live radio', sub: 'Station listed by Radio Browser', rows: [['Station', hostOf(t.url || '')]] };
  if (v === 'podcast') return { k: 'free', title: 'Podcast', sub: 'Straight from the show’s own feed', rows: [['Episode from', hostOf(t.url || '')]] };
  if (v === 'preview') return { k: 'yt', title: '30-second preview', sub: 'No full copy was found', rows: [['Music from', 'Deezer preview']] };
  return null;
}
function badgeHTML(t) {
  const x = qInfo(t); if (!x.label) return '';
  const si = Player.cur && Player.cur.id === t.id ? srcInfo() : null;
  const dot = si && si.k !== 'local' && !t.live && !['podcast', 'radio', 'local'].includes(t.source) ? `<i class="srcdot s-${si.k}" aria-hidden="true"></i>` : '';
  return dot + badgeInner(x);
}
function badgeInner(x) {
  if (x.tier === 'hires') return `<span class="gold">${I.wave}Hi-Res</span>`;
  if (x.tier === 'lossless') return `<span class="gold">${I.wave}Lossless</span>`;
  if (x.tier === 'hq') return `<span class="gold">HQ</span><span class="qk">${x.kb} kbps</span>`;
  return esc(x.label);
}
function aqInner() {
  const t = Player.cur; if (!t) return '<div class="form"><b class="ft">Audio Quality</b><p class="fsub">Play something to see its audio details.</p></div>';
  const x = qInfo(t), st = S.settings, yt = Player.via === 'embed';
  const codec = yt ? 'Chosen by YouTube' : t.source === 'local' ? (t.fmt || 'Audio file').toUpperCase() : String(Player.quality || '').split('·')[0].trim() || '—';
  const rows = [
    ['Format', codec],
    ['Bitrate', yt ? 'Chosen by YouTube' : x.lossless && x.kb ? `~${x.kb} kbps (lossless)` : x.kb ? `${x.kb} kbps` : '—'],
    ['Sample rate', t.sr ? `${+(t.sr / 1000).toFixed(1)} kHz` : t.source === 'saavn' && !yt ? '44.1 kHz' : '—'],
    ['Bit depth', t.bits ? `${t.bits}-bit` : x.lossless ? '—' : 'Compressed (lossy)'],
    ['Channels', t.ch === 1 ? 'Mono' : t.ch > 2 ? `${t.ch} channels` : 'Stereo'],
    ['Equalizer', !st.eqOn ? 'Off' : Player.el === Player.fx ? 'On · ' + st.eqPreset : 'Not available for this one'],
    ['Volume levelling', st.normalize ? 'On' : 'Off'],
  ];
  const si = srcInfo();
  const srcCard = si ? `<div class="src-card s-${si.k}"><span class="src-ic">${I[si.k === 'yt' ? 'play' : si.k === 'server' ? 'server' : si.k === 'local' ? 'download' : 'globe']}</span><div><b>${esc(si.title)}</b><small>${esc(si.sub)}</small></div></div>
    <div class="info">${si.rows.map(([k, v]) => `<div class="inf"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>` : '';
  const big = x.tier === 'hires' || x.tier === 'lossless' || x.tier === 'hq'
    ? `<div class="aq-hero ${x.tier}"><span class="aq-medal">${x.tier === 'hq' ? 'HQ' : I.wave}</span><div><b>${esc(x.label)}</b><small>${esc(x.spec || '')}</small></div></div>`
    : `<div class="aq-hero"><div><b>${esc(x.label || 'Standard')}</b><small>${yt ? 'Quality is chosen by YouTube' : 'Standard quality'}</small></div></div>`;
  const order = Src.on() ? 'Free sources → backup servers → your own server → your tunetune-config server → YouTube player' : 'Free sources → backup servers → YouTube player';
  return `<div class="aq-h"><b>Audio Quality</b><small>${esc(t.title)} · ${esc(t.artist)}</small></div>${big}
    <div class="sub-h">Playing from</div>${srcCard}
    <div class="li"><div class="lb"><span class="lx">My server<small class="lh">${esc(order)}</small></span>${sSw('ownSrc', Src.on())}</div></div>
    <div class="sub-h">Audio</div>
    <div class="info">${rows.map(([k, v]) => `<div class="inf"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
    <div class="sub-h">Streaming quality</div>${sSeg('quality', [['auto', 'Auto'], ['saver', 'Data saver'], ['normal', 'Normal'], ['high', 'High · 320']], st.quality || 'auto')}
    <div class="li"><div class="lb"><span class="lx">Show quality badge<small class="lh">Gold badge for High Quality, Lossless and Hi-Res</small></span>${sSw('badge', st.badge)}</div></div>
    <p class="eq-note">JioSaavn streams top out at 320 kbps AAC. Lossless and Hi-Res badges appear for your own FLAC, WAV and ALAC files. Dolby Atmos and Spatial Audio aren’t offered by any free source, so the app never shows them.</p>`;
}
function openAQ() { openSheet(`<div class="sg aq" id="aqbox">${aqInner()}</div><button class="scancel" data-a="sclose">Done</button>`); }
function songInfo(t) {
  const p = S.stats.plays[t.id]; const cur = Player.cur && Player.cur.id === t.id;
  const rows = [['Title', t.title], ['Artist', t.artist], t.album && ['Album', t.album], t.duration && !t.live && ['Length', fmt(t.duration)], t.date && ['Released', fmtDate(t.date)],
    t.year && ['Year', t.year], t.lang && ['Language', t.lang], t.label && ['Label', t.label], t.explicit && ['Explicit', 'Yes'], ['Audio', (() => { const x = qInfo(t); return [x.label, x.spec].filter(Boolean).join(' · ') || '—'; })()], ['Source', { saavn: 'JioSaavn', yt: 'YouTube Music', deezer: 'Chart (matched on YouTube Music)', audius: 'Audius', radio: 'Live radio', podcast: 'Podcast', local: 'This device' }[t.source] || t.source],
    cur && Player.quality && ['Quality', Player.quality], cur && ['Playing via', viaLabel(Player.via)], p && p.n > 0 && ['Your plays', `${p.n} · ${Math.max(1, Math.round((p.s || 0) / 60))} min`], p && p.n > 0 && p.last && fmtDate(p.last) && ['Last played', fmtDate(p.last)], isDl(t.id) && ['Offline', 'Downloaded'], t.copy && ['Copyright', t.copy]].filter(Boolean);
  openSheet(`<div class="sg"><div class="sh">${`<img src="${esc(artOf(t))}" alt="" class="${t.live ? 'logo' : ''}">`}<div class="sht"><div class="m-t">${esc(t.title)}</div><div class="m-s">${esc(t.artist)}</div></div></div>
    <div class="info">${rows.map(([k, v]) => `<div class="inf"><span>${esc(k)}</span><b class="selectable">${esc(v)}</b></div>`).join('')}</div></div><button class="scancel" data-a="sclose">Done</button>`);
}
// Voice search: the Android app uses the phone's own speech recogniser (with its familiar popup); browsers use the
// built-in one (Chrome, Edge, Safari). Where it can't work (the desktop apps, Firefox, or a device whose speech service
// refuses) the mic is hidden instead of failing — nobody sees “Didn't catch that” for something that never could work.
const Voice = {
  on: null,
  plug() { return Native.plug('SpeechRecognition'); },
  ok() {
    if (!VOICE_SEARCH_ON || S.voiceOff) return false;
    if (this.plug()) return true;
    if (window.ttDesktop || NATIVE) return false;
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  },
  mics(on) { $$('[data-a=voice]').forEach(b => b.classList.toggle('listening', !!on)); },
  off(msg) { S.voiceOff = 1; save(); $$('[data-a=voice]').forEach(b => b.remove()); toast(msg || 'Voice search isn’t available on this device — type to search instead', { ms: 4200 }); },
  use(q) {
    q = String(q || '').trim(); if (!q) return toast('Didn’t catch that — tap the mic and try again');
    const d = $('#drive'); if (d) Actions.drivex();
    const wasNP = npOpen; if (npOpen) closeNP();
    setTimeout(() => { switchTab('search'); setTimeout(() => { const i = $('#sq'); if (i) { i.value = q; searchInput(q); saveSearch(q); } }, 80); }, wasNP ? 400 : 0);
  },
  async start() {
    if (!VOICE_SEARCH_ON) return;
    if (this.on) { try { this.on.stop(); } catch (e) { } return; }   // tap again to stop
    const SR = this.plug();
    if (SR) {
      try {
        const a = await SR.available(); if (!a || !a.available) return this.off('Voice search needs Google’s speech service on this phone');
        let p = await SR.checkPermissions(); if (p.speechRecognition !== 'granted') p = await SR.requestPermissions();
        if (p.speechRecognition !== 'granted') return toast('Allow the microphone to search by voice');
        this.mics(true); buzz();
        const r = await SR.start({ language: navigator.language || 'en-IN', maxResults: 3, prompt: 'Say a song, artist or album', partialResults: false, popup: true });
        this.mics(false); this.use(((r && r.matches) || [])[0]);
      } catch (e) { this.mics(false); const m = String((e && e.message) || e); if (!/cancel|no match|didn.t understand|No speech/i.test(m)) warn(e); toast('Didn’t catch that — tap the mic and try again'); }
      return;
    }
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) return this.off();
    let r; try { r = new R(); } catch (e) { return this.off(); }
    r.lang = navigator.language || 'en-IN'; r.interimResults = false; r.maxAlternatives = 3; r.continuous = false;
    let got = false;
    r.onstart = () => { this.mics(true); toast('Listening… say a song, artist or album', { ms: 6000 }); buzz(); };
    r.onresult = ev => { got = true; const res = ev.results && ev.results[0]; this.use(res && res[0] && res[0].transcript); };
    r.onerror = ev => {
      const c = ev && ev.error; got = true;
      if (c === 'no-speech' || c === 'aborted') toast('Didn’t hear anything — tap the mic and speak');
      else if (c === 'not-allowed') toast('Allow the microphone for Tune Tune to search by voice');
      else if (c === 'audio-capture') toast('No microphone found');
      else if (c === 'service-not-allowed' || c === 'network' || c === 'language-not-supported' || c === 'bad-grammar') this.off();
      else toast('Didn’t catch that — tap the mic and try again');
    };
    r.onend = () => { this.on = null; this.mics(false); if (!got) toast('Didn’t hear anything — tap the mic and speak'); };
    this.on = r;
    try { r.start(); } catch (e) { this.on = null; this.mics(false); toast('Voice search couldn’t start — try again'); }
  },
};
function voiceSearch() { Voice.start(); }
function isLandPhone() { return matchMedia('(orientation: landscape) and (max-height: 560px) and (pointer: coarse)').matches; }
let carAuto = false, carNoAuto = false;
function landCheck() {
  if (!isLandPhone()) { carNoAuto = false; if (carAuto && $('#drive')) { carAuto = false; Actions.drivex(); } return; }
  if (!S.settings.landCar || carNoAuto || $('#drive') || !Player.cur || sheetOpen) return;
  carAuto = true; openDrive();
  toast('Landscape: using Car Mode', { label: 'Undo', ms: 5000, fn: () => { carNoAuto = true; carAuto = false; Actions.drivex(); setTimeout(openNP, 380); } });
}
addEventListener('orientationchange', () => setTimeout(landCheck, 350));
try { matchMedia('(orientation: landscape)').addEventListener('change', () => setTimeout(landCheck, 350)); } catch (e) { }
function openDrive() {
  setTimeout(() => Marquee.all(), 450);
  if ($('#drive')) return;
  const d = document.createElement('div'); d.id = 'drive';
  d.innerHTML = `<div class="dv-top"><button class="dv-x" data-a="drivex" aria-label="Close Driving Mode">${I.chevDown}</button><span class="dv-clock" id="dv-clock"></span><span class="dv-r">${Voice.ok() ? `<button class="dv-x" data-a="voice" aria-label="Voice search">${I.mic}</button>` : ''}<button class="dv-x" data-a="carpack" aria-label="Offline Car Pack">${I.offline}</button></span></div>
    <div class="dv-art" id="dv-artw"><img class="dv-side" id="dv-prev" alt="" data-a="prev"><img id="dv-art" alt=""><img class="dv-side" id="dv-next" alt="" data-a="next"></div>
    <div class="dv-info">
    <div class="dv-t" id="dv-t"></div><div class="dv-a" id="dv-a"></div>
    <div class="dv-prog"><input class="rng" id="dv-seek" type="range" min="0" max="1000" value="0" aria-label="Seek"><div class="dv-times"><span id="dv-cur">0:00</span><span id="dv-rem">-0:00</span></div></div>
    <div class="dv-c"><button data-a="skipb2" id="dv-back" aria-label="Skip back"></button><button data-a="prev" aria-label="Previous">${I.prev}</button><button data-a="toggle" id="dv-pp" class="big" aria-label="Play or pause">${I.pause}</button><button data-a="next" aria-label="Next">${I.next}</button><button data-a="skipf2" id="dv-fwd" aria-label="Skip forward"></button></div>
    <div class="dv-c2"><button data-a="nplike" id="dv-like" aria-label="Favorite">${I.heart}</button><button data-a="shuffle" id="dv-shuf" aria-label="Shuffle">${I.shuffle}</button><button data-a="repeat" id="dv-rep" aria-label="Repeat">${I.repeat}</button><button data-a="sleep" id="dv-sleep" aria-label="Sleep timer">${I.timer}</button><button data-a="karaoke" id="dv-kar" aria-label="Karaoke">${I.mic}</button></div>
    <div class="dv-up" id="dv-up"></div></div>`;
  document.body.appendChild(d); requestAnimationFrame(() => d.classList.add('on')); UI.drive(); UI.time();
  const clock = () => { const c = $('#dv-clock'); if (c) c.textContent = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
  clock(); d._clock = setInterval(clock, 15000);
  let sx = null, sy = 0, dxl = 0, hz = false; const art = $('#dv-artw'), img = $('#dv-art');
  art.style.touchAction = 'none';
  art.addEventListener('dragstart', e => e.preventDefault());
  art.addEventListener('pointerdown', e => { sx = e.clientX; sy = e.clientY; dxl = 0; hz = false; if (e.pointerType === 'mouse') e.preventDefault(); });
  art.addEventListener('pointermove', e => {
    if (sx === null) return; const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!hz && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 0.9) { hz = true; img.style.transition = 'none'; try { art.setPointerCapture(e.pointerId); } catch (x) { } }
    if (hz) { dxl = dx; img.style.transform = `translate3d(${dx}px,0,0) rotate(${dx / 40}deg) scale(${1 - Math.min(0.12, Math.abs(dx) / 1600)})`; }
  });
  const dEnd = e => {
    if (sx === null) return; sx = null; img.style.transition = 'transform .32s cubic-bezier(.25,.95,.3,1)'; img.style.transform = '';
    if (hz && Math.abs(dxl) > Math.min(90, art.clientWidth * 0.2)) { buzz(); dxl < 0 ? Player.next() : Player.prevTrack(); }
    hz = false; setTimeout(() => { img.style.transition = ''; }, 340);
  };
  art.addEventListener('pointerup', dEnd); art.addEventListener('pointercancel', dEnd); art.addEventListener('lostpointercapture', e => { if (e.target === art) dEnd(e); });
  try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { d._lock = l; }).catch(() => { }); } catch (e) { }
}
async function lyrTranslate() {
  const r = lyrState; if (!r || r.tr || r.trBusy) return;
  const sc = lyrScript((r.synced || []).map(x => x.text).join(' ') || r.plain || ''); if (!sc) return;
  r.trBusy = true; const lines = r.synced ? r.synced.map(x => x.text) : r.plain.split('\n');
  toast('Translating lyrics…');
  try { r.tr = await translateLines(lines, sc[1]); if (lyrState === r) renderLyrics(); }
  catch (e) { toast('Translation isn’t available right now — try English letters instead'); }
  r.trBusy = false;
}
function copyLyrics() {
  const t = Player.cur; const r = lyrState; if (!t || !r) return;
  const m = S.settings.lyrMode || 'orig'; const raw = r.synced && r.synced.length ? r.synced.map(l => l.text) : String(r.plain || '').split('\n');
  const body = t.source === 'podcast' ? (t.desc || '') : raw.map((l, k) => m === 'latin' ? translit(l) : m === 'en' && r.tr && r.tr[k] ? `${l}\n${r.tr[k]}` : l).join('\n');
  if (!body.trim()) return toast('Nothing to copy');
  copyText(`${t.title} — ${t.artist}\n\n${body.trim()}`, t.source === 'podcast' ? 'Episode notes copied' : 'Lyrics copied');
}
const skipSecs = dir => { const t = Player.cur; return t && t.source === 'podcast' ? (dir < 0 ? +S.settings.podBack || 15 : +S.settings.podFwd || 30) : 10; };
async function startRadio(t) {
  toast('Starting radio…');
  let pool = [];
  try {
    if (t.source === 'audius') pool = (await Audius.trending(t.genre || '')).filter(x => x.id !== t.id);
    else {
      let seed = t.source === 'saavn' || t.source === 'yt' ? t : null;
      if (!seed) { const m = await YT.match(t); if (m) seed = m; }
      if (seed) pool = await YT.related(seed.source === 'saavn' ? seed : { sid: seed.sid });
    }
  } catch (e) { }
  Player.playList([t, ...shuf(pool).slice(0, 30)], 0, `${t.title} Radio`, false);
  if (!pool.length) toast('Radio will fill up as it plays');
}
function goArtist(t) {
  const open = () => {
    if (t.source === 'audius') go('coll', { k: 'artist', id: t.uid, title: t.artist });
    else go('coll', { k: 'yt', c: { kind: 'artist', id: t.uid, title: String(t.artist).split(',')[0], source: t.source === 'saavn' ? 'saavn' : 'yt' }, title: String(t.artist).split(',')[0] });
  };
  if (npOpen) { closeNP(); setTimeout(open, 380); } else open();
}
/* ================= A song's artists — Spotify-style list: tap one for their page, Follow / Following beside it ================= */
const splitArtists = x => [...new Set(String(x || '').split(/\s*,\s*|\s+&\s+|\s+(?:feat\.?|ft\.?|featuring)\s+/i).map(v => v.trim()).filter(Boolean))];
function songArtists(t) {
  const src = t.source === 'saavn' ? 'saavn' : t.source === 'audius' ? 'audius' : 'yt';
  let list = Array.isArray(t.arts) && t.arts.length ? t.arts.map(([name, id]) => ({ name, id: id || '' }))
    : splitArtists(t.artist).map((name, i) => ({ name, id: i === 0 ? (t.uid || '') : '' }));
  list = list.filter(a => a.name && !/^unknown artist$/i.test(a.name));
  return list.slice(0, 12).map(a => ({ ...a, source: a.id ? src : '' }));
}
let arSheet = [];
const artFollowIdx = a => S.artists.findIndex(x => (a.id && x.id === a.id) || String(x.title || '').toLowerCase() === a.name.toLowerCase());
function arRow(a, i) {
  const f = artFollowIdx(a) >= 0;
  return `<div class="ar-row" data-i="${i}"><button class="ar-open" data-a="aropen" data-i="${i}" aria-label="Open ${esc(a.name)}">
    <span class="ar-av">${a.art ? `<img src="${esc(a.art)}" alt="" loading="lazy" onerror="this.remove()">` : ''}${I.user}</span><span class="ar-n">${esc(a.name)}</span></button>
    <button class="ar-f ${f ? 'on' : ''}" data-a="arfollow" data-i="${i}" aria-pressed="${f}" aria-label="${f ? 'Unfollow' : 'Follow'} ${esc(a.name)}">${f ? 'Following' : 'Follow'}</button></div>`;
}
const arRedraw = i => { const a = arSheet[i], row = document.querySelector(`#sheet .ar-row[data-i="${i}"]`); if (a && row) row.outerHTML = arRow(a, i); };
function artistsSheet(t) {
  const list = songArtists(t); if (!list.length) { toast('No artist info for this one'); return; }
  arSheet = list;
  openSheet(`<div class="sg ars">${textHead(list.length > 1 ? 'Artists' : 'Artist', t.title)}${list.map(arRow).join('')}</div><button class="scancel" data-a="sclose">Close</button>`);
  list.forEach((a, i) => artistLookup(a).then(r => { if (r && arSheet === list) { Object.assign(a, r, { name: a.name }); arRedraw(i); } }).catch(() => { }));
}
// finds the artist's page and photo by name; an id we already have is kept
function artistLookup(a) {
  return cached('arl:' + a.name.toLowerCase() + ':' + (a.id || ''), 864e5, async () => {
    const list = (await YT.artists(a.name).catch(() => [])) || [], nm = a.name.toLowerCase();
    const hit = (a.id && list.find(x => x.id === a.id)) || list.find(x => String(x.title || '').toLowerCase() === nm) || (a.id ? null : list[0]);
    if (!hit) return null;
    return a.id ? { art: hit.art || '' } : { id: hit.id, source: hit.source || 'yt', art: hit.art || '' };
  });
}
async function arResolve(a) { if (!a.id) { const r = await artistLookup(a).catch(() => null); if (r) Object.assign(a, r, { name: a.name }); } return a.id ? a : null; }
function openArtistPage(a) {
  if (a.source === 'audius') go('coll', { k: 'artist', id: a.id, title: a.name });
  else go('coll', { k: 'yt', c: { kind: 'artist', id: a.id, title: a.name, art: a.art || '', source: a.source === 'saavn' ? 'saavn' : 'yt' }, title: a.name });
}
function pickPlaylist(t) {
  actionSheet({
    head: textHead('Add to Playlist', t.title),
    acts: [
      { label: 'New Playlist…', icon: 'plus', fn: async () => { const n = await ask('New Playlist', 'Playlist name', `My Playlist ${S.playlists.length + 1}`, 'Create'); if (!n) return; const same = plNamed(n); if (same) return addToPlaylist(same, t); newPlaylist(n, [t]); toast(`Added to “${n}”`); refreshIfLib(); } },
      ...S.playlists.map(p => { const has = p.tracks.some(x => x.id === t.id); return { label: has ? `${p.name} — already added` : p.name, icon: has ? 'check' : 'playlist', fn: () => addToPlaylist(p, t) }; }),
    ],
  });
}
// Sleep timer: three kinds — a timer (minutes, or the end of the song / playlist), a number of songs picked on a
// scroll wheel, or a clock time with an optional date.
const SLEEP_MINS = [5, 10, 15, 30, 45, 60, 90, 120];
// songs or episodes — whatever is playing
const sleepUnit = () => Player.cur && Player.cur.source === 'podcast' ? 'episode' : 'song';
const sleepSongsLabel = n => n <= 1 ? `when this ${sleepUnit()} ends` : `after this ${sleepUnit()} and ${n - 1} more`;
const sleepMinLabel = m => m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} hr ${m % 60} min` : plural(m / 60, 'hour');
const clockTime = ts => new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
function clockWhen(ts) {
  const d = new Date(ts), now = new Date(), day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 864e5);
  const date = diff === 0 ? 'today' : diff === 1 ? 'tomorrow' : d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
  return `${date === 'today' ? '' : date + ' '}at ${clockTime(ts)}`.trim();
}
function sleepStatus() {
  const P = Player;
  if (P.sleepSongs) return 'Pausing ' + sleepSongsLabel(P.sleepSongs);
  if (P.sleepEnd === 'list') return 'Pausing when the playlist ends';
  if (P.sleepEnd) return 'Pausing when the current one ends';
  if (P.sleepAt && P.sleepClock) return `Pausing ${clockWhen(P.sleepAt)}`;
  if (P.sleepAt && P.sleepSmart) return `Smart sleep · ${Math.max(1, Math.ceil((P.sleepAt - Date.now()) / 60000))} min left, fading slowly`;
  if (P.sleepAt) { const m = Math.max(1, Math.ceil((P.sleepAt - Date.now()) / 60000)); return `${m >= 60 ? sleepMinLabel(m) : m + ' min'} left`; }
  return 'Fades out gently and pauses';
}
let sleepTab = 'time';
function sleepMenu(tab) {
  const P = Player, live = !!(P.cur && P.cur.live), on = !!(P.sleepAt || P.sleepEnd || P.sleepSongs);
  tab = tab || sleepTab; if (live && tab === 'songs') tab = 'time'; sleepTab = tab;
  const unit = sleepUnit(), Units = unit === 'episode' ? 'Episodes' : 'Songs';
  const tabs = [['time', 'Timer'], !live && ['songs', Units], ['clock', 'Clock']].filter(Boolean);
  let panel = '';
  if (tab === 'time') {
    const sm = Sleepy.minutes(), learned = Sleepy.learned();
    panel = `<button class="slp-smart" data-a="slpset" data-v="smart"><b>🌙 Smart sleep · about ${sm} min</b><span>${learned ? 'Learned from how long you usually listen at night' : 'Learns how long you usually listen at night'} — fades out slowly over the last few minutes</span></button>
      <div class="slp-grid">${SLEEP_MINS.map(m => `<button class="chip slp-c" data-a="slpset" data-v="${m}">${sleepMinLabel(m)}</button>`).join('')}</div>
      ${live ? '' : `<div class="slp-ends"><button class="chip slp-c" data-a="slpset" data-v="end">End of this ${P.cur && P.cur.source === 'podcast' ? 'episode' : 'song'}</button>${P.queue.length > P.i + 1 ? `<button class="chip slp-c" data-a="slpset" data-v="list">End of playlist</button>` : ''}</div>`}`;
  } else if (tab === 'songs') {
    const n = clamp(+S.settings.slpSongs || 3, 1, 50);
    panel = `<div class="slp-wheel-wrap">
        <button class="slp-step" data-a="slpstep" data-d="-1" aria-label="One ${unit} fewer">−</button>
        <div class="slp-box"><div class="slp-wheel" id="slp-wheel" tabindex="0" role="spinbutton" aria-label="Number of ${unit}s" aria-valuemin="1" aria-valuemax="50" aria-valuenow="${n}">${Array.from({ length: 50 }, (_, i) => `<div class="slp-n" data-n="${i + 1}">${i + 1}</div>`).join('')}</div></div>
        <button class="slp-step" data-a="slpstep" data-d="1" aria-label="One ${unit} more">+</button>
      </div>
      <div class="slp-cap" id="slp-cap" aria-live="polite"></div>
      <button class="fb pri slp-go" data-a="slpsongs">Start</button>`;
  } else {
    const d = new Date(Date.now() + 60 * 60000); d.setMinutes(Math.ceil(d.getMinutes() / 15) * 15, 0, 0);
    const t0 = S.settings.slpClock || `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    const ymd = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
    panel = `<label class="slp-row"><span>Stop at</span><input type="time" class="tin slp-in" id="slp-time" value="${esc(t0)}"></label>
      <label class="slp-row"><span>Date <em>(optional)</em></span><input type="date" class="tin slp-in" id="slp-date" min="${ymd(new Date())}" max="${ymd(new Date(Date.now() + 20 * 864e5))}"></label>
      <div class="slp-cap" id="slp-when" aria-live="polite"></div>
      <button class="fb pri slp-go" data-a="slpclock" id="slp-clock-go">Start</button>`;
  }
  openSheet(`<div class="sg slp">${textHead('Sleep Timer', sleepStatus())}
    <div class="seg slp-seg" role="tablist">${tabs.map(([k, l]) => `<button role="tab" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}" data-a="slptab" data-k="${k}">${l}</button>`).join('')}</div>
    <div class="slp-p">${panel}</div>
    ${on ? `<button class="sa danger" data-a="slpset" data-v="0"><span>Turn Off Timer</span></button>` : ''}</div>
    <button class="scancel" data-a="sclose">Cancel</button>`);
  if (tab === 'songs') sleepWheel(); else if (tab === 'clock') sleepClockWire();
}
// the song-count wheel: scroll (or drag, arrow keys, − / +) and the middle number is the one picked
function sleepWheel() {
  const w = $('#slp-wheel'); if (!w) return;
  const H = () => (w.querySelector('.slp-n') || {}).offsetHeight || 44;
  const val = () => clamp(Math.round(w.scrollTop / H()) + 1, 1, 50);
  const show = () => {
    const n = val(); w.setAttribute('aria-valuenow', n);
    w.querySelectorAll('.slp-n.on').forEach(x => x.classList.remove('on')); const el = w.children[n - 1]; if (el) el.classList.add('on');
    const cap = $('#slp-cap'); if (cap) cap.textContent = 'Pauses ' + sleepSongsLabel(n);
  };
  let t = 0;
  w.addEventListener('scroll', () => { show(); clearTimeout(t); t = setTimeout(show, 90); }, { passive: true });
  w.addEventListener('keydown', e => {
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); sleepWheelGo(e.key === 'ArrowDown' ? 1 : -1); }
    else if (e.key === 'Enter') { e.preventDefault(); Actions.slpsongs(); }
  });
  w.addEventListener('click', e => { const n = e.target.closest('.slp-n'); if (n) w.scrollTo({ top: (+n.dataset.n - 1) * H(), behavior: 'smooth' }); });
  const n0 = clamp(+S.settings.slpSongs || 3, 1, 50);
  w.scrollTop = (n0 - 1) * H(); requestAnimationFrame(() => { w.scrollTop = (n0 - 1) * H(); show(); });
  show();
}
function sleepWheelGo(d) { const w = $('#slp-wheel'); if (!w) return; const h = (w.querySelector('.slp-n') || {}).offsetHeight || 44; const n = clamp(Math.round(w.scrollTop / h) + 1 + d, 1, 50); w.scrollTo({ top: (n - 1) * h, behavior: 'smooth' }); }
// the clock: no date means the next time that clock time comes round (today, or tomorrow if it has passed)
function sleepClockAt() {
  const t = ($('#slp-time') || {}).value || '', dv = ($('#slp-date') || {}).value || '';
  const m = /^(\d{1,2}):(\d{2})/.exec(t); if (!m) return { err: 'Pick a time' };
  let at;
  if (dv) { const [y, mo, da] = dv.split('-').map(Number); at = new Date(y, mo - 1, da, +m[1], +m[2], 0, 0).getTime(); }
  else { const d = new Date(); d.setHours(+m[1], +m[2], 0, 0); at = d.getTime(); if (at <= Date.now() + 30000) at += 864e5; }
  if (!isFinite(at)) return { err: 'Pick a time' };
  if (at <= Date.now() + 30000) return { err: 'That time has already passed' };
  if (at > Date.now() + 21 * 864e5) return { err: 'Pick a time within the next 3 weeks' };
  return { at };
}
function sleepClockWire() {
  const upd = () => {
    const r = sleepClockAt(), cap = $('#slp-when'), go = $('#slp-clock-go'); if (!cap) return;
    if (r.err) { cap.textContent = r.err; cap.classList.add('err'); if (go) go.disabled = true; return; }
    const mins = Math.round((r.at - Date.now()) / 60000), h = Math.floor(mins / 60), mm = mins % 60;
    cap.classList.remove('err'); if (go) go.disabled = false;
    cap.textContent = `Pauses ${clockWhen(r.at)} — in ${h ? h + ' hr ' : ''}${mm} min`;
  };
  ['slp-time', 'slp-date'].forEach(id => { const i = $('#' + id); if (i) { i.addEventListener('input', upd); i.addEventListener('change', upd); } });
  upd();
}
function speedMenu() {
  actionSheet({ head: textHead('Playback Speed', `Currently ${Player.rate}×`), acts: [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2].map(r => ({ label: `${r}×${r === Player.rate ? '  ✓' : ''}`, fn: () => Player.setRate(r) })) });
}
function playlistMenu(id) {
  const p = S.playlists.find(x => x.id === id); if (!p) return;
  actionSheet({
    head: textHead(p.name, plural(p.tracks.length, 'song')),
    acts: [
      p.tracks.length && { label: 'Play', icon: 'play', fn: () => Player.playList(p.tracks, 0, p.name, false) },
      p.tracks.length && { label: 'Shuffle', icon: 'shuffle', fn: () => Player.playList(p.tracks, Math.floor(Math.random() * p.tracks.length), p.name, true) },
      p.tracks.length && { label: 'Share Playlist', icon: 'share', fn: () => sharePlaylist(p.name, p.tracks) },
      { label: isPinned({ type: 'mypl', id: p.id }) ? 'Unpin from Home' : 'Pin to Home', icon: 'pin', fn: () => pinToggle({ type: 'mypl', id: p.id }) },
      { label: 'Rename', icon: 'lyrics', fn: async () => { const n = await ask('Rename Playlist', 'Playlist name', p.name); if (n) { p.name = n; save(); softRender(); } } },
      { label: 'Delete Playlist', icon: 'trash', danger: true, fn: () => confirmSheet(`Delete “${p.name}”?`, 'The songs stay in your library.', 'Delete Playlist', () => { S.playlists = S.playlists.filter(x => x.id !== id); save(); toast('Playlist deleted'); history.back(); }) },
    ],
  });
}
let lpFirst = false;
let needName = false;
function nameSheet(first) {
  needName = !!first;
  openSheet(`<div class="sg form nm"><b class="ft">${first ? 'What should we call you?' : 'Your name'}</b>
    <p class="fsub">Your first name — friends see it when you share songs with them, and it’s used for your greeting. You can change it any time in Settings.</p>
    <input class="tin" id="nmin" maxlength="30" value="${esc(S.settings.name || '')}" placeholder="Your name" autocomplete="given-name" autocapitalize="words" spellcheck="false">
    <div class="fbtns">${first ? '' : '<button class="fb" data-a="sclose">Cancel</button>'}<button class="fb pri" data-a="nmsave" id="nmbtn" ${String(S.settings.name || '').trim() ? '' : 'disabled'}>${first ? 'Continue' : 'Save'}</button></div></div>`);
  setTimeout(() => { const i = $('#nmin'); if (i) i.focus(); }, 380);
}
function askName(first) { nameSheet(first); }
function langPicker(first) {
  lpFirst = !!first;
  pickSel = new Set(S.settings.langs || (first ? deviceLangs() : []));
  const dev = deviceLangs(), ordered = [...dev.map(n => LANGS.find(x => x[0] === n)).filter(Boolean), ...LANGS.filter(x => !dev.includes(x[0]))];
  openSheet(`<div class="sg form lp"><b class="ft">${first ? 'Pick your music languages' : 'Music languages'}</b>
    <p class="fsub">Home fills with top songs and playlists in these languages. Change it any time in Settings.</p>
    <div class="chips wrap">${ordered.map(([l, n]) => `<button class="chip ${pickSel.has(l) ? 'on' : ''}" data-a="lpick" data-l="${esc(l)}">${esc(l)}${n !== l ? ` <span class="nat">${esc(n)}</span>` : ''}</button>`).join('')}</div>
    <div class="fbtns"><button class="fb pri" data-a="lpdone">Done</button></div></div>`);
}

const fmtDb = v => (v > 0 ? '+' : '') + (+v).toFixed(Number.isInteger(+v) ? 0 : 1);
function eqStatus() {
  const s = S.settings;
  if (IS_IOS) return ['off', 'iPhone and iPad mute sound processing when the screen locks, so the equalizer stays off there to keep music playing.'];
  if (!s.eqOn) return ['off', 'Turn it on to shape the sound.'];
  if (!Player.cur || !Player.loaded) return ['ok', 'Ready — it applies as soon as something plays.'];
  if (Player.el === Embed) return ['warn', 'Not active right now: this plays through YouTube’s player, which doesn’t allow sound changes.'];
  if (Player.el === Player.fx) return ['ok', 'Active on what’s playing.'];
  return ['warn', 'Not active right now: this audio’s server doesn’t allow sound processing. It works on downloads, your own files, most songs and many podcasts.'];
}
const eqKnob = (k, label, min, max, step, unit) => `<div class="eqk"><span>${label}</span><input class="slider" type="range" min="${min}" max="${max}" step="${step}" value="${S.settings[k]}" data-eqk="${k}" style="--p:${((S.settings[k] - min) / (max - min)) * 100}%" aria-label="${label}"><b id="eqk-${k}">${k === 'eqWidth' ? Math.round(S.settings[k] * 100) + '%' : fmtDb(S.settings[k]) + unit}</b></div>`;
function drawEq() {
  const cv = $('#eqc'); if (!cv || !cv.getContext) return;
  const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OC) return;
  const ctx2 = cv.getContext('2d'); if (!ctx2) return;
  const W = cv.width = cv.clientWidth * (window.devicePixelRatio || 1), H = cv.height = cv.clientHeight * (window.devicePixelRatio || 1);
  if (!drawEq.oc) drawEq.oc = new OC(1, 128, 44100);
  const oc = drawEq.oc, st = S.settings, N = 160;
  const fr = new Float32Array(N); for (let i = 0; i < N; i++) fr[i] = 20 * Math.pow(1000, i / (N - 1));
  const tot = new Float32Array(N).fill(+st.eqPre || 0), mag = new Float32Array(N), ph = new Float32Array(N);
  const add = (type, f, gain, q) => { const b = oc.createBiquadFilter(); b.type = type; b.frequency.value = f; b.gain.value = gain; if (q) b.Q.value = q; b.getFrequencyResponse(fr, mag, ph); for (let i = 0; i < N; i++) tot[i] += 20 * Math.log10(mag[i] || 1e-6); };
  EQ_F.forEach((f, i) => add(i === 0 ? 'lowshelf' : i === EQ_F.length - 1 ? 'highshelf' : 'peaking', f, st.eq[i] || 0, 1.1));
  add('lowshelf', 90, +st.eqBass || 0); add('highshelf', 9000, +st.eqTreble || 0);
  const css = getComputedStyle(document.documentElement), acc = css.getPropertyValue('--accent').trim() || '#ff375f', grid = css.getPropertyValue('--sep').trim() || 'rgba(128,128,128,.3)';
  const y = db => H / 2 - (clamp(db, -18, 18) / 18) * (H / 2 - 6);
  ctx2.clearRect(0, 0, W, H); ctx2.strokeStyle = grid; ctx2.lineWidth = 1;
  [y(0), y(9), y(-9)].forEach(yy => { ctx2.beginPath(); ctx2.moveTo(0, yy); ctx2.lineTo(W, yy); ctx2.stroke(); });
  ctx2.beginPath(); for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * W; i ? ctx2.lineTo(x, y(tot[i])) : ctx2.moveTo(x, y(tot[i])); }
  ctx2.strokeStyle = S.settings.eqOn ? acc : grid; ctx2.lineWidth = 2.5 * (window.devicePixelRatio || 1); ctx2.stroke();
  ctx2.lineTo(W, H / 2); ctx2.lineTo(0, H / 2); ctx2.closePath(); ctx2.globalAlpha = 0.14; ctx2.fillStyle = acc; ctx2.fill(); ctx2.globalAlpha = 1;
}
function eqInner() {
  const s = S.settings; const [kind, msg] = eqStatus();
  setTimeout(drawEq, 30); setTimeout(() => UI.state(), 0);
  const pins = eqPins(), mine = eqCustom().map(c => c.n), all = [...pins.filter(n => eqFind(n)), ...mine.filter(n => !pins.includes(n)), ...Object.keys(PRESETS).filter(n => !pins.includes(n))];
  const cur = eqName(), pinned = pins.includes(cur), custom = mine.includes(cur) || cur === 'Custom';
  return `<div class="eq-h"><div><b>Equalizer</b><span class="eq-nm"><small id="eqname">${s.eqOn ? esc(cur) : 'Off'}</small>${s.eqOn ? `<button class="eq-ed" data-a="eqname" aria-label="${custom ? 'Name or rename this sound' : 'Save as your own'}">${I.edit}</button><button class="eq-ed ${pinned ? 'on' : ''}" data-a="eqpin" aria-label="${pinned ? 'Unpin' : 'Pin'}">${I.pin}</button>${mine.includes(cur) ? `<button class="eq-ed del" data-a="eqdelask" aria-label="Delete this sound">${I.trash}</button>` : ''}` : ''}</span></div>
    <label class="sw"><input type="checkbox" id="eqon" ${s.eqOn ? 'checked' : ''} aria-label="Equalizer on"><span></span></label></div>
    <p class="eq-st ${kind}">${esc(msg)}</p>
    <canvas id="eqc" class="eqc" aria-label="Equalizer response curve"></canvas>
    <div class="chips">${all.map(n => `<button class="chip ${s.eqOn && cur === n ? 'on' : ''} ${mine.includes(n) ? 'mine' : ''}" data-a="eqp" data-n="${esc(n)}">${pins.includes(n) ? I.pin : ''}${esc(n)}</button>`).join('')}</div>
    <div class="bands">${EQ_F.map((f, i) => `<div class="band"><span class="db" id="eqv${i}">${fmtDb(s.eq[i])}</span>
      <div class="vs"><input class="vr" type="range" min="-12" max="12" step="0.5" value="${s.eq[i]}" data-band="${i}" aria-label="${EQ_L[i]} hertz"></div><span class="hz">${EQ_L[i]}</span></div>`).join('')}</div>
    <div class="eqks">${eqKnob('eqPre', 'Preamp', -12, 6, 0.5, ' dB')}${eqKnob('eqBass', 'Bass boost', 0, 12, 0.5, ' dB')}${eqKnob('eqTreble', 'Treble', -6, 10, 0.5, ' dB')}${eqKnob('eqWidth', 'Stereo width', 0, 2, 0.05, '')}</div>
    ${eqKnob('eqBoost', 'Enhance volume', 0, 12, 0.5, ' dB')}
    <div class="li eqloud"><div class="lb"><span class="lx">Loudness<small class="lh">Evens out quiet and loud parts — great in the car or with earbuds. A built-in limiter keeps every setting free of distortion.</small></span><label class="sw"><input type="checkbox" id="eqloud" ${s.eqLoud ? 'checked' : ''}><span></span></label></div></div>
    <div class="fbtns"><button class="fb" data-a="eqreset">Reset all</button></div>`;
}
function openEQ() { const lock = IS_IOS; openSheet(`<div class="sg eq ${S.settings.eqOn ? '' : 'off'} ${lock ? 'locked' : ''}" id="eqbox">${eqInner()}</div><button class="scancel" data-a="sclose">Done</button>`); }
function eqToggle(on) {
  S.settings.eqOn = on; save();
  const yt = Player.el === Embed || Player.via === 'embed';
  if (on && !yt) { Player.ensureFx(); if (Player.ctx && Player.ctx.state !== 'running') Player.ctx.resume().catch(() => { }); }
  const b = $('#eqbox'); if (b) { b.classList.toggle('off', !on); setHTML(b, eqInner()); }
  if (!yt) Player.reroute();
  toast(on ? 'Equalizer on' : 'Equalizer off');
  if (!yt) setTimeout(() => setHTML($('#eqbox'), eqInner()), 1500);
}

/* ================= library operations ================= */
function newPlaylist(name, tracks = []) { const p = { id: uid(), name, tracks: tracks.map(clean), created: Date.now() }; S.playlists.unshift(p); save(); return p; }
/* Saving a page's list (album, playlist, mix, shared or imported playlist) to the Library: each one remembers where it came
   from, so it is saved once, the button turns into ✓ and saving again opens it instead of making a copy */
const strHash = s => { let h = 5381; s = String(s || ''); for (let i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };
const listSrc = c => (c && c.id ? `${c.source || 'yt'}:${c.kind || 'list'}:${c.plId || c.id}` : '');
function savedList(src, name, tracks) {
  if (src) { const p = S.playlists.find(x => x.src === src); if (p) return p; }
  // lists saved before this version have no origin yet: the same name and mostly the same songs counts as saved
  const ids = new Set((tracks || []).map(t => t.id)); if (!name || !ids.size) return null;
  const p = S.playlists.find(x => !x.src && x.name === name && x.tracks.length && x.tracks.filter(t => ids.has(t.id)).length >= Math.ceil(Math.min(ids.size, x.tracks.length) * 0.8));
  if (p && src) { p.src = src; save(); }
  return p || null;
}
function saveList(src, name, tracks, quiet) {
  const have = savedList(src, name, tracks);
  if (have) { if (!quiet) toast(`“${have.name}” is already in your Library`, { label: 'Open', fn: () => go('coll', { k: 'playlist', id: have.id }) }); return { p: have, isNew: false }; }
  const p = newPlaylist(name, tracks); if (src) { p.src = src; save(); } buzz(); refreshIfLib();
  if (!quiet) toast(`Saved “${name}” to your Library`, { label: 'Open', fn: () => go('coll', { k: 'playlist', id: p.id }) });
  return { p, isNew: true };
}
// the ✓ / + button on album, playlist and mix pages
function saveBtn(src, name, tracks) {
  const on = !!savedList(src, name, tracks);
  return `<button class="nb-btn sv-btn ${on ? 'on' : ''}" id="svbtn" data-a="savecoll" aria-pressed="${on}" aria-label="${on ? 'Saved in your Library' : 'Save to Library'}">${on ? I.check : I.plus}</button>`;
}
function saveBtnSync(pop) {
  const b = $('#svbtn'), e = cv(); if (!b || !e) return;
  const on = !!savedList(e.src, e.title, e.tracks); if (b.classList.contains('on') === on && !pop) return;
  b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Saved in your Library' : 'Save to Library'); b.innerHTML = on ? I.check : I.plus;
  if (pop) { b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
}
const plNamed = n => S.playlists.find(p => p.name.trim().toLowerCase() === String(n || '').trim().toLowerCase());
function addToPlaylist(p, t) {
  if (p.tracks.some(x => x.id === t.id)) return toast(`Already in “${p.name}”`);
  p.tracks.push({ ...clean(t), added: Date.now() }); save(); toast(`Added to “${p.name}”`); refreshIfLib();
}
function removeFromPlaylist(id, t) {
  const p = S.playlists.find(x => x.id === id); if (!p) return;
  p.tracks = p.tracks.filter(x => x.id !== t.id); save(); softRender(); toast('Removed from playlist');
}
async function createPlaylistFlow() {
  const n = await ask('New Playlist', 'Playlist name', `My Playlist ${S.playlists.length + 1}`, 'Create'); if (!n) return;
  const same = plNamed(n); if (same) { toast(`You already have “${same.name}”`); return go('coll', { k: 'playlist', id: same.id }); }
  const p = newPlaylist(n); toast('Playlist created'); go('coll', { k: 'playlist', id: p.id });
}
function refreshIfLib() { const v = cv().v; if (v === 'library' || v === 'coll') softRender(); }
const dropArt = id => { const u = artCache.get(id); if (u) { URL.revokeObjectURL(u); artCache.delete(id); } };

const dlActive = new Set();
async function mediaSource(t) {
  if (t.source === 'audius') { await Audius.discover(); return { url: Audius.streamUrl(t), mime: 'audio/mpeg', bitrate: 320000 }; }
  if (t.source === 'podcast') return { url: t.url, mime: 'audio/mpeg' };
  if (t.source === 'saavn') { const pk = Saavn.pick(t); if (pk) return { url: pk.url, mime: 'audio/mp4', bitrate: pk.kbps * 1000 }; }
  if (t.svSu) { const pk = Saavn.pick(t.svSu); if (pk) return { url: pk.url, mime: 'audio/mp4', bitrate: pk.kbps * 1000 }; }
  const svm = async tiers => { if (t.source !== 'deezer' && t.source !== 'yt') return null; const m = await Saavn.match(t, tiers).catch(() => null); if (!m) return null; t.svSu = Saavn.urls(m); const pk = Saavn.pick(t.svSu); return pk ? { url: pk.url, mime: 'audio/mp4', bitrate: pk.kbps * 1000 } : null; };
  let r = await svm(['free']); if (r) return r;
  let yid = ytIdOf(t);
  if (!yid && (t.source === 'deezer' || t.source === 'saavn')) { const m = await YT.ytMatch(t).catch(() => null); if (m) yid = t.ytId = m.sid; }
  if (yid) { try { return await Streams.get(yid, new Set(), DIRECT() ? 30000 : 15000); } catch (e) { if (!Src.on() && !Src.has('backup') && !Src.has('mine')) throw e; } }
  if (Src.has('backup') && (r = await svm(['backup']))) return r;
  if (Src.has('mine') && (r = await svm(['mine']))) return r;
  if (Src.on() && (r = await svm(Src.servers()))) return r;
  throw new Error('no source');
}
async function fetchMediaAny(url, mime, onP) {
  try { return await fetchMedia(url, mime, onP); }
  catch (e) {
    if (/googlevideo|\/api\/stream/.test(url)) throw e;
    const free = JSA.order('free').filter(x => !x.unwrap && x.id !== 'direct' && !JSA.bad(x)).slice(0, 4);
    for (const p of [...free, ...JSA.relays('own'), ...JSA.relays('cfg')]) {
      try { const r = await fetchT(p.wrap(url), {}, 120000); if (!r.ok) continue; const b = await readWithProgress(r, onP); if (b.size > 50000) return new Blob([b], { type: /mp4|m4a/.test(url) ? 'audio/mp4' : (b.type || 'audio/mpeg') }); } catch (x) { }
    }
    throw e;
  }
}
async function readWithProgress(r, onP) {
  const total = +r.headers.get('content-length') || 0;
  if (!onP || !r.body || !r.body.getReader || !total) return r.blob();
  const rd = r.body.getReader(), parts = []; let got = 0, last = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; const p = Math.min(99, Math.round((got / total) * 100)); if (p !== last) { last = p; onP(p); } }
  return new Blob(parts, { type: r.headers.get('content-type') || '' });
}
async function fetchMedia(url, mime, onP) {
  let clen = 0; try { clen = +new URL(url, location.href).searchParams.get('clen') || 0; } catch (e) { }
  const type = /webm/.test(mime) ? 'audio/webm' : /mp4|m4a/.test(mime) ? 'audio/mp4' : (mime || 'audio/mpeg').split(';')[0];
  if (!clen) { const r = await fetchT(url, {}, 180000); if (!r.ok) throw new Error('HTTP ' + r.status); const b = await readWithProgress(r, onP); return new Blob([b], { type: b.type && b.type !== 'application/octet-stream' ? b.type : type }); }
  const parts = []; const CH = 3 * 1024 * 1024;
  for (let s = 0; s < clen; s += CH) {
    const e = Math.min(clen, s + CH) - 1;
    const r = await fetchT(url, { headers: { Range: `bytes=${s}-${e}` } }, 90000);
    if (r.status === 200) { const b = await r.blob(); return new Blob([b], { type }); }
    if (r.status !== 206) throw new Error('HTTP ' + r.status);
    parts.push(await r.blob()); if (onP) onP(Math.min(99, Math.round(((e + 1) / clen) * 100)));
  }
  return new Blob(parts, { type });
}
const Offline = {
  max() { return Math.max(0, +S.settings.autoSaveMax || 30); },
  has(id) { return (S.cached || []).some(x => x.id === id); },
  async get(id) { try { return await DB.get('c:' + id); } catch (e) { return null; } },
  forget(id) { if (!this.has(id)) return; S.cached = S.cached.filter(x => x.id !== id); DB.del && DB.del('c:' + id).catch(() => { }); save(); },
  async keep(t) {
    if (!S.settings.autoSave || !t || t.live || t.source === 'local' || t.source === 'yt' && !t.svSu || isDl(t.id) || this.has(t.id) || this.busy) return;
    if (!['saavn', 'audius', 'podcast', 'yt'].includes(t.source) || !navigator.onLine || slowNet()) return;
    this.busy = true;
    try {
      let blob = null; const pre = Pre.get(t.id); if (pre && pre.blob) blob = pre.blob;
      if (!blob && Player.cur && Player.cur.id === t.id && Player.isBlob && Player.via === 'preloaded' && pre) blob = pre.blob;
      if (!blob) { const s2 = await mediaSource(t); if (/googlevideo|\/api\/stream/.test(s2.url)) return; blob = await fetchMediaAny(s2.url, s2.mime); }
      if (!blob || blob.size < 5000) return;
      await DB.put('c:' + t.id, blob);
      S.cached = (S.cached || []).filter(x => x.id !== t.id); S.cached.unshift({ ...clean(t), at: Date.now(), size: blob.size });
      while (S.cached.filter(x => !x.alarm).length > this.max()) { let j = S.cached.length - 1; while (j > 0 && S.cached[j].alarm) j--; const old = S.cached.splice(j, 1)[0]; if (old && DB.del) DB.del('c:' + old.id).catch(() => { }); }
      save(); UI.dlMark();
    } catch (e) { } finally { this.busy = false; }
  },
  async clear() { for (const x of S.cached || []) { if (DB.del) await DB.del('c:' + x.id).catch(() => { }); } S.cached = []; save(); UI.dlMark(); },
};
const dlPct = new Map();
function dlProgress(t, p) {
  if (p < 0) dlPct.delete(t.id); else dlPct.set(t.id, p);
  $$('.row[data-id]').filter(r => r.dataset.id === t.id).forEach(r => {
    let ring = r.querySelector('.dlp');
    if (p < 0) { if (ring) ring.remove(); if (!isDl(t.id) && !dlActive.has(t.id)) rowDl(t.id); return; }
    if (!ring) { const m = r.querySelector('.more'); if (!m) return; r.querySelectorAll('.dlm').forEach(x => x.remove()); m.insertAdjacentHTML('beforebegin', '<span class="dlp"></span>'); ring = r.querySelector('.dlp'); }
    ring.style.setProperty('--d', p + '%');
  });
  if (p >= 0 && (p % 10 === 0 || p > 95) && !document.hidden) { const tt = $('#toast'); if (tt && tt.classList.contains('on') && /^Downloading/.test(tt.textContent)) tt.firstChild.textContent = `Downloading “${t.title}” · ${p}%`; }
}
async function download(t, quiet) {
  if (!canDownload(t)) return toast('This can’t be downloaded');
  if (isDl(t.id) || dlActive.has(t.id)) return;
  dlActive.add(t.id); if (!quiet) toast(`Downloading “${t.title}”…`);
  try {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
    let blob = null, lastErr, dlQ = '', dlUrl = '';
    for (let attempt = 0; attempt < 3 && !blob; attempt++) {
      try {
        if (attempt) Streams.drop(ytIdOf(t));
        const s = await mediaSource(t);
        dlQ = qLabel(s.mime, s.bitrate);
        blob = await fetchMediaAny(s.url, s.mime, quiet ? null : p => dlProgress(t, p)); dlUrl = s.url;
        if (!blob.size) { blob = null; throw new Error('empty'); }
      } catch (e) { lastErr = e; }
    }
    if (!blob) throw lastErr || new Error('failed');
    await DB.put(t.id, blob);
    const meta = clean(t); meta.q = dlQ || fmtLabel(blob.type);
    const artUrl = t.artLarge || t.art;
    if (artUrl && !artUrl.startsWith('data:')) {
      try { const ar = await fetchT(artUrl, {}, 15000); if (ar.ok) { const ab = await ar.blob(); await DB.put('art:' + t.id, ab); artCache.set(t.id, URL.createObjectURL(ab)); meta.hasArt = true; } } catch (e) { }
    }
    S.downloads = S.downloads.filter(x => x.id !== t.id); S.downloads.unshift(meta); save(); keepSafe();
    dlProgress(t, -1);
    if (!quiet) toast(`Downloaded “${t.title}” — plays offline`, { label: 'View', fn: () => { if (npOpen) closeNP(); setTimeout(() => go('coll', { k: 'downloads', title: 'Downloaded' }), npOpen ? 400 : 0); } });
    Offline.forget(t.id); UI.dlMark();
    rowDl(t.id); setTimeout(() => rowDl(t.id), 400);
    return true;
  } catch (e) {
    warn(e);
    dlProgress(t, -1);
    if (!quiet && t.source === 'yt' && !t.svSu) { toast('This song only plays through YouTube’s player, which can’t be downloaded'); return false; }
    if (!quiet) { const s2 = await mediaSource(t).catch(() => null); if (s2 && s2.url && !/googlevideo|\/api\/stream/.test(s2.url)) { offerSave(t, s2.url); return false; } }
    if (!quiet) toast(`Couldn’t download “${t.title}” right now — try again in a moment`);
    return false;
  } finally { dlActive.delete(t.id); rowDl(t.id); }
}
function offerSave(t, url) {
  actionSheet({
    head: textHead('Save this song as a file', 'Offline saving inside the app isn’t allowed for this song’s server, but you can save the audio file to your device.'),
    acts: [
      { label: 'Open the audio file to save it', icon: 'save', fn: () => { const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.download = `${t.artist} - ${t.title}.m4a`; document.body.appendChild(a); a.click(); a.remove(); toast('Use your browser’s download or ⋮ → Download button'); } },
      { label: 'Copy the file link', icon: 'copy', fn: () => copyText(url, 'Link copied') },
    ],
  });
}
function keepSafe() { try { if (!keepSafe.done && navigator.storage && navigator.storage.persist) { keepSafe.done = true; navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => { }); } } catch (e) { } }
async function downloadMany(tracks) {
  const todo = (tracks || []).filter(t => canDownload(t) && !isDl(t.id));
  if (!todo.length) return toast((tracks || []).some(canDownload) ? 'Already downloaded' : 'Nothing here can be downloaded');
  toast(`Downloading ${plural(todo.length, 'song')} in the background…`);
  let ok = 0;
  for (const t of todo) { if (await download(t, true)) ok++; }
  toast(`Downloaded ${ok} of ${todo.length}`); refreshIfLib();
}
async function saveToDevice(t) {
  try {
    const b = await DB.get(t.id); if (!b) return toast('Download it first');
    const ext = /webm/.test(b.type) ? 'webm' : /mp4|m4a|aac/.test(b.type) ? 'm4a' : /flac/.test(b.type) ? 'flac' : /wav/.test(b.type) ? 'wav' : /ogg/.test(b.type) ? 'ogg' : 'mp3';
    const name = `${t.artist} - ${t.title}`.replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 120) + '.' + ext;
    const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 8000);
    toast('Saving “' + name + '”');
  } catch (e) { toast('Couldn’t save the file'); }
}
async function removeDownload(t) {
  await DB.del(t.id).catch(() => { }); await DB.del('art:' + t.id).catch(() => { });
  S.downloads = S.downloads.filter(x => x.id !== t.id); dropArt(t.id); save(); toast('Download removed'); refreshIfLib();
}
async function removeLocal(t) {
  await DB.del(t.id).catch(() => { }); await DB.del('art:' + t.id).catch(() => { });
  S.locals = S.locals.filter(x => x.id !== t.id); dropArt(t.id); save(); toast('Removed'); refreshIfLib();
}
async function storageNote(sel) {
  let text = `${plural(S.downloads.length, 'download')}, ${plural(S.locals.length, 'device song')}`;
  try { const est = navigator.storage && navigator.storage.estimate && await navigator.storage.estimate(); if (est) text += ` · ${fmtBytes(est.usage)} used, ${fmtBytes(Math.max(0, est.quota - est.usage))} free`; } catch (e) { }
  const el = $(sel); if (el) el.textContent = text;
}

let tagLib = null;
function loadTagLib() {
  if (tagLib) return tagLib;
  tagLib = new Promise(res => {
    if (window.jsmediatags) return res(true);
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jsmediatags/3.9.5/jsmediatags.min.js';
    s.onload = () => res(!!window.jsmediatags); s.onerror = () => res(false);
    setTimeout(() => res(!!window.jsmediatags), 8000);
    document.head.appendChild(s);
  });
  return tagLib;
}
function readTags(file) {
  return new Promise(res => {
    if (!window.jsmediatags) return res({});
    const tm = setTimeout(() => res({}), 8000);
    try {
      window.jsmediatags.read(file, {
        onSuccess: tag => {
          clearTimeout(tm); const g = tag.tags || {}; let pic = null;
          if (g.picture && g.picture.data) {
            let f = g.picture.format || 'image/jpeg'; if (!f.includes('/')) f = 'image/' + f.replace('jpg', 'jpeg');
            try { pic = new Blob([new Uint8Array(g.picture.data)], { type: f }); } catch (e) { }
          }
          res({ title: g.title, artist: g.artist, album: g.album, pic });
        },
        onError: () => { clearTimeout(tm); res({}); },
      });
    } catch (e) { clearTimeout(tm); res({}); }
  });
}
async function shrink(blob, size = 512) {
  try {
    const bmp = await createImageBitmap(blob); const k = Math.min(1, size / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise(r => c.toBlob(b => r(b || blob), 'image/jpeg', 0.85));
  } catch (e) { return blob; }
}
function probeDuration(file) {
  return new Promise(res => {
    const a = document.createElement('audio'); let u = '';
    try { u = URL.createObjectURL(file); } catch (e) { return res(0); }
    const done = d => { URL.revokeObjectURL(u); res(isFinite(d) ? d : 0); };
    const tm = setTimeout(() => done(0), 5000);
    a.preload = 'metadata';
    a.onloadedmetadata = () => { clearTimeout(tm); done(a.duration); };
    a.onerror = () => { clearTimeout(tm); done(0); };
    a.src = u;
  });
}
async function probeAudio(f) {
  try {
    const part = f.slice(0, 262144);
    const ab = part.arrayBuffer ? await part.arrayBuffer() : await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsArrayBuffer(part); });
    const b = new Uint8Array(ab);
    const at = (str, from = 0) => { const c = [...str].map(x => x.charCodeAt(0)); outer: for (let i = from; i <= b.length - c.length; i++) { for (let k = 0; k < c.length; k++) if (b[i + k] !== c[k]) continue outer; return i; } return -1; };
    let i = at('fLaC');
    if (i >= 0 && i + 22 < b.length) { const o = i + 8; return { codec: 'FLAC', lossless: true, sr: (b[o + 10] << 12) | (b[o + 11] << 4) | (b[o + 12] >> 4), ch: ((b[o + 12] >> 1) & 7) + 1, bits: (((b[o + 12] & 1) << 4) | (b[o + 13] >> 4)) + 1 }; }
    if (at('RIFF') === 0 && (i = at('fmt ')) > 0 && i + 24 < b.length) { const dv = new DataView(b.buffer); return { codec: 'WAV', lossless: true, ch: dv.getUint16(i + 10, true), sr: dv.getUint32(i + 12, true), bits: dv.getUint16(i + 22, true) }; }
    if ((at('FORM') === 0) && at('AIFF') > 0) return { codec: 'AIFF', lossless: true };
    i = at('alac');
    if (i >= 0) { const j = at('alac', i + 4); if (j > 0 && j + 32 < b.length) { const dv = new DataView(b.buffer); return { codec: 'ALAC', lossless: true, bits: b[j + 13], ch: b[j + 17], sr: dv.getUint32(j + 28) }; } return { codec: 'ALAC', lossless: true }; }
    if (at('ftyp') >= 0) return { codec: 'AAC' };
    if (at('OggS') === 0) return { codec: at('OpusHead') > 0 ? 'Opus' : 'Vorbis' };
    return { codec: /\.mp3$/i.test(f.name) || /mpeg/.test(f.type) ? 'MP3' : '' };
  } catch (e) { return {}; }
}
async function importFiles(files) {
  const list = [...(files || [])].filter(f => (f.type || '').startsWith('audio/') || /\.(mp3|m4a|aac|flac|wav|ogg|opus|webm)$/i.test(f.name));
  if (!list.length) return toast('No audio files found');
  toast(`Adding ${plural(list.length, 'song')}…`);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => { });
  await loadTagLib();
  let ok = 0;
  for (const f of list) {
    try {
      const id = 'lc:' + uid();
      const [meta, dur, info] = await Promise.all([readTags(f), probeDuration(f), probeAudio(f)]);
      const base = f.name.replace(/\.[^.]+$/, '').replace(/_+/g, ' ').trim();
      const m = base.match(/^(.+?)\s+-\s+(.+)$/);
      await DB.put(id, f);
      let hasArt = false;
      if (meta.pic) { const small = await shrink(meta.pic); await DB.put('art:' + id, small); artCache.set(id, URL.createObjectURL(small)); hasArt = true; }
      const fmt = (f.name.match(/\.(\w+)$/) || [])[1] || f.type;
      S.locals.unshift(clean({ id, source: 'local', title: meta.title || (m ? m[2] : base), artist: meta.artist || (m ? m[1] : 'Unknown artist'), album: meta.album || '', duration: dur, hasArt, fmt: info.codec || fmt,
        sr: info.sr || 0, bits: info.bits || 0, ch: info.ch || 0, lossless: !!info.lossless, kbps: dur ? Math.round((f.size * 8) / dur / 1000) : 0 }));
      ok++;
    } catch (e) { warn(e); }
  }
  save(); toast(`Added ${plural(ok, 'song')} to On This Device`); refreshIfLib();
}
function exportData() {
  const st = { ...S.settings }; delete st.name;
  const data = { app: TITLE, version: VER, exported: new Date().toISOString(), liked: S.liked, playlists: S.playlists, history: S.history, searches: S.searches,
    artists: S.artists, blocked: S.blocked, colls: S.colls || [], pins: S.pins || [], pod: S.pod, stats: S.stats, downloads: S.downloads.map(clean), settings: st };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  a.download = `tunetune-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Backup exported — everything except your name');
}
async function importBackup(file) {
  if (!file) return;
  try {
    const d = JSON.parse(await file.text());
    if (!d || !Array.isArray(d.liked)) throw new Error('bad');
    const merge = (a, b) => { const m = new Map(); [...(a || []), ...(b || [])].forEach(x => { if (x && x.id && !m.has(x.id)) m.set(x.id, x); }); return [...m.values()]; };
    S.liked = merge(d.liked, S.liked); S.history = merge(d.history, S.history).slice(0, 150);
    S.playlists = merge(d.playlists, S.playlists); S.artists = merge(d.artists, S.artists); S.blocked = merge(d.blocked, S.blocked);
    S.colls = merge((d.colls || []).filter(m => m && Array.isArray(m.items) && (m.kind === 'artists' || m.kind === 'shows')), S.colls);
    S.searches = [...new Set([...(d.searches || []), ...S.searches])].slice(0, 12);
    if (Array.isArray(d.pins)) { const have = new Set((S.pins || []).map(pinKey)); S.pins = [...(S.pins || []), ...d.pins.filter(x => x && x.type && !have.has(pinKey(x)))].slice(0, 30); }
    if (d.pod && typeof d.pod === 'object') {
      S.pod.follows = merge(d.pod.follows, S.pod.follows);
      for (const [k, v] of Object.entries(d.pod.prog || {})) { const mine = S.pod.prog[k]; if (v && (!mine || (v.at || 0) > (mine.at || 0))) S.pod.prog[k] = v; }
    }
    if (d.stats && d.stats.plays) for (const [k, v] of Object.entries(d.stats.plays)) { const mine = S.stats.plays[k]; if (v && (!mine || (v.n || 0) > (mine.n || 0))) S.stats.plays[k] = v; }
    if (d.stats && d.stats.days) for (const [k, v] of Object.entries(d.stats.days)) S.stats.days[k] = Math.max(S.stats.days[k] || 0, +v || 0);
    if (d.settings) { const keep = { name: S.settings.name, eqOn: S.settings.eqOn }; Object.assign(S.settings, d.settings, keep); S.settings.homeSections = { ...DEFAULTS.settings.homeSections, ...(S.settings.homeSections || {}) }; }
    save(); applyTheme(); npButtons && npButtons(); render();
    const want = (d.downloads || []).filter(t => t && t.id && !isDl(t.id) && canDownload(t));
    if (want.length) toast(`Library restored · ${plural(want.length, 'download')} in this backup`, { label: 'Download', ms: 9000, fn: () => downloadMany(want) });
    else toast('Library restored');
  } catch (e) { toast('That file isn’t a Tune Tune backup'); }
}
// Sharing works the same everywhere: the Android app's own share tray, the phone/browser share sheet, and on
// computers without one a small sheet with Copy link, WhatsApp, Telegram, X and Email. Links always point to the
// public web app (the Android / desktop apps run from a local address nobody else can open).
const WEB_APP_URL = 'https://harshavarthanep.github.io/tunetune/';
const appBase = () => (/^https?:$/.test(location.protocol) && !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && !NATIVE ? location.origin + location.pathname : WEB_APP_URL);
async function shareOut({ title = TITLE, text = '', url = '' }, copiedMsg) {
  const all = [text, url].filter(Boolean).join('\n');
  const SH = Native.plug('Share');
  if (SH) { try { await SH.share({ title, text, url: url || undefined, dialogTitle: 'Share with' }); return; } catch (e) { if (/cancel/i.test(String(e && (e.message || e)))) return; } }
  if (navigator.share) {
    try { const d = url ? { title, text, url } : { title, text }; if (!navigator.canShare || navigator.canShare(d)) { await navigator.share(d); return; } }
    catch (e) { if (e && e.name === 'AbortError') return; }
  }
  const go = u => { try { window.open(u, '_blank', 'noopener'); } catch (e) { location.href = u; } };
  const q = encodeURIComponent;
  actionSheet({
    head: `<div class="sh col"><b>Share</b><div class="m-s">${esc(title)}</div></div>`,
    acts: [
      { label: 'Copy link', icon: 'link', fn: () => copyText(all, copiedMsg || 'Link copied') },
      { label: 'WhatsApp', icon: 'share', fn: () => go('https://wa.me/?text=' + q(all)) },
      { label: 'Telegram', icon: 'share', fn: () => go('https://t.me/share/url?url=' + q(url || WEB_APP_URL) + '&text=' + q(text)) },
      { label: 'X (Twitter)', icon: 'share', fn: () => go('https://twitter.com/intent/tweet?text=' + q(all)) },
      { label: 'Email', icon: 'share', fn: () => go('mailto:?subject=' + q(title) + '&body=' + q(all)) },
    ],
  });
}
async function share(t) {
  const app = appBase();
  const url = app && !t.local && t.source !== 'local' && !t.live ? `${app}?play=${enc((t.title + ' ' + (t.artist || '')).trim())}${t.source === 'podcast' ? '&pod=1' : ''}` : t.source === 'saavn' ? `https://www.jiosaavn.com/search/song/${enc(t.title + ' ' + t.artist)}` : t.source === 'yt' ? `https://music.youtube.com/watch?v=${t.sid}` : (t.live && t.home) || location.href.split('#')[0];
  const text = `🎧 ${t.title} — ${t.artist}\nListen free on Tune Tune`;
  return shareOut({ title: t.title, text, url }, 'Link copied');
}
const b64u = {
  enc(u8) { let b = ''; for (let i = 0; i < u8.length; i += 8192) b += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); },
  dec(x) { const b = atob(x.replace(/-/g, '+').replace(/_/g, '/')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; },
};
async function packStr(str) {
  const raw = new TextEncoder().encode(str);
  try { if (window.CompressionStream) { const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); return 'z' + b64u.enc(z); } } catch (e) { }
  return 'r' + b64u.enc(raw);
}
async function unpackStr(x) {
  const k = x[0], b = b64u.dec(x.slice(1));
  if (k === 'z') return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  return new TextDecoder().decode(b);
}
const SHARE_KEYS = [['source', 's'], ['id', 'i'], ['sid', 'y'], ['ytId', 'v'], ['title', 't'], ['artist', 'a'], ['album', 'l'], ['duration', 'd'], ['enc', 'e'], ['hq', 'h'], ['url', 'u'], ['art', 'r'], ['artLarge', 'R'], ['podId', 'p']];
// shared links carry your name so friends know who sent them — ask for it first if it's missing
function nameFirst() {
  if (String(S.settings.name || '').trim()) return true;
  closeSheet(); setTimeout(() => { nameSheet(true); toast('Add your name first — friends see who shared it'); }, 420);
  return false;
}
async function sharePlaylist(name, tracks) {
  if (!nameFirst()) return;
  const list = tracks.filter(t => t && t.source !== 'local' && !t.live).slice(0, 200);
  if (!list.length) return toast('Nothing shareable in this playlist');
  const data = { n: name, b: (S.settings.name || '').trim(), t: list.map(t => { const o = {}; SHARE_KEYS.forEach(([k, s2]) => { const v = t[k]; if (v === undefined || v === '' || v === false || v === 0) return; if ((k === 'art' || k === 'artLarge') && String(v).startsWith('data:')) return; o[s2] = v; }); return o; }) };
  const code = await packStr(JSON.stringify(data));
  const url = `${appBase()}?pl=${code}`;
  const text = `🎶 “${name}” — ${plural(list.length, 'song')}${data.b ? ' from ' + data.b : ''}\nListen free on Tune Tune`;
  return shareOut({ title: name, text, url }, 'Playlist link copied');
}
async function openSharedPlaylist(code) {
  let d; try { d = JSON.parse(await unpackStr(code)); } catch (e) { return toast('That playlist link is broken'); }
  const tracks = (d.t || []).map(o => { const t = {}; SHARE_KEYS.forEach(([k, s2]) => { if (o[s2] !== undefined) t[k] = o[s2]; }); if (!t.artLarge) t.artLarge = t.art; return clean(t); }).filter(t => t.id && t.title);
  if (!tracks.length) return toast('That playlist is empty');
  const name = d.n || 'Shared playlist';
  const arts = tracks.filter(t => t.art).slice(0, 4).map(t => `<img src="${esc(t.art)}" alt="">`).join('');
  actionSheet({ head: `<div class="sh col"><div class="mosaic">${arts || `<img src="${esc(ph({ title: name }))}" alt="">`}</div><b>${esc(name)}</b><div class="m-s">${plural(tracks.length, 'song')}${d.b ? ' · from ' + esc(d.b) : ''} · shared with you</div></div>`,
    acts: [
      { label: 'Play', icon: 'play', fn: () => { Player.playList(tracks, 0, name); setTimeout(openNP, 250); } },
      { label: 'Shuffle', icon: 'shuffle', fn: () => { Player.playList(tracks, Math.floor(Math.random() * tracks.length), name, true); setTimeout(openNP, 250); } },
      { label: savedList('share:' + strHash(code), name, tracks) ? 'Open in Library' : 'Save to Library', icon: savedList('share:' + strHash(code), name, tracks) ? 'check' : 'plus', fn: () => { const { p } = saveList('share:' + strHash(code), name, tracks); go('coll', { k: 'playlist', id: p.id }); } },
    ] });
}
async function openShared() {
  try { if (window.TTX && TTX.shared()) return; } catch (e) { warn(e); }
  try {
    const u0 = new URL(location.href), mx = u0.searchParams.get('mix'), lt = u0.searchParams.get('lt');
    if (lt) { u0.searchParams.delete('lt'); history.replaceState(history.state, '', u0.pathname + u0.search + u0.hash); return Together.open(lt); }
    if (mx) { u0.searchParams.delete('mix'); history.replaceState(history.state, '', u0.pathname + u0.search + u0.hash); return Mixes.openShared(mx); }
    const u = new URL(location.href); const pl = u.searchParams.get('pl'); const sh = u.searchParams.get('share') || u.searchParams.get('text') || u.searchParams.get('url'); const op = u.searchParams.get('open');
    if (pl || sh || op) { ['pl', 'share', 'text', 'url', 'title', 'open'].forEach(k => u.searchParams.delete(k)); history.replaceState(history.state, '', u.pathname + u.search + u.hash); }
    if (pl) return openSharedPlaylist(pl);
    if (sh) return handleSharedText(sh);
    if (op) return openShortcut(op);
  } catch (e) { warn(e); }
  let q = '', pod = false; try { const u = new URL(location.href); q = u.searchParams.get('play') || ''; pod = u.searchParams.has('pod'); if (q) { u.searchParams.delete('play'); u.searchParams.delete('pod'); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } } catch (e) { }
  if (!q || pod) { if (q) { switchTab('search'); setTimeout(() => { const i = $('#sq'); if (i) { i.value = q; searchInput(q); } }, 80); } return; }
  let r = []; try { r = await firstOk([() => Saavn.songs(q), () => YT.songs(q)]); } catch (e) { }
  const t = r && r[0]; if (!t) { switchTab('search'); setTimeout(() => { const i = $('#sq'); if (i) { i.value = q; searchInput(q); } }, 80); return; }
  actionSheet({ head: `<div class="sh col"><img src="${esc(artOf(t, true))}" alt="" style="width:120px;height:120px;border-radius:12px"><b>${esc(t.title)}</b><div class="m-s">${esc(t.artist)} · shared with you</div></div>`,
    acts: [{ label: 'Play now', icon: 'play', fn: () => { Player.playList(r.slice(0, 20), 0, 'Shared with you'); setTimeout(openNP, 250); } }, { label: 'Play Next', icon: 'playNext', fn: () => Player.playNext(t) }] });
}
async function handleSharedText(txt) {
  const s2 = String(txt || '');
  const yt = s2.match(/(?:youtu\.be\/|[?&]v=|\/shorts\/)([\w-]{11})/);
  if (yt) { const t = clean({ id: 'yt:' + yt[1], source: 'yt', sid: yt[1], title: 'Shared song', artist: 'YouTube', art: `https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`, artLarge: `https://i.ytimg.com/vi/${yt[1]}/maxresdefault.jpg` });
    try { const r = await YT.songs(yt[1]); const m = r.find(x => x.sid === yt[1]); if (m) Object.assign(t, m); } catch (e) { }
    return actionSheet({ head: textHead(t.title, t.artist + ' · shared with you'), acts: [{ label: 'Play now', icon: 'play', fn: () => { Player.playList([t], 0, 'Shared with you'); setTimeout(openNP, 250); } }, { label: 'Play Next', icon: 'playNext', fn: () => Player.playNext(t) }] });
  }
  let q = s2.replace(/https?:\/\/\S+/g, ' ').trim();
  const slug = s2.match(/jiosaavn\.com\/song\/([^/]+)/) || s2.match(/gaana\.com\/song\/([^/?]+)/) || s2.match(/wynk\.in\/music\/song\/([^/?]+)/);
  if (!q && slug) q = decodeURIComponent(slug[1]).replace(/[-_]+/g, ' ');
  if (!q && /open\.spotify\.com\/track/.test(s2)) { try { const j = await getJSON('https://open.spotify.com/oembed?url=' + enc(s2.match(/https?:\/\/\S+/)[0]), 5000); q = j.title || ''; } catch (e) { } }
  if (!q) return toast('Couldn’t find a song in what was shared');
  switchTab('search'); setTimeout(() => { const i = $('#sq'); if (i) { i.value = q; searchInput(q); } }, 80);
}
/* ================= native apps: reminders, “Open with”, widget buttons ================= */
const Native = {
  cap() { return window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform() ? window.Capacitor : null; },
  plug(n) { const c = this.cap(); return c && c.Plugins ? c.Plugins[n] : null; },
  remindDays() { const d = S.settings.remind3 === false ? 0 : +S.settings.remindDays; return [0, 3, 7, 14].includes(d) ? d : 3; },
  // At most two gentle nudges per absence (after N days, then 2N+1 days). Opening the app cancels them.
  async remind() {
    const LN = this.plug('LocalNotifications'); if (!LN) return;
    try {
      await LN.cancel({ notifications: [{ id: 7301 }, { id: 7302 }] }).catch(() => { });
      const days = this.remindDays(); if (!days) return;
      const p = await LN.checkPermissions(); if (p.display !== 'granted') return;   // never asks while you're away
      const nm = String(S.settings.name || '').trim(), t = (Player.cur && !Player.cur.live) ? Player.cur : (S.history || []).find(x => x && !x.yv);
      const at = n => new Date(Date.now() + n * 864e5), base = { smallIcon: 'ic_stat_tunetune', iconColor: '#FF375F', extra: { url: 'tunetune://open/resume' } };
      await LN.schedule({ notifications: [
        { ...base, id: 7301, title: nm ? `${nm}, your music misses you 🎧` : 'Your music misses you 🎧', body: t ? `Pick up where you left off — “${t.title}”` : 'New songs in your languages are waiting', schedule: { at: at(days) } },
        { ...base, id: 7302, title: 'Fresh music is waiting 🎶', body: 'New hits in your languages — one tap to play', schedule: { at: at(days * 2 + 1) }, extra: { url: 'tunetune://open/home' } },
      ] });
    } catch (e) { warn(e); }
  },
  cancelRemind() { const LN = this.plug('LocalNotifications'); if (LN) LN.cancel({ notifications: [{ id: 7301 }, { id: 7302 }] }).catch(() => { }); },
  // asks once, politely, only after you've enjoyed a few songs — never on first launch
  async askNotif() {
    const LN = this.plug('LocalNotifications'); if (!LN || S.askedNotif || !this.remindDays()) return;
    if (Object.keys(S.stats.plays || {}).length < 5 || document.hidden) return;
    S.askedNotif = 1; save();
    try { const p = await LN.checkPermissions(); if (p.display === 'granted') return; } catch (e) { return; }
    toast('Want a gentle nudge if you haven’t listened in a few days?', { label: 'Turn on', ms: 9000, fn: async () => { try { const r = await LN.requestPermissions(); toast(r.display === 'granted' ? 'Reminders on — change them in Settings' : 'Reminders stay off'); } catch (e) { } } });
  },
  async openUrl(url) {
    url = String(url || '');
    const m = url.match(/^tunetune:\/\/open\/([\w-]+)/); if (m) return openShortcut(m[1]);
    if (/^(content|file):/.test(url)) {
      try {
        const c = this.cap(); const r = await fetch(c.convertFileSrc(url)); const b = await r.blob();
        const name = decodeURIComponent(url.split('/').pop().split('?')[0] || 'Song') || 'Song';
        const before = S.locals.length; await importFiles([new File([b], /\.\w{2,4}$/.test(name) ? name : name + '.mp3', { type: b.type || 'audio/mpeg' })]);
        const added = S.locals.slice(0, S.locals.length - before); if (added.length) { Player.playList(added, 0, 'On This Device'); setTimeout(openNP, 250); }
      } catch (e) { toast('Couldn’t open that file'); }
    }
  },
  init() {
    const App = this.plug('App'), LN = this.plug('LocalNotifications');
    if (App) {
      App.addListener('appUrlOpen', d => this.openUrl(d && d.url));
      if (App.getLaunchUrl) App.getLaunchUrl().then(d => { if (d && d.url) setTimeout(() => this.openUrl(d.url), 900); }).catch(() => { });
      App.addListener('appStateChange', st => { if (st.isActive) this.cancelRemind(); else this.remind(); });
    }
    if (LN) LN.addListener('localNotificationActionPerformed', a => { const u = a && a.notification && a.notification.extra && a.notification.extra.url; if (u) this.openUrl(u); });
    if (LN) this.cancelRemind();
    const D = window.ttDesktop;
    if (D && D.onOpenFiles) D.onOpenFiles(async files => {
      const fl = files.map(f => new File([f.data], f.name, { type: f.type || '' })); const before = S.locals.length;
      await importFiles(fl); const added = S.locals.slice(0, S.locals.length - before);
      if (added.length) { Player.playList(added, 0, 'On This Device'); setTimeout(openNP, 250); }
    });
    if (D && D.onMedia) D.onMedia(a => { if (a === 'toggle') Player.toggle(); else if (a === 'next') Player.next(); else if (a === 'prev') Player.prev(); });
    if (D && D.used) { D.used(); addEventListener('focus', () => D.used()); if (D.setRemind) D.setRemind(this.remindDays()); }
  },
};
function openShortcut(k) {
  if (window.TTX && TTX.shortcut(k)) return;
  if (k === 'home') return switchTab('home');
  if (k === 'search') return switchTab('search');
  if (k === 'offline') return playOffline('mix');
  if (k === 'party') { if (Player.cur) return Actions.party(); return toast('Play a song, then start Party Mode'); }
  if (k === 'liked') return go('coll', { k: 'liked', title: 'Favorite Songs' });
  if (k === 'resume') { if (Player.cur) { Player.toggle(); setTimeout(openNP, 200); } else toast('Nothing to resume yet'); return; }
  if (k === 'drive') { if (Player.cur) openDrive(); else toast('Play something first, then open Driving Mode'); return; }
  if (k === 'radio') return go('radio');
  if (k === 'downloads') return go('coll', { k: 'downloads', title: 'Downloaded' });
}
function offlineList(withPods) {
  const seen = new Set(), out = [];
  [...S.downloads, ...(S.cached || []), ...S.locals].forEach(t => { if (t && t.id && !seen.has(t.id) && (withPods || S.settings.mixPods || t.source !== 'podcast')) { seen.add(t.id); out.push(t); } });
  return out;
}
// downloaded or auto-saved episodes, ones you're in the middle of first
function offlinePods() {
  const seen = new Set(), out = [];
  [...S.downloads, ...(S.cached || [])].forEach(t => { if (t && t.source === 'podcast' && !seen.has(t.id)) { seen.add(t.id); out.push(t); } });
  return Mixes.sort('shows', out, 'continue');
}
const shuffled = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const canPlayOffline = t => t && (t.source === 'local' || isDl(t.id) || Offline.has(t.id));
function playOffline(kind) {
  if (kind === 'pods') { const P = offlinePods(); if (!P.length) return toast('No episodes saved on this device yet'); Player.playList(P, 0, 'Offline podcasts', false); setTimeout(openNP, 250); return; }
  const noPod = x => S.settings.mixPods || x.source !== 'podcast';
  const L = (kind === 'dl' ? S.downloads : kind === 'saved' || kind === 'saved-order' ? (S.cached || []) : kind === 'local' ? S.locals : offlineList()).filter(noPod);
  if (!L.length) return toast('Nothing saved on this device yet');
  if (kind === 'saved-order') { Player.playList(L, 0, 'Recently saved', false); setTimeout(openNP, 250); return; }
  Player.playList(shuffled(L), 0, kind === 'dl' ? 'Downloads' : kind === 'saved' ? 'Recently saved' : kind === 'local' ? 'On This Device' : 'Offline Mix', true);
  setTimeout(openNP, 250);
}
let offShown = false;
function offlineNudge() {
  const mix = !!S.settings.mixPods, n = mix || S.settings.offSongs !== false ? offlineList().length : 0, p = !mix && S.settings.offPods !== false ? offlinePods().length : 0;
  if (!n && !p) return toast('You’re offline — download songs to listen without internet');
  toast(`You’re offline · ${[n ? plural(n, mix ? 'item' : 'song') : '', p ? plural(p, 'episode') : ''].filter(Boolean).join(' and ')} ready`, { label: 'Play', ms: 6000, fn: () => offlineSheet() });
}
function offlineSheet() {
  const np = x => S.settings.mixPods || x.source !== 'podcast';
  const all = offlineList(), dl = S.downloads.filter(np).length, sv = (S.cached || []).filter(np).length, lc = S.locals.length;
  const mix = !!S.settings.mixPods, sOn = mix || S.settings.offSongs !== false, pods = !mix && S.settings.offPods !== false ? offlinePods() : [];
  if (!(sOn && all.length) && !pods.length) return toast('You’re offline — download songs to listen without internet');
  actionSheet({ head: `<div class="sh col off-h"><div class="off-ic">${I.wifiOff}</div><b>You’re offline</b><div class="m-s">${[sOn && all.length ? plural(all.length, mix ? 'item' : 'song') : '', pods.length ? plural(pods.length, 'episode') : ''].filter(Boolean).join(' and ')} on this device can still play</div></div>`,
    acts: [
      sOn && all.length && { label: `${mix ? 'Offline Mix' : 'Offline songs'} · ${plural(all.length, mix ? 'item' : 'song')}`, icon: 'shuffle', fn: () => playOffline('mix') },
      pods.length && { label: `Offline podcasts · ${plural(pods.length, 'episode')}`, icon: 'mic', fn: () => playOffline('pods') },
      sOn && dl && { label: `Downloads · ${dl}`, icon: 'download', fn: () => playOffline('dl') },
      sOn && sv && { label: `Recently saved · ${sv}`, icon: 'clock', fn: () => playOffline('saved') },
      sOn && lc && { label: `On This Device · ${lc}`, icon: 'folder', fn: () => playOffline('local') },
    ], cancel: 'Not now' });
}
addEventListener('offline', () => {
  document.body.classList.add('offline');
  if (Player.cur && Player.loaded && !Player.el.paused && canPlayOffline(Player.cur)) return;
  if (!offShown && S.settings.offlineTips !== false) { offShown = true; setTimeout(() => { if (!navigator.onLine) offlineNudge(); }, 700); }
});
addEventListener('online', () => { document.body.classList.remove('offline'); offShown = false; toast('Back online'); const e = cv(); if (e.v === 'home') softRender(); });
const normT = t => String((t && t.title) || '').toLowerCase().replace(/\s*[\[(].*?[\])]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
function dedupeSongs(list) { const seen = new Set(); return list.filter(t => { const k = normT(t) + '|' + String(t.artist || '').toLowerCase().split(/,|&/)[0].trim(); if (!normT(t) || seen.has(k)) return false; seen.add(k); return true; }); }
function streak() {
  const d = S.stats.days || {}; let n = 0; const day = new Date();
  if (!((d[dayKey(day)] || 0) >= 60)) day.setDate(day.getDate() - 1);
  while ((d[dayKey(day)] || 0) >= 60) { n++; day.setDate(day.getDate() - 1); }
  return n;
}
function openServerGuide() {
  const cur = (S.settings.proxy || '').replace('/?url={url}', '');
  openSheet(`<div class="sg form guide"><b class="ft">Your own free music server</b>
    <p class="fsub">Shared public servers keep getting blocked. A free server in your own Cloudflare account makes JioSaavn work: full songs without ads, downloads, and the equalizer. About 2 minutes, no card needed.</p>
    <ol class="steps">
      <li>Open <a href="https://dash.cloudflare.com/sign-up" target="_blank" rel="noopener">dash.cloudflare.com</a> and make a free account.</li>
      <li>Go to <b>Workers &amp; Pages</b> → <b>Create</b> → <b>Create Worker</b>. Name it <b>tunetune</b> and press <b>Deploy</b>.</li>
      <li>Press <b>Edit code</b>, delete everything, paste the server code, then press <b>Deploy</b>.<button class="fb cw" data-a="copyworker">${I.copy} Copy server code</button></li>
      <li>Copy your worker’s address (like <i>tunetune.yourname.workers.dev</i>) and paste it below.</li>
    </ol>
    <input class="tin" id="relayin" placeholder="https://tunetune.yourname.workers.dev" value="${esc(cur)}" autocomplete="off" autocapitalize="off" spellcheck="false">
    <p class="relay-st" id="relayst"></p>
    ${S.settings.proxy ? `<p class="fsub">To keep it even after clearing browser data — on every device and for everyone using your site — add a file named <b>tunetune-config.json</b> to your GitHub repo.<button class="fb cw" data-a="copycfg">${I.copy} Copy file contents</button></p>` : ''}
    <div class="fbtns">${S.settings.proxy ? '<button class="fb" data-a="relayclear">Remove</button>' : '<button class="fb" data-a="sclose">Later</button>'}<button class="fb pri" data-a="relaysave">Test &amp; Save</button></div></div>`);
}
async function testSources() {
  toast('Testing music sources…'); BYPASS = true; setTimeout(() => { BYPASS = false; }, 25000);
  const lines = [], step = (ok, label, d) => lines.push(`${ok ? '✓' : '✗'} ${label}${d ? ' — ' + d : ''}`);
  lines.push('FREE SOURCES (always tried first)');
  JSA.reset(); SvC.fails.clear(); Health.clear(); JSA.limitUntil = {};   // a full test re-checks every route from scratch
  await loadBackupSources().catch(() => { });
  // every single route, so you can see which ones work from your device and network
  const each = await JSA.diagnose().catch(() => []);
  const svEach = await Promise.all([...SvC.list('free'), ...SvC.list('backup')].map(b => getJSON(b.base + (b.shape === 'B' ? '/search/songs?query=hits&page=1&limit=1' : '/search/songs?query=hits&limit=1'), 7000)
    .then(j => { const ok = j && j.data != null; ok ? Health.ok('s:' + b.base) : Health.fail('s:' + b.base); return `${ok ? '✓' : '✗'} ${hostOf(b.base)}`; }, () => { Health.fail('s:' + b.base); return `✗ ${hostOf(b.base)}`; })));
  const mrEach = await Mirrors.diagnose().catch(() => []);
  const okN = each.filter(x => x[0] === '✓').length + svEach.filter(x => x[0] === '✓').length;
  lines.push(`${okN} of ${each.length + svEach.length} free JioSaavn routes answered from this device`);
  lines.push(`${mrEach.filter(x => x[0] === '✓').length} of ${mrEach.length} free YouTube mirrors answered (ad-free YouTube Music audio)`);
  lines.push('(free sources are always on — the switches in app.js only cover your own backup servers)');
  try { const r = await JSA.songs('ilaiyaraaja', 'free'); step(true, 'JioSaavn relays', `${r.length} songs via ${Src.describe(Src.last)}`); } catch (e) { step(false, 'JioSaavn relays', String(e.message || e).slice(0, 40)); }
  try { const r = await SvC.songs('ilaiyaraaja', 'free'); step(true, 'Free JioSaavn servers', `${r.length} songs via ${hostOf(SvC.best)}`); } catch (e) { step(false, 'Free JioSaavn servers', 'not answering'); }
  let tr = null;
  try { mem.delete('yy:top hits ' + YEAR); const r = await YT.ytSongs('top hits ' + YEAR); tr = r[0]; step(true, 'YouTube Music search', `${r.length} songs`); } catch (e) { step(false, 'YouTube Music search', 'mirrors busy'); }
  if (tr) {
    try { Streams.drop(tr.sid); const s = await Streams.get(tr.sid, new Set(), 12000); step(true, 'Ad-free YouTube audio', s.via.replace(/^(piped|inv):https?:\/\//, '')); }
    catch (e) { step(false, 'Ad-free YouTube audio', 'mirrors busy'); }
  }
  try { mem.delete('au:tr:week'); const a = await Audius.trending(); step(!!a.length, 'Audius', a.length ? 'working' : 'empty'); } catch (e) { step(false, 'Audius', 'not answering'); }
  try { const r = await Radio.top(); step(!!r.length, 'Live radio', r.length ? 'working' : 'empty'); } catch (e) { step(false, 'Live radio', 'not answering'); }
  lines.push('', 'BACKUP SERVERS (yours — only after every free source failed)');
  { const mine = JSA.relays('mine'), off = BK.servers.filter(x => !mineOn(x));
    if (!BK.servers.length) lines.push('– none listed in tunetune-sources.json');
    else if (!mine.length) lines.push('– switched off in app.js (RELAYS_ON / WORKERS_ON)');
    const u = 'https://www.jiosaavn.com/api.php?' + new URLSearchParams({ __call: 'autocomplete.get', query: 'hits', _format: 'json', _marker: '0', api_version: '4', ctx: 'web6dot0' });
    for (const p of mine) {
      try { await JSA.attempt(p, u); JSA.markOk(p); step(true, named(p.name, p.host), `working · ${Use.n('r:' + p.id)}${p.cap ? ' of ' + p.cap : ''} used today`); }
      catch (e) { JSA.markBad(p, e); step(false, named(p.name, p.host), e.limit ? 'reached its daily limit' : 'not answering'); }
    }
    if (off.length && mine.length) lines.push(`– ${plural(off.length, 'server')} switched off in app.js`); }
  if (WORKERS_ON) {
  lines.push('', `YOUR SERVERS (${Src.on() ? 'on — used after free sources and backup servers' : 'off'})`);
  if (Src.on()) {
    await loadSiteConfig();
    for (const [tier, label] of [['own', 'Your own server'], ['cfg', 'tunetune-config servers']]) {
      if (!Src.has(tier)) { lines.push(`– ${label} — not set up`); continue; }
      if (tier === 'cfg') {   // each musicServer on its own line
        const u = 'https://www.jiosaavn.com/api.php?' + new URLSearchParams({ __call: 'autocomplete.get', query: 'hits', _format: 'json', _marker: '0', api_version: '4', ctx: 'web6dot0' });
        let any = false;
        for (const p of JSA.relays('cfg')) { try { await JSA.attempt(p, u); JSA.markOk(p); any = true; step(true, named(p.name, p.host), `working · used ${Src.usedToday('cfg')}× today`); } catch (e) { JSA.markBad(p); step(false, named(p.name, p.host), 'not answering'); } }
        Src.state.cfg = any ? 'ok' : 'down'; continue;
      }
      try { JSA.fails.delete('own'); if (tier === 'own' && !Src.ownServer()) await SvC.songs('hits', 'own'); else await JSA.call({ __call: 'autocomplete.get', query: 'hits' }, tier); Src.state[tier] = 'ok'; step(true, label, 'working'); }
      catch (e) { Src.state[tier] = 'down'; step(false, label, 'not answering'); }
    }
    UI.ownPill();
  } else lines.push('Switch on “My server” to try them before YouTube');
  }
  lines.push('', 'LAST RESORT');
  if (S.settings.ytPlayer || S.settings.engine === 'player') { try { await Embed.ensure(); step(true, 'YouTube player', 'ready'); } catch (e) { step(false, 'YouTube player', 'blocked on this network'); } }
  else lines.push('– YouTube player — turned off in Advanced');
  BYPASS = false;
  lines.push('', 'EVERY FREE ROUTE', ...each, ...svEach, '', 'YOUTUBE MIRRORS', ...mrEach);
  if (Server.ok) lines.unshift(`Home Server: connected (${Server.base.replace(/^https?:\/\//, '')})`, '');
  actionSheet({ head: `<div class="sh col"><div class="m-t">Music sources</div><div class="m-s pre">${esc(lines.join('\n'))}</div></div>`, acts: [], cancel: 'Done' });
}

/* ================= theme ================= */
function applyTheme() {
  const s = S.settings.theme;
  const dark = s === 'dark' || (s === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  const r = document.documentElement; r.dataset.theme = dark ? 'dark' : 'light'; r.style.setProperty('--accent', S.settings.accent);
  const st = S.settings;
  r.classList.toggle('still', !st.motion); r.classList.toggle('nobg', !st.animBg); r.classList.toggle('nobadge', !st.badge);
  r.dataset.lyr = st.lyricsSize || 'm';
  r.style.setProperty('--zoom', String(+st.zoom || 1));
  const m = $('meta[name="theme-color"]'); if (m) m.setAttribute('content', dark ? '#000000' : '#f7f4ec');
}

/* ================= navigation ================= */
const nav = { tab: 'home', stacks: { home: [{ v: 'home' }], search: [{ v: 'search' }], songs: [{ v: 'songs' }], podcasts: [{ v: 'podcasts' }], radio: [{ v: 'radio' }], library: [{ v: 'library' }] } };
const cv = () => { const s = nav.stacks[nav.tab]; return s[s.length - 1]; };
let renderTok = 0;
function render() {
  const e = cv(); const tok = ++renderTok; const v = $('#view');
  if (!softing) v.classList.remove('scrolled'); v.classList.toggle('narrow', e.v === 'settings' || e.v === 'advanced');
  let html;
  try { html = (VIEWS[e.v] || VIEWS.home)(e, tok); }
  catch (err) { console.error(err); html = header('Something went wrong', { noLarge: true }) + emptyState({ icon: 'music', t: 'This page couldn’t open', d: String(err && err.message || err), btn: ['reload', 'Try Again'] }); }
  const fresh = !softing && (render.lastKey !== e.v + '|' + (e.k || '') + '|' + (e.id || e.l || e.q || ''));
  render.lastKey = e.v + '|' + (e.k || '') + '|' + (e.id || e.l || e.q || '');
  const tabsOn = () => $$('.tab').forEach(b => { const on = b.dataset.tab ? b.dataset.tab === nav.tab && e.v !== 'settings' : e.v === 'settings' || e.v === 'advanced'; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
  if (softing && render.html === html && v.childElementCount) { tabsOn(); return; }   // nothing changed — leave the screen exactly as it is
  render.html = html;
  v.innerHTML = html;
  for (const im of v.querySelectorAll('img')) if (im.complete && im.naturalWidth) im.classList.add('ld');
  revealImgs();
  if (fresh && S.settings.motion !== false) { v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter'); clearTimeout(render.t); render.t = setTimeout(() => v.classList.remove('enter'), 500); }
  if (!softing) v.scrollTop = e.scroll || 0;
  setTimeout(() => { e.scroll = 0; }, 1500);
  $$('.tab').forEach(b => { const on = b.dataset.tab ? b.dataset.tab === nav.tab && e.v !== 'settings' : e.v === 'settings' || e.v === 'advanced'; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
  if (!softing) afterRender(e);
}
// after a page appears: offer its tour once, and give a growing streak its daily shine
function afterRender(e) {
  try {
    if (Tour.on) Tour.end(true);
    const a = $('#tourask'); if (a && !a.classList.contains('np')) a.remove();
    Tour.onPage(Tour.pageOf(e));
    if (e.v === 'home' && streak() >= 2 && S.stkSeen !== dayKey(new Date())) { S.stkSeen = dayKey(new Date()); save(); setTimeout(() => streakCelebrate(null, false), 700); }
  } catch (err) { warn(err); }
}
let softing = false;
function softRender() {
  const v = $('#view'); const st = v.scrollTop; const rows = [...v.querySelectorAll(HSEL)].map(r => r.scrollLeft);
  const fa = document.activeElement, fid = fa && v.contains(fa) && fa.id, sel = fid && fa.selectionStart != null ? [fa.selectionStart, fa.selectionEnd] : null;
  v.classList.remove('enter', 'enter-push', 'enter-pop', 'enter-tab');   // a refresh never replays the page animation
  softing = true; try { render(); } finally { softing = false; } if (v.scrollTop !== st) v.scrollTop = st;
  if (fid) { const n = document.getElementById(fid); if (n && n !== document.activeElement) { try { n.focus({ preventScroll: true }); if (sel && n.setSelectionRange) n.setSelectionRange(sel[0], sel[1]); } catch (e) { } } }
  [...v.querySelectorAll(HSEL)].forEach((r, i) => { if (rows[i]) { r.style.scrollBehavior = 'auto'; r.scrollLeft = rows[i]; r.style.scrollBehavior = ''; } });
}
function enter(kind = 'push') {
  const v = $('#view'); v.classList.remove('enter', 'enter-push', 'enter-pop', 'enter-tab'); void v.offsetWidth; v.classList.add('enter', 'enter-' + kind);
  clearTimeout(enter.t); enter.t = setTimeout(() => v.classList.remove('enter', 'enter-push', 'enter-pop', 'enter-tab'), 900);
}
function go(v, params = {}) {
  const st = nav.stacks[nav.tab]; st[st.length - 1].scroll = $('#view').scrollTop;
  st.push({ v, ...params }); history.pushState({ v: 1 }, ''); render(); enter();
}
function popView() { const st = nav.stacks[nav.tab]; if (st.length > 1) { st.pop(); render(); enter('pop'); } }
const tabOf = t => (t === 'explore' ? 'search' : t);   // the Explore tab is now part of Search (old links and settings still work)
function switchTab(t) {
  t = tabOf(t); if (!nav.stacks[t]) return;
  const v = $('#view'); const cur = nav.stacks[nav.tab]; cur[cur.length - 1].scroll = v.scrollTop;
  if (nav.tab === t) {
    if (cur.length > 1) { cur.length = 1; cur[0].scroll = 0; }
    else {
      // Tapping the tab you're on goes back to the top — every tab the same, Search included.
      // Search only opens the keyboard on a tap when the page is already at the top (like Spotify / Apple Music);
      // focusing it while scrolling used to stop the scroll half-way.
      if (v.scrollTop > 4) { scrollTop0(v); return; }
      if (t === 'search') { const i = $('#sq'); if (i) { try { i.focus({ preventScroll: true }); } catch (e) { i.focus(); } } }
      return;
    }
  }
  nav.tab = t; render(); enter('tab');
}
// scrolls a page to the top even while it is still gliding from a flick (iPhone and Android keep the old momentum otherwise)
function scrollTop0(v) {
  const smooth = S.settings.motion !== false && v.scrollTop < 6000;
  if (!scrollTop0.wired) { scrollTop0.wired = 1; const stop = () => clearTimeout(scrollTop0.t); v.addEventListener('touchstart', stop, { passive: true }); v.addEventListener('wheel', stop, { passive: true }); }
  v.style.overflowY = 'hidden';   // stops the momentum scroll at once
  requestAnimationFrame(() => {
    v.style.overflowY = '';
    try { v.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' }); } catch (e) { v.scrollTop = 0; }
    // if something interrupted the glide (a late image or a shelf loading), finish the job
    clearTimeout(scrollTop0.t); scrollTop0.t = setTimeout(() => { if (v.scrollTop > 4 && v.scrollTop < 400) v.scrollTop = 0; }, 900);
  });
}
function restoreScroll() { const e = cv(); if (e.scroll) { const v = $('#view'); if (v.scrollTop < e.scroll) v.scrollTop = e.scroll; } }
function fill(sel, tok, promise, fn) {
  Promise.resolve(promise).then(data => {
    if (tok !== renderTok) return; const el = $(sel); if (!el) return;
    el.innerHTML = fn(data) || ''; restoreScroll();
  }).catch(err => {
    if (err === 'stale' || tok !== renderTok) return;
    warn(err); const el = $(sel); if (el) el.innerHTML = errBox();
  });
}
// A shelf removes itself when its source has nothing, so pages never show broken sections.
const shelfLim = (() => { let f; return x => (f || (f = limiter(2)))(x); })();
function fillShelf(id, tok, loader, fn) {
  return shelfLim(() => (tok !== renderTok ? [] : Promise.resolve().then(loader))).then(items => {
    if (tok !== renderTok) return false; const el = document.getElementById(id); if (!el) return false;
    if (!items || !items.length) { const s = el.closest('.sec'); if (s) s.remove(); return false; }
    el.innerHTML = fn(items); restoreScroll(); return true;
  }).catch(err => {
    warn(err); if (tok !== renderTok) return false;
    const el = document.getElementById(id); const s = el && el.closest('.sec'); if (s) s.remove(); return false;
  });
}
function settle(ps, tok, sel) {
  Promise.all(ps).then(rs => {
    if (tok !== renderTok || rs.some(Boolean)) return;
    const n = $(sel); if (n) n.innerHTML = errBox('Music sources aren’t responding', 'Your connection may be down, or the free mirrors are busy. Try again in a moment.');
  });
}

/* ================= view helpers ================= */
const LABELS = { advanced: 'Advanced', home: 'Home', explore: 'Explore', search: 'Search', radio: 'Radio', podcasts: 'Podcasts', library: 'Library', settings: 'Settings' };
function header(title, o = {}) {
  const st = nav.stacks[nav.tab]; const back = st.length > 1;
  const prev = back ? (LABELS[st[st.length - 2].v] || st[st.length - 2].title || 'Back') : '';
  return `<div class="nb${String(title || '').length > 14 ? ' long' : ''}"><div class="nb-l">${back ? `<button class="nb-back" data-a="back">${I.chevL}<span>${esc(prev)}</span></button>` : (o.left || '')}</div>
    <div class="nb-t">${esc(title)}</div><div class="nb-r">${o.right || ''}</div></div>${o.noLarge ? '' : `<h1 class="lt">${esc(title)}</h1>`}`;
}
/* Long titles roll gently (landscape player and Car Mode) instead of squeezing the album art */
const Marquee = {
  ids: ['np-t', 'np-a', 'dv-t', 'dv-a'],
  all() { cancelAnimationFrame(this.r); this.r = requestAnimationFrame(() => this.ids.forEach(id => this.one($('#' + id)))); },
  one(el) {
    if (!el) return;
    const txt = el.textContent;
    if (el.dataset.mqt !== txt || !el.querySelector('.mq-i')) { el.dataset.mqt = txt; el.innerHTML = `<span class="mq-i">${esc(txt)}</span>`; }
    if (!el.dataset.mqb) { // tap or hover: glide back to the start of the text, then carry on rolling
      el.dataset.mqb = 1;
      el.addEventListener('pointerdown', () => this.rewind(el));
      el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.rewind(el); });
      el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && el.classList.contains('mq-hold')) { clearTimeout(el._mqT); el._mqT = setTimeout(() => this.resume(el), 1200); } });
    }
    const inner = el.querySelector('.mq-i'); this.reset(el);
    if (!el.clientWidth) { clearTimeout(this.later); this.later = setTimeout(() => this.all(), 400); return; }   // not laid out yet (screen still opening)
    const active = S.settings.roll !== false && (el.id.startsWith('dv-') ? !!$('#drive') : npOpen);
    const over = Math.max(el.scrollWidth, inner.getBoundingClientRect().width) - el.clientWidth;
    if (!active || over < 4) return;
    el.style.setProperty('--mq', -(over + 14) + 'px'); el.style.setProperty('--mqd', Math.max(7, (over + 14) / 28 + 4).toFixed(1) + 's');
    el.classList.add('roll');
  },
  reset(el) { clearTimeout(el._mqT); el.classList.remove('roll', 'mq-hold'); const i = el.querySelector('.mq-i'); if (i) { i.style.transition = ''; i.style.transform = ''; } },
  // from wherever the text is right now, slide smoothly back to its first letter and rest there
  rewind(el) {
    const inner = el.querySelector('.mq-i'); if (!inner || !el.classList.contains('roll')) return;
    clearTimeout(el._mqT);
    const x = new DOMMatrixReadOnly(getComputedStyle(inner).transform).m41 || 0;
    el.classList.add('mq-hold');
    inner.style.transition = 'none'; inner.style.transform = `translateX(${x}px)`;
    inner.getBoundingClientRect();
    inner.style.transition = `transform ${Math.min(0.9, 0.35 + Math.abs(x) / 700).toFixed(2)}s cubic-bezier(.22,.9,.28,1)`;
    inner.style.transform = 'translateX(0)';
    el._mqT = setTimeout(() => this.resume(el), 3500);
  },
  resume(el) {
    if (el.matches(':hover') && matchMedia('(hover:hover)').matches) { el._mqT = setTimeout(() => this.resume(el), 1500); return; }
    const inner = el.querySelector('.mq-i'); if (!inner) return;
    inner.style.transition = ''; inner.style.transform = ''; el.classList.remove('mq-hold');
    inner.style.animation = el.style.animation = 'none'; inner.getBoundingClientRect(); inner.style.animation = el.style.animation = '';   // restart from the beginning
  },
};
const nbBtn = (a, ic, label, extra = '') => `<button class="nb-btn" data-a="${a}" aria-label="${esc(label)}" ${extra}>${I[ic]}</button>`;
function sec(title, body, o = {}) {
  const more = o.moreHTML || (o.moreTab ? `<button class="see" data-tab="${o.moreTab}">See All</button>`
    : o.moreK ? `<button class="see" data-a="go" data-v="coll" data-k="${o.moreK}">See All</button>` : '');
  return `<section class="sec"><div class="sec-h"><div><h2>${esc(title)}</h2>${o.sub ? `<div class="sub">${esc(o.sub)}</div>` : ''}</div>${more}</div><div ${o.id ? `id="${o.id}"` : ''}>${body}</div></section>`;
}
function rowHTML(t, k, i, o = {}) {
  if (S.settings.hideExplicit && t.explicit) return '';
  const cur = !!(Player.cur && Player.cur.id === t.id);
  const sub = o.sub ? `${t.artist} · ${o.sub}` : t.live ? t.artist : t.source === 'podcast' ? (o.show ? t.artist + ' · ' : '') + podSub(t) : [t.artist, o.album && t.album].filter(Boolean).join(' · ');
  const pf = t.source === 'podcast' ? podFrac(t) : 0, played = pf >= 1;
  const thumb = `<img class="thumb ${t.live ? 'logo' : ''}" src="${esc(artOf(t))}" alt="" loading="lazy">`;
  const prog = pf > 0 && !played ? ` ep-prog" style="--pf:${(pf * 100).toFixed(1)}%` : '';
  return `<div class="row ${cur ? 'is-cur' : ''}${t.source === 'podcast' ? ' pod' : ''}${played && !cur ? ' ep-done' : ''}" style="--i:${Math.min(i, 14)}" data-a="play" data-l="${k}" data-i="${i}" data-id="${esc(t.id)}"${o.show ? ' data-show="1"' : ''}>${o.num ? `<span class="num">${i + 1}</span>` : ''}
    ${t.source === 'podcast' ? `<span class="tw">${thumb}${pf > 0 && !played ? `<span class="epbar" aria-hidden="true"><i style="width:${(pf * 100).toFixed(1)}%"></i></span>` : ''}${played ? `<span class="epchk" title="Played">${I.check}</span>` : ''}</span>` : thumb}
    <div class="rb"><div class="rtx"><div class="rt">${cur ? BARS : ''}<span class="tx${prog}">${esc(t.title)}</span></div>
      <div class="rs">${t.live ? '<span class="badge live">LIVE</span>' : ''}${t.explicit ? '<span class="badge">E</span>' : ''}${esc(sub)}</div></div>
      ${dlMarkHTML(t)}${o.dur && t.duration && !t.live && t.source !== 'podcast' ? `<span class="dur">${fmt(t.duration)}</span>` : ''}
      ${o.rm ? `<button class="rmh" data-a="rmhist" data-l="${k}" data-i="${i}" aria-label="Remove ${esc(t.title)} from Recently Played" title="Remove from Recently Played">${I.minus}</button>` : ''}
      <button class="more" data-a="more" data-l="${k}" data-i="${i}" aria-label="More options for ${esc(t.title)}">${I.more}</button></div></div>`;
}
// download state on a row: a progress ring while downloading, then the green mark (grey = saved automatically)
function dlMarkHTML(t) {
  if (t.source === 'local') return '';
  if (dlPct.has(t.id)) return `<span class="dlp" style="--d:${dlPct.get(t.id)}%"></span>`;
  return isDl(t.id) ? `<span class="dlm" title="Downloaded">${I.dlok}</span>` : Offline.has(t.id) ? `<span class="dlm auto" title="Saved for offline">${I.dlok}</span>` : '';
}
function rowDl(id) {
  $$('.row[data-id]').filter(r => r.dataset.id === id).forEach(r => {
    const m = r.querySelector('.more'); if (!m) return;
    r.querySelectorAll('.dlm,.dlp').forEach(x => x.remove());
    const t = { id, source: id.startsWith('lc:') ? 'local' : '' }; const h = dlMarkHTML(t); if (h) m.insertAdjacentHTML('beforebegin', h);
  });
}
const rowsHTML = (list, k, o) => `<div class="rows">${list.map((t, i) => rowHTML(t, k, i, o)).join('')}</div>`;
function cardHTML(t, k, i) {
  if (S.settings.hideExplicit && t.explicit) return '';
  const live = !!t.live;
  return `<div class="card" style="--i:${Math.min(i, 10)}" data-a="play" data-l="${k}" data-i="${i}" data-id="${esc(t.id)}"><div class="cw"><img class="art ${live ? 'round logo' : ''}" src="${esc(artOf(t))}" alt="" loading="lazy">
    <button class="cplay" data-a="play" data-l="${k}" data-i="${i}" aria-label="Play ${esc(t.title)}">${I.play}</button></div>
    <div class="ct ${live ? 'c' : ''}">${esc(t.title)}</div><div class="cs ${live ? 'c' : ''}">${esc(t.artist)}</div></div>`;
}
const cardsHTML = (list, k) => `<div class="hs">${list.map((t, i) => cardHTML(t, k, i)).join('')}</div>`;
/* ================= Pin to Home: any podcast, playlist, album or search mix shows in Home's Pinned row ================= */
const lite = o => { const r = {}; for (const [k, v] of Object.entries(o || {})) if (v == null || typeof v !== 'object') r[k] = v; return r; };
const pinKey = it => it.type + ':' + (it.type === 'smix' ? normQ(it.q) : String(it.id));
const isPinned = it => !!it && (S.pins || []).some(x => pinKey(x) === pinKey(it));
// what the open page would pin
function curPin() {
  const e = cv(); if (!e) return null;
  if (e.k === 'pod' && e.c && e.c.id) return { type: 'pod', id: e.c.id, c: lite({ ...e.c, kind: 'podcast' }) };
  if (e.k === 'yt' && e.c && e.c.id && e.c.kind !== 'artist') return { type: 'coll', id: e.c.id, c: lite({ ...e.c, title: e.title || e.c.title }) };
  if (e.k === 'smix' && e.q) return { type: 'smix', q: e.q };
  if (e.k === 'playlist' && e.id) return { type: 'mypl', id: e.id };
  return null;
}
function pinToggle(it) {
  if (!it) return; S.pins = Array.isArray(S.pins) ? S.pins : [];
  const k = pinKey(it), i = S.pins.findIndex(x => pinKey(x) === k);
  if (i >= 0) { S.pins.splice(i, 1); toast('Removed from Home'); } else { S.pins.unshift(it); S.pins.length = Math.min(S.pins.length, 30); toast('Pinned to Home'); }
  save(); buzz(); pinBtnSync();
}
const pinBtn = it => { const on = isPinned(it); return `<button class="nb-btn pin-btn ${on ? 'on' : ''}" id="pinbtn" data-a="pinhome" aria-pressed="${on}" aria-label="${on ? 'Unpin from Home' : 'Pin to Home'}">${I.pin}</button>`; };
function pinBtnSync() { const b = $('#pinbtn'), it = curPin(); if (!b || !it) return; const on = isPinned(it); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Unpin from Home' : 'Pin to Home'); }
function pinCard(it) {
  if (it.type === 'mypl') { const p = S.playlists.find(x => x.id === it.id); return p ? myPlCard(p) : ''; }
  if (it.type === 'smix') return smixCard(it.q);
  return it.c && it.c.id ? collCard(it.c) : '';
}
function collCard(c) {
  const ar = c.kind === 'artist';
  const sub = c.sub || (c.kind === 'album' ? 'Album' : ar ? 'Artist' : c.kind === 'podcast' ? 'Podcast' : 'Playlist');
  return `<div class="card" data-a="openc" data-c="${regc(c)}"><div class="cw"><img class="art ${ar ? 'round' : ''}" src="${esc(c.art || ph({ title: c.title }))}" alt="" loading="lazy"></div>
    <div class="ct ${ar ? 'c' : ''}">${esc(c.title)}</div><div class="cs ${ar ? 'c' : ''}">${esc(sub)}</div></div>`;
}
const gridCards = list => `<div class="cgrid">${list.map(collCard).join('')}</div>`;
function shelfBody(items, from) {
  const tracks = items.filter(x => isTrack(x) && !hiddenTag(x)), colls = items.filter(x => !isTrack(x));
  if (tracks.length >= colls.length) { const k = reg(tracks, { from }); return `<div class="cg">${tracks.slice(0, 24).map((t, i) => rowHTML(t, k, i)).join('')}</div>`; }
  return `<div class="hs">${colls.slice(0, 20).map(collCard).join('')}</div>`;
}
const slot = (id, title, kind, sub, o = {}) => sec(title, kind === 'rows' ? skRows(4) : skCards(6, kind === 'round'), { id, sub, ...o });
function collage(tracks, cls) {
  const arts = [...new Set(tracks.map(t => artOf(t)))].slice(0, 4);
  if (!arts.length) return `<div class="${cls} ptile">${I.music}</div>`;
  if (arts.length < 4) return `<img class="${cls}" src="${esc(arts[0])}" alt="">`;
  return `<div class="${cls} collage">${arts.map(a => `<img src="${esc(a)}" alt="">`).join('')}</div>`;
}
const myPlCard = p => `<div class="card" data-a="mypl" data-id="${p.id}"><div class="cw">${collage(p.tracks, 'art')}</div><div class="ct">${esc(p.name)}</div><div class="cs">${plural(p.tracks.length, 'song')}</div></div>`;
const TILE_EMOJI = { Comedy: '😂', News: '📰', 'True Crime': '🔍', Business: '💼', Technology: '💻', 'Health & Fitness': '💪', Education: '🎓', 'Society & Culture': '🌍', Sports: '⚽', History: '🏛️', Science: '🔬',
  Spirituality: '🕉️', 'Kids & Family': '🧸', Arts: '🎨', Music: '🎵', Electronic: '🎛️', 'Hip-Hop': '🎤', Pop: '🎉', 'R&B': '💜', 'Lo-Fi': '☕', Rock: '🎸', Alternative: '🌀', Ambient: '🌌', Jazz: '🎷', Acoustic: '🪕', House: '🏠', Latin: '💃',
  Classical: '🎻', Devotional: '🪔', World: '🌏', Soundtrack: '🎬', Chill: '🌙', Romance: '❤️', Party: '🪩', Workout: '🏋️', Focus: '🎯', Sleep: '😴', 'Feel good': '😊', Sad: '🌧️', Throwback: '📼', 'Road trip': '🚗', 'Rainy day': '☔', Dance: '💃' };
const tile = (label, attrs, h, small, deco) => { const d = deco || TILE_EMOJI[label] || ''; return `<div class="tile" style="--h:${h}" ${attrs} role="button" tabindex="0">${d ? `<i class="tdeco${deco ? ' txt' : ''}" aria-hidden="true">${esc(d)}</i>` : ''}<span>${esc(label)}${small ? `<small>${esc(small)}</small>` : ''}</span></div>`; };
const genreTiles = () => `<div class="tiles">${GENRES.map(([g, h]) => tile(g.replace('/Rap', '').replace('/Soul', ''), `data-a="genre" data-g="${esc(g)}"`, h)).join('')}</div>`;
const langTiles = () => `<div class="tiles">${LANGS.map(([l, n], i) => tile(l, `data-a="lang" data-l="${esc(l)}"`, (i * 29 + 330) % 360, n !== l ? n : '', (n || l).slice(0, n === l ? 2 : 3))).join('')}</div>`;
const moodTiles = (n = 99) => `<div class="tiles">${MOODS.slice(0, n).map((m, i) => tile(m, `data-a="mood" data-m="${esc(m)}"`, (i * 41 + 190) % 360)).join('')}</div>`;
const ytGenreTiles = () => `<div class="tiles">${YT_GENRES.map((g, i) => tile(g, `data-a="mood" data-m="${esc(g)}"`, (i * 53 + 20) % 360)).join('')}</div>`;
const skCards = (n = 6, round) => `<div class="hs">${Array.from({ length: n }, () => `<div><div class="sk art ${round ? 'round' : ''}"></div><div class="sk" style="height:12px;width:80%;margin-top:9px"></div><div class="sk" style="height:10px;width:55%;margin-top:6px"></div></div>`).join('')}</div>`;
const skRows = (n = 4) => `<div class="rows">${Array.from({ length: n }, () => `<div class="row"><div class="sk thumb"></div><div class="rb"><div class="rtx"><div class="sk" style="height:12px;width:58%"></div><div class="sk" style="height:10px;width:38%;margin-top:7px"></div></div></div></div>`).join('')}</div>`;
function emptyState(o = {}) {
  return `<div class="empty">${o.icon ? I[o.icon] : ''}<h3>${esc(o.t || 'Nothing here yet')}</h3>${o.d ? `<p>${esc(o.d)}</p>` : ''}${o.btn ? `<button class="btn" data-a="${o.btn[0]}">${esc(o.btn[1])}</button>` : ''}</div>`;
}
const errBox = (t, d) => `<div class="empty sm">${I.wifiOff}<h3>${esc(t || 'Couldn’t load this')}</h3><p>${esc(d || 'Check your connection, then try again.')}</p><button class="btn ghost" data-a="reload">Try Again</button></div>`;
function collHead(title, tracks, k, o = {}) {
  let art;
  if (o.art) art = `<img class="ch-art ${o.round ? 'round' : ''}" src="${esc(o.art)}" alt="">`;
  else if (o.icon) art = `<div class="ch-art ptile">${I[o.icon]}</div>`;
  else art = collage(tracks, 'ch-art');
  const n = tracks.length; const live = n > 0 && tracks.every(t => t.live);
  const mins = Math.round(tracks.reduce((s, t) => s + (t.live ? 0 : (t.duration || 0)), 0) / 60);
  const dur = mins ? (mins >= 60 ? ` · ${Math.floor(mins / 60)} hr ${mins % 60} min` : ` · ${mins} min`) : '';
  const sub = o.sub || (n ? (live ? plural(n, 'station') : plural(n, 'song') + dur) : '');
  return `<div class="ch">${art}<div class="ch-i"><h1>${esc(title)}</h1><p class="ch-sub">${esc(sub)}</p>
    ${n ? `<div class="ch-btns"><button class="pill" data-a="playAll" data-l="${k}">${I.play}Play</button>${live ? '' : `<button class="pill" data-a="shufAll" data-l="${k}">${I.shuffle}Shuffle</button><button class="pill icon" data-a="shareColl" data-l="${k}" aria-label="Share this playlist">${I.share}</button>`}</div>` : ''}</div></div>`;
}
function slotsInto(sel, nsel, tok, title, defs) {
  const box = $(sel); if (!box || tok !== renderTok) return;
  box.innerHTML = defs.map((d, i) => slot(`s${tok}_${i}`, d[0], d[2] || 'cards', d[3] || '')).join('');
  settle(defs.map((d, i) => fillShelf(`s${tok}_${i}`, tok, d[1], items => shelfBody(items, `${title}: ${d[0]}`))), tok, nsel);
}
function defsPage(tok, title, sub, defs) {
  setTimeout(() => slotsInto('#pg', '#pgn', tok, title, defs));
  return header(title) + (sub ? `<p class="greet">${esc(sub)}</p>` : '') + '<div id="pg"></div><div id="pgn"></div>';
}
function dynPage(tok, title, sub, loader, fallback) {
  setTimeout(() => {
    Promise.resolve().then(loader).then(sh => {
      if (tok !== renderTok) return;
      if (!sh || !sh.length) throw new Error('empty');
      $('#pg').innerHTML = sh.slice(0, 14).map(s => sec(s.title || title, shelfBody(s.items, s.title || title))).join('');
      restoreScroll();
    }).catch(() => {
      if (tok !== renderTok) return;
      if (fallback && fallback.length) slotsInto('#pg', '#pgn', tok, title, fallback);
      else { const p = $('#pg'); if (p) p.innerHTML = errBox(); }
    });
  });
  return header(title) + (sub ? `<p class="greet">${esc(sub)}</p>` : '') + '<div id="pg"><div class="spin"></div></div><div id="pgn"></div>';
}

/* ================= views ================= */
function fmtDate(d) {
  if (!d) return ''; const x = new Date(d + 'T00:00:00'); if (isNaN(x)) return '';
  const days = Math.floor((Date.now() - x) / 864e5);
  if (days < 1) return 'Today'; if (days < 2) return 'Yesterday'; if (days < 7) return days + ' days ago';
  return x.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(x.getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) });
}
const mins = s => { const m = Math.max(1, Math.round(s / 60)); return m >= 60 ? `${Math.floor(m / 60)} hr${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : m + ' min'; };
// where you are in an episode: 0 = not started, 0–1 = started, 1 = played
function podFrac(t) {
  const pp = podProg(t.id); if (!pp) return 0; if (pp.done) return 1;
  const d = pp.dur || t.duration; return pp.pos > 15 && d ? Math.min(0.99, Math.max(0.02, pp.pos / d)) : 0;
}
function podSub(t) {
  const pp = podProg(t.id); const d = (pp && pp.dur) || t.duration; const parts = [fmtDate(t.date)];
  if (pp && pp.done) parts.push('Played');
  else if (pp && pp.pos > 15 && d) parts.push(`${mins(pp.pos)} played · ${mins(d - pp.pos)} left`);
  else if (d) parts.push(mins(d));
  return parts.filter(Boolean).join(' · ');
}
const contList = () => Object.values(S.pod.prog).filter(x => x && !x.done && x.pos > 15 && x.t).sort((a, b) => b.at - a.at).slice(0, 10).map(x => x.t);
async function newEpisodes() {
  const shows = S.pod.follows.slice(0, 8);
  const all = (await Promise.allSettled(shows.map(x => Pod.episodes(x.id)))).flatMap(r => (r.status === 'fulfilled' ? r.value.eps.slice(0, 3) : []));
  return all.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
}
function blockTrack(t) {
  if (!S.blocked.includes(t.id)) S.blocked.push(t.id); if (S.blocked.length > 500) S.blocked.shift();
  save(); buzz(); toast('Got it — this song won’t be recommended');
}
function releasesBase() {
  if (S.settings.apkUrl) return S.settings.apkUrl.replace(/\/download\/[^/]+$/, '');
  const h = location.hostname; if (!/\.github\.io$/.test(h)) return '';
  const owner = h.split('.')[0]; const seg = location.pathname.split('/').filter(Boolean)[0];
  const repo = seg && !/\./.test(seg) ? seg : h;
  return `https://github.com/${owner}/${repo}/releases/latest`;
}
const PODCATS = [['Comedy', 20], ['News', 210], ['True Crime', 0], ['Business', 150], ['Technology', 230], ['Health & Fitness', 120], ['Education', 190], ['Society & Culture', 300],
  ['Sports', 30], ['History', 40], ['Science', 170], ['Spirituality', 270], ['Kids & Family', 330], ['Arts', 280], ['Music', 350]];
const podCats = () => [...PODCATS, ...myLangs().slice(0, 6).map((L, i) => [L, (i * 47 + 10) % 360])];
function rtags() { return [...myLangs().slice(0, 4).map(L => [L.toLowerCase(), L]), ...RTAGS_BASE]; }
/* ================= Artist & show mixes =================
   Self-updating lists of one or more ARTISTS (songs) or one or more SHOWS (podcast episodes).
   Artists and shows never mix, and mixes are kept apart from normal playlists. */
const uniqId = a => { const s = new Set(); return a.filter(x => x && x.id && !s.has(x.id) && s.add(x.id)); };
const normName = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]+/gu, '');
const MIX_SORTS = {
  artists: [['popular', 'Popular'], ['latest', 'Latest'], ['oldest', 'Oldest'], ['yours', 'Most played'], ['recent', 'Recently played'], ['az', 'A–Z']],
  shows: [['continue', 'Continue where you left'], ['latest', 'Latest'], ['oldest', 'Oldest'], ['unplayed', 'Unplayed'], ['most', 'Most listened']],
};
const MIX_MOODS = ['Melody', 'Romantic', 'Party', 'Sad', 'Rap', 'Devotional'];
const Mixes = {
  all(kind) { return (S.colls || []).filter(m => !kind || m.kind === kind); },
  get(id) { return (S.colls || []).find(m => m.id === id); },
  kindOf(c) { return c && (c.kind === 'podcast' || c.source === 'pod') ? 'shows' : 'artists'; },
  // artists and shows only share a mix when “Mix podcasts with songs” is on; otherwise the other kind is hidden (not deleted)
  visible(m) { return S.settings.mixPods ? m.items : m.items.filter(x => this.kindOf(x) === m.kind); },
  item(c) { return { id: String(c.id), title: c.title || '', art: c.artLarge || c.art || '', source: c.source || '', kind: c.kind || '' }; },
  addSheet(c) {
    if (!c || !c.id) return toast('Open an artist or a show first');
    const kind = this.kindOf(c), word = kind === 'shows' ? 'show' : 'artist', list = S.settings.mixPods ? this.all() : this.all(kind);
    actionSheet({ head: textHead(`Add ${c.title} to a mix`, S.settings.mixPods ? 'Artists and shows can share a mix while “Mix podcasts with songs” is on' : kind === 'shows' ? 'Show mixes hold podcast shows only' : 'Artist mixes hold artists only'),
      acts: [...list.map(m => { const has = m.items.some(x => x.id === String(c.id)); return { label: has ? `${m.title} — already added` : m.title, icon: has ? 'check' : 'playlist', fn: () => (has ? toast(`${c.title} is already in ${m.title}`) : this.add(m, c)) }; }),
        { label: `New ${word} mix…`, icon: 'plus', fn: () => this.create(kind, c) }] });
  },
  add(m, c) {
    if (this.kindOf(c) !== m.kind && !S.settings.mixPods) return toast(m.kind === 'shows' ? 'Only podcast shows can go in a show mix — turn on “Mix podcasts with songs” to mix them' : 'Only artists can go in an artist mix — turn on “Mix podcasts with songs” to mix them');
    if (m.items.some(x => x.id === String(c.id))) return toast(`${c.title} is already in ${m.title}`);
    m.items.push(this.item(c)); m.at = Date.now(); save(); buzz();
    toast(`Added to ${m.title}`, { label: 'Open', fn: () => go('coll', { k: 'amix', id: m.id }) });
    const e = cv(); if (e && e.k === 'amix' && e.id === m.id) softRender();
  },
  async create(kind, c, name, items) {
    const def = c ? `${c.title} ${kind === 'shows' ? 'shows' : 'mix'}` : (kind === 'shows' ? 'My shows' : 'My artists');
    const n = name || await ask(kind === 'shows' ? 'New show mix' : 'New artist mix', 'Name', def, 'Create'); if (!n) return null;
    const m = { id: 'mx' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), kind, title: String(n).trim().slice(0, 60) || def, items: items || (c ? [this.item(c)] : []), pinned: false, at: Date.now() };
    (S.colls = S.colls || []).unshift(m); save(); buzz();
    if (!items) toast(`Created ${m.title}`, { label: 'Open', fn: () => go('coll', { k: 'amix', id: m.id }) });
    return m;
  },
  remove(m) { S.colls = (S.colls || []).filter(x => x.id !== m.id); save(); },
  artistMatch(t, name) {
    const n = normName(name); if (n.length < 3) return true;
    return String(t.artist || '').split(/,|&|\bfeat\.?\b|\bft\.?\b|\bx\b/i).some(a => { const b = normName(a); return b.length >= 3 && (b.includes(n) || n.includes(b)); });
  },
  // everything below refreshes itself (cached for 30 minutes), so a mix always has the latest songs and episodes
  artistSongs(a) {
    return cached('mx:a:' + a.id, 30 * 60e3, async () => {
      let t = [];
      try { const more = await YT.songs(`${a.title} songs`); t = more.filter(x => this.artistMatch(x, a.title)); } catch (e) { }
      try { const r = await YT.collection({ kind: 'artist', id: a.id, title: a.title, art: a.art, source: a.source }); t = t.concat(r.tracks || []); } catch (e) { }
      return uniqId(t).filter(x => x.source !== 'podcast' && !(x.duration > 900));
    });
  },
  artistMood(a, mood) { return cached(`mx:m:${a.id}:${mood}`, 30 * 60e3, async () => (await YT.songs(`${a.title} ${mood.toLowerCase()} songs`)).filter(x => this.artistMatch(x, a.title))); },
  async showEps(s) { const r = await Pod.episodes(s.id); return (r.eps || []).map(x => (x.podId ? x : { ...x, podId: s.id })); },
  interleave(lists) { const out = []; const n = Math.max(0, ...lists.map(l => l.length)); for (let i = 0; i < n; i++) lists.forEach(l => { if (l[i]) out.push(l[i]); }); return out; },
  async tracks(m, f, mood) {
    const items = this.visible(m).filter(x => !f || f === 'all' || x.id === f);
    const lists = await Promise.all(items.map(x => (this.kindOf(x) === 'shows' ? (mood ? Promise.resolve([]) : this.showEps(x)) : mood ? this.artistMood(x, mood) : this.artistSongs(x)).catch(() => [])));
    const L = uniqId(this.interleave(lists));
    return S.settings.mixPods ? L : L.filter(t => m.kind === 'shows' ? t.source === 'podcast' : t.source !== 'podcast');
  },
  sort(kind, list, how) {
    const L = list.slice();
    if (kind === 'artists') {
      const yr = t => (+t.year || 0), plays = t => (S.stats.plays[t.id] || {}).n || 0, last = t => (S.stats.plays[t.id] || {}).last || 0;
      if (how === 'latest') L.sort((a, b) => yr(b) - yr(a)); else if (how === 'oldest') L.sort((a, b) => (yr(a) || 9999) - (yr(b) || 9999));
      else if (how === 'yours') L.sort((a, b) => plays(b) - plays(a)); else if (how === 'recent') L.sort((a, b) => last(b) - last(a));
      else if (how === 'az') L.sort((a, b) => String(a.title).localeCompare(String(b.title)));
      return L;
    }
    const pp = t => podProg(t.id) || {}, d = t => Date.parse(t.date || '') || 0;
    if (how === 'latest') return L.sort((a, b) => d(b) - d(a));
    if (how === 'oldest') return L.sort((a, b) => (d(a) || 9e15) - (d(b) || 9e15));
    if (how === 'unplayed') return L.filter(t => !pp(t).done && !(pp(t).pos > 15)).sort((a, b) => d(b) - d(a));
    if (how === 'most') return L.sort((a, b) => (pp(b).pos || 0) - (pp(a).pos || 0));
    // continue where you left: episodes you're in the middle of (latest listened first), then unplayed (newest first), then played
    const g = t => { const p = pp(t); return p.done ? 2 : p.pos > 15 ? 0 : 1; };
    return L.sort((a, b) => g(a) - g(b) || (g(a) === 0 ? (pp(b).at || 0) - (pp(a).at || 0) : d(b) - d(a)));
  },
  async share(m) {
    const code = await packStr(JSON.stringify({ k: m.kind, n: m.title, i: m.items.map(x => ({ id: x.id, title: x.title, art: x.art, source: x.source, kind: x.kind })) }));
    const url = `${appBase()}?mix=${code}`, text = `🎶 “${m.title}” — ${m.kind === 'shows' ? plural(m.items.length, 'show') : plural(m.items.length, 'artist')}\nListen free on Tune Tune`;
    return shareOut({ title: m.title, text, url }, 'Mix link copied');
  },
  async openShared(code) {
    try {
      const d = JSON.parse(await unpackStr(code));
      const kind = d.k === 'shows' ? 'shows' : 'artists', items = (d.i || []).filter(x => x && x.id && x.title).slice(0, 50).map(x => this.item(x));
      if (!items.length) throw new Error('empty');
      actionSheet({ head: textHead(d.n || 'Shared mix', items.map(x => x.title).slice(0, 6).join(', ')), acts: [
        { label: 'Add to my mixes', icon: 'plus', fn: async () => { const m = await this.create(kind, null, d.n || 'Shared mix', items); if (m) go('coll', { k: 'amix', id: m.id }); } }] });
    } catch (e) { toast('That mix link is broken'); }
  },
  // add more artists / shows from inside a mix — results appear while you type
  addMore(m) {
    const both = !!S.settings.mixPods, wantS = m.kind === 'shows' || both, wantA = m.kind === 'artists' || both;
    const hint = `<p class="mxr-hint">Start typing — ${wantS && wantA ? 'artists and shows' : wantS ? 'shows' : 'artists'} appear as you type</p>`;
    openSheet(`<div class="sg mxs"><b class="ft">${m.kind === 'shows' ? 'Add shows' : 'Add artists'} to ${esc(m.title)}</b>
      <label class="mxs-in">${I.search}<input id="mxq" type="search" enterkeyhint="search" autocomplete="off" placeholder="${wantS && wantA ? 'Artist or show name' : wantS ? 'Show name' : 'Artist name'}"></label>
      <div id="mxr" class="mxr">${hint}</div><div class="fbtns"><button class="fb pri" data-a="sclose">Done</button></div></div>`);
    this.pickFor = m; this.res = [];
    const inp = $('#mxq'); if (!inp) return; setTimeout(() => { try { inp.focus(); } catch (e) { } }, 300);
    let tmr = 0, seq = 0;
    const run = async () => {
      const q = inp.value.trim(), my = ++seq, box = $('#mxr'); if (!box) return;
      if (q.length < 2) { box.innerHTML = hint; return; }
      box.innerHTML = '<div class="spin"></div>';
      const [ar, sh] = await Promise.all([wantA ? YT.artists(q).catch(() => []) : [], wantS ? Pod.search(q).catch(() => []) : []]);
      if (my !== seq || !$('#mxr')) return;
      this.res = [...(ar || []).filter(x => x && x.id && x.kind === 'artist').slice(0, 8), ...(sh || []).filter(x => x && x.id).map(x => ({ ...x, kind: 'podcast' })).slice(0, 8)];
      box.innerHTML = this.res.length ? this.res.map((x, i) => { const sh2 = this.kindOf(x) === 'shows', has = m.items.some(y => y.id === String(x.id));
        return `<div class="mxr-row" data-a="mxpick" data-i="${i}" role="button" tabindex="0"><img class="${sh2 ? '' : 'round'}" src="${esc(x.art || ph({ title: x.title }))}" alt=""><div class="mxr-t"><b>${esc(x.title)}</b><span>${sh2 ? 'Podcast show' : 'Artist'}</span></div><span class="mxr-add ${has ? 'on' : ''}">${has ? I.check : I.plus}</span></div>`; }).join('')
        : '<p class="mxr-hint">Nothing found — try another spelling</p>';
    };
    inp.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(run, 280); });
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(tmr); run(); } });
  },
};
const mixCard = m => `<div class="card" data-a="go" data-v="coll" data-k="amix" data-id="${esc(m.id)}"><div class="cw">${collage(m.items.length ? m.items : [{}], 'art')}</div><div class="ct">${esc(m.title)}</div><div class="cs">${m.kind === 'shows' ? plural(m.items.length, 'show') : plural(m.items.length, 'artist')}${m.pinned ? ' · Pinned' : ''}</div></div>`;
/* ================= Search mixes: a playlist made from what you searched (Spotify-style “made for this search”) ================= */
// searches that sound like a playlist rather than one song: hits, top, latest, moods, languages, years…
const PL_WORDS = /\b(hits?|top|latest|new|best|trending|viral|playlist|mix|songs|collection|party|love|romantic|sad|chill|lofi|lo-fi|workout|gym|melod(y|ies)|kuthu|dance|devotional|bhakti|retro|old|classic|90s|80s|2000s|evergreen|morning|night|road ?trip|travel|focus|study|sleep|rain(y)?|weekend|wedding|bollywood|kollywood|tollywood|mollywood|sandalwood|indie|rap|hip ?hop|pop|rock|edm|jazz)\b/i;
function playlistIntent(q) {
  q = String(q || '').toLowerCase();
  if (PL_WORDS.test(q) || /\b(19|20)\d{2}\b/.test(q)) return true;
  return LANGS.some(([l]) => q.split(/\s+/).includes(l.toLowerCase())) && q.split(/\s+/).length >= 2;
}
const titleCase = x => String(x).replace(/\S+/g, w => w[0].toUpperCase() + w.slice(1));
// covers of a mix's first four songs (a standard 2×2 playlist cover), known once its songs have loaded
const SMIX_ART = new Map();
const smixGrid = arts => arts.length >= 4 ? `<span class="smx-g">${arts.slice(0, 4).map(u => `<img src="${esc(u)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`).join('')}</span>`
  : arts.length ? `<span class="smx-g one"><img src="${esc(arts[0])}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"></span>` : '';
function smixCard(q) {
  const h = hue(q), arts = SMIX_ART.get(normQ(q)) || [];
  if (!arts.length) setTimeout(() => smixCover(q), 1500);
  return `<div class="card smix" data-a="smix" data-q="${esc(q)}" role="button" tabindex="0"><div class="cw"><div class="art smix-art ${arts.length ? 'has-cov' : ''}" style="--h:${h}" aria-hidden="true">${smixGrid(arts)}${I.shuffle}<b>${esc(titleCase(q))}</b><i>Tune Tune Mix</i></div></div>
    <div class="ct">${esc(titleCase(q))} Mix</div><div class="cs">Made from your search</div></div>`;
}
// fills in the cover once the mix's songs are known (they're cached, so opening the mix afterwards is instant)
function smixCover(q) {
  const key = normQ(q); if (SMIX_ART.has(key) || !navigator.onLine) return;
  SMIX_ART.set(key, []);
  smixSongs(q).then(L => {
    const arts = [...new Set(L.map(t => t.artLarge || t.art).filter(u => /^https?:/.test(u || '')))].slice(0, 4);
    SMIX_ART.set(key, arts); if (!arts.length) return;
    document.querySelectorAll('.card.smix').forEach(c => {
      if (normQ(c.dataset.q) !== key) return; const a = c.querySelector('.smix-art'); if (!a || a.classList.contains('has-cov')) return;
      a.insertAdjacentHTML('afterbegin', smixGrid(arts)); a.classList.add('has-cov');
    });
  }).catch(() => SMIX_ART.delete(key));
}
const smixSongs = q => cached('smix:' + q.toLowerCase(), 18e5, async () => {
  const lists = await Promise.allSettled([YT.songs(q), YT.songs(/\bsongs?\b/i.test(q) ? `${q} hits` : `${q} songs`)]);
  let pool = lists.flatMap(r => (r.status === 'fulfilled' ? r.value : []) || []);
  if (pool[0]) { try { pool = pool.concat((await Promise.race([YT.related(pool[0]), sleep(8000).then(() => [])])) || []); } catch (e) { } }
  const seen = new Set(), out = [];
  for (const t of pool) {
    if (!t || t.live || t.source === 'podcast' || hiddenTag(t)) continue;
    const k = (t.title + '|' + String(t.artist).split(',')[0]).toLowerCase().replace(/\s+/g, ' ');
    if (seen.has(t.id) || seen.has(k)) continue; seen.add(t.id); seen.add(k); out.push(t);
    if (out.length >= 50) break;
  }
  if (!out.length) throw new Error('empty');
  return out;
});
function renderSearchMix(e, tok) {
  const title = `${titleCase(e.q)} Mix`;
  e.src = 'smix:' + normQ(e.q); e.title = title;
  setTimeout(() => fill('#pg', tok, smixSongs(e.q), L => {
    if (!L.length) return emptyState({ icon: 'music', t: 'No songs found', d: 'Try a different search.' });
    e.tracks = L; const k = reg(L, { from: title }); setTimeout(saveBtnSync);
    if (!SMIX_ART.get(normQ(e.q))?.length) SMIX_ART.set(normQ(e.q), [...new Set(L.map(t => t.artLarge || t.art).filter(u => /^https?:/.test(u || '')))].slice(0, 4));
    return collHead(title, L, k, { sub: `${plural(L.length, 'song')} · made from your search` }) + rowsHTML(L, k, { dur: true });
  }));
  return header(title, { noLarge: true, right: pinBtn({ type: 'smix', q: e.q }) + saveBtn(e.src, title, e.tracks) }) + '<div id="pg"><div class="spin"></div></div>';
}
function renderMixPage(e, tok) {
  const m = Mixes.get(e.id);
  if (!m) return header('Mix', { noLarge: true }) + emptyState({ icon: 'playlist', t: 'This mix was removed', d: 'Make a new one from any artist or show page.' });
  const shows = m.kind === 'shows';
  const vis = Mixes.visible(m), hidden = m.items.length - vis.length;
  if (e.f !== 'all' && !vis.some(x => x.id === e.f)) e.f = 'all';
  e.s = e.s || (shows ? 'continue' : 'popular'); e.mood = shows ? '' : (e.mood || '');
  const chip = (a, v, label, on) => `<button class="chip ${on ? 'on' : ''}" data-a="${a}" data-x="${esc(v)}">${esc(label)}</button>`;
  let html = header(m.title, { noLarge: true, right: nbBtn('mixmenu', 'more', 'Mix options') });
  html += `<div class="ch">${collage(m.items.length ? m.items : [{}], 'ch-art')}<div class="ch-i"><h1>${esc(m.title)}</h1><p class="ch-sub">${esc((shows ? plural(m.items.length, 'show') : plural(m.items.length, 'artist')) + ' · updates by itself')}</p>
    <div class="ch-btns"><button class="pill" data-a="mxpin" aria-label="${m.pinned ? 'Unpin from Home' : 'Pin to Home'}">${m.pinned ? I.check + 'Pinned' : I.pin + 'Pin'}</button><button class="pill icon" data-a="mxadd" aria-label="${shows ? 'Add a show' : 'Add an artist'}">${I.plus}</button><button class="pill icon" data-a="dlall" aria-label="Download all">${I.download}</button><button class="pill icon" data-a="mxshare" aria-label="Share">${I.share}</button></div></div></div>`;
  if (hidden) html += `<p class="mx-hid">${plural(hidden, shows ? 'artist' : 'show')} hidden — turn on “Mix podcasts with songs” in Settings to include ${hidden > 1 ? 'them' : 'it'}.</p>`;
  if (!vis.length) return html + emptyState({ icon: shows ? 'mic' : 'user', t: shows ? 'No shows yet' : 'No artists yet', d: 'Tap + to add one.' });
  if (vis.length > 1) html += `<div class="chips pg mx-f">${chip('mxf', 'all', S.settings.mixPods && vis.some(x => Mixes.kindOf(x) !== m.kind) ? 'All' : shows ? 'All shows' : 'All artists', e.f === 'all')}${vis.map(x => chip('mxf', x.id, x.title, e.f === x.id)).join('')}</div>`;
  html += `<div class="chips pg mx-s">${MIX_SORTS[m.kind].map(([v, l]) => chip('mxs', v, l, e.s === v && !e.mood)).join('')}${shows ? '' : MIX_MOODS.map(md => chip('mxm', md, md, e.mood === md)).join('')}</div>`;
  html += `<div id="mxb"><div class="spin"></div></div>`;
  setTimeout(() => fill('#mxb', tok, Mixes.tracks(m, e.f, e.mood), list => {
    const L = e.mood ? list : Mixes.sort(m.kind, list, e.s); e.tracks = L;
    if (!L.length) return emptyState({ icon: shows ? 'mic' : 'music', t: shows ? (e.s === 'unplayed' ? 'You’ve heard every episode' : 'No episodes right now') : 'No songs found', d: shows ? 'Try another sort.' : 'Try another filter or mood.' });
    const k = reg(L, { from: m.title });
    return `<div class="ch-btns mx-play"><button class="pill" data-a="playAll" data-l="${k}">${I.play}${shows && e.s === 'continue' ? 'Continue' : 'Play'}</button>${shows ? '' : `<button class="pill" data-a="shufAll" data-l="${k}">${I.shuffle}Shuffle</button>`}</div>` +
      rowsHTML(L, k, { dur: true, show: shows && m.items.length > 1 });
  }));
  return html;
}
function renderMixList() {
  const a = Mixes.all('artists'), s = Mixes.all('shows');
  let html = header('Artist & show mixes', { right: nbBtn('newmix', 'plus', 'New mix') });
  if (!a.length && !s.length) return html + emptyState({ icon: 'playlist', t: 'No mixes yet', d: 'Open any artist or podcast show and tap the mix button to start one. Mixes update themselves with new songs and episodes.' });
  if (a.length) html += sec('Artist mixes', `<div class="hs">${a.map(mixCard).join('')}</div>`);
  if (s.length) html += sec('Show mixes', `<div class="hs">${s.map(mixCard).join('')}</div>`);
  return html;
}

/* ================= Karaoke — reduces the lead vocals of songs (never podcasts or radio) ================= */
/* ================= Calls & notification sounds (Android app; like Spotify) =================
   call / alarm → pause, resume after · notification → songs dip in volume for a moment, podcasts pause and resume ·
   another music app starts → stop. Settings → “Pause for calls & notifications” (on by default). */
const ANDROID_APP = !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'android');
const Focus = {
  held: false, pausedBy: '', ducked: false, reqAt: 0, strikes: [], disabled: false, wired: false,
  plug() {
    if (!ANDROID_APP) return null;
    const c = window.Capacitor; let p = c.Plugins && c.Plugins.AudioFocus;
    if (!p && c.registerPlugin) { try { p = c.registerPlugin('AudioFocus'); } catch (e) { p = null; } }
    return p && typeof p.request === 'function' ? p : null;
  },
  // Off in the Android app: the app's own player (Android WebView) already takes audio focus when a song starts —
  // it pauses for calls and resumes after, and lowers songs for notification sounds. Asking for focus again here
  // took it away from that player, so Android paused the song the moment it started playing.
  on() { return false; },
  wire() {
    const P = this.plug(); if (!P || this.wired) return; this.wired = true;
    try { const r = P.addListener('focus', e => this.event(e && e.type)); if (r && r.catch) r.catch(() => { this.wired = false; }); } catch (e) { this.wired = false; }
  },
  want(playing) {
    const P = this.plug(); if (!P) return;
    if (playing && this.on()) {
      this.wire();
      if (!this.held) { this.held = true; this.reqAt = Date.now(); Promise.resolve(P.request({ speech: !!(Player.cur && Player.cur.source === 'podcast') })).catch(() => { this.held = false; }); }
    } else if (this.held && !this.pausedBy && (!playing || !this.on())) {
      this.held = false; Promise.resolve(P.abandon()).catch(() => { });
    }
  },
  event(type) {
    if (!type || S.settings.focusSmart === false || this.disabled) return;
    const now = Date.now(), P = Player;
    // safety: if focus keeps bouncing right after we ask for it, stop handling it for this session
    if (type !== 'gain' && now - this.reqAt < 900) {
      this.strikes = this.strikes.filter(x => now - x < 15000); this.strikes.push(now);
      if (this.strikes.length >= 3) { this.disabled = true; this.pausedBy = ''; if (this.ducked) { this.ducked = false; P.duck(false); } this.held = false; try { this.plug().abandon(); } catch (e) { } warn('audio focus handling switched off for this session'); return; }
    }
    const pod = !!(P.cur && P.cur.source === 'podcast');
    if (type === 'duck') {
      if (pod) { if (P.wantPlay) { this.pausedBy = 'duck'; P.focusPause(); } }
      else if (!this.ducked) { this.ducked = true; P.duck(true); }
    } else if (type === 'transient') {
      if (P.wantPlay) { this.pausedBy = 'transient'; P.focusPause(); }
    } else if (type === 'loss') {
      this.held = false; this.pausedBy = ''; if (this.ducked) { this.ducked = false; P.duck(false); }
      if (P.wantPlay) P.userPause(); UI.state();
    } else if (type === 'gain') {
      if (this.ducked) { this.ducked = false; P.duck(false); }
      const was = this.pausedBy; this.pausedBy = '';
      if (was && P.cur && !P.userPaused && S.settings.autoResume !== false) P.play();
    }
  },
};
const karaokeOn = t => !!S.settings.karaoke && !!t && !t.live && !['podcast', 'radio'].includes(t.source);
function karaokeToggle() {
  const t = Player.cur;
  if (t && ['podcast', 'radio'].includes(t.source) && !S.settings.karaoke) return toast('Karaoke is for songs only');
  S.settings.karaoke = !S.settings.karaoke; save(); buzz();
  if (S.settings.karaoke && IS_IOS && !S.karaIosTip) { S.karaIosTip = 1; save(); toast('Karaoke on — on iPhone and iPad keep the screen on while singing'); }
  else toast(S.settings.karaoke ? '🎤 Karaoke on — vocals turned down' : 'Karaoke off');
  if (t && t.source !== 'podcast' && t.source !== 'radio' && !t.live) Player.reroute();
  Player.applyEq && Player.fx && Player.applyEq();
  UI.state(); UI.karaoke();
}
/* ================= Songs tab — music only, like the Podcasts tab ================= */
// Songs / Podcasts search: the query and its results are kept on the page, so Back brings them straight back
function keepSearch(inp, box, run, rest) {
  const e = cv(); if (!e) return () => { };
  const keysOk = h => [...h.matchAll(/data-l="(l\d+)"/g)].every(m => REG.has(m[1])) && [...h.matchAll(/data-c="(c\d+)"/g)].every(m => REGC.has(m[1]));
  if (e.sq) {
    inp.value = e.sq;
    if (e.sres && e.sresQ === e.sq.trim() && keysOk(e.sres)) {
      rest(); box.innerHTML = e.sres; revealImgs && revealImgs();
      const v = $('#view'), y = e.sy || 0; if (v && y) requestAnimationFrame(() => { v.scrollTop = y; });
    } else run();
  }
  const v = $('#view'), onScroll = () => { if (cv() === e && inp.value.trim()) e.sy = v.scrollTop; };
  if (v) { v.addEventListener('scroll', onScroll, { passive: true }); const off = () => v.removeEventListener('scroll', onScroll); setTimeout(() => { const chk = setInterval(() => { if (!document.body.contains(inp)) { off(); clearInterval(chk); } }, 2000); }); }
  inp.addEventListener('input', () => { e.sq = inp.value; if (!inp.value.trim()) { e.sres = ''; e.sy = 0; } });
  return (q, html) => { e.sq = inp.value; e.sresQ = q; e.sres = html; };
}
function songSearchWire(tok) {
  const inp = $('#sgq'), box = $('#sgres'); if (!inp || !box) return;
  let tmr = 0, seq = 0;
  const rest = () => { const on = inp.value.trim().length >= 2; document.querySelectorAll('#view .sec').forEach(s => { if (!s.closest('#sgres')) s.style.display = on ? 'none' : ''; }); };
  const run = async () => {
    const q = inp.value.trim(), my = ++seq; rest();
    if (q.length < 2) { box.innerHTML = ''; return; }
    // predictions first (instant), then songs, artists and playlists
    Saavn.suggest(q, ['free', 'backup']).then(sg => {
      if (my !== seq || !$('#sgres')) return; const p = $('#sgpred'); if (!p) return;
      const seen = new Set(), words = (sg || []).map(x => x.title || x.q || x).filter(x => typeof x === 'string' && x.trim() && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, 6);
      p.innerHTML = words.map(w => `<button class="chip" data-a="sgpick" data-q="${esc(w)}">${I.search}${esc(w)}</button>`).join('');
    }).catch(() => { });
    box.innerHTML = '<div class="chips pg" id="sgpred"></div><div class="spin"></div>';
    const [songs, arts, pls] = await Promise.all([YT.songs(q).catch(() => []), YT.artists(q).catch(() => []), YT.playlists(q).catch(() => [])]);
    if (my !== seq || tok !== renderTok || !$('#sgres')) return;
    const S1 = notBlocked(songs.filter(t => t.source !== 'podcast')).slice(0, 20);
    // like the Search tab: your own matches first, a mix made from the search, and playlists up top for playlist-style searches
    let h = libSearchHTML(q, { pods: false, wrap: true });
    const P = pls.filter(x => !isTrack(x)).slice(0, 12), plSec = sec('Playlists & albums', `<div class="hs">${smixCard(q)}${P.map(collCard).join('')}</div>`);
    const plFirst = playlistIntent(q);
    if (plFirst) h += plSec;
    if (S1.length) h += sec('Songs', rowsHTML(S1, reg(S1, { from: `“${q}”` }), { dur: true }));
    const A = arts.filter(x => x.kind === 'artist').slice(0, 12); if (A.length) h += sec('Artists', `<div class="hs">${A.map(collCard).join('')}</div>`);
    if (!plFirst) h += plSec;
    const pred = $('#sgpred') ? $('#sgpred').outerHTML : '<div class="chips pg" id="sgpred"></div>';
    box.innerHTML = pred + (h || emptyState({ icon: 'music', t: 'Nothing found', d: 'Try another song or artist name.' }));
    revealImgs && revealImgs(); remember(q, box.innerHTML);
  };
  const remember = keepSearch(inp, box, run, rest);
  inp.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(run, 280); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(tmr); run(); } });
}
function renderSongs(e, tok) {
  let html = header('Songs', { right: nbBtn('go', 'gear', 'Settings', 'data-v="settings"') }) + '<p class="greet">Your music — ad-free, and it keeps playing with the screen off.</p>';
  html += `<label class="psearch">${I.search}<input id="sgq" type="search" enterkeyhint="search" autocomplete="off" placeholder="Search songs, artists and playlists"></label><div id="sgres"></div>`;
  setTimeout(() => songSearchWire(tok));
  const songs = x => x && x.source !== 'podcast' && !x.live;
  const cur = Player.cur;
  if (cur && songs(cur)) {
    const L = Player.queue.slice(Player.i, Player.i + 5).filter(songs);
    if (L.length) html += sec('Continue listening', rowsHTML(L, reg(L, { from: Player.from || 'Continue listening' })), { sub: Player.from ? `From ${Player.from}` : '', moreHTML: !Player.loaded || Player.el.paused ? `<button class="see cont-go" data-a="contsongs">${I.play}<span>Resume</span></button>` : '' });
  }
  const recent = dedupeSongs(hist().filter(songs)).slice(0, 16);
  if (recent.length) html += sec('Recently played', cardsHTML(recent, reg(recent, { from: 'Recently played', hist: true })), { moreK: 'history' });
  const fav = S.liked.filter(songs).slice(0, 16);
  if (fav.length) html += sec('Favorite songs', cardsHTML(fav, reg(fav, { from: 'Favorite Songs' })), { moreK: 'liked' });
  const dl = S.downloads.filter(songs);
  if (dl.length) html += sec('Downloaded songs', rowsHTML(dl.slice(0, 5), reg(dl, { from: 'Downloaded songs' }), { dur: true }), { moreK: 'downloads' });
  html += sec('Your artist mixes', `<div class="hs">${Mixes.all('artists').map(mixCard).join('')}<div class="card" data-a="newartistmix"><div class="cw"><div class="art ptile">${I.plus}</div></div><div class="ct">New artist mix</div><div class="cs">Updates by itself</div></div></div>`);
  if (S.playlists.length) html += sec('Your playlists', `<div class="hs">${S.playlists.map(myPlCard).join('')}</div>`, { moreK: 'playlists' });
  if (S.artists.length) html += sec('Artists you follow', `<div class="hs">${S.artists.slice(0, 16).map(collCard).join('')}</div>`, { moreK: 'artists' });
  html += slot('sg-qp', 'Quick picks', 'rows', 'Songs picked for you');
  const L0 = myLangs()[0];
  if (L0) html += slot('sg-lt', `Top ${L0} songs`, 'rows', '', { moreHTML: `<button class="see" data-a="lang" data-l="${esc(L0)}">See All</button>` });
  setTimeout(fillChartArt, 60);
  html += sec('Charts', `<div class="tiles">${[[`Top songs in ${countryName(detectCC())}`, detectCC(), 350], ['Global top songs', 'global', 210], ['Viral right now', 'viral', 30]].map(([t2, r, hh]) => tile(t2, `data-a="chart" data-r="${r}" data-title="${esc(t2)}"`, hh)).join('')}</div>`);
  setTimeout(() => {
    fillShelf('sg-qp', tok, quickPicks, items => shelfBody(notBlocked(items), 'Quick picks'));
    if (L0) fillShelf('sg-lt', tok, () => YT.langTop(L0), items => shelfBody(items, `Top ${L0} songs`));
  });
  return html;
}
// Podcasts tab search: results appear while you type; clearing the box shows the tab again
function podSearchWire(tok) {
  const inp = $('#pq'), box = $('#pres'); if (!inp || !box) return;
  let tmr = 0, seq = 0;
  const rest = () => { [...document.querySelectorAll('#view .sec')].forEach(s => { s.style.display = inp.value.trim().length >= 2 ? 'none' : ''; }); };
  const run = async () => {
    const q = inp.value.trim(), my = ++seq; rest();
    if (q.length < 2) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="spin"></div>';
    const [shows, eps, arts] = await Promise.all([Pod.search(q).catch(() => []), Pod.searchEpisodes(q).catch(() => []), S.settings.mixPods ? YT.artists(q).catch(() => []) : []]);
    if (my !== seq || tok !== renderTok || !$('#pres')) return;
    let h = '';
    if (shows.length) h += sec('Shows', `<div class="hs">${shows.slice(0, 16).map(collCard).join('')}</div>`);
    if (eps.length) { const L = eps.slice(0, 20); h += sec('Episodes', rowsHTML(L, reg(L, { from: `“${q}”` }), { show: true })); }
    if (arts.length) h += sec('Artists', `<div class="hs">${arts.filter(x => x.kind === 'artist').slice(0, 12).map(collCard).join('')}</div>`);
    box.innerHTML = h || emptyState({ icon: 'mic', t: 'Nothing found', d: 'Try another show or episode name.' });
    box.querySelectorAll('.sec').forEach(s => { s.style.display = ''; }); revealImgs && revealImgs(); remember(q, box.innerHTML);
  };
  const remember = keepSearch(inp, box, run, rest);
  inp.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(run, 300); });
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { clearTimeout(tmr); run(); } });
}
function renderPodcasts(e, tok) {
  let html = header('Podcasts', { right: nbBtn('go', 'gear', 'Settings', 'data-v="settings"') }) + '<p class="greet">Shows and episodes from around the world, free.</p>';
  html += `<label class="psearch">${I.search}<input id="pq" type="search" enterkeyhint="search" autocomplete="off" placeholder="${S.settings.mixPods ? 'Search shows, episodes and artists' : 'Search shows and episodes'}"></label><div id="pres"></div>`;
  setTimeout(() => podSearchWire(tok));
  const cont = contList();
  if (cont.length) html += sec('Continue listening', rowsHTML(cont, reg(cont, { from: 'Continue listening' }), { show: true }));
  if (S.settings.podMine !== false) {   // your podcasts first: what you listened to, what's downloaded, your show mixes
    const recent = uniqId(S.history.filter(t => t.source === 'podcast').concat(Object.values(S.pod.prog || {}).sort((a, b) => (b.at || 0) - (a.at || 0)).map(p => p.t).filter(Boolean))).slice(0, 12);
    if (recent.length) html += sec('Recently listened', cardsHTML(recent, reg(recent, { from: 'Recently listened' })));
    const dl = offlinePods();
    if (dl.length) html += sec('Downloaded & offline', rowsHTML(dl.slice(0, 5), reg(dl, { from: 'Downloaded episodes' }), { show: true }), dl.length > 5 ? { moreHTML: '<button class="see" data-a="offpods">Play all</button>' } : {});
    const mx = Mixes.all('shows');
    html += sec('Your show mixes', `<div class="hs">${mx.map(mixCard).join('')}<div class="card" data-a="newshowmix"><div class="cw"><div class="art ptile">${I.plus}</div></div><div class="ct">New show mix</div><div class="cs">Shows that update themselves</div></div></div>`);
  }
  if (S.pod.follows.length) {
    html += sec('Your shows', `<div class="hs">${S.pod.follows.map(collCard).join('')}</div>`, { moreHTML: '<button class="see" data-a="go" data-v="coll" data-k="podshows">See All</button>' });
    html += slot('p-new', 'New episodes', 'rows', 'From shows you follow');
  }
  html += slot('p-top', `Top shows in ${countryName(detectCC())}`, 'cards');
  html += sec('Browse categories', `<div class="tiles">${podCats().map(([c, h]) => tile(c, `data-a="podcat" data-q="${esc(c)}"`, h)).join('')}</div>`);
  html += '<div id="pgn"></div>';
  setTimeout(() => {
    const ps = [fillShelf('p-top', tok, () => Pod.top(), l => `<div class="hs">${l.slice(0, 30).map(collCard).join('')}</div>`)];
    if (S.pod.follows.length) ps.push(fillShelf('p-new', tok, newEpisodes, l => rowsHTML(l, reg(l, { from: 'New episodes' }), { show: true })));
    settle(ps, tok, '#pgn');
  });
  return html;
}
function renderPod(e, tok) {
  const c = e.c || {};
  setTimeout(() => fill('#cb', tok, Pod.episodes(c.id), r => {
    const show = { ...c }; for (const [k, v] of Object.entries(r.show)) if (v) show[k] = v;
    e.c = show; e.tracks = r.eps; const k = reg(r.eps, { from: show.title });
    const fol = S.pod.follows.some(x => x.id === show.id);
    return `<div class="ch"><img class="ch-art" src="${esc(show.art || ph({ title: show.title }))}" alt=""><div class="ch-i"><h1>${esc(show.title)}</h1><p class="ch-sub">${esc([show.sub, show.genre].filter(Boolean).join(' · '))}</p>
      <div class="ch-btns">${r.eps.length ? `<button class="pill" data-a="playAll" data-l="${k}">${I.play}Latest episode</button>` : ''}<button class="pill" data-a="podfollow" id="podfol">${fol ? I.check + 'Following' : I.plus + 'Follow'}</button></div></div></div>` +
      (r.eps.length ? `<div class="sub-h">${plural(r.eps.length, 'episode')}</div>` + rowsHTML(r.eps, k) : emptyState({ icon: 'mic', t: 'No episodes available', d: 'This show has no playable episodes right now.' }));
  }));
  return header(c.title || 'Podcast', { noLarge: true, right: pinBtn({ type: 'pod', id: c.id }) + nbBtn('addmix', 'playlist', 'Add to a show mix') }) + `<div id="cb">${collHead(c.title || '', [], '', { art: c.art, icon: c.art ? null : 'mic', sub: 'Loading…' })}<div class="spin"></div></div>`;
}
function renderReplay() {
  const top = Stats.top(30), arts = Stats.artists(10);
  const days = [...Array(7)].map((_, i) => { const d = new Date(Date.now() - (6 - i) * 864e5); return { l: d.toLocaleDateString(undefined, { weekday: 'narrow' }), m: Math.round((S.stats.days[dayKey(d)] || 0) / 60) }; });
  const mx = Math.max(1, ...days.map(d => d.m));
  const tracks = top.map(x => x.t); const k = reg(tracks, { from: 'Your top songs' });
  let html = header('Your Replay', { noLarge: true });
  html += `<div class="rp-hero"><h1>Your Replay</h1><p>Your listening, kept privately on this device.</p>
    <div class="rp-stats"><div><b>${Stats.minutes(7)}</b><span>minutes this week</span></div><div><b>${Stats.minutes(1)}</b><span>minutes today</span></div><div><b>${Stats.streak()}</b><span>day streak</span></div></div>
    <div class="rp-week" aria-label="Minutes per day this week">${days.map(d => `<div class="rp-day"><i style="height:${Math.max(4, Math.round(d.m / mx * 100))}%" title="${d.m} min"></i><span>${esc(d.l)}</span></div>`).join('')}</div>
    ${tracks.length ? `<div class="ch-btns"><button class="pill w-pill" data-a="wrapped">${I.sparkle}Your Wrapped</button><button class="pill" data-a="playAll" data-l="${k}">${I.play}Play top songs</button><button class="pill" data-a="shufAll" data-l="${k}">${I.shuffle}Shuffle</button></div>` : ''}</div>`;
  if (arts.length) html += sec('Top artists', `<div class="rows">${arts.map((a, i) => `<div class="row" data-a="mix" data-c="${regc({ kind: 'seed', t: a.seed, title: a.name })}" data-title="${esc(a.name)} Mix"><span class="num">${i + 1}</span><img class="thumb round" src="${esc(artOf(a.seed))}" alt=""><div class="rb"><div class="rtx"><div class="rt"><span class="tx">${esc(a.name)}</span></div><div class="rs">${plural(a.n, 'play')} · ${Math.round(a.s / 60)} min</div></div><span class="chev">${I.chevR}</span></div></div>`).join('')}</div>`);
  html += tracks.length ? sec('Top songs', `<div class="rows">${top.map((x, i) => rowHTML(x.t, k, i, { num: true, sub: plural(x.n, 'play') })).join('')}</div>`)
    : emptyState({ icon: 'bars', t: 'Nothing here yet', d: 'Listen to a few songs and your top songs, artists and minutes will show up here.' });
  return html;
}
async function mixTracks(seed) {
  const yid = ytIdOf(seed); let out = [];
  if (seed.source === 'saavn') { try { out = await YT.related(seed); } catch (e) { } }
  else if (yid) { try { out = await YT.related({ sid: yid }); } catch (e) { } }
  if (!out.length) { try { out = await YT.songs(`${seed.artist} songs`); } catch (e) { } }
  const first = String(seed.artist || '').split(',')[0];
  const mine = Stats.top(200).map(x => x.t).filter(t => first && (t.artist || '').includes(first)).slice(0, 6);
  const seen = new Set();
  return notBlocked([seed, ...shuf(mine), ...out]).filter(t => !seen.has(t.id) && seen.add(t.id)).slice(0, 40);
}
function renderMix(e, tok) {
  const seed = e.seed || {}; const title = e.title || 'Mix';
  e.src = 'mix:' + (seed.id || title);
  setTimeout(() => fill('#cb', tok, mixTracks(seed), tr => {
    e.tracks = tr; const k = reg(tr, { from: title }); setTimeout(saveBtnSync);
    return collHead(title, tr, k, { art: artOf(seed, true), sub: `Built around ${seed.artist || 'your music'}` }) + (tr.length ? rowsHTML(tr, k, { dur: true }) : emptyState({ icon: 'music', t: 'Couldn’t build this mix right now' }));
  }));
  return header(title, { noLarge: true, right: saveBtn(e.src, title, e.tracks) }) + `<div id="cb">${collHead(title, [], '', { art: artOf(seed, true), sub: 'Mixing…' })}<div class="spin"></div></div>`;
}
function madeForYou() {
  const arts = Stats.artists(8).filter(a => a.seed.source === 'saavn' || ytIdOf(a.seed)).slice(0, 4);
  if (!arts.length) return '';
  const used = new Set();
  const mosaic = a => {
    const pics = []; for (const p of Object.values(S.stats.plays)) { const t = p.t; if (!t || !String(t.artist || '').includes(a.name)) continue; const u = artOf(t); if (u && !used.has(u) && !pics.includes(u) && !/^data:/.test(u)) pics.push(u); if (pics.length >= 4) break; }
    pics.forEach(u => used.add(u));
    if (pics.length >= 4) return `<div class="mosaic4">${pics.map(u => `<img src="${esc(u)}" alt="">`).join('')}</div>`;
    if (pics.length) return `<img src="${esc(pics[0])}" alt="">`;
    return `<span class="mixini">${esc(a.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase())}</span>`;
  };
  return sec((S.settings.name || '').trim() ? `Made for ${esc(S.settings.name.trim())}` : 'Made for you', `<div class="hs">${arts.map((a, i) => `<div class="card" data-a="mix" data-c="${regc({ kind: 'seed', t: a.seed, title: a.name })}" data-title="Daily Mix ${i + 1}"><div class="cw"><div class="art mixart" style="--h:${(hue(a.name) + i * 60) % 360}">${mosaic(a)}<b>Daily Mix ${i + 1}</b></div></div><div class="ct">Daily Mix ${i + 1}</div><div class="cs">${esc(a.name)} and more</div></div>`).join('')}
    <div class="card" data-a="go" data-v="coll" data-k="replay"><div class="cw"><div class="art mixart rp" style="--h:330">${I.bars}<b>Replay</b></div></div><div class="ct">Your Replay</div><div class="cs">Top songs &amp; minutes</div></div></div>`);
}
const KINDS = {
  liked: { title: 'Favorite Songs', icon: 'heartFill', get: () => S.liked.filter(t => !t.live), empty: { icon: 'heart', t: 'No favorites yet', d: 'Tap the heart on any song to keep it here.' } },
  stations: { title: 'Saved Stations', icon: 'radio', get: () => S.liked.filter(t => t.live), empty: { icon: 'radio', t: 'No saved stations', d: 'Save live stations from their ••• menu to find them fast.' } },
  saved: { title: 'Ready Offline', icon: 'download', get: () => (S.cached || []), empty: { icon: 'download', t: 'Nothing saved yet', d: 'The songs you play are kept here so they play without internet.' } },
  offline: { title: 'Offline Mix', icon: 'shuffle', get: () => offlineList(), empty: { icon: 'download', t: 'Nothing saved yet', d: 'Downloads and the songs you play are kept here so they play without internet.' } },
  downloads: { title: 'Downloaded', icon: 'download', get: () => S.downloads, empty: { icon: 'download', t: 'No downloads', d: 'Download songs from their ••• menu to play them offline, even in airplane mode.' } },
  locals: { title: 'On This Device', icon: 'folder', get: () => S.locals, empty: { icon: 'folder', t: 'No device music', d: 'Add MP3, M4A, FLAC, WAV or OGG files from this phone or computer.', btn: ['import', 'Add Music Files'] } },
  history: { title: 'Recently Played', icon: 'clock', get: () => hist(), empty: { icon: 'clock', t: 'Nothing played yet', d: 'Songs and stations you play show up here.' } },
  trending: { title: 'Trending on Audius', load: e => Audius.trending(e.g || '') },
  under: { title: 'Fresh Underground', load: () => Audius.underground() },
  artist: { title: 'Artist', load: e => Audius.userTracks(e.id) },
  rtag: { title: 'Stations', icon: 'radio', load: e => Radio.tag(e.g) },
};
const viaLabel = v => !v ? 'Nothing played yet' : v === 'saavn' ? 'JioSaavn (clean audio)' : v === 'preloaded' ? 'Preloaded' : v === 'embed' ? 'YouTube player' : v === 'direct' ? 'Direct audio' : v === 'saved' ? 'Downloaded file' : v === 'preview' ? 'Preview' : v === 'radio' ? 'Live radio' : v === 'audius' ? 'Audius' : 'Audio mirror';
const greeting = () => { const h = new Date().getHours(); if (h === 0 && Eggs.night()) return 'Midnight listener 🌙'; return h < 5 ? 'Late night listening' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
async function quickPicks() {
  const seed = S.history.find(t => !t.yv && (t.source === 'saavn' || t.source === 'yt' || t.ytId));
  if (seed) { try { const r = await YT.related(seed.source === 'saavn' ? seed : { sid: ytIdOf(seed) }); if (r.length) return r; } catch (e) { } }
  return YT.langTop(myLangs()[0]);
}
function renderHome(e, tok) {
  const stk = streak();
  const nm = (S.settings.name || '').trim();
  let html = header('Home', { right: nbBtn('go', 'gear', 'Settings', 'data-v="settings"'), left: `<span class="home-logo" data-a="logotap">${logoSvg()}</span>` }) + `<p class="greet">${greeting()}${nm ? ', ' + esc(nm) : ''}${stk >= 2 ? ` <span class="streak" data-a="streaktap" role="button" tabindex="0" aria-label="${stk}-day listening streak — double-tap me" title="${stk}-day listening streak"><i class="fire" aria-hidden="true">🔥</i><b>${stk}</b></span>` : ''}</p>`;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!standalone && !S.noInstall && Object.keys(S.stats.plays || {}).length >= 3 && (deferredInstall || IS_IOS)) html += `<div class="nudge"><div class="nudge-ic">${I.music}</div><div class="nudge-t"><b>Get the Tune Tune app</b><span>${IS_IOS ? 'Tap Share, then “Add to Home Screen”' : 'Opens instantly and plays from your lock screen'}</span></div>${IS_IOS ? '' : '<button class="fb pri" data-a="install">Install</button>'}<button class="nudge-x" data-a="noinstall" aria-label="Dismiss">${I.x}</button></div>`;
  if (!navigator.onLine) {
    html += `<div class="note">${I.wifiOff}<span>You’re offline. Downloads and music on this device still play.</span></div>`;
    const sOn = S.settings.offSongs !== false, pOn = S.settings.offPods !== false, mix = !!S.settings.mixPods;
    const off = mix ? offlineList() : (sOn ? offlineList() : []), offP = mix || !pOn ? [] : offlinePods();
    if (off.length) html += `<div class="off-card"><div><b>${mix ? 'Offline Mix' : 'Offline songs'}</b><span>${plural(off.length, mix ? 'item' : 'song')} — downloads, recently played and your own files</span></div><button class="fb pri" data-a="offmix">${I.shuffle}Play</button></div>`;
    if (offP.length) html += `<div class="off-card"><div><b>Offline podcasts</b><span>${plural(offP.length, 'episode')} ready — continues where you left off</span></div><button class="fb pri" data-a="offpods">${I.play}Play</button></div>`;
    if (!off.length && !offP.length) return html + emptyState({ icon: 'download', t: 'Nothing saved offline', d: 'Next time you’re online, download songs or episodes to keep them here.' });
    return html + (off.length ? sec(mix ? 'Available offline' : 'Songs ready offline', rowsHTML(off, reg(off, { from: 'Offline' }), { dur: true })) : '') + (offP.length ? sec('Podcasts ready offline', rowsHTML(offP, reg(offP, { from: 'Offline podcasts' }), { show: true })) : '');
  }
  const songsOn = S.settings.homeSongs !== false, podsOn = S.settings.homePods !== false, mix = !!S.settings.mixPods;
  if (songsOn) setTimeout(warmLangs, 2500);
  const sv = (S.cached || []).filter(t => S.settings.mixPods || t.source !== 'podcast');
  // pinned artist & show mixes come first
  const pins = S.settings.homePins !== false ? Mixes.all().filter(m => m.pinned && (m.kind === 'shows' ? podsOn : songsOn)) : [];
  const pinned = S.settings.homePins !== false ? (S.pins || []).filter(it => it.type === 'pod' ? podsOn : songsOn).map(pinCard).filter(Boolean) : [];
  if (pins.length || pinned.length) html += sec('Pinned', `<div class="hs">${pinned.join('')}${pins.map(mixCard).join('')}</div>`, pins.length ? { moreHTML: '<button class="see" data-a="go" data-v="coll" data-k="mixes">See All</button>' } : {});
  if (songsOn && S.settings.savedCard !== false && sv.length >= 3) html += `<div class="saved-card"><div class="sc-arts">${sv.slice(0, 3).map(t => `<img src="${esc(artOf(t))}" alt="">`).join('')}</div><div class="sc-t" data-a="go" data-v="coll" data-k="saved" role="button" tabindex="0"><b>Ready offline ›</b><span>Your last ${plural(sv.length, 'song')} — plays without internet</span></div><button class="np-ib" data-a="savedplay" aria-label="Play in order">${I.play}</button><button class="np-ib" data-a="savedshuf" aria-label="Shuffle">${I.shuffle}</button></div>`;
  const sug = songsOn && langSuggest(); if (sug) html += `<div class="lang-sug"><span>You’ve been listening to a lot of <b>${esc(sug)}</b> music</span><button class="fb pri" data-a="addlang" data-l="${esc(sug)}">Add ${esc(sug)}</button><button class="nudge-x" data-a="nolang" data-l="${esc(sug)}" aria-label="Dismiss">${I.x}</button></div>`;
  const langs = myLangs();
  if (songsOn) html += `<div class="chips pg">${langs.map(L => `<button class="chip" data-a="lang" data-l="${esc(L)}">${esc(L)}</button>`).join('')}<button class="chip ghost" data-a="langs">${I.plus}Languages</button></div>`;
  if (false) html += `<div class="appcard"><img src="icons/icon-192.png" alt=""><div class="ac-tx"><b>Get Tune Tune for Android</b><span>Ad-free audio that keeps playing with the screen off.</span></div><button class="btn sm" data-a="getapp">Get</button><button class="ac-x" data-a="hideapp" aria-label="Dismiss">${I.x}</button></div>`;
  // recently played: songs and podcasts stay apart unless “Mix podcasts with songs” is on
  const histS = mix ? hist().filter(t => (t.source === 'podcast' ? podsOn : songsOn)) : (songsOn ? hist().filter(t => t.source !== 'podcast') : []);
  const histP = mix ? [] : uniqId(hist().filter(t => t.source === 'podcast'));
  if (histS.length) { const r = dedupeSongs(histS).slice(0, 16); html += sec('Recently played', cardsHTML(r, reg(r, { from: 'Recently played', hist: true })), { moreK: 'history' }); }
  if (songsOn && window.TTX) html += TTX.homeHTML();
  const hs = S.settings.homeSections;
  if (songsOn && S.settings.homeCont !== false) {
    const q = Player.queue, cur = Player.cur;
    if (cur && cur.source !== 'podcast' && !cur.live && (!Player.loaded || Player.el.paused)) {
      const L = q.slice(Player.i, Player.i + 5).filter(t => t.source !== 'podcast');
      if (L.length) html += sec('Continue listening', rowsHTML(L, reg(L, { from: Player.from || 'Continue listening' })), { sub: Player.from ? `From ${Player.from}` : '', moreHTML: `<button class="see cont-go" data-a="contsongs">${I.play}<span>Resume</span></button>` });
    }
  }
  if (songsOn && hs.mixes) html += madeForYou();
  if (podsOn) {
    const cont = contList().slice(0, 4); if (cont.length) html += sec('Continue listening', rowsHTML(cont, reg(cont, { from: 'Continue listening' }), { show: true }), { moreTab: 'podcasts' });
    if (histP.length) { const r = histP.slice(0, 12); html += sec('Recently played podcasts', cardsHTML(r, reg(r, { from: 'Recently played podcasts' })), { moreTab: 'podcasts' }); }
    const dlP = mix ? [] : S.downloads.filter(t => t.source === 'podcast');
    if (dlP.length) html += sec('Downloaded episodes', rowsHTML(dlP.slice(0, 4), reg(dlP, { from: 'Downloaded episodes' }), { show: true }), { moreTab: 'podcasts' });
  }
  if (songsOn) html += slot('h-qp', 'Quick picks', 'rows', 'Songs picked for you');
  if (songsOn && S.settings.cleanFirst === false) html += '<div id="h-ytm"></div>';   // YouTube-only shelves: off by default (they can show ads and stop when locked)
  if (songsOn && hs.following && S.artists.length) html += slot('h-fa', 'From artists you follow', 'rows', S.artists.slice(0, 3).map(a => a.title).join(', '), { moreHTML: '<button class="see" data-a="go" data-v="coll" data-k="artists">See All</button>' });
  if (songsOn && hs.langs) langs.slice(0, 3).forEach((L, i) => {
    html += slot(`h-l${i}s`, `Top ${L} songs`, 'rows', '', { moreHTML: `<button class="see" data-a="lang" data-l="${esc(L)}">See All</button>` });
    html += slot(`h-l${i}p`, `${L} playlists`, 'cards');
  });
  if (songsOn && hs.chart) html += slot('h-ch', 'Top hits worldwide', 'rows', 'The global chart, updated daily', { moreHTML: '<button class="see" data-a="chart" data-r="global" data-title="Global top songs">See All</button>' });
  if (hs.radio) html += slot('h-rd', 'Live radio', 'round', `Popular in ${countryName(detectCC())}`, { moreHTML: '<button class="see" data-a="go" data-v="radio">See All</button>' });
  if (podsOn && hs.podcasts) html += slot('h-pd', 'Popular podcasts', 'cards', '', { moreTab: 'podcasts' });
  if (songsOn && hs.free) html += slot('h-au', 'Free & independent', 'cards', 'Fresh music from Audius artists', { moreK: 'trending' });
  if (songsOn && hs.moods) html += sec('Moods & moments', moodTiles(8));
  html += `<div id="h-n"></div><p class="foot">${TITLE} is free. No account, no ads.</p>`;
  setTimeout(() => {
    const ps = [];
    if (songsOn) ps.push(fillShelf('h-qp', tok, quickPicks, items => shelfBody(notBlocked(items), 'Quick picks')));
    if (songsOn && hs.following && S.artists.length) ps.push(fillShelf('h-fa', tok, async () => {
      const lists = await Promise.allSettled(S.artists.slice(0, 5).map(a => YT.songs(`${a.title} new song ${YEAR}`)));
      const out = []; lists.forEach(r => { if (r.status === 'fulfilled') out.push(...r.value.slice(0, 4)); });
      const seen = new Set(); return notBlocked(out).filter(t => !seen.has(t.id) && seen.add(t.id));
    }, items => shelfBody(items, 'From artists you follow')));
    if (songsOn && hs.langs) langs.slice(0, 3).forEach((L, i) => {
      ps.push(fillShelf(`h-l${i}s`, tok, () => YT.langTop(L), items => shelfBody(items, `Top ${L} songs`)));
      ps.push(fillShelf(`h-l${i}p`, tok, () => YT.playlists(`${L} hits ${YEAR}`), items => shelfBody(items, `${L} playlists`)));
    });
    if (songsOn && hs.chart) ps.push(fillShelf('h-ch', tok, () => Deezer.chart(), l => { const k = reg(l, { from: 'Top hits worldwide' }); return `<div class="cg">${l.slice(0, 24).map((t, i) => rowHTML(t, k, i, { num: true })).join('')}</div>`; }));
    if (hs.radio) ps.push(fillShelf('h-rd', tok, () => Radio.country(detectCC()).then(l => (l.length ? l : Radio.top())), l => { const s = l.slice(0, 16); return cardsHTML(s, reg(s, { from: 'Live radio' })); }));
    if (podsOn && hs.podcasts) ps.push(fillShelf('h-pd', tok, () => Pod.top(), l => `<div class="hs">${l.slice(0, 16).map(collCard).join('')}</div>`));
    if (songsOn && hs.free) ps.push(fillShelf('h-au', tok, () => Audius.trending(), l => cardsHTML(l.slice(0, 20), reg(l, { from: 'Free & independent' }))));
    settle(ps, tok, '#h-n');
    if ($('#h-ytm')) IT.probe().then(ok => (ok ? IT.home() : null)).then(sh => {
      if (!sh || tok !== renderTok) return; const box = $('#h-ytm');
      if (box) box.innerHTML = sh.filter(x => x.items.length).slice(0, 8).map(s => sec(s.title || 'For you', shelfBody(s.items, s.title || 'For you'))).join('');
    }).catch(() => { });
  });
  return html;
}
function renderExplore(e, tok) { return header('Explore') + exploreBody(tok); }
// Charts, languages, moods, genres, podcasts and radio — shown under the search bar before you type
function exploreBody(tok) {
  const cc = detectCC();
  let html = '';
  const exS = S.settings.exploreSongs !== false, exP = S.settings.explorePods !== false, exR = S.settings.exploreRadio !== false;
  if (exS) html += sec('Charts', `<div class="tiles">${[[`Top songs in ${countryName(cc)}`, cc, 350], ['Global top songs', 'global', 210], ['Viral right now', 'viral', 30]]
    .map(([t, r, h]) => tile(t, `data-a="chart" data-r="${r}" data-title="${esc(t)}"`, h)).join('')}</div>`);
  if (exS) setTimeout(fillChartArt, 60);
  if (exS) {
    html += sec('Languages', langTiles(), { sub: `Music in ${LANGS.length} languages` });
    html += sec('Moods & moments', moodTiles());
    html += sec('Genres', ytGenreTiles());
    if (S.settings.cleanFirst === false) html += '<div id="ex-ytm"></div>';
  }
  if (exP) {
    html += slot('ex-pd', `Trending podcasts in ${countryName(cc)}`, 'cards', '', { moreTab: 'podcasts' });
    html += sec('Podcast categories', `<div class="tiles">${podCats().slice(0, 8).map(([c, h]) => tile(c, `data-a="podcat" data-q="${esc(c)}"`, h)).join('')}</div>`);
  }
  if (exR) html += sec('Live radio', `<div class="tiles">${rtags().slice(0, 7).map(([g, l], i) => tile(l, `data-a="rtag" data-g="${g}" data-title="${esc(l)}"`, (i * 37 + 200) % 360)).join('')}${tile('All stations', 'data-a="go" data-v="radio"', 0)}</div>`, { sub: 'Thousands of stations, live' });
  if (exS) html += sec('Free & independent', genreTiles(), { sub: 'Full songs shared by Audius artists' });
  if (exP) setTimeout(() => fillShelf('ex-pd', tok, () => Pod.top(), l => `<div class="hs">${l.slice(0, 16).map(collCard).join('')}</div>`));
  if ($('#ex-ytm') || html.includes('id="ex-ytm"')) setTimeout(() => IT.probe().then(ok => (ok ? IT.moods() : null)).then(groups => {
    if (!groups || tok !== renderTok) return; const box = $('#ex-ytm'); if (!box) return;
    box.innerHTML = groups.slice(0, 4).map(g => sec(g.title, `<div class="tiles">${g.items.map(b => `<div class="tile" style="${b.color ? `background:${argb(b.color)}` : `--h:${hue(b.title)}`}" data-a="ytcat" data-p="${esc(b.params)}" data-title="${esc(b.title)}" role="button" tabindex="0"><span>${esc(b.title)}</span></div>`).join('')}</div>`, { sub: 'From YouTube Music' })).join('');
  }).catch(() => { }));
  return html;
}
let langWarm = 0;
function warmLangs() {
  if (langWarm || !navigator.onLine || slowNet()) return; langWarm = 1;
  const jobs = []; myLangs().slice(0, 2).forEach(L => langDefs(L).slice(0, 2).forEach(d => jobs.push(d[1])));
  const next = async () => {
    const f = jobs.shift(); if (!f) return;
    if (Player.loading || document.hidden) { setTimeout(next, 2500); jobs.unshift(f); return; }
    try { await f(); } catch (e) { }
    setTimeout(next, 600);
  };
  if (window.requestIdleCallback) requestIdleCallback(next, { timeout: 6000 }); else setTimeout(next, 4000);
}
function langDefs(L) {
  return [
    ['Top songs', () => YT.langTop(L), 'rows'],
    ['New releases', () => YT.playlists(`new ${L} songs ${YEAR}`)],
    ['Top playlists', () => YT.playlists(`${L} hits`)],
    ['Romance', () => YT.playlists(`${L} romantic songs`)],
    ['Party', () => YT.playlists(`${L} party songs`)],
    ['Chill & melodies', () => YT.playlists(`${L} melody chill songs`)],
    ['Throwback', () => YT.playlists(`${L} 90s 2000s hits`)],
    ['Sad songs', () => YT.playlists(`${L} sad songs`)],
    ['Devotional', () => YT.playlists(`${L} devotional songs`)],
    ['Artists', () => YT.artists(`${L} singer`), 'round'],
  ];
}
function moodDefs(m) {
  return [
    [`${m} playlists`, () => YT.playlists(`${m} music`)],
    [`${m} songs`, () => YT.songs(`${m} songs ${YEAR}`), 'rows'],
    ...myLangs().slice(0, 3).map(L => [`${L} ${m.toLowerCase()}`, () => YT.playlists(`${L} ${m} songs`)]),
  ];
}
// Chart tiles show the covers of what's on top right now (fanned in the corner, like Spotify's chart cards).
// Uses the same cached lists the chart pages load; offline the tile simply keeps its colours.
function fillChartArt() {
  document.querySelectorAll('.tile[data-a="chart"]:not(.art-done)').forEach(tl => {
    tl.classList.add('art-done');
    const def = chartDefs(tl.dataset.r)[0]; if (!def) return;
    Promise.race([Promise.resolve().then(def[1]), sleep(12000).then(() => [])]).then(list => {
      const arts = [...new Set((list || []).map(x => x && (x.artLarge || x.art)).filter(u => /^https?:/.test(u || '')))].slice(0, 3);
      if (!arts.length || !tl.isConnected) return;
      const box = document.createElement('span'); box.className = 'tcov'; box.setAttribute('aria-hidden', 'true');
      arts.reverse().forEach((u, i) => { const im = new Image(); im.alt = ''; im.decoding = 'async'; im.className = 'tc' + (arts.length - 1 - i);
        im.onload = () => { box.classList.add('on'); tl.classList.add('has-art'); }; im.onerror = () => im.remove(); im.src = u; box.appendChild(im); });
      tl.appendChild(box);
    }).catch(() => { });
  });
}
function chartDefs(r) {
  if (r === 'global') return [
    ['Worldwide top 50', () => Deezer.chart(), 'rows'],
    ['Global top songs', () => YT.songs(`global top 50 songs ${YEAR}`), 'rows'],
    ['Global hit playlists', () => YT.playlists(`global top hits ${YEAR}`)],
  ];
  if (r === 'viral') return [
    ['Viral songs', () => YT.songs(`viral songs ${YEAR}`), 'rows'],
    ['Viral playlists', () => YT.playlists(`viral hits ${YEAR}`)],
    ['Trending reels songs', () => YT.playlists(`trending reels songs ${YEAR}`)],
  ];
  const c = countryName(r);
  return [
    ['Top songs', () => YT.songs(`top songs ${c} ${YEAR}`), 'rows'],
    ['Top playlists', () => YT.playlists(`top 50 ${c} ${YEAR}`)],
    ['Trending', () => YT.playlists(`trending ${c} songs`)],
  ];
}

/* search */
let sTok = 0, sDeb, sSug;
const SCH = [['all', 'All'], ['songs', 'Songs'], ['podcasts', 'Podcasts'], ['episodes', 'Episodes'], ['artists', 'Artists'], ['albums', 'Albums'], ['playlists', 'Playlists'], ['radio', 'Radio'], ['free', 'Free music'], ['lib', 'Library']];
function renderSearch(e) {
  e.seg = e.seg || 'all'; const q = e.q || '';
  setTimeout(() => { const i = $('#sq'); if (!i) return; i.value = q; q.trim() ? runSearch(e) : showSearchHome(); });
  return header('Search') + `<div class="sbar"><label class="sfield ${q ? 'has' : ''}">${I.search}<input id="sq" type="search" placeholder="Songs, artists, podcasts, stations" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Search">
    <button class="sx" data-a="sclear" aria-label="Clear search">${I.x}</button>${Voice.ok() ? `<button class="smic" data-a="voice" aria-label="Voice search">${I.mic}</button>` : ''}</label></div>
    <div class="chips pg" id="sseg" ${q.trim() ? '' : 'hidden'}>${schTabs(e)}</div>
    <div id="ssug"></div><div class="ytbar" id="ytbar" ${q.trim() ? '' : 'hidden'}>${ytToggle()}</div><div id="sres"></div>`;
}
const ytOn = () => !!S.settings.ytSearch;
const YTDOT = '<i class="ytdot" aria-hidden="true"></i>';
const schTabs = e => [...SCH, ...(ytOn() ? [['yt', 'YouTube']] : [])].map(([k, l]) => `<button class="chip ${e.seg === k ? 'on' : ''} ${k === 'yt' ? 'chip-yt' : ''}" data-a="sseg" data-s="${k}">${k === 'yt' ? YTDOT : ''}${l}</button>`).join('');
const ytToggle = () => `<span class="ytbar-l">${YTDOT}<span>Include YouTube</span><small>videos, channels &amp; playlists</small></span><button class="yt-sw ${ytOn() ? 'on' : ''}" data-a="yttog" role="switch" aria-checked="${ytOn()}" aria-label="Include YouTube results"><i></i></button>`;
function ytBlock(r, q, full) {
  const head = t => `<div class="sub-h row-h yth"><span>${YTDOT}${t}</span>${full ? '' : `<button class="see" data-a="sseg" data-s="yt">See All</button>`}</div>`;
  let h = '';
  const yv = x => ({ ...x, yv: 1 });   // marked so they never reach Home, mixes, history or autoplay
  const vids = r.videos.map(yv);
  if (r.channels.length) h += head('Channels on YouTube') + `<div class="hs">${r.channels.slice(0, full ? 20 : 10).map(yv).map(collCard).join('')}</div>`;
  if (vids.length) h += head('Videos on YouTube') + rowsHTML(vids.slice(0, full ? 40 : 6), reg(vids, { from: `YouTube: ${q}` }), { dur: true });
  if (r.lists.length) h += head('Playlists on YouTube') + `<div class="hs">${r.lists.slice(0, full ? 20 : 10).map(yv).map(collCard).join('')}</div>`;
  return h;
}
function searchInput(v) {
  const e = cv(); if (e.v !== 'search') return; e.q = v;
  const f = $('.sfield'); if (f) f.classList.toggle('has', !!v);
  const sg = $('#sseg'); if (sg) sg.hidden = !v.trim();
  clearTimeout(sDeb); clearTimeout(sSug);
  if (!v.trim()) { const s = $('#ssug'); if (s) s.innerHTML = ''; return showSearchHome(); }
  const yb = $('#ytbar'); if (yb) yb.hidden = !v.trim();
  sSug = setTimeout(() => {
    const yt = ytOn() ? YT.ytSuggest(v.trim()).catch(() => []) : Promise.resolve([]);
    Promise.all([YT.suggest(v.trim()).catch(() => []), yt]).then(([list, ylist]) => {
      if (cv().q !== v) return; const s = $('#ssug'); if (!s) return;
      const qq = v.trim().toLowerCase(), seen = new Set([qq]);
      const l = (list || []).filter(x => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, 8);
      const y = (ylist || []).filter(x => typeof x === 'string' && x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, 6);   // YouTube predictions, marked with the red dot
      s.innerHTML = l.length || y.length ? `<div class="chips pg sug">${l.map(x => `<button class="chip ghost" data-a="recent" data-q="${esc(x)}">${I.search}${esc(x)}</button>`).join('')}${y.map(x => `<button class="chip ghost chip-yt" data-a="recent" data-q="${esc(x)}">${YTDOT}${esc(x)}</button>`).join('')}</div>` : '';
    }).catch(() => { });
  }, 200);
  sDeb = setTimeout(() => runSearch(e), 450);
}
function showSearchHome() {
  const box = $('#sres'); if (!box) return; ++sTok;
  let h = '';
  if (S.searches.length) h += `<div class="sub-h row-h"><span>Recent searches</span><button class="see" data-a="clearRecent">Clear all</button></div><div class="rows">${S.searches.slice(0, 5).map(q => `<div class="row" data-a="recent" data-q="${esc(q)}"><span class="thumb ptile ghost">${I.clock}</span><div class="rb"><div class="rtx"><div class="rt"><span class="tx">${esc(q)}</span></div></div><button class="more" data-a="rmrecent" data-q="${esc(q)}" aria-label="Remove ${esc(q)}">${I.x}</button></div></div>`).join('')}</div>`;
  h += `<div class="browse">${exploreBody(renderTok)}</div>`;   // everything the old Explore tab had, right under the search bar
  box.innerHTML = h; if (typeof revealImgs === 'function') revealImgs();
}
function libSearch(q) {
  q = q.toLowerCase(); const pool = new Map();
  [...S.liked, ...S.downloads, ...S.locals, ...hist(), ...S.playlists.flatMap(p => p.tracks)].forEach(t => {
    if (!pool.has(t.id) && `${t.title} ${t.artist} ${t.album || ''}`.toLowerCase().includes(q)) pool.set(t.id, t);
  });
  return { tracks: [...pool.values()], pls: S.playlists.filter(p => p.name.toLowerCase().includes(q)) };
}
const normQ = x => String(x || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim();
function matchScore(q, ...fields) {
  const nq = normQ(q); if (!nq) return 0; let best = 0;
  for (const f of fields) {
    const nf = normQ(f); if (!nf) continue;
    if (nf === nq) best = Math.max(best, 100);
    else if (nf.startsWith(nq)) best = Math.max(best, 88);
    else if (nf.includes(nq)) best = Math.max(best, 75);
    else { const w = nq.split(' ').filter(x => x.length > 1); const hit = w.filter(x => nf.includes(x)).length; if (w.length) best = Math.max(best, Math.round(60 * hit / w.length)); }
  }
  return best;
}
function topCard(kind, item, k) {
  if (kind === 'song') return `<div class="topres" data-a="play" data-l="${k}" data-i="0" data-id="${esc(item.id)}"><img src="${esc(artOf(item, true))}" alt=""><div class="tr-tx"><b>${esc(item.title)}</b><span>Song · ${esc(item.artist)}</span></div><button class="btn sm" data-a="play" data-l="${k}" data-i="0">${I.play}Play</button></div>`;
  const c = regc(item); const ar = kind === 'artist';
  return `<div class="topres" data-a="openc" data-c="${c}"><img class="${ar ? 'round' : ''}" src="${esc(item.art || ph({ title: item.title }))}" alt=""><div class="tr-tx"><b>${esc(item.title)}</b><span>${ar ? 'Artist' : 'Podcast · ' + esc(item.sub || '')}</span></div><button class="btn sm ghost" data-a="openc" data-c="${c}">${ar ? 'View' : 'Episodes'}</button></div>`;
}
// What you already have that matches: your playlists (saved albums and playlists are kept as playlists too), songs on
// this device (and downloads) and the podcasts you follow — instant, no network.
function libSearchHTML(q, o = {}) {
  if (normQ(q).length < 2) return '';
  const ok = (...f) => matchScore(q, ...f) >= 75;
  const pls = S.playlists.filter(p => ok(p.name) || (p.tracks.length && p.tracks.slice(0, 200).some(t => ok(t.title)))).slice(0, 10);
  const pods = o.pods === false ? [] : (S.pod.follows || []).filter(c => c && ok(c.title, c.sub)).slice(0, 10);
  const seen = new Set(), dev = [];
  for (const t of [...S.locals, ...S.downloads]) { if (t && !seen.has(t.id) && ok(t.title, t.artist, t.album)) { seen.add(t.id); dev.push(t); } if (dev.length >= 20) break; }
  let h = '';
  const cards = [...pls.map(myPlCard), ...pods.map(collCard)];
  const head = (t, body) => o.wrap ? sec(t, body) : `<div class="sub-h row-h"><span>${t}</span></div>` + body;   // Songs tab uses full sections
  if (cards.length) h += head('In your library', `<div class="hs">${cards.join('')}</div>`);
  if (dev.length) { const k = reg(dev, { from: `On this device: ${q}` }); h += head('On this device', rowsHTML(dev.slice(0, 5), k, { dur: true })); }
  return h;
}
async function runSearch(e) {
  const q = (e.q || '').trim(); const box = $('#sres'); if (!box) return;
  if (!q) return showSearchHome();
  const tok = ++sTok;
  const none = `<div class="empty">${I.search}<h3>No results for “${esc(q)}”</h3><p>Check the spelling, or try another tab above.</p></div>`;
  const live = () => tok === sTok && $('#sres') === box;
  const seeAll = s => `<button class="see" data-a="sseg" data-s="${s}">See All</button>`;
  if (e.seg === 'all') {
    const plFirst = playlistIntent(q);
    box.innerHTML = `<div id="s-top"><div class="spin"></div></div><div id="s-lib">${libSearchHTML(q)}</div><div id="s-yt"></div><div id="s-songs"></div><div id="s-pods"></div><div id="s-eps"></div><div id="s-arts"></div><div id="s-albs"></div><div id="s-pls"></div><div id="s-none"></div>`;
    const put = (id, html) => { if (!live()) return; const el = document.getElementById(id); if (el) el.innerHTML = html; };
    if (ytOn()) YT.ytAll(q).then(r => put('s-yt', ytBlock(r, q, false))).catch(() => { });
    let srcDown = false;   // true when the songs search failed because no source answered (not “nothing found”)
    const songsP = YT.songs(q).catch(err => { srcDown = !(err && err.soft); return []; }), artsP = YT.artists(q).catch(() => []), podsP = Pod.search(q).catch(() => []);
    songsP.then(songs => { if (!songs.length) return; const k = reg(songs, { from: `Search: ${q}` }); e.sk = k; put('s-songs', `<div class="sub-h row-h"><span>Songs</span>${seeAll('songs')}</div>` + rowsHTML(songs.slice(0, 5), k, { dur: true })); });
    podsP.then(pods => { if (pods.length) put('s-pods', `<div class="sub-h row-h"><span>Podcasts</span>${seeAll('podcasts')}</div><div class="hs">${pods.slice(0, 12).map(collCard).join('')}</div>`); });
    artsP.then(arts => { if (arts.length) put('s-arts', `<div class="sub-h row-h"><span>Artists</span>${seeAll('artists')}</div><div class="hs">${arts.slice(0, 10).map(collCard).join('')}</div>`); });
    Pod.searchEpisodes(q).then(eps => { if (eps.length) { const k = reg(eps, { from: `Episodes: ${q}` }); put('s-eps', `<div class="sub-h row-h"><span>Episodes</span>${seeAll('episodes')}</div>` + rowsHTML(eps.slice(0, 4), k, { show: true })); } }).catch(() => { });
    YT.albums(q).then(r => { if (r.length) put('s-albs', `<div class="sub-h row-h"><span>Albums</span>${seeAll('albums')}</div><div class="hs">${r.slice(0, 10).map(collCard).join('')}</div>`); }).catch(() => { });
    // playlists for this search, led by a Tune Tune mix made from it; for searches like “latest hot hits tamil” they sit right under the top result
    if (plFirst) { const pl = document.getElementById('s-pls'), at = document.getElementById('s-lib') || document.getElementById('s-top'); if (pl && at) at.after(pl); }
    const plHead = `<div class="sub-h row-h"><span>${plFirst ? `Playlists for “${esc(q)}”` : 'Playlists'}</span>${seeAll('playlists')}</div>`;
    put('s-pls', plHead + `<div class="hs">${smixCard(q)}</div>`);
    YT.playlists(q).then(r => put('s-pls', plHead + `<div class="hs">${smixCard(q)}${r.slice(0, 12).map(collCard).join('')}</div>`)).catch(() => { });
    const soon = (pr, ms) => Promise.race([pr, new Promise(r => setTimeout(() => r(null), ms))]);
    const songs = await songsP; if (!live()) return;
    const [arts0, pods0] = await Promise.all([soon(artsP, songs.length ? 1500 : 6000), soon(podsP, songs.length ? 1500 : 6000)]);
    const arts = arts0 || [], pods = pods0 || [];
    if (!live()) return;
    // Best match wins; ties go podcast > artist > song. Weak matches never beat the first song.
    const rank = { podcast: 3, artist: 2, song: 1 }; const cands = [];
    pods.slice(0, 3).forEach(p => cands.push({ kind: 'podcast', item: p, s: matchScore(q, p.title, p.sub) }));
    if (arts[0]) cands.push({ kind: 'artist', item: arts[0], s: matchScore(q, arts[0].title) });
    if (songs[0]) cands.push({ kind: 'song', item: songs[0], s: Math.max(matchScore(q, songs[0].title), matchScore(q, songs[0].artist), matchScore(q, `${songs[0].title} ${songs[0].artist}`)) });
    const strong = cands.filter(c => c.s >= 70).sort((x, y) => y.s - x.s || rank[y.kind] - rank[x.kind]);
    const best = strong[0] || (songs[0] ? { kind: 'song', item: songs[0] } : arts[0] ? { kind: 'artist', item: arts[0] } : pods[0] ? { kind: 'podcast', item: pods[0] } : null);
    put('s-top', best ? `<div class="sub-h">Top result</div>${topCard(best.kind, best.item, e.sk || reg(songs, { from: `Search: ${q}` }))}` : '');
    if (!songs.length && !arts.length && !pods.length) {
      const au = await Audius.search(q).catch(() => []); if (!live()) return;
      put('s-none', au.length ? `<div class="note">${I.pulse}<span>Music sources are busy right now, so here are free full songs. Try again in a minute for everything else.</span></div>` + rowsHTML(au, reg(au, { from: `Search: ${q}` }), { dur: true })
        : srcDown || !navigator.onLine ? errBox('Music sources aren’t responding', navigator.onLine ? 'The free sources are busy right now. Try again in a moment.' : 'You’re offline. Check your connection, then try again.') : none);
    }
    return;
  }
  box.innerHTML = '<div class="spin"></div>';
  try {
    let html = '';
    if (e.seg === 'songs') { const r = await YT.songs(q); if (!live()) return; if (r.length) html = rowsHTML(r, reg(r, { from: `Search: ${q}` }), { dur: true }); }
    else if (e.seg === 'albums') { const r = await YT.albums(q); if (!live()) return; if (r.length) html = gridCards(r); }
    else if (e.seg === 'artists') { const r = await YT.artists(q); if (!live()) return; if (r.length) html = gridCards(r); }
    else if (e.seg === 'playlists') { const r = await YT.playlists(q).catch(() => []); if (!live()) return; html = `<div class="cgrid">${smixCard(q)}${r.map(collCard).join('')}</div>`; }
    else if (e.seg === 'podcasts') { const r = await Pod.search(q); if (!live()) return; if (r.length) html = gridCards(r); }
    else if (e.seg === 'episodes') { const r = await Pod.searchEpisodes(q); if (!live()) return; if (r.length) html = rowsHTML(r, reg(r, { from: `Episodes: ${q}` }), { show: true }); }
    else if (e.seg === 'yt') { const r = await YT.ytAll(q).catch(() => null); if (!live()) return; if (r) html = ytBlock(r, q, true); }
    else if (e.seg === 'radio') { const tr = await Radio.search(q); if (!live()) return; if (tr.length) html = rowsHTML(tr, reg(tr, { from: 'Radio' })); }
    else if (e.seg === 'free') { const tr = await Audius.search(q); if (!live()) return; if (tr.length) html = rowsHTML(tr, reg(tr, { from: `Free music: ${q}` }), { dur: true }); }
    else {
      const { tracks, pls } = libSearch(q);
      if (pls.length) html += `<div class="sub-h">Playlists</div><div class="hs">${pls.map(myPlCard).join('')}</div>`;
      if (tracks.length) html += `<div class="sub-h">Songs & stations</div>` + rowsHTML(tracks, reg(tracks, { from: 'Library' }));
    }
    if (live()) box.innerHTML = html || none;
  } catch (err) { warn(err); if (live()) box.innerHTML = errBox('Search isn’t responding', 'Music sources may be busy. Try again in a moment.'); }
}

/* radio */
const RSEG = [['tuner', 'Tuner'], ['top', 'Top'], ['near', 'Near You'], ['genres', 'Genres'], ['recent', 'Recent'], ['fav', 'Saved']];
function renderRadio(e, tok) {
  e.seg = e.seg || 'tuner';
  setTimeout(() => loadRadio(e, tok));
  return header('Radio') + `<p class="greet">Live stations from every corner of the world.</p>
    <div class="seg" id="rseg">${RSEG.map(([k, l]) => `<button data-a="rseg" data-s="${k}" class="${e.seg === k ? 'on' : ''}">${l}</button>`).join('')}</div><div id="rres"></div>`;
}
function loadRadio(e, tok) {
  const box = $('#rres'); if (!box) return;
  const s = e.seg; const my = e.rt = (e.rt || 0) + 1;
  if (s === 'tuner') return Tuner.render(box);
  if (s === 'recent') { const L = (S.history || []).filter(t => t.live).slice(0, 40); box.innerHTML = L.length ? rowsHTML(L, reg(L, { from: 'Recent stations' })) : emptyState({ icon: 'radio', t: 'No stations yet', d: 'Stations you listen to show up here, newest first.' }); return; }
  if (s === 'genres') { box.innerHTML = `<div class="tiles">${rtags().map(([g, l], i) => tile(l, `data-a="rtag" data-g="${g}" data-title="${esc(l)}"`, (i * 37 + 200) % 360)).join('')}</div>`; return; }
  if (s === 'fav') { const l = S.liked.filter(t => t.live); box.innerHTML = l.length ? rowsHTML(l, reg(l, { from: 'Saved stations' })) : emptyState(KINDS.stations.empty); return; }
  box.innerHTML = skRows(8);
  const cc = detectCC();
  const p = (s === 'near' ? Radio.country(cc) : Radio.top()).then(l => { if (e.rt !== my) throw 'stale'; return l; });
  fill('#rres', tok, p, l => {
    const from = s === 'near' ? `Radio in ${countryName(cc)}` : 'Top stations';
    return (s === 'near' ? `<div class="sub-h">${esc(countryName(cc))}</div>` : '') + (l.length ? rowsHTML(l, reg(l, { from })) : emptyState({ icon: 'radio', t: 'No stations found', d: 'Pick another region in Settings.' }));
  });
}

/* ================= Radio tuner — turn an FM / AM dial through real stations of any country ================= */
const Tuner = {
  band: 'FM', all: [], list: [], idx: -1, cc: '', user: false, st: 0, pt: 0, seq: 0,
  B: { FM: { lo: 87.5, hi: 108, step: 0.1, px: 14, unit: 'MHz', major: 1, fix: 1, snap: 0.35 }, AM: { lo: 530, hi: 1700, step: 10, px: 12, unit: 'kHz', major: 100, fix: 0, snap: 25 } },
  cc0() { return S.settings.radioCC || detectCC(); },
  // the frequency written in a station's name or tags, like “Radio City 91.1 FM” or “Talk 1080 AM”
  freq(t) {
    const s = ` ${t.title || ''} ${t.tags || ''} `;
    let m = s.match(/(?:^|[^\d.,])((?:8[7-9]|9\d|10[0-8])[.,]\d{1,2})(?![\d.,])/);
    if (m) { const f = Math.round(parseFloat(m[1].replace(',', '.')) * 10) / 10; if (f >= 87.5 && f <= 108) return { band: 'FM', f }; }
    m = s.match(/(?:^|\D)(5[3-9]\d|[6-9]\d\d|1[0-6]\d\d|1700)\s*(?:am|khz)\b/i) || s.match(/\bam\s*(5[3-9]\d|[6-9]\d\d|1[0-6]\d\d|1700)(?!\d)/i);
    if (m) return { band: 'AM', f: +m[1] };
    return null;
  },
  countries() {
    return cached('rd:countries', 864e5, async () => {
      const j = await Radio.get('/json/countries');
      const by = new Map();
      (j || []).forEach(c => { const k = String(c.iso_3166_1 || '').toUpperCase(); if (k.length === 2 && c.stationcount > 0) by.set(k, (by.get(k) || 0) + c.stationcount); });
      return [...by].map(([k, n]) => [k, countryName(k), n]).sort((a, b) => a[1].localeCompare(b[1]));
    }).catch(() => COUNTRIES.filter(c => c[0]).map(([c, n]) => [c, n, 0]));
  },
  async render(box) {
    const cc = this.cc = this.cc0(), my = ++this.seq;
    box.innerHTML = `<div class="tuner">
      <div class="tn-top"><label class="tn-cc">${I.globe}<select id="tn-cc" aria-label="Country"><option>${esc(countryName(cc))}</option></select></label>
        <div class="seg tn-band">${['FM', 'AM', 'Online'].map(b => `<button data-a="tnband" data-b="${b}" class="${this.band === b ? 'on' : ''}">${b}</button>`).join('')}</div></div>
      <div class="tn-read"><div class="tn-f"><b id="tn-f">—</b><span id="tn-u"></span></div><div class="tn-name" id="tn-name">Tuning…</div><div class="tn-sub" id="tn-sub"></div></div>
      <div class="tn-dw" id="tn-dw"><div class="tn-dial" id="tn-dial"><div class="tn-scale" id="tn-scale"></div></div><i class="tn-needle"></i></div>
      <div class="tn-ctl"><span class="tn-b tn-sp" aria-hidden="true"></span><button class="tn-b" data-a="tnseek" data-d="-1" aria-label="Previous station">${I.prev}</button><button class="tn-b tn-pp" id="tn-pp" data-a="tnplay" aria-label="Play">${I.play}</button><button class="tn-b" data-a="tnseek" data-d="1" aria-label="Next station">${I.next}</button><button class="tn-b tn-fav" id="tn-fav" data-a="tnfav" aria-label="Save as preset">${I.heart}</button></div>
      <div class="tn-pre" id="tn-pre"></div>
      <p class="tn-note" id="tn-note"></p></div><div id="tn-list">${skRows(6)}</div>`;
    this.countries().then(L => {
      const sel = $('#tn-cc'); if (!sel || my !== this.seq) return;
      sel.innerHTML = `<option value="">Automatic · ${esc(countryName(detectCC()))}</option>` + L.map(([c, n, k]) => `<option value="${c}" ${S.settings.radioCC === c ? 'selected' : ''}>${esc(n)}${k ? ` · ${k}` : ''}</option>`).join('');
    });
    let all = null;
    try { all = await Radio.list(`/json/stations/bycountrycodeexact/${enc(cc)}?hidebroken=true&order=clickcount&reverse=true&limit=500`); } catch (e) { }
    if (my !== this.seq || !$('#tn-scale')) return;
    if (!all) { $('#tn-list').innerHTML = emptyState({ icon: 'radio', t: 'Radio isn’t answering', d: 'Check your connection and try again.' }); $('#tn-name').textContent = 'No signal'; return; }
    this.all = all.map(t => { const f = this.freq(t); return f ? { ...t, band: f.band, f: f.f } : { ...t, band: 'Online', f: null }; });
    if (this.band !== 'Online' && !this.all.some(t => t.band === this.band)) this.band = this.all.some(t => t.band === 'FM') ? 'FM' : this.all.some(t => t.band === 'AM') ? 'AM' : 'Online';
    $$('.tn-band button').forEach(b => { const n = this.all.filter(t => t.band === b.dataset.b).length; b.classList.toggle('on', b.dataset.b === this.band); b.disabled = !n; b.textContent = `${b.dataset.b} ${n}`; });
    this.paint();
  },
  pos(f) { const c = this.B[this.band]; return (f - c.lo) / c.step * c.px; },
  at(x) { const c = this.B[this.band]; return Math.min(c.hi, Math.max(c.lo, c.lo + Math.round(x / c.px) * c.step)); },
  paint() {
    const b = this.band, c = this.B[b], dial = $('#tn-dial'), scale = $('#tn-scale'), box = $('#tn-list'); if (!dial || !box) return;
    const seen = new Set(), name = countryName(this.cc);
    this.list = b === 'Online' ? this.all.filter(t => t.band === 'Online')
      : this.all.filter(t => t.band === b && !seen.has(t.f) && seen.add(t.f)).sort((x, y) => x.f - y.f);   // the most popular station on each frequency
    const n = this.list.length;
    $('#tn-note').textContent = b === 'Online' ? `${plural(n, 'internet station')} in ${name} without an FM or AM frequency` : n ? `${plural(n, b + ' station')} in ${name}. Frequencies come from the station names; every station plays over the internet.` : `No ${b} stations found for ${name} — try Online or another country.`;
    clearTimeout(this.st); clearTimeout(this.pt);
    if (b !== 'Online') dial.scrollTo({ left: 0, behavior: 'instant' });   // stops a dial that is still turning from the last band
    $('#tn-dw').hidden = b === 'Online';
    if (b !== 'Online') {
      const steps = Math.round((c.hi - c.lo) / c.step); let h = '';
      for (let k = 0; k <= steps; k++) {
        const v = c.lo + k * c.step, big = Math.abs(v / c.major - Math.round(v / c.major)) < 1e-6, mid = b === 'FM' ? Math.abs(v * 2 - Math.round(v * 2)) < 1e-6 : Math.abs(v / 50 - Math.round(v / 50)) < 1e-6;
        h += `<i class="tn-t ${big ? 'big' : mid ? 'mid' : ''}" style="left:${k * c.px}px"></i>` + (big ? `<span class="tn-l" style="left:${k * c.px}px">${Math.round(v)}</span>` : '');
      }
      h += this.list.map((t, i) => `<button class="tn-m" data-a="tnpick" data-i="${i}" style="left:${this.pos(t.f)}px" aria-label="${esc(t.title)} ${t.f}"></button>`).join('');
      const half = Math.round(dial.clientWidth / 2) || 160;
      scale.style.width = (steps * c.px) + 'px'; scale.style.margin = `0 ${half}px`; scale.innerHTML = h;
      dial.onscroll = () => this.moved();
      const user = () => { this.user = true; };
      ['pointerdown', 'wheel', 'touchstart', 'keydown'].forEach(ev => dial.addEventListener(ev, user, { passive: true }));
    }
    box.innerHTML = n ? rowsHTML(this.list, reg(this.list, { from: `${b === 'Online' ? 'Online' : b} radio · ${name}` })) : '';
    const cur = Player.cur ? this.list.findIndex(t => t.id === Player.cur.id) : -1;
    this.presets(); this.user = false; this.tune(cur >= 0 ? cur : n ? 0 : -1, false, true);
  },
  read(f, t) {
    const c = this.B[this.band];
    $('#tn-f').textContent = this.band === 'Online' ? (t ? 'Live' : '—') : f.toFixed(c.fix); $('#tn-u').textContent = this.band === 'Online' ? '' : c.unit;
    $('#tn-name').textContent = t ? t.title : 'No station here'; $('#tn-sub').textContent = t ? t.artist || '' : 'Keep turning the dial';
    $$('.tn-m').forEach((m, i) => m.classList.toggle('on', !!t && this.list[i] === t)); this.ppIcon();
    const fv = $('#tn-fav'); if (fv) { const on = !!t && isLiked(t.id); fv.innerHTML = on ? I.heartFill : I.heart; fv.classList.toggle('on', on); fv.disabled = !t; fv.setAttribute('aria-label', on ? 'Remove preset' : 'Save as preset'); }
    $$('.tn-p').forEach(p => p.classList.toggle('on', !!t && this.list[+p.dataset.i] === t));
  },
  // presets: the stations you saved (♡), one tap away like the buttons on a car radio
  presets() {
    const box = $('#tn-pre'); if (!box) return;
    const c = this.B[this.band], P = this.list.map((t, i) => [t, i]).filter(([t]) => isLiked(t.id)).slice(0, 10);
    box.innerHTML = P.length ? P.map(([t, i], k) => `<button class="chip tn-p ${this.list[this.idx] === t ? 'on' : ''}" data-a="tnpick" data-i="${i}"><b>P${k + 1}</b>${c && t.f ? t.f.toFixed(c.fix) + ' · ' : ''}${esc(String(t.title).slice(0, 22))}</button>`).join('') : `<span class="tn-ph">Tap ♡ to save a station as a preset</span>`;
  },
  fav() { const t = this.list[this.idx]; if (!t) return; toggleLike(t); setTimeout(() => { this.presets(); this.read(t.f || 0, t); }, 60); },
  moved() {
    const dial = $('#tn-dial'); if (!dial || this.band === 'Online' || !this.B[this.band]) return;
    const f = this.at(dial.scrollLeft), c = this.B[this.band];
    const i = this.near(f), t = i >= 0 && Math.abs(this.list[i].f - f) <= c.snap ? this.list[i] : null;
    this.read(f, t);
    clearTimeout(this.st); this.st = setTimeout(() => this.settle(), 260);
  },
  near(f) { let best = -1, d = Infinity; this.list.forEach((t, i) => { const x = Math.abs(t.f - f); if (x < d) { d = x; best = i; } }); return best; },
  settle() {
    const dial = $('#tn-dial'); if (!dial || this.band === 'Online') return;
    const f = this.at(dial.scrollLeft), i = this.near(f), c = this.B[this.band];
    if (i < 0 || Math.abs(this.list[i].f - f) > c.snap) { this.idx = -1; return; }
    const was = this.idx; this.idx = i;
    if (Math.abs(dial.scrollLeft - this.pos(this.list[i].f)) > 1) dial.scrollTo({ left: this.pos(this.list[i].f), behavior: 'smooth' });
    if (this.user && (was !== i || !this.playing())) { clearTimeout(this.pt); this.pt = setTimeout(() => this.play(), 450); }
    this.user = false;
  },
  tune(i, play, instant) {
    if (i < 0 || !this.list[i]) { this.idx = -1; this.read(this.B[this.band] ? this.B[this.band].lo : 0, null); return; }
    this.idx = i; const t = this.list[i], dial = $('#tn-dial');
    if (dial && this.band !== 'Online') { this.user = false; dial.scrollTo({ left: this.pos(t.f), behavior: instant ? 'instant' : 'smooth' }); }
    this.read(t.f || 0, t);
    if (play) this.play();
  },
  playing() { const t = this.list[this.idx]; return !!(t && Player.cur && Player.cur.id === t.id && Player.wantPlay); },
  play() { if (this.idx < 0) return; Player.playList(this.list, this.idx, `${this.band === 'Online' ? 'Online' : this.band} radio · ${countryName(this.cc)}`); setTimeout(() => this.ppIcon(), 400); },
  seek(d) { const n = this.list.length; if (!n) return; this.tune(this.idx < 0 ? 0 : (this.idx + d + n) % n, true); },
  toggle() { if (this.playing()) Player.toggle(); else if (this.idx >= 0) this.play(); else this.seek(1); setTimeout(() => this.ppIcon(), 400); },
  follow(t) {
    if (!t || !t.live || !$('#tn-name')) return;
    const i = this.list.findIndex(x => x.id === t.id); if (i < 0 || i === this.idx) { this.ppIcon(); return; }
    this.idx = i; const d = $('#tn-dial');
    if (d && this.band !== 'Online') { this.user = false; d.scrollTo({ left: this.pos(t.f), behavior: 'smooth' }); }
    this.read(this.list[i].f || 0, this.list[i]);
  },
  ppIcon() { const b = $('#tn-pp'); if (b) { const on = this.playing() && Player.el && !Player.el.paused; b.innerHTML = on ? I.pause : I.play; b.setAttribute('aria-label', on ? 'Pause' : 'Play'); } },
};

/* library */
async function randomAlbum() {
  const seen = new Map();
  [...S.liked, ...S.history.filter(t => !t.yv), ...S.downloads, ...Object.values(S.stats.plays || {}).map(p => p.t).filter(Boolean)].forEach(t => {
    if (t && t.source === 'saavn' && t.albumId && t.album && !seen.has(t.albumId)) seen.set(t.albumId, { id: t.albumId, title: t.album, art: t.artLarge || t.art, source: 'saavn', kind: 'album' });
  });
  const off = () => { const g = {}; S.downloads.filter(t => t.source !== 'podcast' && t.album).forEach(t => { (g[t.album] = g[t.album] || []).push(t); }); return Object.entries(g).filter(([, l]) => l.length >= 2); };
  if (!navigator.onLine || !seen.size) {
    const groups = off(); if (!groups.length) return toast(navigator.onLine ? 'Play a few songs first — albums you’ve heard will be picked from' : 'No downloaded albums yet');
    const [name, list] = groups[Math.floor(Math.random() * groups.length)];
    Player.playList(list, 0, `Random album · ${name}`, false); setTimeout(openNP, 250); return toast(`🎲 ${name}`);
  }
  const all = [...seen.values()]; toast('🎲 Picking an album…');
  for (let tries = 0; tries < 3 && all.length; tries++) {
    const a = all.splice(Math.floor(Math.random() * all.length), 1)[0];
    try { const r = await YT.collection(a); const L = (r.tracks || []).filter(t => t.source !== 'podcast'); if (L.length >= 2) { Player.playList(L, 0, `Random album · ${r.title || a.title}`, false); setTimeout(openNP, 250); return toast(`🎲 ${r.title || a.title}`); } } catch (e) { }
  }
  toast('Couldn’t open an album right now — try again');
}
function renderLibrary() {
  const items = [['liked', 'Favorite Songs', 'heart', KINDS.liked.get().length], ['playlists', 'Playlists', 'playlist', S.playlists.length],
    ['downloads', 'Downloaded', 'download', S.downloads.length], ['offline', 'Offline Mix', 'shuffle', offlineList().length], ['locals', 'On This Device', 'folder', S.locals.length],
    ['podshows', 'Podcasts', 'mic', S.pod.follows.length], ['artists', 'Artists', 'user', S.artists.length], ['mixes', 'Artist & show mixes', 'playlist', (S.colls || []).length],
    ['stations', 'Saved Stations', 'radio', KINDS.stations.get().length], ['history', 'Recently Played', 'clock', hist().length], ['replay', 'Your Replay', 'bars', 0]];
  let html = header('Library', { right: nbBtn('newpl', 'plus', 'New playlist') + nbBtn('go', 'gear', 'Settings', 'data-v="settings"') });
  html += `<div class="nl">${items.map(([k, l, ic, n]) => `<div class="nli" data-a="go" data-v="coll" data-k="${k}" role="button" tabindex="0">${I[ic]}<div class="nb2"><span>${l}</span><span class="cnt">${n || ''}</span><span class="chev">${I.chevR}</span></div></div>`).join('')}</div>`;
  html += `<div class="nl"><div class="nli" data-a="randalbum" role="button" tabindex="0">${I.shuffle}<div class="nb2"><span>Play a random album</span><span class="cnt"></span><span class="chev">${I.chevR}</span></div></div><div class="nli" data-a="importpl" role="button" tabindex="0">${I.link}<div class="nb2"><span>Import a YouTube playlist</span><span class="cnt"></span><span class="chev">${I.chevR}</span></div></div></div>`;
  { const cp = (S.carPack || []).filter(id => isDl(id)).length, row = (a, ic, l, n) => `<div class="nli" data-a="${a}" role="button" tabindex="0">${I[ic]}<div class="nb2"><span>${l}</span><span class="cnt">${n || ''}</span><span class="chev">${I.chevR}</span></div></div>`;
    html += `<div class="nl">${row('moodradio', 'infinity', 'Mood Radio')}${row('wrapped', 'sparkle', `Your ${new Date().getFullYear()} Wrapped`)}${row('carpack', 'car', 'Offline Car Pack', cp)}${window.TTX ? TTX.libraryRow(row) : ''}</div>`; }
  if (S.playlists.length) html += sec('Your playlists', `<div class="hs">${S.playlists.map(myPlCard).join('')}</div>`);
  if ((S.colls || []).length) html += sec('Your mixes', `<div class="hs">${S.colls.map(mixCard).join('')}</div>`, { moreHTML: '<button class="see" data-a="go" data-v="coll" data-k="mixes">See All</button>' });
  if (hist().length) { const r = dedupeSongs(hist()).slice(0, 12); html += sec('Recently played', cardsHTML(r, reg(r, { from: 'Recently played', hist: true })), { moreK: 'history' }); }
  if (!S.playlists.length && !S.liked.length && !hist().length) html += emptyState({ icon: 'music', t: 'Your library starts here', d: 'Favorite songs, make playlists, download for offline, or add music files from this device.', btn: ['gosearch', 'Find Music'] });
  return html;
}
function renderPlaylists() {
  return header('Playlists', { right: nbBtn('newpl', 'plus', 'New playlist') }) + `<div class="rows">
    <div class="row" data-a="newpl"><div class="thumb ptile">${I.plus}</div><div class="rb"><div class="rtx"><div class="rt acc">New Playlist…</div></div></div></div>
    ${S.playlists.map(p => `<div class="row" data-a="mypl" data-id="${p.id}">${collage(p.tracks, 'thumb')}<div class="rb"><div class="rtx"><div class="rt"><span class="tx">${esc(p.name)}</span></div><div class="rs">${plural(p.tracks.length, 'song')}</div></div><span class="chev">${I.chevR}</span></div></div>`).join('')}</div>`;
}
function renderMyPl(e) {
  const p = S.playlists.find(x => x.id === e.id);
  if (!p) return header('Playlist', { noLarge: true }) + emptyState({ icon: 'playlist', t: 'This playlist was deleted' });
  const L = plView(p, e.q || '');
  const k = reg(L, { from: p.name, pl: p.id });
  const PS = [['custom', 'Your order'], ['added', 'Recently added'], ['first', 'Oldest added'], ['title', 'Title'], ['artist', 'Artist'], ['dur', 'Length']];
  const tools = p.tracks.length > 1 ? `<label class="psearch plq">${I.search}<input id="plq" type="search" autocomplete="off" placeholder="Search in this playlist" value="${esc(e.q || '')}"></label>
    <div class="chips pg pl-s">${PS.map(([v, l]) => `<button class="chip ${(p.sort || 'custom') === v ? 'on' : ''}" data-a="plsort" data-x="${v}">${l}</button>`).join('')}</div>` : '';
  if (tools) setTimeout(() => plSearchWire(e, p));
  return header(p.name, { noLarge: true, right: (p.tracks.length ? nbBtn('dlall', 'download', 'Download all') : '') + nbBtn('plmenu', 'more', 'Playlist options', `data-id="${p.id}"`) }) +
    collHead(p.name, p.tracks, k) + tools +
    `<div id="plb">${p.tracks.length ? plRows(p, L, k, e.q) : emptyState({ icon: 'search', t: 'This playlist is empty', d: 'Add songs with “Add to Playlist…” from any song’s ••• menu.', btn: ['gosearch', 'Find Music'] })}</div>`;
}
function plView(p, q) {
  const s = p.sort || 'custom', idx = new Map(p.tracks.map((t, i) => [t.id, i]));
  const added = t => t.added || 0, low = x => String(x || '').toLowerCase();
  let L = p.tracks.slice();
  if (s === 'added') L.sort((a, b) => (added(b) - added(a)) || (idx.get(b.id) - idx.get(a.id)));
  else if (s === 'first') L.sort((a, b) => (added(a) - added(b)) || (idx.get(a.id) - idx.get(b.id)));
  else if (s === 'title') L.sort((a, b) => low(a.title).localeCompare(low(b.title)));
  else if (s === 'artist') L.sort((a, b) => low(a.artist).localeCompare(low(b.artist)) || low(a.title).localeCompare(low(b.title)));
  else if (s === 'dur') L.sort((a, b) => (a.duration || 0) - (b.duration || 0));
  const w = low(q).trim();
  return w ? L.filter(t => [t.title, t.artist, t.album].some(v => low(v).includes(w))) : L;
}
const plRows = (p, L, k, q) => L.length ? rowsHTML(L, k, { dur: true }) : emptyState({ icon: 'search', t: `No songs match “${q}”`, d: 'Try another word.' });
function plSearchWire(e, p) {
  const inp = $('#plq'); if (!inp) return; let tmr = 0;
  inp.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => {
    e.q = inp.value; const box = $('#plb'); if (!box) return;
    const L = plView(p, e.q); box.innerHTML = plRows(p, L, reg(L, { from: p.name, pl: p.id }), e.q); revealImgs && revealImgs();
  }, 150); });
}
function renderYtColl(e, tok) {
  const c = e.c || {}; const ar = c.kind === 'artist';
  const followed = ar && S.artists.some(x => x.id === c.id);
  if (!ar) e.src = listSrc(c);
  const right = ar ? nbBtn('addmix', 'playlist', 'Add to an artist mix') + nbBtn('followart', followed ? 'check' : 'plus', followed ? 'Unfollow artist' : 'Follow artist') : pinBtn({ type: 'coll', id: c.id }) + saveBtn(e.src, e.title || c.title, e.tracks) + nbBtn('dlall', 'download', 'Download all');
  setTimeout(() => fill('#cb', tok, YT.collection(c), r => {
    e.tracks = (r.tracks || []).map(t => (c.yv ? { ...t, yv: 1 } : t)); e.title = r.title || c.title; if (!ar) setTimeout(saveBtnSync);
    const k = reg(e.tracks, { from: e.title });
    let h = collHead(e.title, e.tracks, k, { art: r.art || c.art, sub: r.sub || c.sub, round: ar, icon: (r.art || c.art) ? null : 'music' });
    if (ar) {
      if (e.tracks.length) h += `<div class="sub-h">Top songs</div>` + rowsHTML(e.tracks.slice(0, 12), k, { dur: true });
      (r.shelves || []).forEach(s => { h += sec(s.title || 'More', shelfBody(s.items, s.title || e.title)); });
      if (!e.tracks.length && !(r.shelves || []).length) h += emptyState({ icon: 'music', t: 'Nothing here right now', d: 'Try again in a little while.' });
    } else h += e.tracks.length ? rowsHTML(e.tracks, k, { dur: true }) : emptyState({ icon: 'music', t: 'This list is empty' });
    return h;
  }));
  return header(c.title || '', { noLarge: true, right }) + `<div id="cb">${collHead(c.title || '', [], '', { art: c.art, icon: c.art ? null : 'music', sub: 'Loading…', round: ar })}<div class="spin"></div></div>`;
}
function renderColl(e, tok) {
  if (e.k === 'playlist') return renderMyPl(e);
  if (e.k === 'amix') return renderMixPage(e, tok);
  if (e.k === 'mixes') return renderMixList();
  if (e.k === 'playlists') return renderPlaylists();
  if (e.k === 'yt') return renderYtColl(e, tok);
  if (e.k === 'pod') return renderPod(e, tok);
  if (e.k === 'replay') return renderReplay();
  if (e.k === 'mix') return renderMix(e, tok);
  if (e.k === 'smix') return renderSearchMix(e, tok);
  if (e.k === 'podcat') { setTimeout(() => fill('#pg', tok, Pod.search(`${e.q} podcast`), l => (l.length ? gridCards(l) : emptyState({ icon: 'mic', t: 'No shows found' })))); return header(e.title) + '<div id="pg"><div class="spin"></div></div>'; }
  if (e.k === 'podshows') return header('Your shows') + (S.pod.follows.length ? gridCards(S.pod.follows) : emptyState({ icon: 'mic', t: 'No shows yet', d: 'Tap Follow on any podcast to see it here.', btn: ['gopod', 'Find Podcasts'] }));
  if (e.k === 'artists') return header('Artists') + (S.artists.length ? gridCards(S.artists) : emptyState({ icon: 'user', t: 'No artists yet', d: 'Tap + on an artist’s page to follow them.' }));
  if (e.k === 'lang') { const n = (LANGS.find(x => x[0] === e.l) || [])[1]; return defsPage(tok, e.l, n && n !== e.l ? n : '', langDefs(e.l)); }
  if (e.k === 'mood') return defsPage(tok, e.m, '', moodDefs(e.m)).replace('<div id="pg">', `<div class="ch-btns mr-btns"><button class="pill" data-a="moodradio" data-m="${esc(e.m)}">${I.infinity}${esc(e.m)} Radio</button></div><div id="pg">`);
  if (e.k === 'chart') {
    const fb = chartDefs(e.r);
    if (e.r !== 'viral' && S.settings.cleanFirst === false) return dynPage(tok, e.title, 'From YouTube Music charts', async () => ((await IT.probe()) ? IT.charts(e.r === 'global' ? 'ZZ' : e.r) : null), fb);
    return defsPage(tok, e.title, '', fb);
  }
  if (e.k === 'ytcat') return S.settings.cleanFirst === false ? dynPage(tok, e.title, 'From YouTube Music', () => IT.category(e.p), moodDefs(e.title)) : defsPage(tok, e.title, '', moodDefs(e.title));
  const K = KINDS[e.k]; if (!K) return header('Not found', { noLarge: true }) + emptyState({ t: 'This page doesn’t exist' });
  const title = e.title || K.title;
  const canDl = ['liked', 'artist', 'trending', 'under', 'history'].includes(e.k);
  const right = (e.k === 'locals' ? nbBtn('import', 'plus', 'Add music files') : '') + (canDl ? nbBtn('dlall', 'download', 'Download all') : '') +
    (e.k === 'downloads' && S.downloads.length ? nbBtn('clearDl', 'trash', 'Remove all downloads') : '') + (e.k === 'history' && hist().length ? nbBtn('clearHist', 'trash', 'Clear history') : '');
  let html = header(title, { noLarge: true, right });
  if (K.get) {
    const tr = K.get();
    const split = !S.settings.mixPods && ['downloads', 'saved'].includes(e.k) && tr.some(x => x.source === 'podcast') && tr.some(x => x.source !== 'podcast');
    const songs = split ? tr.filter(x => x.source !== 'podcast') : tr, k = reg(songs, { from: title });
    html += collHead(title, songs, k, { icon: K.icon });
    if (e.k === 'locals' && tr.length) html += `<div class="note">${I.folder}<span>Files stay private on this device and play offline.${matchMedia('(hover:hover)').matches ? ' You can also drag and drop files anywhere.' : ''}</span><button class="btn sm" data-a="import">Add</button></div>`;
    if (e.k === 'downloads') { html += `<div class="note">${I.download}<span id="stor">Checking storage…</span></div>`; setTimeout(() => storageNote('#stor')); }
    if (split) {   // songs and podcast episodes kept apart — each plays in its own queue
      const eps = tr.filter(x => x.source === 'podcast');
      return html + rowsHTML(songs, k, { dur: true, rm: e.k === 'history' }) + `<div class="sub-h">Podcast episodes</div>` + rowsHTML(eps, reg(eps, { from: title + ' · Podcasts' }), { dur: true, show: true, rm: e.k === 'history' });
    }
    html += tr.length ? rowsHTML(tr, k, { dur: true, rm: e.k === 'history' }) : emptyState(K.empty);
    return html;
  }
  html += `<div id="cb">${collHead(title, [], '', { art: e.art, icon: e.art ? null : (K.icon || 'music'), sub: 'Loading…' })}<div class="spin"></div></div>`;
  fill('#cb', tok, K.load(e), tr => {
    e.tracks = tr; const k = reg(tr, { from: title });
    const art = e.art || (!K.icon && tr[0] ? artOf(tr[0], true) : null);
    return collHead(title, tr, k, { art, icon: art ? null : K.icon }) + (tr.length ? rowsHTML(tr, k, { dur: true }) : emptyState({ icon: 'music', t: 'Nothing here right now', d: 'Try again in a little while.' }));
  });
  return html;
}
const sLi = o => `<div class="li" ${o.a ? `data-a="${o.a}" role="button" tabindex="0"` : ''} ${o.extra || ''}>${o.img ? `<img class="lic limg" src="${o.img}" alt="">` : o.icon ? `<span class="lic" style="background:${o.color || 'var(--accent)'}">${I[o.icon]}</span>` : ''}
    <div class="lb"><span class="lx ${o.danger ? 'danger' : ''} ${o.small ? 'small' : ''}" ${o.id ? `id="${o.id}"` : ''}>${esc(o.label)}${o.hint ? `<small class="lh">${esc(o.hint)}</small>` : ''}</span>${o.value !== undefined ? `<span class="lv">${esc(o.value)}</span>` : ''}${o.ctl || ''}${o.chev ? `<span class="chev">${I.chevR}</span>` : ''}</div></div>`;
const sGrp = (t, inner, foot) => `<div class="grp-t">${esc(t)}</div><div class="grp">${inner}</div>${foot ? `<p class="grp-f">${esc(foot)}</p>` : ''}`;
const sSw = (k, v) => `<label class="sw"><input type="checkbox" data-set="${k}" ${v ? 'checked' : ''}><span></span></label>`;
const sSeg = (k, opts, cur) => `<div class="pad"><div class="seg">${opts.map(([v, l]) => `<button data-a="setv" data-k="${k}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div></div>`;
const sRow = (label, inner, hint) => `<div class="li"><div class="lb"><span class="lx">${esc(label)}${hint ? `<small class="lh">${esc(hint)}</small>` : ''}</span></div></div>${inner}`;

/* Settings → Arrange tabs */
function tabSheet() {
  const L = tabOrder().filter(tabOn);
  openSheet(`<div class="sg form"><b class="ft">Arrange tabs</b><p class="fsub">Move tabs up or down. The new order shows after Tune Tune restarts.</p>
    <div class="grp tabsort">${L.map((k, i) => `<div class="li"><span class="lic" style="background:var(--accent)">${I[TAB_DEF[k][1]]}</span><div class="lb"><span class="lx">${esc(TAB_DEF[k][0])}</span>
      <button class="ib ts-b" data-a="tabmv" data-k="${k}" data-d="-1" aria-label="Move ${esc(TAB_DEF[k][0])} up" ${i ? '' : 'disabled'}><span class="ts-up">${I.chevDown}</span></button>
      <button class="ib ts-b" data-a="tabmv" data-k="${k}" data-d="1" aria-label="Move ${esc(TAB_DEF[k][0])} down" ${i < L.length - 1 ? '' : 'disabled'}>${I.chevDown}</button></div></div>`).join('')}</div>
    <div class="fbtns"><button class="fb" data-a="tabreset">Usual order</button><button class="fb pri" data-a="tabapply">Restart now</button></div></div>`);
}
/* Settings search — also finds options inside Advanced */
let SET_Q = '', SET_CATS = [];
function setSearchWire() {
  const inp = $('#setq'); if (!inp) return;
  inp.value = SET_Q; if (SET_Q) setFilter(SET_Q);
  inp.oninput = () => { SET_Q = inp.value; setFilter(SET_Q); };
}
function setFilter(q) {
  const all = $('#setall'), res = $('#setres'); if (!all || !res) return;
  const words = String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  const old = $('#setnone'); if (old) old.remove();
  if (!words.length) { all.hidden = false; res.innerHTML = ''; return; }
  all.hidden = true;
  const hit = el => { const t = el.textContent.toLowerCase(); return words.every(w => t.includes(w)); };
  const strip = html => { const tmp = document.createElement('div'); tmp.innerHTML = html; while (tmp.firstElementChild && !tmp.firstElementChild.classList.contains('grp-t')) tmp.firstElementChild.remove(); return tmp.innerHTML; };
  let html = '';
  SET_CATS.forEach(c => { try { html += `<div class="sf-cat"><div class="sf-sec">${esc(c[1])}</div>${c[5]()}</div>`; } catch (e) { } });
  try { html += `<div class="sf-cat"><div class="sf-sec">Advanced</div>${strip(renderAdvanced())}</div>`; } catch (e) { }
  res.innerHTML = html;
  if ($('#stor2')) storageNote('#stor2'); if (IS_DESKTOP && $('#srvp')) serverPanel();
  let total = 0;
  [res].forEach(root => root.querySelectorAll('.grp').forEach(g => {
    const tEl = g.previousElementSibling && g.previousElementSibling.classList.contains('grp-t') ? g.previousElementSibling : null;
    const fEl = g.nextElementSibling && g.nextElementSibling.classList.contains('grp-f') ? g.nextElementSibling : null;
    const whole = !!(tEl && hit(tEl)); let shown = 0, rowOn = false;
    [...g.children].forEach(c => {
      const isRow = c.classList.contains('li'); const on = whole || (isRow ? hit(c) : rowOn);   // a slider or choice under a row goes with that row
      if (isRow) rowOn = on;
      c.classList.toggle('sf-hide', !on); if (on) shown++;
    });
    [tEl, g, fEl].forEach(x => x && x.classList.toggle('sf-hide', !shown));
    total += shown;
  }));
  res.querySelectorAll('.sf-cat').forEach(c => c.classList.toggle('sf-hide', !c.querySelector('.grp:not(.sf-hide)')));
  if (!total) res.insertAdjacentHTML('afterend', `<p class="grp-f" id="setnone">No settings match “${esc(q.trim())}”.</p>`);
}
function renderSettings(e = {}) {
  const s = S.settings; const hs = s.homeSections;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || NATIVE;
  const timerVal = Player.sleepSongs ? `After ${plural(Player.sleepSongs, 'song')}` : Player.sleepEnd ? (Player.sleepEnd === 'list' ? 'Playlist end' : 'At end') : Player.sleepAt ? (Player.sleepClock ? clockTime(Player.sleepAt) : `${Math.ceil((Player.sleepAt - Date.now()) / 60000)} min`) : 'Off';
  setTimeout(() => { if ($('#stor2')) storageNote('#stor2'); if (IS_DESKTOP && $('#srvp')) serverPanel(); setSearchWire(); });
  // Settings are grouped into categories, like the Settings app on a phone: tap one to see what's inside
  const CATS = [
    ['profile', 'Profile', 'user', '#bf5af2', S.settings.name || 'Your name', () => sGrp('You', sLi({ icon: 'user', color: '#bf5af2', label: 'Your name', value: S.settings.name || 'Add your name', a: 'setname', chev: true }))],
    ['audio', 'Music & Audio', 'music', '#ff375f', ({ auto: 'Auto', high: 'Highest', normal: 'Normal', saver: 'Data saver' })[s.quality] || '', () => sGrp('Music',
      sLi({ icon: 'globe', color: '#ff375f', label: 'Languages', value: myLangs().slice(0, 3).join(', ') + (myLangs().length > 3 ? ` +${myLangs().length - 3}` : ''), a: 'langs', chev: true }) +
      sLi({ icon: 'bars', color: '#30d158', label: 'Your Replay', a: 'go', extra: 'data-v="coll" data-k="replay"', chev: true }) +
      sRow('Streaming quality', sSeg('quality', [['auto', 'Auto'], ['high', 'Highest'], ['normal', 'Normal'], ['saver', 'Data saver']], s.quality), 'Auto lowers quality on slow or data-saver connections so music never stops') +
      sLi({ icon: 'volHigh', color: '#bf5af2', label: 'Normalize volume', hint: 'Every song plays at a similar loudness', ctl: sSw('normalize', s.normalize) }) +
      sLi({ icon: 'download', color: '#0a84ff', label: 'Preload next song', hint: 'No gaps or buffering between songs', ctl: sSw('preload', s.preload) }) +
      (IS_IOS ? '' : sLi({ icon: 'infinity', color: '#5e5ce6', label: 'Gapless playback', hint: 'Album tracks and live sets flow into each other with no gap (when Crossfade is off)', ctl: sSw('gapless', s.gapless !== false) })) +
      sLi({ icon: 'ban', color: '#ff453a', label: 'Hidden genres & languages', hint: (s.hideTags || []).length ? 'Tap to show one again' : 'Use “Hide songs like this…” in any song’s ••• menu', value: (s.hideTags || []).length ? String(s.hideTags.length) : 'None', a: 'hidetags', chev: true }) +
      (IS_IOS ? '' : `<div class="li"><div class="lb"><span class="lx">Crossfade<small class="lh">Blend the end of one song into the next</small></span><span class="lv" id="v-crossfade">${+s.crossfade ? s.crossfade + ' s' : 'Off'}</span></div></div><div class="pad"><input class="slider" type="range" min="0" max="12" step="1" value="${+s.crossfade || 0}" data-set="crossfade" style="--p:${((+s.crossfade || 0) / 12) * 100}%" aria-label="Crossfade seconds"></div>`)) + sGrp('Playback',
      sLi({ icon: 'eq', color: '#ff9f0a', label: 'Equalizer', value: IS_IOS ? 'Not on iPhone' : s.eqOn ? eqName() : 'Off', a: 'eq', chev: true }) +
      (!IS_IOS && eqPins().length ? `<div class="pad"><div class="chips eqpins">${eqPins().filter(n => eqFind(n)).map(n => `<button class="chip ${s.eqOn && eqName() === n ? 'on' : ''}" data-a="eqp" data-n="${esc(n)}">${I.pin}${esc(n)}</button>`).join('')}</div></div>` : '') +
      sLi({ icon: 'infinity', color: '#30d158', label: 'Autoplay similar songs', ctl: sSw('autoplay', s.autoplay) }) +
      (LISTEN_SERVER ? sLi({ icon: 'user', color: '#5e5ce6', label: 'Live sync for Listen Together', hint: 'Pause, skip and seek follow the person who shared the link. Uses your sync server.', ctl: sSw('ltLive', s.ltLive === true) }) : '') +
      (false && ANDROID_APP ? sLi({ icon: 'phone', color: '#ff9f0a', label: 'Pause for calls & notifications', hint: 'Like Spotify: calls pause the music and it comes back after. Notification sounds lower songs for a moment and briefly pause podcasts. Turn off to keep playing through them.', ctl: sSw('focusSmart', S.settings.focusSmart !== false) }) : '') +
      sLi({ icon: 'phone', color: '#30d158', label: 'Resume after calls', hint: 'Music continues by itself when a phone call or alarm ends', ctl: sSw('autoResume', S.settings.autoResume !== false) }) +
      sLi({ icon: 'mic', color: '#bf5af2', label: 'Mix podcasts with songs', hint: 'Off keeps podcasts and songs in separate queues', ctl: sSw('mixPods', !!S.settings.mixPods) }) +
      (IS_CAP || window.ttDesktop || Notify.webOk ? sRow('Remind me when I’m away', sSeg('remindDays', [[0, 'Off'], [3, '3 days'], [7, '7 days'], [14, '14 days']], Native.remindDays()), 'At most two gentle notifications, then it stays quiet until you listen again') : '') +
      (NATIVE ? sLi({ icon: 'music', color: '#ff375f', label: 'Make Tune Tune your music player', hint: 'Songs you open from files play here', a: 'defaultapp', chev: true }) : '') +
      sLi({ icon: 'volHigh', color: '#ff375f', label: 'Tap sounds', hint: 'Soft musical sounds when you tap, like, add, delete, play or pause', ctl: sSw('tapSound', !!S.settings.tapSound) }) +
      (CAN_BUZZ || IS_IOS ? sLi({ icon: 'pulse', color: '#5e5ce6', label: 'Haptic scroll', hint: 'A soft tick as you scroll through lists', ctl: sSw('crown', !!S.settings.crown) }) : '') +
      sLi({ icon: 'car', color: '#0a84ff', label: 'Car Mode in landscape', hint: 'Phones switch to big Car Mode controls when turned sideways', ctl: sSw('landCar', S.settings.landCar) }) +
      sLi({ icon: 'timer', color: '#5e5ce6', label: 'Sleep Timer', value: timerVal, a: 'sleep', chev: true }) +
      sLi({ icon: 'speed', color: '#0a84ff', label: 'Music speed', value: Player.rate + '×', a: 'speed', chev: true }) +
      sLi({ icon: 'radio', color: '#ff375f', label: 'Region', ctl: `<select class="sel" data-set="country" aria-label="Region">${COUNTRIES.map(([c, n]) => `<option value="${c}" ${s.country === c ? 'selected' : ''}>${n}</option>`).join('')}</select>` }))],
    ['sources', 'Music Sources', 'server', '#30d158', '', () => sGrp('Music sources',
      (WORKERS_ON ? sLi({ icon: 'server', color: Src.on() ? '#30d158' : '#8e8e93', label: 'My server', hint: Src.on() ? 'On · free sources, then backup servers, then your own server, then your tunetune-config server, then YouTube' : 'Off · free sources, then backup servers, then YouTube. Turn on to try your server before YouTube.', ctl: sSw('ownSrc', Src.on()) }) +
      sLi({ icon: 'link', color: '#0a84ff', label: 'Your own music server', value: s.proxy ? (SHOW_SERVER_URLS ? hostOf(s.proxy) : 'Saved') : 'Set up', a: 'setproxy', chev: true }) : '') +
      (Player.cur ? sLi({ label: 'Now playing from', value: (srcInfo() || {}).title || '—', a: 'srcinfo', chev: true }) : '') +
      sLi({ icon: 'pulse', color: '#30d158', label: 'Test music sources', a: 'testsrc', chev: true }),
      WORKERS_ON ? 'Tune Tune always looks for a free, ad-free source first. Your servers are only a backup when they’re switched on.' : 'Tune Tune uses free, ad-free sources first, then YouTube.')],
    ['player', 'Player', 'play', '#ff9f0a', '', () => sGrp('Player',
      sLi({ icon: 'disco', color: '#bf5af2', label: 'Party Mode button', hint: 'Shown for songs, next to Share', ctl: sSw('btnParty', S.settings.btnParty !== false) }) +
      sLi({ icon: 'eq', color: '#ff9f0a', label: 'Equalizer button', hint: IS_IOS ? 'Hidden on iPhone and iPad: Apple doesn’t let web apps change the sound. You can still show it.' : 'In the bar under the player', ctl: sSw('btnEq', showEq()) }) +
      (CAN_AIRPLAY || CAN_CAST ? sLi({ icon: CAN_AIRPLAY ? 'airplay' : 'cast', color: '#0a84ff', label: (CAN_AIRPLAY ? 'AirPlay' : 'Cast') + ' button', hint: 'Send music to speakers and TVs', ctl: sSw('btnCast', S.settings.btnCast !== false) }) : '') +
      sLi({ icon: 'info', color: '#5e5ce6', label: 'Info button on artwork', hint: 'A small ⓘ for song or episode details', ctl: sSw('btnInfo', S.settings.btnInfo !== false) }) +
      sLi({ icon: 'mic', color: '#ff375f', label: 'Karaoke button in lyrics', hint: 'Turn the vocals down and sing along (songs only)', ctl: sSw('karaokeLyr', S.settings.karaokeLyr !== false) }) +
      sLi({ icon: 'expand', color: '#30d158', label: 'Rolling titles', hint: 'Long titles and names scroll; tap to go back to the start', ctl: sSw('roll', S.settings.roll !== false) }),
      'Hidden buttons stay in the ••• menu of the player.')],
    ['podcasts', 'Podcasts', 'mic', '#bf5af2', '', () => sGrp('Podcasts',
      sRow('Podcast speed', sSeg('podSpeed', [[1, '1×'], [1.25, '1.25×'], [1.5, '1.5×'], [1.75, '1.75×'], [2, '2×']], s.podSpeed)) +
      sRow('Skip back', sSeg('podBack', [[5, '5 s'], [10, '10 s'], [15, '15 s'], [30, '30 s']], s.podBack)) +
      sRow('Skip forward', sSeg('podFwd', [[10, '10 s'], [15, '15 s'], [30, '30 s'], [45, '45 s'], [60, '60 s']], s.podFwd)))],
    ['tabs', 'Home & Tabs', 'home', '#0a84ff', '', () => sGrp('Home & tabs',
      sLi({ icon: 'music', color: '#ff375f', label: 'Songs on Home', hint: 'Recently played, quick picks, charts, languages and moods', ctl: sSw('homeSongs', s.homeSongs !== false) }) +
      sLi({ icon: 'mic', color: '#bf5af2', label: 'Podcasts on Home', hint: 'Continue listening, recently played and downloaded episodes', ctl: sSw('homePods', s.homePods !== false) }) +
      sLi({ icon: 'music', color: '#ff2d55', label: 'Songs tab', hint: 'A tab just for music — your songs, mixes and search as you type', ctl: sSw('tabSongs', s.tabSongs !== false) }) +
      sLi({ icon: 'radio', color: '#30d158', label: 'Radio tab', hint: 'Live radio with an FM and AM tuner, next to Library', ctl: sSw('tabRadio', !!s.tabRadio) }) +
      sLi({ icon: 'grip', color: '#8e8e93', label: 'Arrange tabs', value: tabOrder().filter(tabOn).map(k => TAB_DEF[k][0]).join(', '), a: 'tabsort', chev: true }) +
      sLi({ icon: 'play', color: '#0a84ff', label: 'Continue listening (songs) on Home', hint: 'Pick your queue up where you left off', ctl: sSw('homeCont', s.homeCont !== false) }) +
      sLi({ icon: 'pin', color: '#ff9f0a', label: 'Pinned on Home', hint: 'Podcasts, playlists and mixes you pin', ctl: sSw('homePins', s.homePins !== false) }) +
      sLi({ icon: 'mic', color: '#5e5ce6', label: 'Your podcasts first', hint: 'Recently listened, downloaded and your show mixes at the top of Podcasts', ctl: sSw('podMine', s.podMine !== false) }) +
      sLi({ icon: 'explore', color: '#ff375f', label: 'Songs to browse in Search', ctl: sSw('exploreSongs', s.exploreSongs !== false) }) +
      sLi({ icon: 'mic', color: '#bf5af2', label: 'Podcasts to browse in Search', ctl: sSw('explorePods', s.explorePods !== false) }) +
      sLi({ icon: 'radio', color: '#30d158', label: 'Radio to browse in Search', ctl: sSw('exploreRadio', s.exploreRadio !== false) }) +
      sLi({ icon: 'ban', color: '#ff453a', label: 'Ad-free sources first', hint: 'Hides YouTube-only shelves; songs play from clean, ad-free sources that keep playing when the screen locks — YouTube only as a last resort', ctl: sSw('cleanFirst', s.cleanFirst !== false) }),
      'Songs and podcasts stay apart unless “Mix podcasts with songs” is on. At least one of each pair stays on.') + sGrp('Home screen',
      sRow('Open the app on', sSeg('startTab', tabOrder().filter(tabOn).map(k => [k, TAB_DEF[k][0]]), s.startTab === 'explore' ? 'search' : s.startTab)) +
      [['mixes', 'Daily Mixes'], ['following', 'Artists you follow'], ['langs', 'Your languages'], ['chart', 'Top hits worldwide'], ['radio', 'Radio on Home'], ['podcasts', 'Popular podcasts'], ['free', 'Free & independent'], ['moods', 'Moods & moments']]
        .map(([k, l]) => sLi({ label: l, ctl: sSw('home.' + k, hs[k]) })).join(''),
      'Choose what shows on your Home page.')],
    ['look', 'Appearance', 'sparkle', '#5e5ce6', ({ auto: 'Automatic', light: 'Light', dark: 'Dark' })[s.theme] || 'Theme', () => sGrp('Appearance',
      sSeg('theme', [['auto', 'Automatic'], ['light', 'Light'], ['dark', 'Dark']], s.theme) +
      `<div class="sws" role="group" aria-label="Accent color">${ACCENTS.map(c => `<button class="swc ${s.accent === c ? 'on' : ''}" style="--c:${c}" data-a="accent" data-c="${c}" aria-label="Accent color ${c}"></button>`).join('')}</div>` +
      sRow('Display size', sSeg('zoom', [[0.9, 'Small'], [1, 'Default'], [1.1, 'Large'], [1.2, 'Larger']], s.zoom)) +
      sRow('Lyrics size', sSeg('lyricsSize', [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']], s.lyricsSize)) +
      sLi({ icon: 'sparkle', color: '#ff375f', label: 'Animations', ctl: sSw('motion', s.motion) }) +
      sLi({ icon: 'music', color: '#bf5af2', label: 'Opening animation', hint: 'The Tune Tune logo when the app starts', ctl: sSw('splash', S.settings.splash !== false) }) +
      sLi({ icon: 'wave', color: '#5e5ce6', label: 'Moving Now Playing background', ctl: sSw('animBg', s.animBg) }) +
      sLi({ icon: 'eye', color: '#ff9f0a', label: 'Show audio quality badge', ctl: sSw('badge', s.badge) }) +
      (CAN_BUZZ || IS_IOS ? sLi({ icon: 'pulse', color: '#30d158', label: 'Vibration feedback', ctl: sSw('haptics', s.haptics) }) : ''))],
    ['privacy', 'Library & Privacy', 'clock', '#8e8e93', '', () => sGrp('Library & privacy',
      sLi({ icon: 'clock', color: '#8e8e93', label: 'Pause listening history', hint: 'New plays won’t be added to Recently Played', ctl: sSw('pauseHistory', s.pauseHistory) }) +
      sLi({ icon: 'ban', color: '#ff453a', label: 'Hide explicit songs', ctl: sSw('hideExplicit', s.hideExplicit) }) +
      sLi({ icon: 'heart', color: '#ff375f', label: 'Auto-download favorites', hint: 'Songs you favorite are saved for offline', ctl: sSw('smartDl', s.smartDl) }) +
      (S.history.length ? sLi({ label: 'Clear Listening History', danger: true, a: 'clearHist' }) : '') +
      (S.searches.length ? sLi({ label: 'Clear Search History', danger: true, a: 'clearRecent' }) : ''))],
    ['storage', 'Storage & Offline', 'download', '#30d158', `${plural(S.downloads.length, 'download')}`, () => sGrp('Offline',
      sLi({ icon: 'music', color: '#30d158', label: 'Offline songs', hint: 'Show songs ready offline', ctl: sSw('offSongs', s.offSongs !== false) }) +
      sLi({ icon: 'mic', color: '#bf5af2', label: 'Offline podcasts', hint: 'Show episodes ready offline (when podcasts aren’t mixed with songs)', ctl: sSw('offPods', s.offPods !== false) }),
      'Downloads are kept safely on this device and survive app updates.') + sGrp('Storage',
      sLi({ icon: 'download', color: '#30d158', label: 'Downloaded', value: String(S.downloads.length), a: 'go', extra: 'data-v="coll" data-k="downloads"', chev: true }) +
      sLi({ icon: 'folder', color: '#8e8e93', label: 'On This Device', value: String(S.locals.length), a: 'go', extra: 'data-v="coll" data-k="locals"', chev: true }) +
      sLi({ icon: 'home', color: '#0a84ff', label: 'Show “Ready offline” on Home', ctl: sSw('savedCard', S.settings.savedCard !== false) }) +
      sLi({ icon: 'wifiOff', color: '#8e8e93', label: 'Offline suggestions', hint: 'A small note when you lose internet', ctl: sSw('offlineTips', S.settings.offlineTips !== false) }) +
      sLi({ icon: 'save', color: '#30d158', label: 'Save songs you play for offline', hint: `Keeps your last ${S.settings.autoSaveMax || 30} played songs on this device so they play without internet`, ctl: sSw('autoSave', S.settings.autoSave) }) +
      ((S.cached || []).length ? sLi({ label: `Saved for offline: ${plural(S.cached.length, 'song')}`, value: fmtBytes((S.cached || []).reduce((a, x) => a + (x.size || 0), 0)), a: 'clearOffline' }) : '') +
      sLi({ label: 'Checking storage…', small: true, id: 'stor2' }) +
      sLi({ icon: 'trash', color: '#8e8e93', label: 'Clear Cache', hint: 'Frees space; pages reload fresh', a: 'clearcache' }) +
      (S.downloads.length ? sLi({ label: 'Remove All Downloads', danger: true, a: 'clearDl' }) : ''))],
    ['devices', IS_DESKTOP ? 'Home Server' : 'Install App', IS_DESKTOP ? 'server' : 'download', '#0a84ff', '', () => (IS_DESKTOP ? sGrp('Home Server', '<div id="srvp"><div class="spin"></div></div>', 'Your iPhone, iPad and other devices can use this computer to play clean, ad-free YouTube Music audio that keeps playing with the screen locked. Keep this app open (it can sit in the tray).')
      : '') + (standalone ? '' : sGrp('App', sLi({ img: 'icons/icon-192.png', label: `Install ${TITLE}`, a: 'install', chev: true }),
      IS_IOS ? 'On iPhone and iPad: tap Share, then Add to Home Screen.' : 'Install for a full-screen app with lock-screen and headphone controls.'))],
    ...(window.TTX ? [TTX.settingsCat()] : []),
    ['about', 'About & Advanced', 'info', '#8e8e93', VER, () => sGrp('More', sLi({ icon: 'gear', color: '#8e8e93', label: 'Advanced', a: 'go', extra: 'data-v="advanced"', chev: true }) +
      sLi({ label: TITLE, hint: TAGLINE, small: false }) +
      sLi({ icon: 'sparkle', color: '#ff375f', label: 'Show page tips', hint: 'A quick walk-through of Home, then each page offers its tips once', a: 'tourstart', chev: true }) +
      sLi({ icon: 'sparkle', color: '#ff9f0a', label: 'Hidden surprises', hint: 'Tap for a hint', value: `${Eggs.count()} of ${Object.keys(EGGS).length} found`, a: 'egghint' }) +
      sLi({ icon: 'globe', color: '#0a84ff', label: 'Explore our other apps', hint: 'Free apps & extensions by H24 Creationz', a: 'openurl', extra: `data-u="${PRODUCTS_URL}"`, chev: true }) +
      sLi({ label: 'Version', value: VER + (IS_DESKTOP ? ' · Desktop' : IS_CAP ? ' · Android' : Server.ok ? ' · Home Server' : ' · Web') }) +
      sLi({ icon: 'grip', color: '#8e8e93', label: 'Shortcuts & gestures', a: 'keys', chev: true }),
      `${TITLE} is free, with no account and no ads of its own. Lyrics: LRCLIB · Radio: Radio Browser · Podcasts: Apple Podcasts directory · Independent music: Audius.`)],
  ].filter(c => c[0] !== 'devices' || IS_DESKTOP || !standalone);
  SET_CATS = CATS;
  const cat = CATS.find(c => c[0] === e.k);
  if (cat) return header(cat[1]) + cat[5]() + '<div style="height:24px"></div>';
  const row = c => sLi({ icon: c[2], color: c[3], label: c[1], value: c[4] || undefined, a: 'go', extra: `data-v="settings" data-k="${c[0]}"`, chev: true });
  const pick = (...k) => CATS.filter(c => k.includes(c[0])).map(row).join('');
  return header('Settings') +
    `<div class="sbar setbar"><label class="sfield">${I.search}<input id="setq" type="search" placeholder="Search settings" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-label="Search settings"></label></div><div id="setall">` +
    sGrp('Account', pick('profile')) + sGrp('Listening', pick('audio', 'sources', 'player', 'podcasts')) + sGrp('Look & feel', pick('tabs', 'look')) + (window.TTX ? sGrp('Extras', pick('extras')) : '') +
    sGrp('Your data', pick('privacy', 'storage', 'devices')) + sGrp('More', pick('about')) +
    '</div><div id="setres"></div><div style="height:24px"></div>';
}
function renderAdvanced() {
  const s = S.settings;
  const engine = IT.ok ? (Server.ok && !NATIVE ? 'Home Server' : 'Direct') : 'Public mirrors';
  const mirror = (Mirrors.best.piped || Mirrors.best.inv || '').replace(/^https?:\/\//, '') || 'Chosen automatically';
  return header('Advanced') +
    sGrp('Music sources',
      sLi({ label: 'Use YouTube’s player as a last resort', hint: 'Only for songs no clean source has. Can show ads and pauses when locked.', ctl: sSw('ytPlayer', s.ytPlayer) }) +
      sLi({ icon: 'pulse', color: '#30d158', label: 'Free route in use', hint: JSA.via && !JSA.down() ? Src.describe({ tier: 'free', relay: JSA.via }) : SvC.best ? Src.describe({ tier: 'free', relay: SvC.best }) : JSA.down() ? 'Busy — retrying soon' : 'Checking…' }) +
      sLi({ icon: 'globe', color: '#30d158', label: 'Free sources', hint: `${JSA.relays('free').filter(p => p.id !== 'direct').length} relays · ${SvC.list('free').length} JioSaavn servers · YouTube mirrors found automatically · ${routeSummary()}` }) +
      sLi({ icon: 'globe', color: '#0a84ff', label: 'Backup free sources', hint: 'tunetune-sources.json · always on, tried after the free sources · ' + (!BK.p ? 'loading…' : BK.found ? `${JSA.relays('backup').length} relays · ${SvC.list('backup').length} JioSaavn servers · ${BK.piped.length + BK.inv.length} mirrors` : 'not on this site') + (JSA.viaB ? ' · last used: ' + Src.describe({ tier: 'backup', relay: JSA.viaB }) : '') }) +
      (WORKERS_ON || RELAYS_ON ? sLi({ icon: 'server', color: '#5e5ce6', label: 'Backup servers', hint: 'tunetune-sources.json → backupServers · used only after every free source failed', value: !BK.p ? '—' : JSA.relays('mine').length ? plural(JSA.relays('mine').length, 'server') : 'None' }) : '') +
      JSA.relays('mine').map(p => sLi({ label: p.name, small: true, hint: `${hostHint(p.host)}${Use.n('r:' + p.id)}${p.cap ? ' of ' + p.cap : ''} used today on this device`, value: Use.full('r:' + p.id, p.cap) ? 'Paused till tomorrow' : Date.now() < (JSA.limitUntil[p.id] || 0) ? 'Reached its limit' : JSA.bad(p) ? 'Not answering' : (Src.last.tier === 'mine' && Src.last.relay === p.id) ? 'In use' : 'Ready' })).join('') +
      (WORKERS_ON ? sLi({ icon: 'server', color: Src.on() ? '#30d158' : '#8e8e93', label: 'My server', hint: 'Only used after every free source failed, before YouTube', ctl: sSw('ownSrc', Src.on()) }) +
      sLi({ label: 'tunetune-config.json', value: !CFG.p ? '—' : CFG.found ? (CFG.servers.length ? `${plural(CFG.servers.length, 'server')}${Src.on() ? ' · ' + srvState(Src.state.cfg) : ' · off'}` : 'Free sources only') : 'Not on this site' }) +
      CFG.servers.map(s => sLi({ label: s.name, small: true, hint: `${hostHint(s.host)}tried last · used ${Src.usedToday('cfg')}× today`, value: !Src.on() ? 'Off' : JSA.bad({ id: s.id, srv: true }) ? 'Not answering' : (Src.last.tier === 'cfg' && Src.last.relay === s.id) ? 'In use' : 'Ready' })).join('') +
      sLi({ label: 'Your own music server', hint: 'Free Cloudflare Worker' + (s.proxy ? ` · used ${Src.usedToday('own')}× today` : ''), value: s.proxy ? (Src.on() ? srvState(Src.state.own) : 'Saved · off') : 'Set up', a: 'setproxy', chev: true }) +
      sLi({ label: 'Your JioSaavn API', value: s.saavn ? (SHOW_SERVER_URLS ? hostOf(s.saavn) : 'Saved') : 'None', a: 'setsaavn', chev: true }) : ''),
      'Songs play as clean audio from JioSaavn (up to 320 kbps). Lyrics: LRCLIB · Podcasts: Apple Podcasts directory · Radio: Radio Browser.') +
    sGrp('Playback engine', sSeg('engine', [['auto', 'Automatic'], ['player', 'YouTube player'], ['audio', 'Audio only']], s.engine) +
      sLi({ label: 'Last song played via', value: viaLabel(Player.via) }) + sLi({ label: 'Catalog', value: engine }) + sLi({ label: 'Mirror in use', value: mirror }) +
      sLi({ label: 'Test music sources', a: 'testsrc', chev: true }),
      'Automatic always picks the cleanest working source. Audio only never uses YouTube’s player.') +
    sGrp('Connections',
      sLi({ label: 'Home Server address', value: s.server ? s.server.replace(/^https?:\/\//, '') : 'Auto', a: 'connectsrv', chev: true }) +
      sLi({ label: 'Custom mirror', value: s.mirror ? s.mirror.replace(/^https?:\/\//, '') : 'None', a: 'setmirror', chev: true }) +
      sLi({ label: 'Android app download link', value: s.apkUrl ? 'Custom' : (releasesBase() ? 'Automatic' : 'Not set'), a: 'setapk', chev: true })) +
    sGrp('Your data',
      sLi({ icon: 'share', color: '#0a84ff', label: 'Export Backup', a: 'exportData', chev: true }) +
      sLi({ icon: 'upload', color: '#0a84ff', label: 'Import Backup', a: 'importData', chev: true }) +
      sLi({ label: 'Error log', value: String(LOG.length), a: 'errlog', chev: true }) +
      sLi({ label: 'Reset Tune Tune', danger: true, a: 'resetAll' }),
      'Backups include favorites, playlists, podcasts, history, stats and settings. Use them to move your library between devices.') + '<div style="height:24px"></div>';
}
let qrLib = null;
function loadQR() {
  if (qrLib) return qrLib;
  qrLib = new Promise(res => { if (window.QRCode) return res(true); const sc = document.createElement('script'); sc.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js'; sc.onload = () => res(!!window.QRCode); sc.onerror = () => res(false); document.head.appendChild(sc); setTimeout(() => res(!!window.QRCode), 6000); });
  return qrLib;
}
async function serverPanel() {
  const box = $('#srvp'); if (!box || !window.ttDesktop || !window.ttDesktop.server) return;
  let info = {}; try { info = await window.ttDesktop.server(); } catch (e) { }
  const addr = (info.addresses || [])[0] || '';
  box.innerHTML = sLi({ icon: 'server', color: info.enabled ? '#30d158' : '#8e8e93', label: 'Share music to phones & tablets', ctl: `<label class="sw"><input type="checkbox" id="srvon" ${info.enabled ? 'checked' : ''}><span></span></label>` }) +
    (info.enabled && addr ? `<div class="srv"><div id="qr" class="qr"></div><div class="srv-t"><b>On your iPhone or iPad</b><span>Connect to the same Wi-Fi, scan this code with the Camera, then tap Share → Add to Home Screen.</span><code class="selectable">${esc(addr)}</code>${(info.addresses || []).slice(1).map(x => `<code class="selectable">${esc(x)}</code>`).join('')}<button class="btn sm ghost" data-a="copysrv" data-u="${esc(addr)}">${I.copy}Copy address</button></div></div>` : info.enabled ? sLi({ label: 'Not connected to a network', small: true }) : '');
  if (info.enabled && addr && await loadQR()) { const q = $('#qr'); if (q) { q.innerHTML = ''; try { new window.QRCode(q, { text: addr, width: 132, height: 132, colorDark: '#000000', colorLight: '#ffffff' }); } catch (e) { } } }
}
// “3 of 17 working” — from the remembered route health
function routeSummary() {
  const ids = [...JSA.relays('free').filter(p => p.id !== 'direct' || NATIVE).map(p => 'r:' + p.id), ...JSA.relays('backup').map(p => 'r:' + p.id), ...SvC.list('free').map(b => 's:' + b.base), ...SvC.list('backup').map(b => 's:' + b.base)];
  const ok = ids.filter(i => Health.state(i) === 'ok').length, down = ids.filter(i => Health.state(i) === 'down').length;
  return ok || down ? `${ok} working, ${down} down right now` : 'not checked yet';
}
const srvState = s => s === 'ok' ? 'Working' : s === 'down' ? 'Not answering' : 'On';
const VIEWS = { songs: renderSongs, advanced: renderAdvanced, home: renderHome, explore: renderExplore, search: renderSearch, radio: renderRadio, podcasts: renderPodcasts, library: renderLibrary, coll: renderColl, settings: renderSettings };

/* ================= actions ================= */
const listOf = d => REG.get(d.l);
const Actions = {
  play(el, d) {
    const L = listOf(d); if (!L) return; const t = L.tracks[+d.i]; if (!t) return;
    if (Player.cur && Player.cur.id === t.id && Player.loaded && !Player.el.paused) { openNP(); return; }
    Player.playList(L.tracks, +d.i, L.meta.from || '');
    if (nav.tab === 'search' && cv().q) saveSearch(cv().q);
  },
  more(el, d) { const L = listOf(d); const t = L && L.tracks[+d.i]; if (t) trackMenu(t, { ...L.meta, idx: +d.i }); },
  playAll(el, d) { const L = listOf(d); if (L && L.tracks.length) Player.playList(L.tracks, 0, L.meta.from, false); },
  shufAll(el, d) { const L = listOf(d); if (L && L.tracks.length) Player.playList(L.tracks, Math.floor(Math.random() * L.tracks.length), L.meta.from, true); },
  go(el, d) { go(d.v, { k: d.k, g: d.g, id: d.id, title: d.title, art: d.art }); },
  openc(el, d) { const c = REGC.get(d.c); if (!c) return; if (c.kind === 'podcast') go('coll', { k: 'pod', c, title: c.title }); else go('coll', { k: 'yt', c, title: c.title }); },
  podcat(el, d) { go('coll', { k: 'podcat', q: d.q, title: d.q }); },
  gopod() { switchTab('podcasts'); },
  karaoke() { karaokeToggle(); },
  addmix() { const e = cv(); const c = e && e.c; if (!c) return; Mixes.addSheet(e.k === 'pod' ? { ...c, kind: 'podcast' } : { ...c, kind: c.kind || 'artist' }); },
  newmix() {
    actionSheet({ head: textHead('New mix', 'A mix keeps itself up to date with new songs or episodes'), acts: [
      { label: 'Artist mix (songs)', icon: 'user', fn: async () => { const m = await Mixes.create('artists', null); if (m) { go('coll', { k: 'amix', id: m.id }); setTimeout(() => Mixes.addMore(m), 400); } } },
      { label: 'Show mix (podcasts)', icon: 'mic', fn: async () => { const m = await Mixes.create('shows', null); if (m) { go('coll', { k: 'amix', id: m.id }); setTimeout(() => Mixes.addMore(m), 400); } } }] });
  },
  async newartistmix() { const m = await Mixes.create('artists', null); if (m) { go('coll', { k: 'amix', id: m.id }); setTimeout(() => Mixes.addMore(m), 400); } },
  sgpick(el, d) { const i = $('#sgq'); if (i) { i.value = d.q; i.dispatchEvent(new Event('input')); } },
  async newshowmix() { const m = await Mixes.create('shows', null); if (m) { go('coll', { k: 'amix', id: m.id }); setTimeout(() => Mixes.addMore(m), 400); } },
  mxf(el, d) { const e = cv(); e.f = d.x; softRender(); },
  mxs(el, d) { const e = cv(); e.s = d.x; e.mood = ''; softRender(); },
  mxm(el, d) { const e = cv(); e.mood = e.mood === d.x ? '' : d.x; softRender(); },
  mxpick(el, d) {
    const m = Mixes.pickFor, x = (Mixes.res || [])[+d.i]; if (!m || !x) return;
    if (m.items.some(y => y.id === String(x.id))) return toast(`${x.title} is already in ${m.title}`);
    const before = m.items.length; Mixes.add(m, x);
    if (m.items.length > before) { const a = el.querySelector('.mxr-add'); if (a) { a.innerHTML = I.check; a.classList.add('on'); } }
  },
  pinhome() { pinToggle(curPin()); },
  mxpin() { const m = Mixes.get(cv().id); if (!m) return; m.pinned = !m.pinned; save(); buzz(); toast(m.pinned ? 'Pinned to Home' : 'Removed from Home'); softRender(); },
  mxshare() { const m = Mixes.get(cv().id); if (m) Mixes.share(m); },
  mxadd() { const m = Mixes.get(cv().id); if (m) Mixes.addMore(m); },
  mixmenu() {
    const m = Mixes.get(cv().id); if (!m) return;
    actionSheet({ head: textHead(m.title, m.kind === 'shows' ? 'Show mix' : 'Artist mix'), acts: [
      { label: m.kind === 'shows' ? 'Add a show' : 'Add an artist', icon: 'plus', fn: () => Mixes.addMore(m) },
      m.items.length && { label: m.kind === 'shows' ? 'Remove a show' : 'Remove an artist', icon: 'minus', fn: () => actionSheet({ head: textHead('Remove from ' + m.title), acts: m.items.map(x => ({ label: x.title, icon: 'minus', fn: () => { m.items = m.items.filter(y => y.id !== x.id); save(); softRender(); toast('Removed ' + x.title); } })) }) },
      { label: 'Rename', icon: 'edit', fn: async () => { const n = await ask('Rename mix', 'Name', m.title, 'Save'); if (n) { m.title = String(n).trim().slice(0, 60) || m.title; save(); softRender(); } } },
      { label: m.pinned ? 'Unpin from Home' : 'Pin to Home', icon: 'pin', fn: () => Actions.mxpin() },
      { label: 'Share', icon: 'share', fn: () => Mixes.share(m) },
      { label: 'Delete mix', icon: 'trash', danger: true, fn: () => confirmSheet(`Delete “${m.title}”?`, 'Downloaded songs and episodes stay on this device.', 'Delete', () => { Mixes.remove(m); toast('Mix deleted'); history.back(); }) }] });
  },
  podfollow(el) {
    const c = cv().c; if (!c) return; const i = S.pod.follows.findIndex(x => x.id === c.id);
    if (i >= 0) { S.pod.follows.splice(i, 1); toast('Unfollowed'); } else { S.pod.follows.unshift({ kind: 'podcast', id: c.id, title: c.title, sub: c.sub || '', art: c.art || '', source: 'pod' }); toast(`Following ${c.title}`); }
    save(); buzz(); el.innerHTML = i >= 0 ? I.plus + 'Follow' : I.check + 'Following';
  },
  followart() {
    const c = cv().c; if (!c) return; const i = S.artists.findIndex(x => x.id === c.id);
    if (i >= 0) { S.artists.splice(i, 1); toast('Unfollowed'); } else { S.artists.unshift({ kind: 'artist', id: c.id, title: cv().title || c.title, sub: 'Artist', art: c.art || '', source: c.source || 'yt' }); toast(`Following ${cv().title || c.title}`); }
    save(); buzz(); softRender();
  },
  mix(el, d) { const c = REGC.get(d.c); if (c) go('coll', { k: 'mix', seed: c.t, title: d.title || `${c.title} Mix` }); },
  skipb() { Player.seek(Player.el.currentTime - (+S.settings.podBack || 15)); }, skipf() { Player.seek(Player.el.currentTime + (+S.settings.podFwd || 30)); },
  async qsave() { if (!Player.queue.length) return; const n = await ask('Save queue as playlist', 'Playlist name', Player.from || 'My Queue', 'Save'); if (n) { newPlaylist(n, Player.queue); toast(`Saved “${n}”`); } },
  async importpl() {
    const v = await ask('Import a YouTube playlist', 'Paste a YouTube or YouTube Music playlist link', '', 'Import'); if (!v) return;
    const m = v.match(/[?&]list=([\w-]+)/) || v.match(/browse\/VL([\w-]+)/) || v.match(/^((?:PL|OLAK5uy_|RD|LL)[\w-]+)$/);
    const id = m ? m[1] : '';
    if (!id) return toast('That doesn’t look like a playlist link');
    toast('Importing…');
    try {
      const r = await YT.collection({ kind: 'playlist', id, plId: id, title: 'Imported playlist', source: 'yt' });
      if (!r.tracks || !r.tracks.length) throw new Error('empty');
      const { p, isNew } = saveList('yt:playlist:' + id, r.title || 'Imported playlist', r.tracks, true); toast(isNew ? `Imported ${plural(r.tracks.length, 'song')}` : `“${p.name}” is already in your Library`); go('coll', { k: 'playlist', id: p.id });
    } catch (e) { toast('Couldn’t import that playlist right now'); }
  },
  getapp() { const b = releasesBase(); if (b) window.open(b + '/download/TuneTune-Android.apk', '_blank', 'noopener'); else toast('Build the Android app with GitHub Actions — see the README'); },
  getdesk() { const b = releasesBase(); if (b) window.open(b, '_blank', 'noopener'); else toast('Build the desktop app with GitHub Actions — see the README'); },
  hideapp() { S.settings.hideAppCard = true; save(); const c = $('.appcard'); if (c) c.remove(); },
  lang(el, d) { go('coll', { k: 'lang', l: d.l, title: d.l }); },
  mood(el, d) { go('coll', { k: 'mood', m: d.m, title: d.m }); },
  moodradio(el, d) { buzz(); if (d.m) Stations.moodStart(d.m); else moodRadioSheet(); },
  carpack() { buzz(); CarPack.sheet(); },
  chart(el, d) { go('coll', { k: 'chart', r: d.r, title: d.title || 'Charts' }); },
  smix(el, d) { const q = String(d.q || '').trim(); if (q) go('coll', { k: 'smix', q, title: `${titleCase(q)} Mix` }); },
  smixsave() {
    const e = cv(); if (!e || !e.tracks || !e.tracks.length) return;
    const name = `${titleCase(e.q)} Mix`, same = plNamed(name);
    if (same) { toast(`“${name}” is already in your Library`); return; }
    newPlaylist(name, e.tracks.slice(0, 50)); toast(`Saved “${name}” to your Library`); buzz();
  },
  ytcat(el, d) { go('coll', { k: 'ytcat', p: d.p, title: d.title }); },
  // The ‹ Back button follows the browser history (so Android's back gesture and the button agree). Browsers may skip a
  // history step that wasn't made by a tap — then nothing happens, so after a moment the page is popped directly.
  back() {
    const tab = nav.tab, n = nav.stacks[tab].length; if (n < 2) return;
    backWait = 1; history.back();
    setTimeout(() => { if (!backWait) return; backWait = 0; if (nav.tab === tab && nav.stacks[tab].length === n) { popView(); lateBack = Date.now(); } }, 380);
  },
  toggle() { Player.toggle(); }, next() { Player.next(); }, prev() { Player.prev(); },
  opennp() { openNP(); }, npclose() { closeNP(); },
  shuffle() {
    if (!Player.shuffle) { Player.setShuffle(true); if (!S.smartTip) { S.smartTip = 1; save(); setTimeout(() => toast('Shuffle on — tap again for Smart Shuffle ✦, which mixes in songs you might like', { ms: 5200 }), 1300); } }
    else if (!Player.smart) Player.setSmart(true); else Player.setShuffle(false);
  }, repeat() { Player.cycleRepeat(); },
  autoplay() { S.settings.autoplay = !S.settings.autoplay; save(); renderQueue(); toast(S.settings.autoplay ? 'Autoplay on' : 'Autoplay off'); },
  nplike() { if (Player.cur) toggleLike(Player.cur); },
  contsongs() {
    const P = Player; if (!P.cur) return;
    if (!P.loaded) P.load(true, P.resumeAt || 0); else if (P.el.paused) P.toggle();
    openNP();
  },
  randalbum() { randomAlbum(); },
  hidetags() {
    const L = S.settings.hideTags || [];
    if (!L.length) return toast('Nothing hidden — use “Hide songs like this…” in a song’s ••• menu');
    actionSheet({ head: textHead('Hidden genres & languages', 'Tap one to show it again'), acts: L.map(x => ({ label: `Show ${x.replace(/^./, c => c.toUpperCase())} again`, icon: 'eye', fn: () => { S.settings.hideTags = (S.settings.hideTags || []).filter(y => y !== x); save(); toast('Showing it again'); softRender(); } })) });
  },
  plsort(el, d) { const e = cv(), p = S.playlists.find(x => x.id === e.id); if (!p) return; p.sort = d.x === 'custom' ? undefined : d.x; save(); softRender(); },
  qlike(el, d) { const t = Player.queue.find(x => x.id === d.id) || (Player.cur && Player.cur.id === d.id ? Player.cur : null); if (!t) return; toggleLike(t); renderQueue(); },
  podorder(el, d) { S.settings.podOrder = d.x === 'older' ? 'older' : 'newer'; save(); buzz(); toast(d.x === 'older' ? 'Older episodes next' : 'Newer episodes next'); if (Player.cur) podFollow(Player.cur, true); renderQueue(); },
  npmore() { if (Player.cur) trackMenu(Player.cur, { np: true }); },
  npartist() {
    const t = Player.cur; if (!t) return;
    if (t.source === 'podcast' && t.podId) { closeNP(); setTimeout(() => go('coll', { k: 'pod', c: { kind: 'podcast', id: t.podId, title: t.artist, art: t.artLarge || t.art, source: 'pod' }, title: t.artist }), 380); return; }
    if (t.live) return;
    artistsSheet(t);
  },
  async aropen(el, d) {
    const a = arSheet[+d.i]; if (!a) return;
    const r = await arResolve(a); if (!r) { toast(`Couldn’t find ${a.name}’s page`); return; }
    closeSheet(); const open = () => openArtistPage(r);
    if (npOpen) { closeNP(); setTimeout(open, 380); } else setTimeout(open, 60);
  },
  async arfollow(el, d) {
    const i = +d.i, a = arSheet[i]; if (!a) return;
    const at = artFollowIdx(a);
    if (at >= 0) { S.artists.splice(at, 1); toast(`Unfollowed ${a.name}`); }
    else {
      const r = await arResolve(a); if (!r) { toast(`Couldn’t find ${a.name}’s page`); return; }
      if (artFollowIdx(r) < 0) S.artists.unshift({ kind: 'artist', id: r.id, title: r.name, sub: 'Artist', art: r.art || '', source: r.source || 'yt' });
      toast(`Following ${a.name}`);
    }
    save(); buzz(); arRedraw(i);
  },
  panel(el, d) { togglePanel(d.p); },
  qjump(el, d) { Player.jump(+d.q); }, qrm(el, d) {
    const qi0 = +d.q, gone = Player.queue[qi0]; Player.removeAt(qi0);
    const wasPrev = qi0 < Player.i + 1;   // removeAt already moved Player.i back for a played song
    if (gone) toast(`Removed “${gone.title}”`, { label: 'Undo', fn: () => { const at = Math.min(qi0, Player.queue.length); Player.queue.splice(at, 0, gone); if (wasPrev || at <= Player.i) Player.i++; qRefresh(); toast('Back in the queue'); } });
  }, qclear() { Player.clearUpNext(); },
  qclearask() { const n = Player.queue.length - Player.i - 1; confirmSheet(`Clear Playing Next?`, `${plural(n, 'song')} will be removed from the queue. The song playing now keeps playing.`, 'Clear', () => { Player.clearUpNext(); feedback('done'); toast('Cleared Playing Next'); }); },
  singopen() { Sing.open(); },
  singclose() { Sing.close(); },
  wrapped() { Wrap.open(); },
  wrapgo(el, d) { buzz(); Wrap.go(+d.d); },
  wrapclose() { Wrap.close(); },
  wrapplay(el, d) { const L = listOf(d); Wrap.close(); if (L && L.tracks.length) { Player.playList(L.tracks, 0, 'Your Wrapped'); setTimeout(openNP, 250); } },
  async wrapimg() { Wrap.close(); if (!(await Wrapped.shareImg())) toast('Couldn’t make the picture on this device'); },
  async wrapshare() { const text = Wrap.share || ''; return shareOut({ title: 'My Wrapped', text: text + '\n' + WEB_APP_URL }, 'Copied — paste it anywhere'); },
  lyseek(el, d) { Player.seek(+d.t); lyrHold = 0; lyrTick(+d.t, true); },
  eq() { openEQ(); }, sleep() { sleepMenu(); }, speed() { speedMenu(); },
  slptab(el, d) { sleepMenu(d.k); },
  slpset(el, d) { closeSheet(); const v = d.v; setTimeout(() => Player.sleep(v === 'end' || v === 'list' || v === 'smart' ? v : +v), 60); },
  slpstep(el, d) { sleepWheelGo(+d.d); },
  slpsongs() {
    const w = $('#slp-wheel'); if (!w) return; const h = (w.querySelector('.slp-n') || {}).offsetHeight || 44;
    const n = clamp(Math.round(w.scrollTop / h) + 1, 1, 50); S.settings.slpSongs = n; save(); closeSheet(); setTimeout(() => Player.sleep('s' + n), 60);
  },
  slpclock() {
    const r = sleepClockAt(); if (r.err) { toast(r.err); return; }
    S.settings.slpClock = ($('#slp-time') || {}).value || ''; save(); closeSheet(); setTimeout(() => Player.sleep({ at: r.at }), 60);
  },
  eqp(el, d) {
    if (!eqFind(d.n)) return; setTimeout(drawEq, 20);
    const pr = eqFind(d.n); if (!pr) return;
    S.settings.eq = pr.eq.slice(); S.settings.eqPreset = d.n;
    if (pr.pre != null) Object.assign(S.settings, { eqPre: pr.pre, eqBass: pr.bass || 0, eqTreble: pr.treble || 0, eqWidth: pr.width || 1, eqLoud: !!pr.loud, eqBoost: pr.boost || 0 });
    if (!S.settings.eqOn) return eqToggle(true);
    save(); if (Player.filters.length) Player.applyEq(); setHTML($('#eqbox'), eqInner());
  },
  yttog(el) {
    S.settings.ytSearch = !ytOn(); save(); buzz();
    el.classList.toggle('on', ytOn()); el.setAttribute('aria-checked', String(ytOn()));
    const e = cv(); if (!ytOn() && e.seg === 'yt') e.seg = 'all';
    const sg = $('#sseg'); if (sg) sg.innerHTML = schTabs(e);
    toast(ytOn() ? 'YouTube results on — YouTube videos show on Home and in Recently Played' : 'YouTube results off — YouTube videos are hidden from Home and Recently Played');
    if (e.q && e.q.trim()) searchInput(e.q);
  },
  sseg(el, d) { const e = cv(); e.seg = d.s; $$('#sseg .chip').forEach(b => b.classList.toggle('on', b === el)); runSearch(e); },
  sclear() { const i = $('#sq'); if (i) { i.value = ''; i.focus(); } searchInput(''); },
  recent(el, d) { const i = $('#sq'); if (i) i.value = d.q; searchInput(d.q); clearTimeout(sDeb); clearTimeout(sSug); const s = $('#ssug'); if (s) s.innerHTML = ''; runSearch(cv()); saveSearch(d.q); },
  clearRecent() { S.searches = []; save(); showSearchHome(); },
  tnband(el, d) { Tuner.band = d.b; $$('.tn-band button').forEach(b => b.classList.toggle('on', b === el)); Tuner.paint(); },
  tnseek(el, d) { Tuner.seek(+d.d); },
  tnplay() { Tuner.toggle(); },
  tnfav() { Tuner.fav(); },
  tnpick(el, d) { Tuner.tune(+d.i, true); },
  tabsort() { tabSheet(); },
  tabmv(el, d) { const L = tabOrder().filter(tabOn), i = L.indexOf(d.k), j = i + (+d.d); if (i < 0 || j < 0 || j >= L.length) return; [L[i], L[j]] = [L[j], L[i]]; S.settings.tabOrder = L; save(); buzz(); tabSheet(); },
  tabreset() { S.settings.tabOrder = null; save(); tabSheet(); toast('Usual order'); },
  tabapply() { closeSheet(); location.reload(); },
  rseg(el, d) { const e = cv(); e.seg = d.s; $$('#rseg button').forEach(b => b.classList.toggle('on', b === el)); loadRadio(e, renderTok); },
  genre(el, d) { go('coll', { k: 'trending', g: d.g, title: d.g.replace('/Rap', '').replace('/Soul', '') }); },
  rtag(el, d) { go('coll', { k: 'rtag', g: d.g, title: d.title }); },
  artist(el, d) { go('coll', { k: 'artist', id: d.id, title: d.title, art: d.art }); },
  mypl(el, d) { go('coll', { k: 'playlist', id: d.id }); },
  newpl() { createPlaylistFlow(); },
  plmenu(el, d) { playlistMenu(d.id); },
  savecoll() {
    const e = cv(); if (!e.tracks || !e.tracks.length) return toast('Still loading — try again in a moment');
    const have = savedList(e.src, e.title, e.tracks);
    if (have) {   // already saved: open it, refresh it with the latest songs, or remove it — never a second copy
      const fresh = e.tracks.filter(t => !have.tracks.some(x => x.id === t.id)).length;
      return actionSheet({ head: textHead(have.name, 'Saved in your Library · ' + plural(have.tracks.length, 'song')), acts: [
        { label: 'Open in Library', icon: 'library', fn: () => go('coll', { k: 'playlist', id: have.id }) },
        fresh && { label: `Add ${plural(fresh, 'new song')}`, icon: 'plus', fn: () => { e.tracks.forEach(t => { if (!have.tracks.some(x => x.id === t.id)) have.tracks.push({ ...clean(t), added: Date.now() }); }); save(); toast(`Added ${plural(fresh, 'song')} to “${have.name}”`); } },
        { label: 'Remove from Library', icon: 'trash', danger: true, fn: () => confirmSheet(`Remove “${have.name}”?`, 'You can save it again any time.', 'Remove', () => { S.playlists = S.playlists.filter(x => x.id !== have.id); save(); buzz(); toast('Removed from your Library'); saveBtnSync(true); }) },
      ].filter(Boolean) });
    }
    saveList(e.src, e.title || 'Playlist', e.tracks); saveBtnSync(true);
  },
  dlall() {
    const e = cv(); let tr = [];
    if (e.k === 'playlist') { const p = S.playlists.find(x => x.id === e.id); tr = p ? p.tracks : []; }
    else tr = e.tracks || (KINDS[e.k] && KINDS[e.k].get ? KINDS[e.k].get() : []);
    downloadMany(tr);
  },
  import() { $('#f-audio').click(); },
  gosearch() { if (nav.tab !== 'search' || nav.stacks.search.length > 1) switchTab('search'); setTimeout(() => { const v = $('#view'); if (v) v.scrollTop = 0; const i = $('#sq'); if (i) { try { i.focus({ preventScroll: true }); } catch (e) { i.focus(); } } }, 60); },
  theme(el, d) { S.settings.theme = d.t; save(); applyTheme(); softRender(); },
  accent(el, d) { S.settings.accent = d.c; save(); applyTheme(); softRender(); },
  quality(el, d) { S.settings.quality = d.q; Streams.c.clear(); save(); softRender(); toast(`Streaming quality: ${el.textContent}`); },
  langs() { langPicker(false); },
  setv(el, d) {
    const k = d.k; let v = d.v; if (v !== '' && !isNaN(+v) && !['theme', 'quality', 'engine', 'startTab', 'lyricsSize'].includes(k)) v = +v;
    S.settings[k] = v; save(); buzz();
    if (['theme', 'zoom', 'lyricsSize'].includes(k)) applyTheme();
    if (k === 'quality') { Streams.c.clear(); if (Player.cur && Player.loaded && Player.via === 'saavn') Player.reroute(); toast({ auto: 'Quality: Auto', saver: 'Quality: Data saver (96 kbps)', normal: 'Quality: Normal (160 kbps)', high: 'Quality: High (320 kbps)' }[v] || 'Quality changed'); }
    if (k === 'podBack' || k === 'podFwd') { const b = $('[data-a="skipb"]'), f = $('[data-a="skipf"]'); if (b) b.innerHTML = skipIcon(S.settings.podBack, true); if (f) f.innerHTML = skipIcon(S.settings.podFwd, false); NativeMedia.sync(true); }
    if (k === 'podSpeed' && Player.cur && Player.cur.source === 'podcast') Player.el.playbackRate = v;
    if (k === 'remindDays') {
      S.settings.remind3 = v > 0; if (window.ttDesktop && window.ttDesktop.setRemind) window.ttDesktop.setRemind(v);
      if (!v) Native.cancelRemind(); else if (IS_CAP) { const LN = Native.plug('LocalNotifications'); if (LN) LN.requestPermissions().catch(() => { }); }
      else if (Notify.webOk && 'Notification' in window && Notification.permission === 'default') Notify.allow();
      Notify.stamp();
      toast(v ? `Reminder after ${v} days away` : 'Reminders off');
    }
    $$(`[data-a="setv"][data-k="${k}"]`).forEach(b => b.classList.toggle('on', b === el));
  },
  async connectsrv() {
    const v = await ask('Home Server', 'Address shown in the desktop app, e.g. http://192.168.1.5:8686', S.settings.server || '', 'Connect');
    if (v === null) return;
    S.settings.server = v.replace(/\/+$/, ''); save(); toast(v ? 'Connecting…' : 'Using automatic detection');
    const ok = await Server.detect(true); IT.ok = null; IT.failAt = 0; Streams.c.clear(); mem.clear();
    if (ok) toast('Connected — songs now play as clean audio');
    else if (v && location.protocol === 'https:' && /^http:/.test(v) && !/localhost|127\.0\.0\.1/.test(v)) toast('Open the Home Server address directly in your browser instead (secure sites can’t reach it)');
    else if (v) toast('Couldn’t reach that address — is the desktop app open on the same Wi-Fi?');
    softRender();
  },
  async setsaavn() {
    const v = await ask('Your JioSaavn API', 'Optional: your own jiosaavn-api address (e.g. https://my-saavn.vercel.app/api). Used with “My server” on, after free sources.', S.settings.saavn || '', 'Save');
    if (v === null) return;
    if (v && !/^https:\/\/[^\s]+$/.test(v)) return toast('Enter a full https:// address');
    S.settings.saavn = v.replace(/\/+$/, ''); Saavn.fails.clear(); Saavn.best = null; mem.clear(); PC.clear(); save(); softRender(); toast(v ? 'Saved' : 'Using automatic servers');
  },
  setproxy() { openServerGuide(); },
  copycfg() { const v = (S.settings.proxy || '').replace('/?url={url}', ''); copyText(JSON.stringify({ musicServer: v }, null, 2) + '\n', 'Copied — create tunetune-config.json in your repo and paste this'); },
  copyworker() { copyText(WORKER_CODE, 'Server code copied — paste it in Cloudflare'); },
  async relaysave() {
    const inp = $('#relayin'); let v = (inp && inp.value || '').trim(); const st = $('#relayst');
    if (!v) return toast('Paste your worker address first');
    if (!/^https?:\/\//.test(v)) v = 'https://' + v;
    const base = v.includes('{url}') ? v : v.replace(/[?#].*$/, '').replace(/\/+$/, '') + '/?url={url}';
    if (st) { st.className = 'relay-st busy'; st.textContent = 'Testing your server…'; }
    const old = S.settings.proxy; S.settings.proxy = base; JSA.reset();
    try {
      const j = await JSA.attempt({ id: 'own', wrap: tplWrap(base) }, 'https://www.jiosaavn.com/api.php?' + new URLSearchParams({ __call: 'autocomplete.get', query: 'anirudh', _format: 'json', _marker: '0', api_version: '4', ctx: 'web6dot0' }));
      if (!j) throw new Error('no reply');
      save(); Src.state.own = 'ok'; if (st) { st.className = 'relay-st ok'; st.textContent = Src.on() ? '✓ Working! It’s used whenever free sources fail, before YouTube.' : '✓ Working! Switch on “My server” to use it before YouTube.'; }
      setTimeout(() => { closeSheet(); softRender(); if (!Src.on()) toast('Your server works — use it before YouTube?', { label: 'Turn on', ms: 7000, fn: () => Src.set(true) }); else toast('Your music server works'); }, 1400);
    } catch (e) {
      S.settings.proxy = old; save(); if (st) st.className = 'relay-st bad'; if (st) st.textContent = '✗ Couldn’t reach JioSaavn through it (' + String(e.message || e).slice(0, 40) + '). Check you pasted the code and pressed Deploy, then try again.';
    }
  },
  relayclear() { S.settings.proxy = ''; save(); JSA.fails.delete('own'); Src.state.own = ''; closeSheet(); toast('Removed your music server'); softRender(); UI.ownPill(); },
  async setapk() { const v = await ask('Android app link', 'https://github.com/you/repo/releases/latest/download/TuneTune-Android.apk', S.settings.apkUrl || '', 'Save'); if (v === null) return; S.settings.apkUrl = v; save(); softRender(); },
  copysrv(el, d) { copyText(d.u, 'Address copied'); },
  clearcache() { PC.clear(); mem.clear(); Streams.c.clear(); toast('Cache cleared'); },
  errlog() { openSheet(`<div class="sg form"><b class="ft">Error log</b><pre class="log selectable">${esc(LOG.slice().reverse().join('\n') || 'No errors — everything is running smoothly.')}</pre><div class="fbtns"><button class="fb" data-a="copylog">Copy</button><button class="fb pri" data-a="sclose">Done</button></div></div>`); },
  copylog() { copyText(LOG.join('\n') || 'No errors', 'Log copied'); },
  rmrecent(el, d) { S.searches = S.searches.filter(x => x !== d.q); save(); buzz(); showSearchHome(); },
  deckprev() { if (Date.now() - suppressDeck < 450) return; Deck.go(-1); },
  decknext() { if (Date.now() - suppressDeck < 450) return; Deck.go(1); },
  copylyr() { copyLyrics(); },
  lyrmode(el, d) { S.settings.lyrMode = d.m; save(); renderLyrics(); if (d.m === 'en') lyrTranslate(); },
  skipb2() { Player.seek(Player.el.currentTime - skipSecs(-1)); }, skipf2() { Player.seek(Player.el.currentTime + skipSecs(1)); },
  keys() { showKeys(); },
  streaktap(el) { const now = Date.now(); if (now - streakTapAt < 520) { streakTapAt = 0; streakCelebrate(el, true); Eggs.found('streak');
      // the laser & disco light show, as before (skipped when motion is turned down)
      if (S.settings.motion !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches) Actions.streakdisco(); } else streakTapAt = now; },
  streakdisco() {
    if (document.getElementById('confetti')) return; feedback('done');
    const c = document.createElement('canvas'); c.id = 'confetti'; document.body.appendChild(c);
    const g = c.getContext && c.getContext('2d'); if (!g) { c.remove(); return; }
    const k = devicePixelRatio || 1, W = c.width = innerWidth * k, H = c.height = innerHeight * k;
    const cols = ['#ff375f', '#ff9f0a', '#30d158', '#0a84ff', '#bf5af2', '#64d2ff'];
    const t0 = performance.now(); document.body.classList.add('partying');
    const step = now => { const t = (now - t0) / 1000, fade = t < 0.3 ? t / 0.3 : t > 1.3 ? Math.max(0, (1.8 - t) / 0.5) : 1; g.clearRect(0, 0, W, H); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 6; i++) { const a = t * (0.9 + i * 0.12) + i * 1.05, x = W / 2 + Math.cos(a) * W * 0.38, y = H * 0.42 + Math.sin(a * 1.3) * H * 0.3, r = Math.max(W, H) * (0.32 + 0.08 * Math.sin(t * 4 + i)), gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, cols[i] + '66'); gr.addColorStop(1, 'transparent'); g.globalAlpha = 0.55 * fade; g.fillStyle = gr; g.fillRect(0, 0, W, H); }
      g.globalAlpha = 0.35 * fade; for (let i = 0; i < 14; i++) { const a = t * 0.6 + i * 0.45; g.strokeStyle = cols[i % 6]; g.lineWidth = 3 * k; g.beginPath(); g.moveTo(W / 2, -10); g.lineTo(W / 2 + Math.cos(a) * W, H * 0.9 + Math.sin(a) * H * 0.2); g.stroke(); }
      if (t < 1.8) requestAnimationFrame(step); else { c.remove(); document.body.classList.remove('partying'); } };
    requestAnimationFrame(step);
  },
  dlinfo() {
    const t = Player.cur; if (!t) return; const dl = isDl(t.id);
    toast(dl ? 'Downloaded · plays without internet' : 'Saved for offline · plays without internet', { label: dl ? 'View' : 'Offline Mix', ms: 5000, fn: () => { if (dl) { closeNP(); setTimeout(() => go('coll', { k: 'downloads', title: 'Downloaded' }), 380); } else playOffline('mix'); } });
  },
  savedplay() { playOffline('saved-order'); }, savedshuf() { playOffline('saved'); },
  addlang(el, d) { S.settings.langs = [...myLangs().filter(x => x !== d.l), d.l]; save(); mem.clear(); softRender(); toast(`${d.l} added to your languages`); },
  nolang(el, d) { S.langNo = [...(S.langNo || []), d.l]; save(); softRender(); },
  openurl(el, d) { try { window.open(d.u, '_blank', 'noopener'); } catch (e) { location.href = d.u; } },
  async eqname() {
    const st = S.settings, cur = eqName(), mine = eqCustom(), ex = mine.find(c => c.n === cur);
    const v = await ask(ex ? 'Rename your sound' : 'Save as your own sound', 'Name it — e.g. My Car, Gym, Night Drive', ex ? cur : '', ex ? 'Rename' : 'Save');
    const n = String(v || '').trim().slice(0, 24); if (!n) return;
    if (PRESETS[n] || (mine.some(c => c.n === n) && n !== cur)) return toast('That name is taken — try another');
    const snap = { n, eq: st.eq.slice(), pre: +st.eqPre || 0, bass: +st.eqBass || 0, treble: +st.eqTreble || 0, width: +st.eqWidth || 1, loud: !!st.eqLoud, boost: +st.eqBoost || 0 };
    if (ex) { Object.assign(ex, snap); st.eqPins = eqPins().map(x => (x === cur ? n : x)); } else mine.unshift(snap);
    st.eqPreset = n; save(); openEQ(); toast(ex ? 'Renamed' : `Saved “${n}”`);
  },
  eqpin() {
    const cur = eqName(), pins = eqPins(), i = pins.indexOf(cur);
    if (i >= 0) pins.splice(i, 1); else pins.unshift(cur); save(); setHTML($('#eqbox'), eqInner());
    toast(i >= 0 ? `Unpinned ${cur}` : `Pinned ${cur} — it shows first everywhere`);
  },
  eqdelask() { const cur = eqName(); confirmSheet(`Delete “${cur}”?`, 'Your own sound will be removed. You can always make it again.', 'Delete', () => { Actions.eqdel(); setTimeout(openEQ, 450); }); },
  eqdel() { const cur = eqName(); S.settings.eqCustom = eqCustom().filter(c => c.n !== cur); S.settings.eqPins = eqPins().filter(x => x !== cur); Actions.eqp(null, { n: 'Flat' }); toast('Deleted'); },
  offmix() { playOffline('mix'); },
  offpods() { playOffline('pods'); },
  party() { Party.fromNP = npOpen; if (npOpen) closeNP(); setTimeout(() => Party.open(), npOpen ? 380 : 0); },
  partyx() { Party.close(); if (Player.cur) setTimeout(openNP, 120); },
  partymin() { Party.close(); if (npOpen) closeNP(); },
  partyfs() { try { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); } catch (e) { toast('Full screen isn’t available here'); } },
  pstyle(el, d) { S.settings.partyStyle = d.s; save(); $$('#party .pchip').forEach(b => b.classList.toggle('on', b.dataset.s === d.s)); if (d.s === 'calm') toast('Calm: gentle colours, no flashing'); },
  ptorch() { Party.torch(); },
  pbuzz() { S.settings.partyBuzz = !S.settings.partyBuzz; save(); const b = $('#p-buzz'); if (b) b.classList.toggle('on', S.settings.partyBuzz); toast(S.settings.partyBuzz ? 'Vibrates with the beat' : 'Vibration off'); },
  clearOffline() { confirmSheet('Remove songs saved for offline?', 'Your downloads stay. Songs you play will be saved again as you listen.', 'Remove', async () => { await Offline.clear(); toast('Removed offline copies'); softRender(); }); },
  toastact() { const f = toastFn; toastFn = null; $('#toast').classList.remove('on'); if (f) f(); },
  ownsrc() { if (Src.busy) return; Src.set(!Src.on()); },
  srcinfo() { openAQ(); },
  npinfo() { if (Player.cur) songInfo(Player.cur); },
  async defaultapp() {
    const D = window.ttDesktop; let how = IS_CAP ? 'android' : 'mac';
    if (D && D.defaultApp) { try { how = await D.defaultApp(); } catch (e) { } }
    if (how === 'linux-ok') return toast('Done — music files now open in Tune Tune');
    const steps = {
      win: ['Windows Settings just opened at Default apps.', 'Search for “Tune Tune”, or pick a type like .mp3 and choose Tune Tune.', 'Do the same for .m4a, .flac and .wav if you like.'],
      mac: ['In Finder, select any song file and press ⌘ I (Get Info).', 'Under “Open with”, choose Tune Tune.', 'Press “Change All…” so every song of that type opens in Tune Tune.'],
      android: ['Open any song in your Files app.', 'Choose Tune Tune, then tap “Always”.', 'To change it later: Settings → Apps → Default apps.'],
      'linux-manual': ['Right-click any song file → Properties → Open With.', 'Choose Tune Tune and set it as default.'],
    }[how] || [];
    openSheet(`<div class="sg form"><b class="ft">Make Tune Tune your music player</b><ol class="steps">${steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol><div class="fbtns"><button class="fb pri" data-a="sclose">Done</button></div></div>`);
  },
  ytfull() { Embed.pinned = !Embed.pinned; $('#np').classList.toggle('ytfull', Embed.pinned || Embed.ad); UI.ytPill(); },
  npshare() { if (Player.cur) share(Player.cur); },
  shareColl(el, d) { const L = listOf(d); if (L && L.tracks.length) sharePlaylist(cv().title || L.meta.from || 'Playlist', L.tracks); },
  aq() { openAQ(); },
  setname() { nameSheet(false); },
  nmsave() {
    const i = $('#nmin'); const v = String(i && i.value || '').trim().slice(0, 30);
    if (!v) { if (i) { i.classList.remove('shake'); void i.offsetWidth; i.classList.add('shake'); i.focus(); } return; }
    const first = needName; S.settings.name = v; needName = false; save(); closeSheet();
    toast(first ? `Nice to meet you, ${v}!` : 'Name updated'); const e = cv(); if (e.v === 'home' || e.v === 'settings') softRender();
    if (first) Notify.offer(1800);
    else { const p = Tour.pageOf(cv()); if (p) Tour.onPage(p); }
  },
  noinstall() { S.noInstall = 1; save(); softRender(); },
  eqreset() { Object.assign(S.settings, { eq: PRESETS.Flat.slice(), eqPreset: 'Flat', eqPre: 0, eqBass: 0, eqTreble: 0, eqLoud: false, eqWidth: 1, eqBoost: 0 }); save(); Player.applyEq(); setHTML($('#eqbox'), eqInner()); toast('Equalizer reset'); },
  drivex() { const d = $('#drive'); if (!d) return; clearInterval(d._clock); try { d._lock && d._lock.release(); } catch (e) { } d.classList.remove('on'); setTimeout(() => d.remove(), 300); },
  voice() { voiceSearch(); },
  cast() {
    const a = Player.el === Embed ? null : Player.el;
    if (!a) return toast('Casting works for audio streams, not the YouTube player');
    try {
      if (a.webkitShowPlaybackTargetPicker) return a.webkitShowPlaybackTargetPicker();
      if (a.remote && a.remote.prompt) return a.remote.prompt().catch(err => toast(err && err.name === 'NotFoundError' ? 'No speakers or TVs found nearby' : 'Casting isn’t available here'));
    } catch (e) { }
    toast('Casting isn’t available in this browser');
  },
  engine(el, d) { S.settings.engine = d.e; save(); softRender(); toast(d.e === 'player' ? 'Songs play through the official YouTube player' : d.e === 'audio' ? 'Audio only — equalizer and downloads on' : 'Automatic playback'); },
  lpick(el, d) { if (!pickSel) return; if (pickSel.has(d.l)) pickSel.delete(d.l); else pickSel.add(d.l); el.classList.toggle('on', pickSel.has(d.l)); },
  lpdone() {
    const l = pickSel ? [...pickSel] : []; S.settings.langs = l.length ? l : ['English']; pickSel = null; save(); closeSheet();
    const e = cv(); if (e.v === 'home' || e.v === 'settings') softRender();
    if (lpFirst && !String(S.settings.name || '').trim()) setTimeout(() => nameSheet(true), 480); lpFirst = false;
  },
  testsrc() { testSources(); },
  async setmirror() {
    const v = await ask('Custom mirror', 'https://your-piped-api-or-invidious-site', S.settings.mirror || '');
    if (v === null) return;
    if (v && !/^https?:\/\/[^\s]+$/.test(v)) return toast('Enter a full address starting with https://');
    S.settings.mirror = v.replace(/\/+$/, ''); Mirrors.best = {}; mem.clear(); save(); softRender(); toast(v ? 'Custom mirror saved' : 'Custom mirror removed');
  },
  exportData() { exportData(); }, importData() { $('#f-backup').click(); },
  clearDl() {
    confirmSheet('Remove all downloads?', 'Songs stay in your favorites and playlists, but won’t play offline.', 'Remove All', async () => {
      for (const t of S.downloads) { await DB.del(t.id).catch(() => { }); await DB.del('art:' + t.id).catch(() => { }); dropArt(t.id); }
      S.downloads = []; save(); softRender(); toast('Downloads removed');
    });
  },
  clearHist() { confirmSheet('Clear listening history?', 'Recently Played will be emptied.', 'Clear History', () => { S.history = []; save(); softRender(); toast('History cleared'); }); },
  resetAll() {
    confirmSheet(`Reset ${TITLE}?`, 'This deletes favorites, playlists, downloads, device music and settings on this device.', 'Reset Everything', () => {
      RESET = true; clearTimeout(saveT); try { Player.el.pause(); } catch (e) { }
      try { for (const k of Object.keys(localStorage)) if (/^tunetune\b|^tt\./.test(k)) localStorage.removeItem(k); } catch (e) { }
      const r = indexedDB.deleteDatabase('tunetune'); r.onsuccess = r.onerror = r.onblocked = () => location.reload();
    });
  },
  install() {
    if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; S.noInstall = 1; save(); setTimeout(() => { if (cv().v === 'home') softRender(); }, 1500); }
    else toast(IS_IOS ? 'Tap Share, then Add to Home Screen' : 'Open your browser menu and choose Install app');
  },
  reload() { mem.clear(); IT.failAt = 0; render(); },
  sa(el, d) { const a = sheetActs[+d.i]; closeSheet(); if (a && a.fn) setTimeout(a.fn, 60); },
  sclose() { closeSheet(); },
  asko() { const v = (($('#askin') || {}).value || '').trim(); const r = askRes; askRes = null; closeSheet(); if (r) r(v || ''); },
  askc() { closeSheet(); },
};

/* ================= events ================= */
let deferredInstall = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
let suppressMini = 0, suppressRow = 0;
const HSEL = '.chips,.hs,.cg,.seg';
function setHTML(el, html) {
  if (!el) return;
  const rows = [...el.querySelectorAll(HSEL)].map(r => r.scrollLeft), top = el.scrollTop;
  el.innerHTML = html;
  const now = [...el.querySelectorAll(HSEL)];
  now.forEach((r, i) => { if (rows[i]) { r.style.scrollBehavior = 'auto'; r.scrollLeft = rows[i]; r.style.scrollBehavior = ''; } });
  if (top) el.scrollTop = top;
}
function scrollSnap() { return $$(HSEL).map(el => ({ el, x: el.scrollLeft, c: el.className })); }
function scrollRestore(snap) {
  const now = $$(HSEL); if (now.length !== snap.length) return;
  now.forEach((el, i) => { const o = snap[i]; if (el !== o.el && el.className === o.c && o.x) { el.style.scrollBehavior = 'auto'; el.scrollLeft = o.x; el.style.scrollBehavior = ''; } });
}
function selOf(el) {
  const q = v => (window.CSS && CSS.escape ? CSS.escape(v) : String(v).replace(/["\\]/g, '\\$&'));
  const d = el.dataset; const parts = Object.keys(d).filter(k => k !== 'fb').map(k => `[data-${k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())}="${q(d[k])}"]`);
  return parts.length ? el.tagName.toLowerCase() + parts.join('') : '';
}
function reveal(el) {
  if (!el || !el.isConnected) return; const sc = el.closest(HSEL + ',.sg,.np-panel'); if (!sc) return;
  const r = el.getBoundingClientRect(), b = sc.getBoundingClientRect();
  const hidden = r.left < b.left + 4 || r.right > b.right - 4 || r.top < b.top + 2 || r.bottom > b.bottom - 2;
  if (hidden) try { el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' }); } catch (e) { }
}
let tapX = 0, tapY = 0, tapMoved = false, lastScrollAt = 0;
document.addEventListener('pointerdown', e => { tapX = e.clientX; tapY = e.clientY; tapMoved = false; }, { passive: true, capture: true });
document.addEventListener('pointermove', e => { if (Math.abs(e.clientX - tapX) > 10 || Math.abs(e.clientY - tapY) > 10) tapMoved = true; }, { passive: true, capture: true });
document.addEventListener('scroll', () => { lastScrollAt = Date.now(); }, { passive: true, capture: true });
document.addEventListener('click', e => {
  if (e.target.closest && e.target.closest('.row,.card,.tile,.qrow') && !e.target.closest('.more,.qx,.np-ib') && (tapMoved || Date.now() - lastScrollAt < 120) && e.detail > 0) { e.preventDefault(); e.stopPropagation(); return; }
  if (Date.now() - suppressMini < 450 && e.target.closest('#mini')) { e.preventDefault(); return; }
  if (Date.now() - suppressRow < 600 && e.target.closest('[data-l][data-i]')) { e.preventDefault(); return; }
  const tab = e.target.closest('[data-tab]'); if (tab) { switchTab(tab.dataset.tab); return; }
  const el = e.target.closest('[data-a]'); if (!el) return;
  const A = Actions[el.dataset.a]; if (!A) return;
  e.preventDefault();
  if (el.matches('.np-ib,.lyb,.pchip,.popt,.qchip,.qib,.chip,.eq-ed,.nb-btn,.pill,.fb,#np-pp,.np-c button,.dv-c button,.dv-c2 button,.p-ctl button,.sa,.m-btn')) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); setTimeout(() => el.classList.remove('pop'), 420); feedback('tap'); }
  let snap = null, sel = '';
  try { if (el.closest(HSEL + ',.sg')) { snap = scrollSnap(); sel = selOf(el); reveal(el); } } catch (x) { snap = null; }
  A(el, el.dataset, e);
  if (snap) {
    try { scrollRestore(snap); } catch (x) { }
    requestAnimationFrame(() => { try { scrollRestore(snap); if (!el.isConnected && sel) { const n = document.querySelector(sel); if (n) reveal(n); } } catch (x) { } });
  }
});
document.addEventListener('contextmenu', e => {
  const c = e.target.closest('[data-l][data-i]'); if (!c || e.target.closest('#np')) return;
  e.preventDefault(); Actions.more(c, c.dataset);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'np-seek') {
    seeking = true; const a = Player.el; const d = Player.loaded && isFinite(a.duration) ? a.duration : ((Player.cur && Player.cur.duration) || 0);
    const v = (t.value / 1000) * d; $('#np-cur').textContent = fmt(v); $('#np-rem').textContent = '-' + fmt(d - v); t.style.setProperty('--p', t.value / 10 + '%');
  } else if (t.id === 'np-vol') { Player.setVol(t.value / 100); t.style.setProperty('--p', t.value + '%'); }
  else if (t.dataset && t.dataset.set === 'crossfade') { const l = $('#v-crossfade'); if (l) l.textContent = +t.value ? t.value + ' s' : 'Off'; t.style.setProperty('--p', (t.value / 12 * 100) + '%'); }
  else if (t.dataset && t.dataset.band !== undefined) {
    const i = +t.dataset.band; S.settings.eq[i] = +t.value; if (!eqCustom().some(c => c.n === S.settings.eqPreset)) { const was = S.settings.eqPreset; S.settings.eqPreset = 'Custom'; if (was !== 'Custom') { const n = $('#eqname'); if (n) n.textContent = 'Custom'; UI.state(); } }
    const v = $('#eqv' + i); if (v) v.textContent = fmtDb(t.value);
    const n = $('#eqname'); if (n && S.settings.eqOn) n.textContent = 'Custom';
    $$('#eqbox .chip.on').forEach(c => c.classList.remove('on'));
    Player.applyEq(); save(); drawEq();
  } else if (t.dataset && t.dataset.eqk) {
    const k = t.dataset.eqk; S.settings[k] = +t.value; const l = $('#eqk-' + k);
    if (l) l.textContent = k === 'eqWidth' ? Math.round(t.value * 100) + '%' : fmtDb(+t.value) + ' dB';
    t.style.setProperty('--p', ((t.value - t.min) / (t.max - t.min)) * 100 + '%'); Player.applyEq(); save(); drawEq();
  } else if (t.id === 'dv-seek') {
    seeking = true; const a = Player.el; const d = Player.loaded && isFinite(a.duration) ? a.duration : ((Player.cur && Player.cur.duration) || 0);
    $('#dv-cur').textContent = fmt((t.value / 1000) * d); t.style.setProperty('--p', t.value / 10 + '%');
  } else if (t.id === 'nmin') { const b = $('#nmbtn'); if (b) b.disabled = !t.value.trim(); }
  else if (t.id === 'sq') searchInput(t.value);
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'np-seek') {
    seeking = false; const a = Player.el;
    const d = Player.loaded && isFinite(a.duration) ? a.duration : ((Player.cur && Player.cur.duration) || 0);
    Player.seek((t.value / 1000) * d);
  } else if (t.id === 'dv-seek') {
    seeking = false; const a = Player.el; const d = Player.loaded && isFinite(a.duration) ? a.duration : ((Player.cur && Player.cur.duration) || 0); Player.seek((t.value / 1000) * d);
  } else if (t.id === 'eqloud') { S.settings.eqLoud = t.checked; save(); Player.applyEq(); toast(t.checked ? 'Loudness on' : 'Loudness off'); }
  else if (t.id === 'eqon') eqToggle(t.checked);
  else if (t.id === 'srvon') { if (window.ttDesktop && window.ttDesktop.setServer) window.ttDesktop.setServer(t.checked).then(() => serverPanel()); }
  else if (t.dataset && t.dataset.set && t.dataset.set.startsWith('home.')) { S.settings.homeSections[t.dataset.set.slice(5)] = t.checked; save(); buzz(); }
  else if (t.dataset && t.dataset.set) {
    const k = t.dataset.set; S.settings[k] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value; save(); buzz();
    if (['motion', 'animBg', 'badge', 'crown'].includes(k)) applyTheme();
    if (k === 'tapSound' && t.checked) setTimeout(() => clickSound('done'), 30);
    if (k === 'normalize') Player.applyVol();
    if (k === 'remind3') { if (window.ttDesktop && window.ttDesktop.setRemind) window.ttDesktop.setRemind(t.checked); const LN = Native.plug('LocalNotifications'); if (!t.checked && LN) LN.cancel({ notifications: [{ id: 7301 }] }).catch(() => { }); else Native.remind(); }
    if (k === 'autoplay') toast(t.checked ? 'Autoplay on' : 'Autoplay off');
    if (k === 'ltLive') { toast(t.checked ? 'Live sync on — new Listen Together links follow pauses and skips' : 'Live sync off — links play in sync from the start time'); if (!t.checked && Together.room && Together.room.topic) Together.leave(true); }
    if (k === 'ownSrc') Src.set(t.checked);
    if (window.TTX) TTX.onSetting(k, t);
    if (/^btn/.test(k)) { npButtons(); if (k === 'btnEq' && t.checked && IS_IOS) toast('Shown — but the equalizer can’t change sound on iPhone and iPad'); }
    if (k === 'roll') Marquee.all();
    if (k === 'tabRadio') { toast(t.checked ? 'Radio tab added' : 'Radio tab removed', { label: 'Apply', fn: () => location.reload() }); if (!t.checked && S.settings.startTab === 'radio') S.settings.startTab = 'home'; save(); }
    if (k === 'tabSongs') { toast(t.checked ? 'Songs tab added' : 'Songs tab removed', { label: 'Apply', fn: () => location.reload() }); if (!t.checked && S.settings.startTab === 'songs') S.settings.startTab = 'home'; }
    if (k === 'focusSmart') { if (!t.checked) { if (Focus.ducked) { Focus.ducked = false; Player.duck(false); } Focus.pausedBy = ''; Focus.want(false); } else if (Player.wantPlay) Focus.want(true); }
    const pairs = { homeSongs: 'homePods', homePods: 'homeSongs', offSongs: 'offPods', offPods: 'offSongs' };
    if (pairs[k] && !t.checked && S.settings[pairs[k]] === false) { t.checked = true; S.settings[k] = true; save(); return toast('Keep at least one of these on'); }
    if (['exploreSongs', 'explorePods', 'exploreRadio'].includes(k) && !t.checked && ['exploreSongs', 'explorePods', 'exploreRadio'].every(x => x === k || S.settings[x] === false)) { t.checked = true; S.settings[k] = true; save(); return toast('Keep at least one section in Explore'); }
    if (k === 'karaokeLyr' && npPanel === 'lyr') renderLyrics();
    if (k === 'country') { mem.clear(); toast(`Region: ${countryName(detectCC())}`); }
  } else if (t.id === 'tn-cc') { S.settings.radioCC = t.value; save(); const box = $('#rres'); if (box) Tuner.render(box); }
  else if (t.id === 'f-audio') { importFiles(t.files); t.value = ''; }
  else if (t.id === 'f-backup') { importBackup(t.files[0]); t.value = ''; }
});
const KEYS = [['Space · K', 'Play / pause'], ['← →', 'Back / forward 10 seconds'], ['P · N', 'Previous / next song'], ['Shift ← →', 'Previous / next song'], ['↑ / ↓', 'Volume up / down'], ['M', 'Mute'],
  ['L or F', 'Favorite'], ['S', 'Shuffle'], ['R', 'Repeat'], ['Q', 'Queue'], ['Y', 'Lyrics'], ['E', 'Equalizer'], ['D', 'Driving mode'], ['X', 'Party Mode'], ['0 – 9', 'Jump to 0% – 90%'],
  ['/ or Ctrl + K', 'Search'], ['Esc', 'Close'], ['?', 'This list']];
const GESTURES = [['Swipe the album art', 'Next / previous song'], ['Tap a side album', 'Jump to it'], ['Double-tap the album art', 'Favorite'], ['Swipe down on Now Playing', 'Close'],
  ['Swipe the mini player', 'Next / previous'], ['Press and hold a song', 'More options'], ['Lock screen / headphones', 'Play, pause, skip']];
function showKeys() {
  openSheet(`<div class="sg form"><b class="ft">Shortcuts & gestures</b><div class="info">${GESTURES.map(([k, v]) => `<div class="inf"><span>${esc(v)}</span><b>${esc(k)}</b></div>`).join('')}</div>
    ${matchMedia('(pointer: fine)').matches ? '' : '<!--'}<b class="ft" style="margin-top:14px">Keyboard</b><div class="info">${KEYS.map(([k, v]) => `<div class="inf"><span>${esc(v)}</span><b><kbd>${esc(k)}</kbd></b></div>`).join('')}</div>${matchMedia('(pointer: fine)').matches ? '' : '-->'}
    <div class="fbtns"><button class="fb pri" data-a="sclose">Done</button></div></div>`);
}
let preMute = 1;
function volStep(dv) {
  Player.setVol(clamp(Player.vol + dv, 0, 1)); const v = $('#np-vol'); if (v) { v.value = Math.round(Player.vol * 100); v.style.setProperty('--p', v.value + '%'); }
  toast(Player.vol ? `Volume ${Math.round(Player.vol * 100)}%` : 'Muted');
}
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && (Sing.on || document.body.classList.contains('wrap-open'))) { Sing.close(); Wrap.close(); return; }
  const tg = e.target;
  if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (sheetOpen) closeSheet(); if (npOpen) closeNP(); Actions.gosearch(); return; }
  if (tg.matches && tg.matches('input,textarea,select')) {
    if (tg.id === 'sq' && e.key === 'Enter') { clearTimeout(sDeb); runSearch(cv()); saveSearch(tg.value); tg.blur(); try { Eggs.search(tg.value); } catch (err) { } }
    if (tg.id === 'askin' && e.key === 'Enter') Actions.asko();
    if (tg.id === 'nmin' && e.key === 'Enter') Actions.nmsave();
    if (tg.type !== 'range') return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && tg.matches && tg.matches('[role="button"][data-a],[role="button"][data-tab]')) { e.preventDefault(); tg.click(); return; }
  if (e.key === 'Escape') { if (sheetOpen) return closeSheet(); if (Party.on) return Party.close(); if ($('#drive')) return Actions.drivex(); if (npOpen) return closeNP(); }
  if (e.metaKey || e.ctrlKey || e.altKey || sheetOpen) return;
  const k = e.key; const rng = tg.type === 'range';
  const pre = () => e.preventDefault();
  if (e.code === 'Space' || k === 'k' || k === 'K') { if (tg.closest && tg.closest('button') && e.code === 'Space') return; pre(); Player.toggle(); }
  else if (k === 'ArrowRight' && !rng) { pre(); e.shiftKey ? Player.next() : Player.seek(Player.el.currentTime + 10); }
  else if (k === 'ArrowLeft' && !rng) { pre(); e.shiftKey ? Player.prev() : Player.seek(Player.el.currentTime - 10); }
  else if (k === 'ArrowUp' && !rng) { pre(); volStep(0.1); }
  else if (k === 'ArrowDown' && !rng) { pre(); volStep(-0.1); }
  else if (k === 'n' || k === 'N') Player.next();
  else if (k === 'p' || k === 'P') Player.prev();
  else if (k === 'm' || k === 'M') { if (Player.vol > 0) { preMute = Player.vol; volStep(-1); } else volStep(preMute || 1); }
  else if ('lLfF'.includes(k)) { if (Player.cur) { toggleLike(Player.cur); buzz(); } }
  else if (k === 's' || k === 'S') Player.setShuffle(!Player.shuffle);
  else if (k === 'r' || k === 'R') Player.cycleRepeat();
  else if (k === 'q' || k === 'Q') { if (Player.cur) { openNP(); if (npPanel !== 'q') togglePanel('q'); } }
  else if (k === 'y' || k === 'Y') { if (Player.cur) { openNP(); if (npPanel !== 'lyr') togglePanel('lyr'); } }
  else if (k === 'e' || k === 'E') openEQ();
  else if (k === 'd' || k === 'D') { if (Player.cur) openDrive(); }
  else if (k === 'x' || k === 'X') { if (Player.cur) (Party.on ? Party.close() : Actions.party()); }
  else if (/^[0-9]$/.test(k) && !rng) { const a = Player.el; if (Player.cur && !Player.cur.live && isFinite(a.duration)) Player.seek(a.duration * (+k / 10)); }
  else if (k === '/') { pre(); Actions.gosearch(); }
  else if (k === '?') showKeys();
});
let backWait = 0, lateBack = 0;
addEventListener('popstate', () => {
  backWait = 0;
  if (lateBack && Date.now() - lateBack < 1500) { lateBack = 0; return; }   // the back step arrived late — the page was already popped
  lateBack = 0;
  if (ignorePop > 0) { ignorePop--; return; }
  if (sheetOpen) { closeSheet(); history.pushState({ v: 1 }, ''); return; }
  if (npOpen) { closeNP(true); return; }
  popView();
});
addEventListener('online', () => {
  toast('Back online');
  if (cv().v === 'home') render();
  if (Player.waitOnline || (Player.wantPlay && Player.loaded && Date.now() - Player.lastProgress > 5000)) Player.recover();
});
addEventListener('offline', () => { toast('You’re offline — downloads still play'); if (cv().v === 'home') render(); });
addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')) { e.preventDefault(); document.body.classList.add('dropping'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('dropping'); });
addEventListener('drop', e => { document.body.classList.remove('dropping'); if (e.dataTransfer && e.dataTransfer.files.length) { e.preventDefault(); importFiles(e.dataTransfer.files); } });
addEventListener('unhandledrejection', e => { warn('unhandled', e.reason); e.preventDefault && e.preventDefault(); });

let suppressDeck = 0;
const Deck = {
  busy: false, skip: false,
  el() { return document.getElementById('np-deck'); },
  set(p, anim) { const a = this.el(); if (!a) return; a.classList.toggle('drag', !anim); a.style.setProperty('--p', String(+p.toFixed(4))); a.style.setProperty('--ap', String(+Math.abs(p).toFixed(4))); },
  dist() {
    const a = this.el(); if (!a) return 300; const W = a.clientWidth, H = a.clientHeight;
    const wide = matchMedia('(min-width:900px)').matches; const S2 = wide ? Math.min(0.72 * W, H) : Math.min(0.8 * W, 0.96 * H);
    return Math.max(80, wide ? W / 2 - S2 * 0.31 : W / 2 + 6);
  },
  has(dir) { const el = document.getElementById(dir > 0 ? 'dk-next' : 'dk-prev'); return !!(el && el.classList.contains('show')); },
  go(dir) {
    const a = this.el(); if (!a || !Player.cur || this.busy) return;
    const move = () => (dir > 0 ? Player.next() : Player.prevTrack());
    if (!this.has(dir) || $('#np').classList.contains('ytfull')) { this.set(0, true); buzz(); move(); return; }
    buzz(); this.busy = true; this.set(-dir, true);
    setTimeout(() => {
      const cur = $('#np-img'), pv = $('#dk-prev'), nx = $('#dk-next'), cs = cur.getAttribute('src');
      if (dir > 0) { cur.src = nx.getAttribute('src'); pv.src = cs; } else { cur.src = pv.getAttribute('src'); nx.src = cs; }
      cur.classList.add('ld'); this.skip = true; this.set(0, false); move();
      requestAnimationFrame(() => requestAnimationFrame(() => { const x = this.el(); if (x) x.classList.remove('drag'); this.busy = false; }));
      setTimeout(() => { this.skip = false; this.busy = false; }, 600);
    }, 360);
  },
  arrive(dir) {
    if (this.skip) { this.skip = false; return; }
    if (!dir || !npOpen || this.busy) return;
    this.set(dir, false); void (this.el() || {}).offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => this.set(0, true)));
  },
};
function deckGo(dir) { Deck.go(dir); }
function likeBurst() {
  const t = Player.cur; if (!t) return; if (!isLiked(t.id)) toggleLike(t); else buzz();
  const b = $('#np-deck .burst'); if (b) { b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
}
function bindGestures() {
  const art = $('#np-deck'); let px = null, py = 0, pdx = 0, pt = 0, horiz = false, dMoved = 0, lastTap = 0, dist = 300;
  art.addEventListener('dragstart', e => e.preventDefault());
  art.querySelectorAll('img').forEach(i => { i.draggable = false; });
  art.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button === 0 && !e.target.closest('.yt-pill,#ytbox')) e.preventDefault(); if (e.target.closest('.yt-pill') || (e.target.closest('#ytbox') && ($('#np').classList.contains('needtap') || $('#np').classList.contains('ytfull'))) || (e.pointerType === 'mouse' && e.button !== 0)) return; px = e.clientX; py = e.clientY; pdx = 0; dMoved = 0; pt = Date.now(); horiz = false; });
  art.addEventListener('pointermove', e => {
    if (px === null) return; const dx = e.clientX - px, dy = e.clientY - py; dMoved = Math.max(dMoved, Math.abs(dx), Math.abs(dy));
    if (!horiz && Math.abs(dx) > 7 && Math.abs(dx) > Math.abs(dy) * 0.9 && !Deck.busy && !$('#np').classList.contains('drag')) { horiz = true; Deck.dragging = true; $('#np').classList.add('deckdrag'); dist = Deck.dist(); px = e.clientX - Math.sign(dx) * 2; try { art.setPointerCapture(e.pointerId); } catch (x) { } }
    if (horiz) {
      pdx = e.clientX - px; let p = clamp(pdx / dist, -1, 1); if ((p < 0 && !Deck.has(1) && !S.settings.autoplay) || (p > 0 && !Deck.has(-1))) p *= 0.25;
      if (!Deck.crossed && Math.abs(pdx) > dist * 0.28) { Deck.crossed = true; buzz(); } else if (Deck.crossed && Math.abs(pdx) < dist * 0.28) Deck.crossed = false;
      Deck.pend = p;
      if (!Deck.raf) Deck.raf = (window.requestAnimationFrame || (f => setTimeout(f, 16)))(() => { Deck.raf = 0; if (Deck.dragging) Deck.set(Deck.pend, false); });
    }
  });
  const end = e => {
    if (px === null) return; px = null; Deck.crossed = false; Deck.dragging = false; $('#np').classList.remove('deckdrag'); (window.cancelAnimationFrame || clearTimeout)(Deck.raf); Deck.raf = 0;
    if (!horiz) {
      if (dMoved < 10 && e.type === 'pointerup' && (e.target.id === 'np-img' || e.target.closest('#ytbox'))) { if (Date.now() - lastTap < 320) { lastTap = 0; likeBurst(); } else lastTap = Date.now(); }
      return;
    }
    suppressDeck = Date.now();
    const fast = Math.abs(pdx) / Math.max(1, Date.now() - pt) > 0.35;
    if ((pdx < -dist * 0.25 || (pdx < -24 && fast)) && (Deck.has(1) || S.settings.autoplay)) Deck.go(1);
    else if ((pdx > dist * 0.25 || (pdx > 24 && fast)) && Deck.has(-1)) Deck.go(-1);
    else Deck.set(0, true);
  };
  art.addEventListener('pointerup', end); art.addEventListener('pointercancel', end); art.addEventListener('lostpointercapture', e => { if (px !== null && e.target === art) end(e); });
  // press and hold a song or card on touch screens → its menu (iPhone has no right-click)
  let lp = null, lpX = 0, lpY = 0;
  document.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return; const c = e.target.closest && e.target.closest('[data-l][data-i]'); if (!c || e.target.closest('#np')) return;
    lpX = e.clientX; lpY = e.clientY; clearTimeout(lp);
    lp = setTimeout(() => { lp = null; suppressRow = Date.now(); buzz(); Actions.more(c, c.dataset); }, 520);
  }, { passive: true });
  const cancelLp = e => { if (lp && (!e.clientX || Math.abs(e.clientX - lpX) > 10 || Math.abs(e.clientY - lpY) > 10 || e.type !== 'pointermove')) { clearTimeout(lp); lp = null; } };
  document.addEventListener('pointermove', cancelLp, { passive: true }); document.addEventListener('pointerup', cancelLp, { passive: true }); document.addEventListener('pointercancel', cancelLp, { passive: true });
  const mini = $('#mini'); let sx = null, sy = 0, moved = false;
  mini.addEventListener('touchstart', e => { if (e.target.closest('button')) { sx = null; return; } sx = e.touches[0].clientX; sy = e.touches[0].clientY; moved = false; }, { passive: true });
  mini.addEventListener('touchmove', e => {
    if (sx === null) return; const dx = e.touches[0].clientX - sx;
    if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(e.touches[0].clientY - sy)) { moved = true; const tx = $('.m-txt', mini); tx.style.transform = `translateX(${dx * 0.6}px)`; tx.style.opacity = String(1 - Math.min(0.7, Math.abs(dx) / 220)); }
  }, { passive: true });
  mini.addEventListener('touchend', e => {
    const tx = $('.m-txt', mini); tx.style.transform = ''; tx.style.opacity = '';
    if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (moved) { suppressMini = Date.now(); if (Math.abs(dx) > 70) { buzz(); if (dx < 0) Player.next(); else Player.prev(); } }
  });
  const v = $('#view');
  v.addEventListener('scroll', () => { v.classList.toggle('scrolled', v.scrollTop > (cv().v === 'coll' ? 200 : 40)); }, { passive: true });
  const np = $('#np'); let y0 = null, dy = 0, t0 = 0;
  np.addEventListener('touchstart', e => {
    if (wide() || e.target.closest('.np-panel,input,button') || !e.target.closest('.np-top,.np-art')) { y0 = null; return; }
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; dy = 0; t0 = Date.now(); vdir = null;
  }, { passive: true });
  let x0 = 0, vdir = null;
  np.addEventListener('touchmove', e => {
    if (y0 === null) return;
    const ddx = e.touches[0].clientX - x0, ddy = e.touches[0].clientY - y0;
    if (!vdir) { if (Math.hypot(ddx, ddy) < 10) return; vdir = ddy > 0 && Math.abs(ddy) > Math.abs(ddx) * 1.3 && !Deck.dragging ? 'v' : 'h'; }
    if (vdir !== 'v') { y0 = null; return; }
    dy = Math.max(0, ddy - 10); np.classList.add('drag'); np.style.transform = `translate3d(0,${dy}px,0)`;
  }, { passive: true });
  np.addEventListener('touchend', () => {
    if (y0 === null) return; np.classList.remove('drag'); np.style.transform = '';
    const vel = dy / Math.max(1, Date.now() - t0); if (dy > 140 || (dy > 40 && vel > 0.6)) closeNP(); y0 = null;
  });
  const lyr = $('#np-lyr'); const hold = () => { lyrHold = Date.now() + 3500; };
  lyr.addEventListener('wheel', hold, { passive: true }); lyr.addEventListener('touchmove', hold, { passive: true });
  const mq = matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', applyTheme);
  const mw = matchMedia('(min-width: 900px)'); if (mw.addEventListener) mw.addEventListener('change', () => { if (npOpen) panelRefresh(); });
}
function unlockAudio() {
  const a = Player.plain; if (!SILENT || a.getAttribute('src')) return;
  a.src = SILENT;
  const p = a.play(); if (p && p.then) p.then(() => { if (a.src === SILENT) { a.pause(); a.removeAttribute('src'); a.load(); } }).catch(() => { });
}
async function loadArtCache() {
  const ids = [...S.locals, ...S.downloads].filter(t => t.hasArt).map(t => t.id); if (!ids.length) return;
  for (const id of ids) { try { const b = await DB.get('art:' + id); if (b) artCache.set(id, URL.createObjectURL(b)); } catch (e) { } }
  softRender(); if (Player.cur) UI.track(Player.cur);
}

/* ================= boot ================= */
function init() {
  try {   // iPhone/iPad: if another Home Screen app opened Tune Tune inside its own window, the music belongs to that app
    const ref = document.referrer ? new URL(document.referrer) : null, home = location.pathname.replace(/[^/]*$/, '');
    // Shelf Shelf and other launchers open apps in their own in-app browser window, so check that case too
    if (IS_IOS && ref && ref.origin === location.origin && !ref.pathname.startsWith(home))
      setTimeout(() => toast('Opened from another app — open Tune Tune from its own Home Screen icon so the lock screen comes back to Tune Tune', { ms: 9000 }), 2500);
  } catch (e) { }
  if (!S.settings.rdHome1) { S.settings.homeSections.radio = false; S.settings.rdHome1 = 1; try { save(); } catch (e) { } }   // radio on Home starts off (Settings → Home & Tabs → Radio on Home)
  if (EQ_OFF_ON_CLOSE && S.settings.eqOn) { S.settings.eqOn = false; try { save(); } catch (e) { } }   // owner switch: the equalizer starts off each time the app opens
  if (S.schema !== 'r1' && S.schema !== 'r2') {
    S.schema = 'r1'; Object.assign(S.settings, { engine: 'auto', ytPlayer: false, saavn: '', mirror: '', proxy: '' });
    PC.clear(); MirrorHealth.s = {}; try { ['tunetune.mh', 'tunetune.mirrors', 'tunetune.jsvia'].forEach(k => localStorage.removeItem(k)); } catch (e) { }
    save();
  }
  if (S.schema === 'r1') { S.schema = 'r2'; S.settings.ytPlayer = true; save(); }
  if (S.settings.eqPreset === 'Bollywood') S.settings.eqPreset = 'Cinematic';
  if (S.settings.eqPreset && !eqFind(S.settings.eqPreset)) S.settings.eqPreset = 'Custom';
  S.settings.eqPins = eqPins().filter(n => eqFind(n));
  setTimeout(() => { openShared().catch(() => { }); }, 600);
  if (LISTEN_SERVER) setInterval(() => { if (Together.room && Together.room.role === 'host' && Together.room.topic) Together.publish(); }, 1000);
  if (!navigator.onLine) { document.body.classList.add('offline'); setTimeout(() => { if (!navigator.onLine && S.settings.offlineTips !== false && String(S.settings.name || '').trim()) { offShown = true; offlineNudge(); } }, 1600); }
  try { Native.init(); } catch (e) { warn(e); }
  loadSiteConfig().then(() => { const add = h => { try { const l = document.createElement('link'); l.rel = 'preconnect'; l.href = h; l.crossOrigin = ''; document.head.appendChild(l); } catch (e) { } };
    add('https://aac.saavncdn.com'); add('https://c.saavncdn.com'); });
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => { if (!p) navigator.storage.persist().catch(() => { }); }).catch(() => { }); } catch (e) { }
  try {
    if ('launchQueue' in window) window.launchQueue.setConsumer(async p => {
      if (!p || !p.files || !p.files.length) return;
      const files = await Promise.all(p.files.map(h => h.getFile())); const before = S.locals.length;
      await importFiles(files); const added = S.locals.slice(0, S.locals.length - before);
      if (added.length) Player.playList(added, 0, 'On This Device');
    });
  } catch (e) { }
  JSA.init();
  applyTheme();
  splash();
  try { if (window.TTX) TTX.init(); } catch (e) { warn(e); }
  buildShell(); npButtons();
  Mirrors.init();
  Player.init();
  bindGestures();
  try { if (window.TTX) TTX.start(); } catch (e) { warn(e); }
  if (S.settings.startTab === 'explore') S.settings.startTab = 'search';
  if (!tabOn(S.settings.startTab)) S.settings.startTab = 'home';
  if (nav.stacks[S.settings.startTab]) nav.tab = S.settings.startTab;
  try { const qt = tabOf(new URLSearchParams(location.search).get('tab')); if (nav.stacks[qt]) nav.tab = qt; } catch (e) { }
  history.replaceState({ root: 1 }, '');
  let back = null; try { back = JSON.parse(localStorage.getItem('tunetune.nav') || 'null'); } catch (e) { }
  const deepLink = /[?&](tab|open|play|pl|text|url|share)=/.test(location.search);
  if (back && !deepLink && Date.now() - back.t < 6 * 3600e3 && nav.stacks[back.tab]) {
    nav.tab = back.tab;
    if (Array.isArray(back.stack) && back.stack.length && back.stack.every(e => e && typeof e.v === 'string' && !('c' in e))) nav.stacks[back.tab] = back.stack;
  }
  render();
  if (back && !deepLink && Date.now() - back.t < 6 * 3600e3) {
    const top = nav.stacks[nav.tab][nav.stacks[nav.tab].length - 1]; if (top && back.scroll) setTimeout(() => { const v = $('#view'); if (v) v.scrollTop = back.scroll; }, 120);
    if (back.np) setTimeout(() => { if (Player.cur && !npOpen) { openNP(); if (back.panel) Actions.panel({}, { p: back.panel }); } }, 400);
  }
  const keepPlace = () => { try { const st = nav.stacks[nav.tab]; localStorage.setItem('tunetune.nav', JSON.stringify({ t: Date.now(), tab: nav.tab, stack: st.filter(e => !('c' in e)).map(e => ({ ...e })), scroll: ($('#view') || {}).scrollTop || 0, np: npOpen, panel: npOpen ? (($('#np').className.match(/\bp-(lyr|q)\b/) || [])[1] || '') : '' })); } catch (e) { } };
  document.addEventListener('visibilitychange', () => { if (document.hidden) keepPlace(); });
  addEventListener('pagehide', keepPlace);
  loadArtCache();
  UI.ownPill(); if (S.downloads.length) keepSafe();
  document.addEventListener('visibilitychange', () => document.documentElement.classList.toggle('bg-hidden', document.hidden));
  let rzT; addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { UI.fitChips(); Marquee.all(); }, 150); });
  // network warm-up waits until the app is on screen and idle, so the first paint stays instant
  const idle = window.requestIdleCallback ? f => requestIdleCallback(f, { timeout: 4000 }) : f => setTimeout(f, 300);
  setTimeout(() => idle(() => { Audius.discover(); Mirrors.load(); IT.probe(); Promise.all([loadSiteConfig(), loadBackupSources()]).then(() => Src.warm()).catch(() => { }); }), 1200);
  addEventListener('online', () => { JSA.reset(); setTimeout(() => Src.warm().catch(() => { }), 1500); });
  setTimeout(() => Health.recheck(true).catch(() => { }), 12000);   // once per start: re-test every route that was down
  Notify.detect().then(() => { if (S.settings.langs && String(S.settings.name || '').trim()) Notify.offer(3500); if (Notify.webOk) Notify.stamp(); });
  if (!S.settings.langs) setTimeout(() => { if (!S.settings.langs && !sheetOpen) langPicker(true); }, 600);
  else if (!String(S.settings.name || '').trim()) setTimeout(() => { if (!String(S.settings.name || '').trim()) { if (sheetOpen) needName = true; else nameSheet(true); } }, /[?&](play|pl|share|text|url)=/.test(location.search) ? 6000 : 1500);
  Server.detect().then(ok => { if (!DIRECT() && (S.settings.ytPlayer || S.settings.engine === 'player')) setTimeout(() => Embed.ensure().catch(() => { }), 2500); if (ok) { IT.ok = null; softRender(); } });
  if (IS_IOS) document.addEventListener('touchend', unlockAudio, { once: true, capture: true });
  if ('serviceWorker' in navigator && !NATIVE && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(() => { });
  }
  window.TuneTune = { version: VER, engine: () => (IT.ok ? 'direct' : 'mirrors') };
  if (window.__TT_TEST__) window.TuneTune._ = { Stats, Stations, Sleepy, Together, Wrapped, Story, CarPack, vibeOf, bridgeSheet, moodRadioSheet, Saavn, Sing, Wrap, addHistory, softRender, openNP, YT, trackMenu, Tuner, tabOrder, setFilter, actionSheet, CAN: { CAN_TORCH, CAN_BUZZ }, FLAGS: { RELAYS_ON, WORKERS_ON, EQ_OFF_ON_CLOSE, SHOW_SERVER_URLS }, hiddenTag, notBlocked, randomAlbum, Focus, Mixes, karaokeOn, karaokeToggle, offlinePods, offlineSheet, exportData, importBackup, Use, Health, HEDGE_MS, BK, loadBackupSources, rowDl, Pod, go, Marquee, UI, podSave, podProg, rowHTML, dlProgress, sleepMenu, Src, CFG, ytWebSearch, srcInfo, Native, JSA, DES, Saavn, Player, Streams, Mirrors, IT, YT, S, nav, cv, Actions, itShelves, mem, Embed, MirrorHealth, download, share, probeAudio, qInfo, sharePlaylist, SvC, translit, Deck, SITE, Offline, landCheck, Party, offlineList, playOffline, offlineSheet, JS_RELAYS, SAAVN_DEFAULT, PIPED_DEFAULT, INV_DEFAULT, loadSiteConfig, Pre, deviceLangs, langSuggest, eqName, eqPins, Haptic, rtags: () => rtags(), podCats: () => podCats(), lyrSet: r => { lyrState = { id: Player.cur && Player.cur.id, ...r }; renderLyrics(); } };
}

/* =====================================================================================================
   v1.1 extras — page tours, hidden surprises, the streak celebration and early notification permission.
   Everything here is self-contained: to change a tour's wording, edit TOURS below; to add an easter egg,
   add it to EGGS and call Eggs.found('<key>') where it happens.
   ===================================================================================================== */
I.bell = svg(P('M6 16V11a6 6 0 0 1 12 0v5l1.6 2H4.4L6 16zM10 21h4', 1.9));

/* ---------- page tours: “Want a quick tour?” the first time you reach a page ---------- */
// sel = where to point (the first one that is on screen is used; steps whose feature isn't on screen are skipped)
const TOURS = {
  home: { name: 'Home', steps: [
    { sel: '#view .lt', t: 'Welcome to Tune Tune 👋', d: 'Free music in 40+ languages — no ads, no account, no sign-up. Here’s a quick look around.' },
    { sel: '#view .streak', t: 'Your daily streak 🔥', d: 'Listen for an hour a day to build a streak. Psst — try double-tapping it.' },
    { sel: '#view .chip[data-a=langs], #view .chip[data-a=lang]', t: 'Your languages', d: 'Home fills with hits in the languages you pick. Tap “Languages” to add more.' },
    { sel: '#view .sec-h', t: 'Made for you', d: 'Quick picks, mixes and Continue listening learn from what you play — the more you listen, the better they get.' },
    { sel: '#view [data-a=mood]', t: 'Moods & moments', d: 'One tap for Chill, Workout, Focus, Sleep and more — fresh songs every time.' },
    { sel: '#mini', t: 'The mini player', d: 'Tap it to open Now Playing. Swipe it left or right to change songs.' },
    { sel: '.tab[data-tab=search]', t: 'Search everything', d: 'Songs, albums, artists, podcasts and live radio — all in one search.' },
    { sel: '#view .nb [data-v=settings], .tset', t: 'Settings', d: 'Sound quality, equalizer, themes, offline and music sources. Page tips are in Settings → About.' },
  ] },
  songs: { name: 'Songs', steps: [
    { sel: '#sgq', t: 'Find any song', d: 'Search songs, artists and playlists right here.' },
    { sel: '#view .cont-go', t: 'Continue listening', d: 'Pick up exactly where you stopped — even after closing the app.' },
    { sel: '#view .card[data-a=play]', t: 'Recently played', d: 'Everything you played. Open “See All” and tap − to remove a song.' },
    { sel: '#view [data-a=newartistmix]', t: 'Artist mixes', d: 'Pick a few artists and get a mix that refreshes itself with their newest songs.' },
    { sel: '#view [data-a=chart]', t: 'Charts', d: 'What your country and the world are playing right now.' },
  ] },
  search: { name: 'Search', steps: [
    { sel: '#sq', t: 'One search for everything', d: 'Results like YouTube Music, sound like JioSaavn — songs, artists, albums, podcasts and radio.' },
    { sel: '#view .smic', t: 'Voice search', d: 'Tap the mic and say a song — or a vibe, like “rainy day Tamil songs”.' },
    { sel: '#view .yt-sw', t: 'Include YouTube', d: 'Switch on to add YouTube videos and covers to your results. They show on Home only while it’s on.' },
    { sel: '#view [data-a=chart]', t: 'Charts', d: 'Top songs near you, around the world, and what’s going viral.' },
    { sel: '#view [data-a=lang]', t: '40 languages', d: 'From Hindi and Tamil to Korean, Spanish and Arabic — tap one to explore.' },
    { sel: '#view [data-a=mood]', t: 'Moods & genres', d: 'Not sure what to play? Pick a mood and let the music find you.' },
  ] },
  podcasts: { name: 'Podcasts', steps: [
    { sel: '#pq', t: 'Find any show', d: 'Millions of free podcasts — search by name or topic.' },
    { sel: '#view [data-a=newshowmix]', t: 'Show mixes', d: 'New episodes from the shows you pick, gathered into one playlist automatically.' },
    { sel: '#view [data-a=podcat]', t: 'Browse categories', d: 'Comedy, news, true crime, business and more.' },
  ] },
  library: { name: 'Library', steps: [
    { sel: '#view [data-k=liked]', t: 'Favorite songs', d: 'Tap ♥ on any song and it lands here.' },
    { sel: '#view [data-k=downloads]', t: 'Downloads', d: 'Save songs to play with no internet — on flights, in the metro, anywhere.' },
    { sel: '#view [data-k=offline]', t: 'Offline Mix', d: 'Songs you play are saved automatically, so there’s always music — even offline.' },
    { sel: '#view [data-k=locals]', t: 'On This Device', d: 'Play your own music files. They never leave your device.' },
    { sel: '#view [data-k=history]', t: 'Recently Played', d: 'Every song you played. Tap − next to a song to remove it.' },
    { sel: '#view [data-k=replay]', t: 'Your Replay', d: 'Your top songs, artists and listening minutes — your own year in music.' },
    { sel: '#view [data-a=importpl]', t: 'Bring your playlists', d: 'Paste a YouTube or YouTube Music playlist link to import it.' },
  ] },
  settings: { name: 'Settings', steps: [
    { sel: '#view [data-v=settings][data-k=audio]', t: 'Music & Audio', d: 'Streaming quality, equalizer, crossfade, gapless playback and autoplay.' },
    { sel: '#view [data-v=settings][data-k=sources]', t: 'Music sources', d: 'Tune Tune checks 150+ free sources and uses the fastest one by itself. Test them here any time.' },
    { sel: '#view [data-v=settings][data-k=look]', t: 'Appearance', d: 'Light or dark, accent colours, animations and text size.' },
    { sel: '#view [data-v=settings][data-k=storage]', t: 'Storage & Offline', d: 'Downloads, the automatic Offline Mix and how much space they use.' },
    { sel: '#view [data-v=settings][data-k=about]', t: 'About', d: 'Page tips, app info — and how many hidden surprises you’ve found 🥚' },
  ] },
  np: { name: 'Now Playing', steps: [
    { sel: '#np-deck', t: 'Swipe the artwork', d: 'Swipe left or right to change songs. Tap the video button to watch the music video.' },
    { sel: '#np-party', t: 'Party Mode 🪩', d: 'Disco lights, lasers and waves that dance to the beat. Dim the lights and tap it.' },
    { sel: '#np-like', t: 'Favorite', d: 'Keep songs you love in Library → Favorite Songs.' },
    { sel: '#np-blyr', t: 'Lyrics & Sing Along', d: 'Lyrics that follow the song — translate them or go full-screen karaoke.' },
    { sel: '#np-btimer', t: 'Sleep timer', d: 'The music fades out gently and stops when you drift off.' },
    { sel: '#np-bcast', t: 'Cast', d: 'Send the music to your TV or speaker.' },
    { sel: '#np-bq', t: 'Up next', d: 'See and reorder what plays next. Autoplay keeps similar songs coming.' },
    { sel: '#np [data-a=npmore]', t: 'Everything else', d: 'Equalizer, speed, crossfade, download, share, Car Mode and more.' },
  ] },
};
const Tour = {
  on: null, i: 0, list: [], askT: 0, tries: 0,
  seen(p) { const T = S.tours; if (!T || typeof T !== 'object') return false; if (T.off || T[p]) return true; return !T.guided && Object.keys(T).length > 0; },   // answered once (also by older versions) = settled
  // asked ONCE for the whole app: “Show me” or “Later” both settle it, so the card never keeps coming back.
  // (Settings → About → “Show page tips” turns the one-time offer on for every page.)
  mark(p, v) { if (!S.tours || typeof S.tours !== 'object') S.tours = {}; S.tours[p] = v || 1; if (!S.tours.guided) S.tours.off = 1; save(); },
  pageOf(e) {
    if (!e) return '';
    if (e.v === 'settings' && !e.k) return 'settings';
    return TOURS[e.v] && e.v !== 'np' && nav.stacks[nav.tab] && nav.stacks[nav.tab].length === 1 ? e.v : '';
  },
  vis(sel) {
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect();
      if (r.width > 4 && r.height > 4 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(el).visibility !== 'hidden') return el;
    }
    // not on screen yet but in the page (further down) — still fine, we scroll to it
    for (const el of document.querySelectorAll(sel)) { const r = el.getBoundingClientRect(); if (r.width > 4 && r.height > 4) return el; }
    return null;
  },
  stepsFor(p) { const T = TOURS[p]; return T ? T.steps.filter(s => this.vis(s.sel)) : []; },
  busy() { return document.hidden || sheetOpen || Party.on || !!document.getElementById('drive') || document.body.classList.contains('wrap-open') || (window.Sing && Sing.on) || !S.settings.langs || !String(S.settings.name || '').trim(); },
  here(p) { return p === 'np' ? npOpen : !npOpen && this.pageOf(cv()) === p; },
  onPage(p) {
    if (!p || this.on || this.seen(p)) return;
    clearTimeout(this.askT); this.tries = 0;
    const tryAsk = () => {
      if (this.on || this.seen(p) || !this.here(p)) return;
      if (this.busy() || $('#tourask')) { if (++this.tries < 20) this.askT = setTimeout(tryAsk, 2000); return; }
      if (this.stepsFor(p).length < 2) return;
      this.ask(p);
    };
    this.askT = setTimeout(tryAsk, p === 'np' ? 1400 : 1100);
  },
  ask(p) {
    const T = TOURS[p]; const old = $('#tourask'); if (old) old.remove();
    const d = document.createElement('div'); d.id = 'tourask'; d.className = 'tourask' + (p === 'np' ? ' np' : ''); d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Page tour');
    const guided = S.tours && S.tours.guided;
    d.innerHTML = `<span class="ta-ic">${I.sparkle}</span><div class="ta-t"><b>${guided ? `Tips for ${esc(T.name)}?` : 'New here? Want a quick tour?'}</b><span>${this.stepsFor(p).length} quick tips · about 20 seconds</span></div>
      <button class="fb" data-a="tourno" data-p="${p}">${guided ? 'Skip' : 'No thanks'}</button><button class="fb pri" data-a="tourgo" data-p="${p}">Show me</button>`;
    document.body.appendChild(d); requestAnimationFrame(() => d.classList.add('on'));
    clearTimeout(this.hideT); this.hideT = setTimeout(() => { if ($('#tourask') === d) this.dismissAsk(p, true); }, 14000);
  },
  dismissAsk(p, quiet) { const d = $('#tourask'); if (d) { d.classList.remove('on'); setTimeout(() => d.remove(), 300); } if (p) this.mark(p, 'later'); if (!quiet && !S.tourTip) { S.tourTip = 1; save(); toast('No problem — page tips are in Settings → About whenever you want them'); } },
  start(p) {
    this.dismissAsk(null, true); const list = this.stepsFor(p); if (!list.length) return;
    this.end(true); this.on = p; this.list = list; this.i = 0; this.mark(p, 'done');
    const o = document.createElement('div'); o.id = 'tour'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', TOURS[p].name + ' tour');
    o.innerHTML = `<div class="tour-hit" data-a="tournext"></div><div class="tour-hole"></div><div class="tour-tip" aria-live="polite"></div>`;
    document.body.appendChild(o); requestAnimationFrame(() => o.classList.add('on'));
    this.show(0);
  },
  show(i) {
    if (!this.on) return;
    if (i < 0) i = 0;
    if (i >= this.list.length) return this.end(false, true);
    this.i = i; const s = this.list[i], el = this.vis(s.sel);
    if (!el) return this.show(i + 1);
    const v = $('#view');
    // short screens (phones on their side): a tall item goes to the top so its tip fits underneath instead of covering it
    const tall = innerHeight < 520 || el.getBoundingClientRect().height + 230 > innerHeight;
    if (v && v.contains(el)) {
      if (tall) el.style.scrollMarginTop = '64px';
      try { el.scrollIntoView({ block: tall ? 'start' : 'center', inline: 'nearest', behavior: S.settings.motion !== false ? 'smooth' : 'auto' }); } catch (e) { el.scrollIntoView(); }
    }
    const tip = $('#tour .tour-tip'); if (!tip) return;
    const n = this.list.length, last = i === n - 1;
    tip.innerHTML = `<div class="tt-top"><span class="tt-n">${i + 1} of ${n}</span><span class="tt-dots">${this.list.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'was' : ''}"></i>`).join('')}</span></div>
      <b class="tt-t">${esc(s.t)}</b><p class="tt-d">${esc(s.d)}</p>
      <div class="tt-b"><button class="tt-skip" data-a="tourend">${last ? '' : 'Skip'}</button><span class="tt-sp"></span>${i ? `<button class="fb" data-a="tourback">Back</button>` : ''}<button class="fb pri" data-a="tournext">${last ? 'Done' : 'Next'}</button></div>`;
    tip.classList.remove('in'); void tip.offsetWidth; tip.classList.add('in');
    this.el = el; this.place(); clearTimeout(this.pt); this.pt = setTimeout(() => this.place(), 420);   // again once the page has scrolled
    feedback('tick');
  },
  place() {
    const o = $('#tour'); if (!o || !this.el || !this.el.isConnected) return;
    const hole = o.querySelector('.tour-hole'), tip = o.querySelector('.tour-tip');
    const r = this.el.getBoundingClientRect(), pad = 6, W = innerWidth, H = innerHeight;
    const x = Math.max(4, r.left - pad), y = Math.max(4, r.top - pad), w = Math.min(W - 8, r.width + pad * 2), h = Math.min(H - 8, r.height + pad * 2);
    Object.assign(hole.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: Math.min(18, h / 2) + 'px' });
    const tw = Math.min(340, W - 24); tip.style.width = tw + 'px';
    const th = tip.offsetHeight || 170, gap = 14, sat = 12;
    let ty, tx = x + w / 2 - tw / 2, side = false;
    if (y + h + gap + th < H - 12) ty = y + h + gap;
    else if (y - gap - th > sat) ty = y - gap - th;
    else if (x + w + gap + tw < W - 12 || x - gap - tw > 12) {   // room beside it
      side = true; tx = x + w + gap + tw < W - 12 ? x + w + gap : x - gap - tw;
      ty = Math.max(sat, Math.min(H - th - 12, y + h / 2 - th / 2));
    } else {
      // no room anywhere: light up the top of the item and keep the tip just below it
      const fit = H - 12 - th - gap - y;
      if (fit >= 36) { hole.style.height = fit + 'px'; ty = y + fit + gap; }
      else ty = Math.max(sat, Math.min(H - th - 12, H / 2 - th / 2));
    }
    if (!side) tx = Math.max(12, Math.min(W - tw - 12, tx));
    tip.style.left = tx + 'px'; tip.style.top = ty + 'px';
    tip.style.setProperty('--ax', Math.max(18, Math.min(tw - 18, x + w / 2 - tx)) + 'px');
    tip.classList.toggle('up', ty < y); tip.classList.toggle('down', ty > y);
  },
  end(silent, done) {
    clearTimeout(this.pt); const o = $('#tour'), p = this.on; this.on = null; this.el = null;
    if (o) { o.classList.remove('on'); setTimeout(() => o.remove(), 280); }
    if (!silent && done && p && !S.tourDone) { S.tourDone = 1; save(); toast('That’s it! Page tips are in Settings → About whenever you need them'); }
  },
  reset() { S.tours = { guided: 1 }; save(); toast('Page tips are back — each page offers its tips once'); },
};
addEventListener('resize', () => { if (Tour.on) Tour.place(); });
addEventListener('popstate', () => { if (Tour.on) Tour.end(true); const a = $('#tourask'); if (a) a.remove(); });
document.addEventListener('keydown', e => {
  if (!Tour.on) return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); Tour.end(); }
  else if (e.key === 'ArrowRight' || e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); Tour.show(Tour.i + 1); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); e.stopImmediatePropagation(); Tour.show(Tour.i - 1); }
}, true);

/* ---------- hidden surprises (easter eggs) ---------- */
const EGGS = {
  streak: ['Double-tap your streak', 'Got a streak going? Try double-tapping it on Home.'],
  logo: ['Tap the logo five times', 'The little logo on Home is ticklish.'],
  konami: ['The famous cheat code', '↑ ↑ ↓ ↓ ← → ← → B A — on a keyboard, or type “konami” in Search.'],
  roll: ['Do a barrel roll', 'Some searches do more than search. Try one a pilot would ask for.'],
  snow: ['Let it snow', 'Search for what Frank Sinatra wished for in winter.'],
  rainbow: ['Somewhere over the rainbow', 'Search for something colourful.'],
  me: ['Say my name', 'Search for the app’s own name.'],
  night: ['Midnight listener', 'Open Tune Tune between midnight and 1 am.'],
  century: ['Your 100th song', 'Keep listening — something happens at a hundred.'],
};
const Eggs = {
  has(k) { return !!(S.eggs && S.eggs[k]); },
  count() { return Object.keys(EGGS).filter(k => this.has(k)).length; },
  found(k, msg) {
    if (!EGGS[k]) return;
    const first = !this.has(k);
    if (first) { if (!S.eggs || typeof S.eggs !== 'object') S.eggs = {}; S.eggs[k] = Date.now(); save(); }
    if (msg) toast(msg + (first ? `  ·  🥚 ${this.count()} of ${Object.keys(EGGS).length} surprises found` : ''), { ms: 3600 });
  },
  hint() { const left = Object.keys(EGGS).filter(k => !this.has(k)); if (!left.length) return toast('You found every surprise 🏆 You’re a true Tune Tuner'); const k = left[Math.floor(Math.random() * left.length)]; toast('Hint: ' + EGGS[k][1], { ms: 5200 }); },
  // searches with a twist — the normal search still runs
  search(q) {
    const s = String(q || '').toLowerCase().replace(/[^a-z ]/g, '').trim();
    if (!s) return;
    if (s === 'do a barrel roll' || s === 'barrel roll') return this.roll();
    if (s === 'let it snow' || s === 'snow') return this.snow();
    if (s === 'rainbow' || s === 'over the rainbow') return this.rainbow();
    if (s === 'konami') return this.retro();
    if (s === 'tune tune' || s === 'tunetune') { this.bounceLogo(); Burst.at(innerWidth / 2, innerHeight * 0.3, 'party'); this.found('me', 'That’s me! 🎶 Thanks for listening'); }
  },
  still() { return S.settings.motion === false || matchMedia('(prefers-reduced-motion: reduce)').matches; },
  roll() {
    const a = $('#app') || document.body; if (this.still()) return this.found('roll', 'Barrel roll! (animations are off, so imagine it 😄)');
    a.classList.remove('egg-roll'); void a.offsetWidth; a.classList.add('egg-roll'); setTimeout(() => a.classList.remove('egg-roll'), 1300);
    this.found('roll', 'Wheeee! 🛩️');
  },
  rainbow() {
    const root = document.documentElement, t0 = performance.now();
    clearInterval(this.rbT); this.rbT = setInterval(() => { const t = (performance.now() - t0) / 1000; if (t > 8) { clearInterval(this.rbT); root.style.setProperty('--accent', S.settings.accent || '#ff375f'); return; } root.style.setProperty('--accent', `hsl(${(t * 90) % 360} 85% 58%)`); }, 60);
    this.found('rainbow', '🌈 Taste the rainbow — for 8 seconds');
  },
  snow() {
    if ($('#egg-snow')) return; const c = document.createElement('canvas'); c.id = 'egg-snow'; c.className = 'egg-canvas'; document.body.appendChild(c);
    const g = c.getContext && c.getContext('2d'); if (!g) { c.remove(); return; }
    const k = Math.min(2, devicePixelRatio || 1), W = c.width = innerWidth * k, H = c.height = innerHeight * k, n = this.still() ? 0 : Math.min(160, Math.round(innerWidth / 5));
    const fl = Array.from({ length: n }, () => ({ x: Math.random() * W, y: -Math.random() * H, r: (1 + Math.random() * 3) * k, v: (0.6 + Math.random() * 1.4) * k, w: Math.random() * 6.28 }));
    const t0 = performance.now();
    // one soft flake drawn once (white with a faint shadow, so it shows on light and dark themes), then stamped
    const sp = document.createElement('canvas'), S2 = sp.width = sp.height = 32; const sg = sp.getContext('2d');
    sg.shadowColor = 'rgba(40,60,90,.45)'; sg.shadowBlur = 6; sg.fillStyle = '#fff'; sg.beginPath(); sg.arc(S2 / 2, S2 / 2, 8, 0, 6.29); sg.fill();
    const step = now => { const t = (now - t0) / 1000; g.clearRect(0, 0, W, H); g.globalAlpha = t > 9 ? Math.max(0, 10 - t) : 0.95;
      for (const f of fl) { f.y += f.v; f.x += Math.sin(t * 1.3 + f.w) * 0.6 * k; if (f.y > H) { f.y = -5; f.x = Math.random() * W; } const z = f.r * 4; g.drawImage(sp, f.x - z / 2, f.y - z / 2, z, z); }
      if (t < 10) requestAnimationFrame(step); else c.remove(); };
    requestAnimationFrame(step); this.found('snow', '❄️ Let it snow, let it snow…');
  },
  retro() {
    const h = document.documentElement; h.classList.add('egg-retro'); clearTimeout(this.rT); this.rT = setTimeout(() => h.classList.remove('egg-retro'), 20000);
    try { const A = window.AudioContext || window.webkitAudioContext; if (A) { const ac = new A(), o = ac.createOscillator(), gn = ac.createGain(); o.type = 'square'; o.connect(gn); gn.connect(ac.destination); gn.gain.value = 0.04; const t = ac.currentTime; [988, 1319].forEach((f, i) => o.frequency.setValueAtTime(f, t + i * 0.08)); o.start(t); o.stop(t + 0.32); setTimeout(() => ac.close(), 600); } } catch (e) { }
    this.found('konami', '🕹️ Cheat code accepted — retro mode for 20 seconds');
  },
  bounceLogo() { const l = Tour.vis('#view .home-logo, #tabs .brand'); if (!l) return; l.classList.remove('egg-spin'); void l.offsetWidth; l.classList.add('egg-spin'); setTimeout(() => l.classList.remove('egg-spin'), 1100); },
  logoTaps: [],
  logoTap() {
    const now = Date.now(); this.logoTaps = this.logoTaps.filter(t => now - t < 1800); this.logoTaps.push(now);
    if (this.logoTaps.length >= 5) {
      this.logoTaps = []; this.bounceLogo(); const r = (Tour.vis('#view .home-logo, #tabs .brand') || document.body).getBoundingClientRect();
      Burst.at(r.left + r.width / 2, r.top + r.height / 2, 'party');
      this.found('logo', 'Made with ♥ in Chennai by Harsha — Think Different, Be Different');
    }
  },
  night() { const h = new Date().getHours(); if (h === 0) { this.found('night'); return true; } return false; },
  century() { if (this.has('century')) return; const n = Object.values(S.stats.plays || {}).reduce((a, p) => a + (+(p && p.n) || 0), 0); if (n >= 100) { Burst.at(innerWidth / 2, innerHeight * 0.4, 'party'); this.found('century', '🎉 That’s 100 songs! Thanks for listening with Tune Tune'); } },
};
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a']; let konamiAt = 0;
document.addEventListener('keydown', e => {
  const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
  const k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
  konamiAt = k === KONAMI[konamiAt] ? konamiAt + 1 : (k === KONAMI[0] ? 1 : 0);
  if (konamiAt === KONAMI.length) { konamiAt = 0; Eggs.retro(); }
});

/* ---------- Burst: short, tasteful particle bursts (streak embers, celebrations) ---------- */
const Burst = {
  at(x, y, kind = 'embers') {
    if (Eggs.still()) return;
    const c = document.createElement('canvas'); c.className = 'egg-canvas egg-burst'; document.body.appendChild(c);
    const g = c.getContext && c.getContext('2d'); if (!g) { c.remove(); return; }
    const k = Math.min(2, devicePixelRatio || 1), W = c.width = innerWidth * k, H = c.height = innerHeight * k; x *= k; y *= k;
    const fire = kind === 'embers', cols = fire ? ['#ffd60a', '#ffb340', '#ff9f0a', '#ff6b2c', '#ff375f'] : ['#ff375f', '#ff9f0a', '#ffd60a', '#30d158', '#0a84ff', '#bf5af2'];
    const n = fire ? 34 : 70, ps = Array.from({ length: n }, (_, i) => {
      const a = fire ? -Math.PI / 2 + (Math.random() - 0.5) * 1.9 : (i / n) * 6.283 + Math.random() * 0.3, sp = (fire ? 1.6 + Math.random() * 3.4 : 3 + Math.random() * 5) * k;
      return { x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: (fire ? 1.2 + Math.random() * 2.4 : 2 + Math.random() * 3) * k, c: cols[i % cols.length], life: 0.9 + Math.random() * 0.8, rot: Math.random() * 6.28 };
    });
    const t0 = performance.now(); let last = t0;
    const step = now => {
      const dt = Math.min(0.05, (now - last) / 1000), t = (now - t0) / 1000; last = now; g.clearRect(0, 0, W, H);
      // a soft ring that opens out from the source
      if (t < 0.6) { g.globalAlpha = (0.6 - t) * 0.9; g.strokeStyle = fire ? '#ff9f0a' : '#ffffff'; g.lineWidth = 2 * k; g.beginPath(); g.arc(x, y, (14 + t * 160) * k, 0, 6.29); g.stroke(); }
      g.globalCompositeOperation = fire ? 'lighter' : 'source-over';
      for (const p of ps) {
        if (t > p.life) continue;
        p.vx *= 0.985; p.vy = p.vy * 0.985 + (fire ? -1.4 : 6) * dt * k; p.x += p.vx; p.y += p.vy; p.rot += dt * 6;
        g.globalAlpha = Math.max(0, 1 - t / p.life); g.fillStyle = p.c;
        if (fire) { g.beginPath(); g.arc(p.x, p.y, p.r * (1 - t / p.life * 0.5), 0, 6.29); g.fill(); }
        else { g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r); g.restore(); }
      }
      g.globalCompositeOperation = 'source-over';
      if (t < 1.8) requestAnimationFrame(step); else c.remove();
    };
    requestAnimationFrame(step);
  },
};

/* ---------- streak celebration: a shine, a flame pop and a few rising embers ---------- */
function streakCelebrate(el, full) {
  const b = el && el.closest ? el.closest('.streak') : document.querySelector('#view .streak'); if (!b) return;
  b.classList.remove('lit', 'shine'); void b.offsetWidth; b.classList.add(full ? 'lit' : 'shine');
  setTimeout(() => b.classList.remove('lit', 'shine'), 1600);
  if (!full) return;
  const r = b.getBoundingClientRect(), f = b.querySelector('.fire'), fr = f ? f.getBoundingClientRect() : r;
  Burst.at(fr.left + fr.width / 2, fr.top + fr.height / 2, 'embers'); feedback('done');
  const n = streak(), goals = [3, 7, 14, 30, 50, 100, 200, 365], next = goals.find(g => g > n);
  toast(`🔥 ${n}-day streak${next ? ` — ${next - n} more ${next - n === 1 ? 'day' : 'days'} to ${next}` : ' — legendary!'}`, { ms: 3200 });
}

/* ---------- notifications: asked once, early, and only where a reminder can really arrive ---------- */
const Notify = {
  webOk: false,   // this browser can wake Tune Tune now and then to check (Chrome / Edge, installed app)
  async detect() {
    try {
      if (NATIVE || !('serviceWorker' in navigator) || !('Notification' in window)) return;
      const reg = await Promise.race([navigator.serviceWorker.ready, sleep(5000).then(() => null)]); if (!reg) return;
      this.webOk = 'periodicSync' in reg;
      if (this.webOk && Notification.permission === 'granted') this.arm(reg);
    } catch (e) { }
  },
  can() { return !!(Native.plug('LocalNotifications') || this.webOk); },
  async granted() {
    const LN = Native.plug('LocalNotifications');
    try { if (LN) return (await LN.checkPermissions()).display === 'granted'; } catch (e) { return false; }
    return 'Notification' in window && Notification.permission === 'granted';
  },
  async arm(reg) {
    try { reg = reg || await navigator.serviceWorker.ready; if (!reg || !reg.periodicSync) return; const st = await navigator.permissions.query({ name: 'periodic-background-sync' }).catch(() => ({ state: 'granted' })); if (st.state === 'denied') return; await reg.periodicSync.register('tt-remind', { minInterval: 12 * 3600e3 }); } catch (e) { }
  },
  // the service worker reads this to know when you last listened (web reminders)
  stamp() {
    if (NATIVE || !this.webOk || !('caches' in window)) return;
    const t = (Player.cur && !Player.cur.live) ? Player.cur : (S.history || []).find(x => x && !x.yv);
    const m = { last: Date.now(), days: Native.remindDays(), name: String(S.settings.name || '').trim(), title: t ? t.title : '', sent: 0 };
    caches.open('tt-meta').then(c => c.put('./__tt_meta', new Response(JSON.stringify(m), { headers: { 'content-type': 'application/json' } }))).catch(() => { });
  },
  async offer(delay = 1600, tries = 0) {
    if (S.askedNotif || !Native.remindDays() || (S.history || []).length < 3) return;   // asked only once you've enjoyed a few songs
    setTimeout(async () => {
      if (S.askedNotif || !this.can()) return;
      if (sheetOpen || Tour.on || $('#tourask') || document.hidden || Party.on) { if (tries < 12) this.offer(5000, tries + 1); return; }
      if (await this.granted()) { S.askedNotif = 1; save(); return; }
      if ('Notification' in window && !NATIVE && Notification.permission === 'denied') { S.askedNotif = 1; save(); return; }
      S.askedNotif = 1; save();
      const d = Native.remindDays();
      openSheet(`<div class="sg form notif-ask"><span class="na-bell">${I.bell}</span><b class="ft">Never lose your music</b>
        <p class="fsub">Allow notifications and Tune Tune will send a gentle reminder if you haven’t listened for ${d} days — at most two, never spam. Change it any time in Settings.</p>
        <div class="fbtns"><button class="fb" data-a="sclose">Not now</button><button class="fb pri" data-a="notifyes">Allow</button></div></div>`);
    }, delay);
  },
  async allow() {
    closeSheet();
    const LN = Native.plug('LocalNotifications');
    try {
      if (LN) { const r = await LN.requestPermissions(); toast(r.display === 'granted' ? 'Reminders on 🔔' : 'Reminders stay off — you can turn them on in Settings'); return; }
      if ('Notification' in window) { const p = await Notification.requestPermission(); if (p === 'granted') { await this.arm(); this.stamp(); toast('Reminders on 🔔'); } else toast('Reminders stay off — you can allow them in your browser settings'); }
    } catch (e) { }
  },
};
document.addEventListener('visibilitychange', () => { if (document.hidden) Notify.stamp(); });
addEventListener('pagehide', () => Notify.stamp());

Object.assign(Actions, {
  tourgo(el, d) { Tour.start(d.p); },
  tourno(el, d) { Tour.dismissAsk(d.p); },
  tournext() { if (Tour.on) Tour.show(Tour.i + 1); },
  tourback() { if (Tour.on) Tour.show(Tour.i - 1); },
  tourend() { Tour.end(); },
  tourstart() {   // Settings → About → “Show page tips” — starts with Home, then each page offers its tips once
    closeSheet(); S.tours = { guided: 1 }; save(); if (nav.tab !== 'home' || nav.stacks.home.length > 1) { nav.stacks.home.length = 1; nav.tab = 'home'; render(); }
    setTimeout(() => Tour.start('home'), 450);
  },
  tourreset() { Tour.reset(); },
  egghint() { Eggs.hint(); },
  logotap() { Eggs.logoTap(); },
  notifyes() { Notify.allow(); },
  rmhist(el, d) {
    const L = listOf(d); const t = L && L.tracks[+d.i]; if (!t) return;
    const row = el.closest('.row'); feedback('tap');
    if (row && S.settings.motion !== false) { row.style.height = row.offsetHeight + 'px'; void row.offsetWidth; row.classList.add('rm-out'); setTimeout(() => removeHistory(t), 260); }
    else removeHistory(t);
  },
});

/* ================= Extras (Fun & Tools) ================= */
/* Tune Tune extras — features added on top of the core app (app.js), kept in their own file so the core stays untouched.
   Chorus jump · DJ voice · song dedications · On this day · weather mixes · Party Queue by QR (no server) · Guess the Song
   Learn the words · music alarm & bedside mode · background sounds · floating lyrics (desktop) · Discord status (desktop)
   shake to shuffle & flip to pause.
   Kept together in this block so the core above stays untouched; it only starts when init() calls TTX.init(). */
(function () {
  'use strict';
  const X = {};
  window.TTX = X;

  /* ---------- small helpers ---------- */
  const st = () => S.settings;
  const on = (k, def) => (st()[k] === undefined || st()[k] === null ? def : !!st()[k]);
  const save2 = () => { try { save(); } catch (e) { } };
  const byId = id => document.getElementById(id);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const playable = t => !!(t && t.id && t.title && !t.live && t.source !== 'podcast' && t.source !== 'local');
  const myName = () => String(st().name || '').trim();
  const firstArtist = a => String(a || '').split(/,|&| feat\.?| ft\.?| x /i)[0].trim();
  const cleanTitle = s => String(s || '').replace(/\s*[([][^)\]]*[)\]]/g, '').replace(/\s{2,}/g, ' ').trim() || String(s || '');
  const shuffleArr = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const packSmall = t => { const o = packT(t); delete o.R; return o; };
  const curPlaying = () => !!(Player.cur && Player.loaded && Player.el && !Player.el.paused);
  const urlStrip = keys => { try { const u = new URL(location.href); keys.forEach(k => u.searchParams.delete(k)); history.replaceState(history.state, '', u.pathname + u.search + u.hash); } catch (e) { } };
  function overlay(id, cls, inner) {
    let o = byId(id);
    if (!o) { o = document.createElement('div'); o.id = id; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); document.body.appendChild(o); }
    o.className = 'ttx-ov ' + (cls || ''); o.innerHTML = inner;
    requestAnimationFrame(() => requestAnimationFrame(() => o.classList.add('open')));
    return o;
  }
  function closeOv(id) { const o = byId(id); if (!o) return; o.classList.remove('open'); setTimeout(() => { if (!o.classList.contains('open')) o.remove(); }, 280); }
  // waits until the current song is really playing (or gives up), so a seek lands
  async function whenPlaying(id, ms = 20000) {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      const P = Player; if (!P.cur || P.cur.id !== id) return false;
      if (P.loaded && !P.loading && (P.el.currentTime || 0) > 0) return true;
      await sleep(200);
    }
    return false;
  }

  /* ---------- icons ---------- */
  function icons() {
    Object.assign(I, {
      alarm: svg(P('M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2.5 2M3.5 5.5 6.5 3M20.5 5.5 17.5 3', 1.9)),
      mail: svg(P('M3.5 6h17v12h-17zM3.5 6.5l8.5 6.5 8.5-6.5', 1.9)),
      game: svg(P('M7 10v4M5 12h4M15.5 11h.01M18 13.5h.01M6.5 7h11A3.5 3.5 0 0 1 21 10.5l.5 5.5a2.5 2.5 0 0 1-4.6 1.5L15.5 16h-7l-1.4 1.5A2.5 2.5 0 0 1 2.5 16l.5-5.5A3.5 3.5 0 0 1 6.5 7z', 1.8)),
      qr: svg(P('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18h2', 1.8)),
      cloud: svg(P('M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.2 9.6 4.2 4.2 0 0 0 7 18z', 1.8)),
      book: svg(P('M4 19.5V5a2 2 0 0 1 2-2h14v14H6a2 2 0 0 0-2 2.5zM4 19.5A2 2 0 0 0 6 21h14M8 7h8M8 11h5', 1.8)),
      pip: svg(P('M3 5h18v14H3zM12 12h7v5h-7z', 1.8)),
      cal: svg(P('M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', 1.8)),
      shake: svg(P('M9 3h6a1.5 1.5 0 0 1 1.5 1.5v15A1.5 1.5 0 0 1 15 21H9a1.5 1.5 0 0 1-1.5-1.5v-15A1.5 1.5 0 0 1 9 3zM4 8c-1 2.5-1 5.5 0 8M20 8c1 2.5 1 5.5 0 8', 1.8)),
      leaf: svg(P('M5 19c0-8 5-13 15-14-1 10-6 15-14 15M5 19l7-7', 1.8)),
      chorus: svg(P('M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z', 1.8)),
      dj: svg(P('M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v6H4zM17 15h3v6h-3z', 1.9)),
      volume: svg(P('M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7', 1.9)),
      star: svg(P('M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z', 1.7)),
      moon: svg(P('M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z', 1.9)),
    });
  }

  /* =====================================================================
     Jump to the chorus — the most repeated block of lines in the synced lyrics
     ===================================================================== */
  const Chorus = {
    memo: new Map(),
    find(lines) {
      if (!Array.isArray(lines) || lines.length < 4) return null;
      const key = lines.length + ':' + (lines[0] && lines[0].t) + ':' + (lines[lines.length - 1] && lines[lines.length - 1].t);
      if (this.memo.has(key)) return this.memo.get(key);
      const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, '').replace(/\s+/g, ' ').trim();
      const L = lines.map(l => ({ t: +l.t || 0, n: norm(l.text) }));
      const cnt = new Map(); L.forEach(l => { if (l.n.length >= 4) cnt.set(l.n, (cnt.get(l.n) || 0) + 1); });
      let best = null;
      for (let i = 0; i < L.length; i++) {
        const c = cnt.get(L[i].n) || 0; if (c < 2) continue;
        if (i > 0 && (cnt.get(L[i - 1].n) || 0) >= 2) continue;   // only look at the start of each repeated block
        let j = i, score = 0;
        while (j < L.length && (cnt.get(L[j].n) || 0) >= 2) { score += (cnt.get(L[j].n) || 0) * Math.min(60, L[j].n.length); j++; }
        if (L[i].t < 8 && j - i < 2) continue;   // a single repeated line in the intro isn't a chorus
        if (!best || score > best.score) best = { t: Math.max(0, L[i].t - 0.35), score, lines: j - i };
      }
      const out = best && best.score >= 30 ? best : null;
      this.memo.set(key, out); return out;
    },
    async timeOf(t, wait = 6000) {
      if (!t) return null;
      let r = (typeof lyrState !== 'undefined' && lyrState && lyrState.id === t.id) ? lyrState : null;
      if (!r || !r.synced) { try { r = await Promise.race([Lyrics.get(t), sleep(wait).then(() => null)]); } catch (e) { r = null; } }
      const c = r && r.synced ? this.find(r.synced) : null;
      return c ? c.t : null;
    },
    async jump() {
      const t = Player.cur; if (!t || t.live) return;
      toast('Finding the chorus…');
      const at = await this.timeOf(t, 9000);
      if (!Player.cur || Player.cur.id !== t.id) return;
      if (at == null) return toast('Couldn’t find a chorus — this song has no timed lyrics yet');
      Player.seek(at); if (!curPlaying() && Player.loaded) Player.remotePlay();
      buzz(); toast(`Chorus 🎤 ${fmt(at)}`);
    },
  };

  /* =====================================================================
     DJ voice — a friendly voice says what's coming up (uses the device's own voices, free and offline)
     ===================================================================== */
  const DJ = {
    n: 0, prev: '', voice: null,
    ok() { return 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'; },
    pickVoice() {
      if (this.voice) return this.voice;
      let vs = []; try { vs = speechSynthesis.getVoices() || []; } catch (e) { }
      const en = vs.filter(v => /^en/i.test(v.lang));
      const pref = [/natural/i, /neural/i, /google uk english female/i, /samantha/i, /karen|moira|tessa/i, /google us english/i, /daniel/i, /en-in/i];
      for (const re of pref) { const v = en.find(x => re.test(x.name) || re.test(x.lang)); if (v) { this.voice = v; return v; } }
      return (this.voice = en[0] || null);
    },
    say(text, after) {
      if (!this.ok()) return false;
      try {
        speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(text); const v = this.pickVoice();
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-US';
        u.rate = 1.03; u.pitch = 1.02; u.volume = 1;
        let ducked = false; const undo = () => { if (ducked) { ducked = false; try { Player.duck(false); } catch (e) { } } if (after) after(); };
        u.onstart = () => { if (curPlaying()) { ducked = true; try { Player.duck(true); } catch (e) { } } };
        u.onend = undo; u.onerror = undo;
        setTimeout(() => { if (ducked) undo(); }, 15000);   // never leave the music quiet
        speechSynthesis.speak(u); return true;
      } catch (e) { return false; }
    },
    line(t) {
      const title = cleanTitle(t.title), artist = firstArtist(t.artist), nm = myName(), h = new Date().getHours();
      const greet = h < 5 ? 'Late night vibes' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : h < 22 ? 'Good evening' : 'Late night vibes';
      const by = artist && !/unknown/i.test(artist) ? ` by ${artist}` : '';
      const opts = [`Up next, ${title}${by}.`, `Here's ${title}${by}.`, `Coming up, ${title}${by}.`, `Turn it up. ${title}${by}.`,
        `${greet}${nm ? ', ' + nm : ''}. This is ${title}${by}.`, `You're listening to Tune Tune. Here's ${title}.`];
      if (this.prev) opts.push(`That was ${this.prev}. Now, ${title}${by}.`);
      return opts[Math.floor(Math.random() * opts.length)];
    },
    track(t) {
      const prevTitle = this.prev; this.prev = t && playable(t) ? cleanTitle(t.title) : '';
      if (!on('djVoice', false) || !this.ok() || !t || !playable(t) || Game.on || Alarm.ringing) return;
      this.n++; if ((st().djEvery || 'few') === 'few' && this.n % 3 !== 1) return;
      const keep = this.prev; this.prev = prevTitle; const text = this.line(t); this.prev = keep;
      setTimeout(() => { if (Player.cur && Player.cur.id === t.id && Player.wantPlay) this.say(text); }, 1400);
    },
  };

  /* =====================================================================
     Song dedications — a link that opens a card with your message and starts at the moment you picked
     ===================================================================== */
  const Ded = {
    async sheet(t) {
      if (!playable(t)) return toast('Pick a song from search to dedicate it');
      if (!nameFirst()) return;
      const here = Player.cur && Player.cur.id === t.id ? Math.floor(+Player.pos() || 0) : 0;
      const ch = await Chorus.timeOf(t, 2500);
      this.t = t; this.pick = ch != null ? Math.floor(ch) : here;
      const opt = (v, l) => `<button class="chip ${v === this.pick ? 'on' : ''}" data-a="ttxdedat" data-v="${v}">${l}</button>`;
      openSheet(`<div class="sg form ttx-ded ttx-form"><b class="ft">Dedicate this song 💌</b>
        <div class="ttx-dt"><img src="${esc(artOf(t))}" alt=""><div><b>${esc(t.title)}</b><span>${esc(t.artist || '')}</span></div></div>
        <input class="tin" id="ttx-dto" maxlength="30" placeholder="For (their name — optional)" autocomplete="off" autocapitalize="words">
        <textarea class="tin ttx-ta" id="ttx-dmsg" maxlength="220" placeholder="Your message — “This one always reminds me of you…”"></textarea>
        <p class="fsub">Start the song at</p>
        <div class="chips" id="ttx-dat">${opt(0, 'The beginning')}${here > 5 ? opt(here, 'Where I am now · ' + fmt(here)) : ''}${ch != null ? opt(Math.floor(ch), 'The chorus · ' + fmt(ch)) : ''}</div>
        <div class="fbtns"><button class="fb" data-a="sclose">Cancel</button><button class="fb pri" data-a="ttxdedgo">Create link</button></div></div>`);
    },
    async create() {
      const t = this.t; if (!t) return;
      const to = String((byId('ttx-dto') || {}).value || '').trim().slice(0, 30), m = String((byId('ttx-dmsg') || {}).value || '').trim().slice(0, 220);
      const data = { v: 1, b: myName(), to, m, s: Math.max(0, Math.floor(this.pick || 0)), t: packSmall(t) };
      const url = `${appBase()}?ded=${await packStr(JSON.stringify(data))}`;
      closeSheet();
      shareOut({ title: 'A song for you 💌', text: `💌 ${to ? to + ', ' : ''}I dedicated “${t.title}” to you on Tune Tune${data.m ? `\n“${data.m}”` : ''}`, url }, 'Dedication link copied — send it!');
    },
    async open(code) {
      let d; try { d = JSON.parse(await unpackStr(code)); } catch (e) { return toast('That dedication link is broken'); }
      const t = unpackT(d.t || {}); if (!t.id || !t.title) return toast('That dedication is empty');
      this.recv = { d, t };
      overlay('ttx-dedv', 'ttx-dedv', `<div class="ttx-card">
        <button class="ttx-x" data-a="ttxdedclose" aria-label="Close">${I.x}</button>
        <div class="ttx-dlabel">💌 A song dedicated to ${esc(d.to || 'you')}</div>
        <img class="ttx-dart" src="${esc(artOf(t, true))}" alt="">
        <b class="ttx-dtitle">${esc(t.title)}</b><span class="ttx-dsub">${esc(t.artist || '')}</span>
        ${d.m ? `<blockquote class="ttx-dmsg">“${esc(d.m)}”</blockquote>` : ''}
        <div class="ttx-dfrom">— ${esc(d.b || 'someone who thinks of you')}</div>
        <button class="fb pri ttx-big" data-a="ttxdedplay">${I.play}Play${d.s > 3 ? ' from ' + fmt(d.s) : ''}</button>
        <button class="fb ttx-big" data-a="ttxdedlike">${I.heart}Save to Favorites</button></div>`);
    },
    async play() {
      const r = this.recv; if (!r) return; closeOv('ttx-dedv');
      Player.playList([r.t], 0, `Dedicated by ${r.d.b || 'a friend'}`);
      if (r.d.s > 1 && await whenPlaying(r.t.id)) Player.seek(r.d.s);
      setTimeout(openNP, 300);
    },
  };

  /* =====================================================================
     On this day — what you played a year (or a month / a week) ago
     ===================================================================== */
  const Day = {
    log(t) {
      if (!playable(t) || st().pauseHistory) return;
      const L = S.daylog && typeof S.daylog === 'object' ? S.daylog : (S.daylog = {});
      const k = dayKey(), a = Array.isArray(L[k]) ? L[k] : (L[k] = []);
      if (a.length >= 4 || a.some(x => x && x.i === t.id)) return;
      a.push(packSmall(t));
      const ks = Object.keys(L); if (ks.length > 400) ks.sort().slice(0, ks.length - 400).forEach(x => delete L[x]);
      save2();
    },
    pick() {
      const L = S.daylog || {}, now = new Date();
      for (let y = 1; y <= 6; y++) {
        const d = new Date(now); d.setFullYear(now.getFullYear() - y); const a = L[dayKey(d)];
        if (a && a.length) return { title: y === 1 ? 'On this day last year' : `On this day, ${y} years ago`, sub: d.toLocaleDateString([], { day: 'numeric', month: 'long', year: 'numeric' }), list: a };
      }
      for (const [n, title] of [[30, 'A month ago today'], [7, 'A week ago today']]) {
        const d = new Date(Date.now() - n * 864e5), a = L[dayKey(d)];
        if (a && a.length >= 2) return { title, sub: d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' }), list: a };
      }
      return null;
    },
  };

  /* =====================================================================
     Weather mixes — Home card that matches the music to the sky outside (Open-Meteo, free, no key)
     ===================================================================== */
  const Wx = {
    busy: false,
    info(code, day) {
      const c = +code;
      if (c >= 95) return { k: 'storm', label: 'Stormy', e: '⛈️' };
      if ((c >= 71 && c <= 77) || c === 85 || c === 86) return { k: 'snow', label: 'Snowy', e: '❄️' };
      if (c >= 51 && c <= 57) return { k: 'rain', label: 'Drizzly', e: '🌦️' };
      if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) return { k: 'rain', label: 'Rainy', e: '🌧️' };
      if (c === 45 || c === 48) return { k: 'fog', label: 'Foggy', e: '🌫️' };
      if (c === 3) return { k: 'cloud', label: 'Cloudy', e: '☁️' };
      if (c === 2) return { k: 'cloud', label: 'Partly cloudy', e: day ? '⛅' : '☁️' };
      return { k: 'clear', label: day ? 'Sunny' : 'Clear night', e: day ? '☀️' : '🌙' };
    },
    mood(c) {
      const h = new Date().getHours();
      if (c.k === 'storm') return { m: 'Rainy day', title: 'Thunderstorm mix' };
      if (c.k === 'rain') return { m: 'Rainy day', title: 'Rainy day mix' };
      if (c.k === 'snow') return { m: 'Chill', title: 'Cozy snow-day mix' };
      if (c.k === 'fog' || c.k === 'cloud') return h >= 20 || h < 5 ? { m: 'Lo-fi', title: 'Cloudy night lo-fi' } : { m: 'Chill', title: 'Grey-sky chill' };
      if (h >= 5 && h < 11) return { m: 'Feel good', title: 'Sunny morning mix' };
      if (h >= 11 && h < 17) return c.temp >= 32 ? { m: 'Party', title: 'Hot summer hits' } : { m: 'Feel good', title: 'Sunshine mix' };
      if (h >= 17 && h < 20) return { m: 'Road trip', title: 'Golden hour drive' };
      return { m: 'Chill', title: 'Starry night mix' };
    },
    card() {
      const L = S.wxLoc, c = S.wxNow;
      if (!L) return `<div class="ttx-wx"><span class="wx-e">⛅</span><div class="wx-t"><b>Music for your weather</b><span>Match your Home mix to the sky outside</span></div><button class="fb pri" data-a="ttxwx">Set up</button><button class="nudge-x" data-a="ttxwxhide" aria-label="Hide">${I.x}</button></div>`;
      this.refresh();
      if (!c) return '';
      const m = this.mood(c);
      return `<div class="ttx-wx k-${c.k}"><span class="wx-e">${c.e}</span><div class="wx-t" data-a="ttxwx"><b>${esc(m.title)}</b><span>${esc(c.label)} · ${Math.round(c.temp)}°${L.name ? ' in ' + esc(L.name) : ''}</span></div><button class="fb pri" data-a="ttxwxplay">${I.play}Play</button></div>`;
    },
    async refresh(force) {
      const L = S.wxLoc; if (!L || this.busy) return;
      const c = S.wxNow; if (!force && c && Date.now() - c.at < 40 * 60e3) return;
      this.busy = true;
      try {
        const j = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${L.lat}&longitude=${L.lon}&current=temperature_2m,weather_code,is_day&timezone=auto`, 10000);
        const cur = j && j.current;
        if (cur) {
          S.wxNow = { at: Date.now(), temp: +cur.temperature_2m || 0, code: cur.weather_code, day: !!cur.is_day, ...this.info(cur.weather_code, !!cur.is_day) }; save2();
          const e = cv(); if (e && e.v === 'home' && !sheetOpen) softRender();
        }
      } catch (e) { }
      this.busy = false;
    },
    setup() {
      actionSheet({ head: textHead('Music for your weather', 'Your place is only used to check the weather (Open-Meteo, free). It stays on this device.'), acts: [
        'geolocation' in navigator && { label: 'Use my location', icon: 'globe', fn: () => this.locate() },
        { label: 'Type my city', icon: 'search', fn: () => this.city() },
        S.wxLoc && { label: 'Turn off the weather card', icon: 'x', danger: true, fn: () => { st().wxHome = false; save2(); softRender(); toast('Weather card hidden — turn it on in Settings → Extras & Fun'); } },
      ] });
    },
    locate() {
      toast('Finding your area…');
      navigator.geolocation.getCurrentPosition(p => {
        S.wxLoc = { lat: +p.coords.latitude.toFixed(2), lon: +p.coords.longitude.toFixed(2), name: '' }; S.wxNow = null; save2();
        this.refresh(true).then(() => softRender());
      }, () => { toast('Location isn’t allowed — type your city instead'); setTimeout(() => this.city(), 600); }, { timeout: 12000, maximumAge: 3600e3 });
    },
    async city() {
      const v = await ask('Your city', 'e.g. Chennai, London, Singapore', '', 'Save'); if (!v) return;
      try {
        const j = await getJSON('https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&name=' + enc(v.trim()), 10000);
        const r = j && j.results && j.results[0]; if (!r) return toast('Couldn’t find that place');
        S.wxLoc = { lat: +(+r.latitude).toFixed(2), lon: +(+r.longitude).toFixed(2), name: r.name }; S.wxNow = null; save2();
        await this.refresh(true); softRender(); toast(`Weather mixes for ${r.name} ⛅`);
      } catch (e) { toast('Couldn’t look that up — check your connection'); }
    },
    play() {
      const c = S.wxNow; if (!c) return this.setup();
      const m = this.mood(c); try { Stations.moodStart(m.m); } catch (e) { toast('Couldn’t start the mix'); }
    },
  };

  /* =====================================================================
     QR codes: show (qrcodejs, already used by the app) and scan (camera; BarcodeDetector or jsQR)
     ===================================================================== */
  async function qrInto(box, text, size) {
    box.innerHTML = '<div class="spin"></div>';
    if (!(await loadQR())) { box.innerHTML = `<p class="ttx-small">Couldn’t draw the code — share this link instead:</p><p class="ttx-link">${esc(text)}</p>`; return false; }
    box.innerHTML = '';
    try { new window.QRCode(box, { text, width: size, height: size, colorDark: '#000000', colorLight: '#ffffff', correctLevel: window.QRCode.CorrectLevel.L }); return true; }
    catch (e) { box.innerHTML = `<p class="ttx-small">This code is too big — share the link instead.</p>`; return false; }
  }
  function qrModal(title, sub, text, extra = '') {
    const o = overlay('ttx-qr', 'ttx-qrv', `<div class="ttx-card"><button class="ttx-x" data-a="ttxqrclose" aria-label="Close">${I.x}</button>
      <b class="ttx-h">${esc(title)}</b><p class="ttx-small">${esc(sub)}</p><div class="ttx-qrbox" id="ttx-qrbox"></div>${extra}
      <div class="ttx-row"><button class="fb" data-a="ttxqrcopy">${I.copy}Copy link</button></div></div>`);
    X.qrText = text;
    const land = innerHeight < 520 && innerWidth > innerHeight;
    const sz = Math.max(150, Math.min(320, Math.floor(land ? innerHeight - 130 : Math.min(innerWidth * 0.62, innerHeight - 260))));
    qrInto(o.querySelector('#ttx-qrbox'), text, sz);
  }
  let jsqr = null;
  function loadJsQR() {
    if (jsqr) return jsqr;
    jsqr = new Promise(res => { if (window.jsQR) return res(true); const sc = document.createElement('script'); sc.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'; sc.onload = () => res(!!window.jsQR); sc.onerror = () => { jsqr = null; res(false); }; document.head.appendChild(sc); });
    return jsqr;
  }
  const Scan = {
    stream: null, raf: 0, onText: null,
    async open(title, onText) {
      this.onText = onText;
      const o = overlay('ttx-scan', 'ttx-scanv', `<div class="ttx-scanbox"><video id="ttx-vid" playsinline muted></video><div class="ttx-aim"></div></div>
        <div class="ttx-scanbar"><b>${esc(title)}</b><span id="ttx-scanmsg">Point the camera at the code</span><button class="fb" data-a="ttxscanclose">Close</button></div>`);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { o.querySelector('#ttx-scanmsg').textContent = 'This device can’t use the camera here'; return; }
      try {
        this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch (e) { o.querySelector('#ttx-scanmsg').textContent = 'Camera access was not allowed — allow it in your settings and try again'; return; }
      const v = o.querySelector('#ttx-vid'); v.srcObject = this.stream; try { await v.play(); } catch (e) { }
      let det = null;
      try { if ('BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code')) det = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { det = null; }
      if (!det && !(await loadJsQR())) { o.querySelector('#ttx-scanmsg').textContent = 'Couldn’t load the scanner — check your connection'; return; }
      const cvs = document.createElement('canvas'), ctx = cvs.getContext('2d', { willReadFrequently: true });
      let last = 0;
      const loop = async now => {
        if (!this.stream) return;
        this.raf = requestAnimationFrame(loop);
        if (now - last < 220 || v.readyState < 2) return; last = now;
        try {
          let text = '';
          if (det) { const r = await det.detect(v); if (r && r[0]) text = r[0].rawValue || ''; }
          else {
            const w = Math.min(720, v.videoWidth || 0), h = Math.round(w * ((v.videoHeight || 1) / (v.videoWidth || 1))); if (!w || !h) return;
            cvs.width = w; cvs.height = h; ctx.drawImage(v, 0, 0, w, h);
            const img = ctx.getImageData(0, 0, w, h), r = window.jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' }); if (r) text = r.data || '';
          }
          if (text && this.onText) { const fn = this.onText; if (fn(text) !== false) { buzz(); this.close(); } }
        } catch (e) { }
      };
      this.raf = requestAnimationFrame(loop);
    },
    close() {
      cancelAnimationFrame(this.raf); this.raf = 0;
      if (this.stream) { try { this.stream.getTracks().forEach(t => t.stop()); } catch (e) { } this.stream = null; }
      closeOv('ttx-scan');
    },
  };

  /* =====================================================================
     Party Queue — friends add songs from their phones by QR. No server: the songs travel inside the QR code.
     ===================================================================== */
  const PQ = {
    guest: null, basket: [],
    load() { try { const g = JSON.parse(sessionStorage.getItem('ttx.pq') || 'null'); if (g && g.h) { this.guest = g; this.basket = Array.isArray(g.list) ? g.list : []; } } catch (e) { } },
    keep() { try { sessionStorage.setItem('ttx.pq', JSON.stringify(this.guest ? { ...this.guest, list: this.basket } : null)); } catch (e) { } },
    hostSheet() {
      actionSheet({ head: textHead('Party Queue 🎉', 'Friends add songs from their own phones — no account, no app to install. They scan your invite, pick songs, then show you their code to scan.'), acts: [
        { label: 'Show the invite code', icon: 'qr', fn: () => this.invite() },
        { label: 'Scan a friend’s songs', icon: 'qr', fn: () => this.scan() },
      ] });
    },
    invite() {
      if (!nameFirst()) return;
      const url = `${appBase()}?pq=${enc(myName() || 'the host')}`;
      qrModal('Join the Party Queue', 'Scan with any phone camera — it opens Tune Tune in the browser', url);
    },
    scan() {
      Scan.open('Scan a friend’s songs', text => {
        let code = ''; try { code = new URL(text).searchParams.get('pqa') || ''; } catch (e) { }
        if (!code) { const m = byId('ttx-scanmsg'); if (m) m.textContent = 'That isn’t a Tune Tune party code'; return false; }
        this.receive(code, true); return true;
      });
    },
    async receive(code, direct) {
      let d; try { d = JSON.parse(await unpackStr(code)); } catch (e) { return toast('That party code is broken'); }
      const list = (d.t || []).map(unpackT).filter(t => t.id && t.title); if (!list.length) return toast('That code has no songs');
      const add = () => {
        if (!Player.cur) Player.playList(list, 0, 'Party Queue');
        else { list.forEach(t => { Player.queue.push({ ...t, pq: d.b || 'a friend' }); if (Player.orig) Player.orig.push({ ...t }); }); try { qRefresh(); } catch (e) { } }
        buzz(); toast(`🎉 ${plural(list.length, 'song')} from ${d.b || 'a friend'} added to the queue`);
      };
      if (direct) return add();
      actionSheet({ head: textHead(`Songs from ${d.b || 'a friend'} 🎉`, list.map(t => t.title).join(' · ')), acts: [{ label: `Add ${plural(list.length, 'song')} to my queue`, icon: 'queue', fn: add }] });
    },
    join(host) {
      this.guest = { h: String(host || 'the host').slice(0, 30) }; this.basket = []; this.keep(); this.bar();
      actionSheet({ head: textHead(`You’re adding songs to ${this.guest.h}’s party 🎉`, 'Search for songs, tap ••• on a song → “Add to the party”. Then tap Send and show your code to the host.'), acts: [
        { label: 'Find songs', icon: 'search', fn: () => switchTab('search') }] });
    },
    add(t) {
      if (!this.guest) return;
      if (this.basket.some(x => x.i === t.id)) return toast('Already in your party list');
      if (this.basket.length >= 9) return toast('Send these first — up to 9 at a time');
      this.basket.push(packSmall(t)); this.keep(); this.bar(); buzz(); toast(`Added — ${plural(this.basket.length, 'song')} ready to send`);
    },
    bar() {
      let b = byId('ttx-pqbar');
      if (!this.guest) { if (b) b.remove(); return; }
      if (!b) { b = document.createElement('div'); b.id = 'ttx-pqbar'; document.body.appendChild(b); }
      b.innerHTML = `<span>🎉 ${esc(this.guest.h)}’s party · ${plural(this.basket.length, 'song')}</span><button class="pill" data-a="ttxpqsend">${this.basket.length ? 'Send' : 'How?'}</button><button class="ttx-x sm" data-a="ttxpqleave" aria-label="Leave the party">${I.x}</button>`;
    },
    async send(page = 0) {
      if (!this.basket.length) return this.join(this.guest.h);
      if (!nameFirst()) return;
      const pages = Math.ceil(this.basket.length / 3); page = Math.min(page, pages - 1);
      const part = this.basket.slice(page * 3, page * 3 + 3);
      const code = await packStr(JSON.stringify({ b: myName() || 'a friend', t: part }));
      const url = `${appBase()}?pqa=${code}`;
      qrModal(`Show this to ${this.guest.h}`, `They tap “Scan a friend’s songs” in Party Queue${pages > 1 ? ` · code ${page + 1} of ${pages}` : ''}`, url,
        `<div class="ttx-row">${pages > 1 && page < pages - 1 ? `<button class="fb" data-a="ttxpqpage" data-p="${page + 1}">Next code</button>` : ''}<button class="fb pri" data-a="ttxpqdone">Done</button></div>`);
    },
  };

  /* =====================================================================
     Guess the Song — a quiz from your own music; share a challenge link with the same songs
     ===================================================================== */
  const Game = {
    on: false, rounds: [], i: 0, score: 0, streak: 0, best: 0, t0: 0, answered: false, from: null, clipT: 0,
    pool() {
      const m = new Map(), add = t => { if (playable(t) && !m.has(t.id)) m.set(t.id, t); };
      try { Stats.top(80).forEach(p => add(p.t)); } catch (e) { }
      (S.liked || []).forEach(add); (S.history || []).forEach(add);
      return [...m.values()];
    },
    build(pool) {
      const picks = shuffleArr(pool).slice(0, Math.min(8, pool.length));
      const titles = [...new Set(pool.map(t => cleanTitle(t.title)))];
      return picks.map(t => {
        const right = cleanTitle(t.title), wrong = shuffleArr(titles.filter(x => x.toLowerCase() !== right.toLowerCase())).slice(0, 3);
        return { t, o: shuffleArr([right, ...wrong]), a: right, c: null };
      });
    },
    start(challenge) {
      let rounds;
      if (challenge) rounds = challenge.r.map(r => ({ t: unpackT(r.t), o: r.o, a: r.a, c: r.c })).filter(r => r.t.id && r.o && r.o.length >= 2);
      else { const pool = this.pool(); if (pool.length < 6) return toast('Play a few more songs first — the game uses your own music'); rounds = this.build(pool); }
      if (!rounds.length) return toast('Couldn’t start the game');
      this.rounds = rounds; this.i = 0; this.score = 0; this.streak = 0; this.right = 0; this.from = challenge || null; this.on = true;
      if (S.gameKeep === undefined) S.gameKeep = !!st().pauseHistory; st().pauseHistory = true; save2();   // game clips stay out of your history
      try { if (typeof closeNP === 'function' && npOpen) closeNP(); } catch (e) { }
      overlay('ttx-game', 'ttx-gamev', `<div class="ttx-gtop"><button class="ttx-x" data-a="ttxgameq" aria-label="Quit">${I.x}</button><b>Guess the Song</b><span id="ttx-gsc">0</span></div><div class="ttx-gbody" id="ttx-gbody"></div>`);
      this.round();
    },
    async round() {
      const r = this.rounds[this.i], body = byId('ttx-gbody'); if (!r || !body) return this.end();
      this.answered = false; this.replays = 0;
      body.innerHTML = `<div class="ttx-gnum">Song ${this.i + 1} of ${this.rounds.length}${this.streak >= 2 ? ` · 🔥 ${this.streak} in a row` : ''}</div>
        <div class="ttx-ring" id="ttx-ring"><div class="ttx-eqv"><i></i><i></i><i></i><i></i><i></i></div><span id="ttx-gmsg">Loading…</span></div>
        <div class="ttx-opts">${r.o.map((o, k) => `<button class="ttx-opt" data-a="ttxgans" data-k="${k}" disabled>${esc(o)}</button>`).join('')}</div>
        <button class="fb ttx-replay" data-a="ttxgreplay" disabled>${I.repeat}Hear it again</button>`;
      await this.clip(r, true);
    },
    async clip(r, first) {
      const msg = byId('ttx-gmsg'), ring = byId('ttx-ring');
      const tok = this.tok = (this.tok || 0) + 1;
      Player.playList([r.t], 0, 'Guess the Song');
      if (r.c == null) { const ch = await Chorus.timeOf(r.t, 2500); r.c = ch != null ? ch : Math.max(12, Math.min(75, (+r.t.duration || 120) * 0.3)); }
      const ok = await whenPlaying(r.t.id, 15000);
      if (tok !== this.tok || !this.on) return;
      if (!ok) { if (msg) msg.textContent = 'Couldn’t load this one — skipping'; await sleep(1200); if (tok === this.tok && this.on) { this.i++; this.round(); } return; }
      Player.seek(r.c); if (Player.el.paused) Player.remotePlay();
      if (first) this.t0 = Date.now();
      document.querySelectorAll('#ttx-gbody .ttx-opt,#ttx-gbody .ttx-replay').forEach(b => { b.disabled = false; });
      if (ring) ring.classList.add('on'); if (msg) msg.textContent = 'Listen…';
      const until = Date.now() + 10000;
      while (Date.now() < until && tok === this.tok && this.on) await sleep(200);
      if (tok === this.tok && this.on) { try { Player.userPause(); } catch (e) { } if (ring) ring.classList.remove('on'); if (msg && !this.answered) msg.textContent = 'Which song is it?'; }
    },
    replay() { const r = this.rounds[this.i]; if (!r || this.answered || this.replays >= 2) return; this.replays++; this.clip(r, false); },
    answer(k) {
      const r = this.rounds[this.i]; if (!r || this.answered) return; this.answered = true; this.tok++;
      const pick = r.o[k], good = pick === r.a, secs = (Date.now() - this.t0) / 1000;
      const pts = good ? Math.max(100, Math.round(1000 - secs * 55 - this.replays * 100)) : 0;
      if (good) { this.score += pts; this.streak++; this.right++; } else this.streak = 0;
      document.querySelectorAll('#ttx-gbody .ttx-opt').forEach((b, j) => { b.disabled = true; if (r.o[j] === r.a) b.classList.add('good'); else if (j === +k) b.classList.add('bad'); });
      const sc = byId('ttx-gsc'); if (sc) sc.textContent = this.score.toLocaleString();
      const msg = byId('ttx-gmsg'); if (msg) msg.innerHTML = good ? `+${pts} ✨` : `It was “${esc(r.a)}”`;
      buzz(); if (Player.loaded && Player.el.paused) Player.remotePlay();   // hear the answer
      setTimeout(() => { if (this.on) { this.i++; this.round(); } }, good ? 1700 : 2600);
    },
    end() {
      this.tok++; try { Player.userPause(); } catch (e) { }
      const best = Math.max(S.gameBest || 0, this.score), newBest = this.score > (S.gameBest || 0); S.gameBest = best; save2();
      const ch = this.from, body = byId('ttx-gbody'); if (!body) return;
      const vs = ch ? (this.score > ch.sc ? `You beat ${esc(ch.b || 'your friend')} (${(+ch.sc).toLocaleString()}) 🏆` : this.score === ch.sc ? `A tie with ${esc(ch.b || 'your friend')}!` : `${esc(ch.b || 'Your friend')} scored ${(+ch.sc).toLocaleString()} — so close!`) : '';
      body.innerHTML = `<div class="ttx-gend"><div class="ttx-big-n">${this.score.toLocaleString()}</div><p>${this.right} of ${this.rounds.length} right${newBest ? ' · New best! 🎉' : ` · Best ${best.toLocaleString()}`}</p>${vs ? `<p class="ttx-vs">${vs}</p>` : ''}
        <button class="fb pri ttx-big" data-a="ttxgagain">${I.repeat}Play again</button>
        <button class="fb ttx-big" data-a="ttxgshare">${I.share}Challenge a friend</button>
        <button class="fb ttx-big" data-a="ttxgsongs">${I.play}Play these songs</button></div>`;
    },
    async share() {
      if (!nameFirst()) return;
      const data = { b: myName(), sc: this.score, r: this.rounds.map(r => ({ t: packSmall(r.t), o: r.o, a: r.a, c: r.c == null ? null : Math.round(r.c) })) };
      const url = `${appBase()}?gts=${await packStr(JSON.stringify(data))}`;
      shareOut({ title: 'Guess the Song — beat my score!', text: `🎧 I scored ${this.score.toLocaleString()} on Guess the Song in Tune Tune. Same songs — can you beat me?`, url }, 'Challenge link copied');
    },
    quit() {
      this.on = false; this.tok++;
      if (S.gameKeep !== undefined) { st().pauseHistory = S.gameKeep; delete S.gameKeep; } save2();
      try { if (Player.from === 'Guess the Song' && curPlaying()) Player.userPause(); } catch (e) { }
      closeOv('ttx-game');
    },
    async openChallenge(code) {
      let d; try { d = JSON.parse(await unpackStr(code)); } catch (e) { return toast('That challenge link is broken'); }
      if (!d || !Array.isArray(d.r) || !d.r.length) return toast('That challenge is empty');
      actionSheet({ head: textHead(`${d.b || 'A friend'} challenged you 🎧`, `They scored ${(+d.sc || 0).toLocaleString()} on Guess the Song. Same ${plural(d.r.length, 'song')} — can you beat it?`), acts: [
        { label: 'Play the challenge', icon: 'game', fn: () => this.start(d) }] });
    },
  };

  /* =====================================================================
     Learn the words — tap any word in the lyrics for its meaning, sound and spelling in English letters
     ===================================================================== */
  const LCODE = { hindi: 'hi', tamil: 'ta', telugu: 'te', malayalam: 'ml', kannada: 'kn', bengali: 'bn', marathi: 'mr', gujarati: 'gu', punjabi: 'pa', odia: 'or', urdu: 'ur', bhojpuri: 'hi', haryanvi: 'hi', rajasthani: 'hi', assamese: 'as',
    korean: 'ko', japanese: 'ja', chinese: 'zh', spanish: 'es', portuguese: 'pt', french: 'fr', german: 'de', italian: 'it', arabic: 'ar', turkish: 'tr', russian: 'ru', indonesian: 'id', malay: 'ms', thai: 'th', vietnamese: 'vi', filipino: 'tl', persian: 'fa', greek: 'el', dutch: 'nl', polish: 'pl', english: 'en' };
  const SPEAK = { hi: 'hi-IN', ta: 'ta-IN', te: 'te-IN', ml: 'ml-IN', kn: 'kn-IN', bn: 'bn-IN', mr: 'mr-IN', gu: 'gu-IN', pa: 'pa-IN', or: 'or-IN', ur: 'ur-PK', ko: 'ko-KR', ja: 'ja-JP', zh: 'zh-CN', es: 'es-ES', pt: 'pt-BR', fr: 'fr-FR', de: 'de-DE', it: 'it-IT', ar: 'ar-SA', tr: 'tr-TR', ru: 'ru-RU', id: 'id-ID', ms: 'ms-MY', th: 'th-TH', vi: 'vi-VN', tl: 'fil-PH', fa: 'fa-IR', el: 'el-GR', nl: 'nl-NL', pl: 'pl-PL' };
  const LNAME = c => { try { return new Intl.DisplayNames(['en'], { type: 'language' }).of(c); } catch (e) { return c; } };
  const Learn = {
    r: null, t: null, code: '', k: -1,
    codeOf(r, t) {
      const txt = r ? ((r.synced || []).map(x => x.text).join(' ') || r.plain || '') : '';
      try { const sc = lyrScript(txt); if (sc) return sc[1]; } catch (e) { }
      const n = (re) => (txt.match(re) || []).length;
      if (n(/[가-힯]/g) > 6) return 'ko';
      if (n(/[぀-ヿ]/g) > 6) return 'ja';
      if (n(/[一-鿿]/g) > 6) return 'zh';
      if (n(/[؀-ۿ]/g) > 6) return t && /urdu/i.test(t.lang || '') ? 'ur' : /persian|farsi/i.test((t && t.lang) || '') ? 'fa' : 'ar';
      if (n(/[Ѐ-ӿ]/g) > 6) return 'ru';
      if (n(/[฀-๿]/g) > 6) return 'th';
      if (n(/[Ͱ-Ͽ]/g) > 6) return 'el';
      if (n(/[֐-׿]/g) > 6) return 'he';
      const L = String((t && t.lang) || '').toLowerCase().trim();
      return LCODE[L] || '';
    },
    lines() { const r = this.r; if (!r) return []; return r.synced && r.synced.length ? r.synced.map(l => ({ t: l.t, text: l.text })) : String(r.plain || '').split('\n').map(text => ({ t: null, text })); },
    words(text) {
      const s = String(text || '');
      try { if (window.Intl && Intl.Segmenter) return [...new Intl.Segmenter(this.code || undefined, { granularity: 'word' }).segment(s)].map(x => ({ w: x.segment, word: !!x.isWordLike })); } catch (e) { }
      return s.split(/(\s+|[,.!?;:"“”'’()-]+)/).filter(Boolean).map(w => ({ w, word: /[\p{L}\p{N}]/u.test(w) }));
    },
    async open() {
      const t = Player.cur; if (!t || t.live || t.source === 'podcast') return toast('Play a song with lyrics first');
      let r = (typeof lyrState !== 'undefined' && lyrState && lyrState.id === t.id && (lyrState.synced || lyrState.plain)) ? lyrState : null;
      if (!r) { toast('Loading the lyrics…'); try { r = await Lyrics.get(t); } catch (e) { r = null; } }
      if (!r || (!(r.synced && r.synced.length) && !r.plain)) return toast('This song has no lyrics in the open library yet');
      const code = this.codeOf(r, t);
      if (!code || code === 'en') return toast('Learn the words works for songs in other languages — this one looks like English');
      this.r = r; this.t = t; this.code = code; this.k = -1;
      const L = this.lines();
      overlay('ttx-learn', 'ttx-learnv', `<div class="ttx-ltop"><button class="ttx-x" data-a="ttxlearnclose" aria-label="Close">${I.x}</button><div><b>Learn the words</b><span>${esc(t.title)} · ${esc(LNAME(code))}</span></div><button class="pill" data-a="ttxwords">My words</button></div>
        <div class="ttx-lines" id="ttx-lines">${L.map((l, k) => l.text && l.text.trim() ? `<div class="ttx-ll" data-k="${k}"><p dir="auto">${this.words(l.text).map(x => x.word ? `<button class="ttx-w" data-a="ttxword" data-w="${esc(x.w)}" data-k="${k}">${esc(x.w)}</button>` : esc(x.w)).join('')}</p><button class="ttx-tr" data-a="ttxline" data-k="${k}" aria-label="Translate this line">${I.translate}</button><small class="ttx-lt" id="ttx-lt${k}"></small></div>` : '').join('')}</div>
        <div class="ttx-wcard" id="ttx-wcard" hidden></div>`);
    },
    tick(cur) {
      if (!this.r || !this.r.synced || !byId('ttx-learn') || !Player.cur || Player.cur.id !== this.t.id) return;
      const L = this.r.synced; let k = -1; for (let j = 0; j < L.length; j++) { if (L[j].t <= cur + 0.3) k = j; else break; }
      if (k === this.k) return; this.k = k;
      document.querySelectorAll('#ttx-lines .ttx-ll').forEach(el => el.classList.toggle('on', +el.dataset.k === k));
      const el = document.querySelector(`#ttx-lines .ttx-ll[data-k="${k}"]`), box = byId('ttx-lines');
      if (el && box && !this.hold) box.scrollTo({ top: el.offsetTop - box.clientHeight * 0.3, behavior: 'smooth' });
    },
    async translate(text, to = 'en') {
      const j = await getJSON('https://api.mymemory.translated.net/get?' + new URLSearchParams({ q: text, langpair: `${this.code}|${to}` }), 10000);
      const tx = j && j.responseData && j.responseData.translatedText;
      if (!tx || j.responseStatus >= 400 || /MYMEMORY WARNING|QUERY LENGTH/i.test(tx)) throw new Error('limit');
      return decodeEnt(tx);
    },
    async word(w, k) {
      this.hold = Date.now(); setTimeout(() => { this.hold = 0; }, 6000);
      const card = byId('ttx-wcard'); if (!card) return;
      const rom = (() => { try { return lyrScript(w + w + w + w + w + w + w) ? translit(w) : ''; } catch (e) { return ''; } })();
      const saved = (S.words || []).some(x => x.w === w && x.c === this.code);
      card.hidden = false;
      card.innerHTML = `<div class="ttx-wh"><b dir="auto">${esc(w)}</b>${rom ? `<span class="ttx-rom">${esc(rom)}</span>` : ''}</div><p class="ttx-mean" id="ttx-mean">Looking it up…</p>
        <div class="ttx-row"><button class="fb" data-a="ttxsay" data-w="${esc(w)}">${I.volume}Hear it</button><button class="fb ${saved ? '' : 'pri'}" data-a="ttxsave" data-w="${esc(w)}" data-k="${k}">${saved ? I.check + 'Saved' : I.star + 'Save word'}</button><button class="fb" data-a="ttxwclose">Close</button></div>`;
      try { const m = await this.translate(w); const el = byId('ttx-mean'); if (el) { el.textContent = m; el.dataset.m = m; } }
      catch (e) { const el = byId('ttx-mean'); if (el) el.textContent = 'Meaning isn’t available right now (the free dictionary has a daily limit).'; }
    },
    async line(k) {
      const L = this.lines(), l = L[+k], out = byId('ttx-lt' + k); if (!l || !out) return;
      if (out.textContent) { out.textContent = ''; return; }
      out.textContent = '…';
      try { out.textContent = await this.translate(l.text); } catch (e) { out.textContent = 'Translation isn’t available right now'; }
    },
    say(w) {
      if (!DJ.ok()) return toast('This device can’t speak words aloud');
      const lang = SPEAK[this.code] || this.code;
      let vs = []; try { vs = speechSynthesis.getVoices() || []; } catch (e) { }
      const v = vs.find(x => x.lang === lang) || vs.find(x => x.lang && x.lang.toLowerCase().startsWith(this.code));
      if (!v && vs.length) toast(`Your device may not have a ${LNAME(this.code)} voice — it will try its best`);
      try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(w); u.lang = lang; if (v) u.voice = v; u.rate = 0.85; speechSynthesis.speak(u); } catch (e) { }
    },
    saveWord(w, k) {
      S.words = Array.isArray(S.words) ? S.words : [];
      if (S.words.some(x => x.w === w && x.c === this.code)) return toast('Already in My words');
      const m = (byId('ttx-mean') || {}).dataset ? byId('ttx-mean').dataset.m || '' : '';
      const L = this.lines(), line = L[+k] ? L[+k].text : '';
      S.words.unshift({ w, m, c: this.code, s: this.t ? cleanTitle(this.t.title) : '', l: String(line).slice(0, 120), at: Date.now() });
      if (S.words.length > 400) S.words.length = 400;
      save2(); buzz(); toast('Saved to My words ⭐');
      const b = document.querySelector('#ttx-wcard [data-a="ttxsave"]'); if (b) { b.classList.remove('pri'); b.innerHTML = I.check + 'Saved'; }
    },
    myWords() {
      const W = Array.isArray(S.words) ? S.words : [];
      if (!W.length) return toast('No saved words yet — tap a word in Learn the words, then Save');
      this.cards = shuffleArr(W).slice(0, 30); this.ci = 0; this.flip = false;
      overlay('ttx-words', 'ttx-wordsv', `<div class="ttx-ltop"><button class="ttx-x" data-a="ttxwordsclose" aria-label="Close">${I.x}</button><div><b>My words</b><span>${plural(W.length, 'word')} saved · tap the card to flip</span></div><button class="pill" data-a="ttxwordslist">List</button></div><div class="ttx-fcwrap" id="ttx-fc"></div>`);
      this.card();
    },
    card() {
      const box = byId('ttx-fc'), c = this.cards[this.ci]; if (!box) return;
      if (!c) { box.innerHTML = `<div class="ttx-gend"><div class="ttx-big-n">🎉</div><p>That’s all of them for now!</p><button class="fb pri ttx-big" data-a="ttxwordsagain">${I.repeat}Practice again</button></div>`; return; }
      box.innerHTML = `<button class="ttx-fc ${this.flip ? 'flip' : ''}" data-a="ttxfcflip"><span class="ttx-fcn">${this.ci + 1} / ${this.cards.length} · ${esc(LNAME(c.c))}</span>
        ${this.flip ? `<b dir="auto">${esc(c.m || '—')}</b><small dir="auto">${esc(c.w)}${c.l ? ` · “${esc(c.l)}”` : ''}</small>` : `<b dir="auto">${esc(c.w)}</b><small>${esc(c.s ? 'from ' + c.s : '')}</small>`}</button>
        <div class="ttx-row"><button class="fb" data-a="ttxfcnext" data-g="0">Again</button><button class="fb pri" data-a="ttxfcnext" data-g="1">Got it</button></div>`;
    },
    list() {
      const W = Array.isArray(S.words) ? S.words : [];
      actionSheet({ head: textHead('My words', 'Tap a word to remove it'), acts: W.slice(0, 60).map(x => ({ label: `${x.w} — ${x.m || '…'}`, icon: 'star', fn: () => { S.words = S.words.filter(y => y !== x); save2(); toast('Removed'); } })) });
    },
  };

  /* =====================================================================
     Background sounds — rain, waves, fire… made on the device (no files, no internet), mixed under the music
     ===================================================================== */
  const AMB = [['rain', 'Rain', '🌧️'], ['storm', 'Thunderstorm', '⛈️'], ['waves', 'Ocean waves', '🌊'], ['wind', 'Wind', '🍃'], ['fire', 'Fireplace', '🔥'], ['night', 'Night crickets', '🦗'], ['brown', 'Brown noise', '🟤'], ['white', 'White noise', '⚪']];
  const Amb = {
    ctx: null, master: null, live: {}, dat: {}, bufs: {},
    // iPhone & iPad play these through an audio element (the same way the music plays — works in Silent mode and
    // when locked); other devices mix them with Web Audio. If a device can't play them at all, they're hidden there.
    engine() { return IS_IOS || !(window.AudioContext || window.webkitAudioContext) ? 'el' : 'wa'; },
    supported() { return !S.ambOff && (typeof Audio !== 'undefined') && !!(window.Blob && window.URL && URL.createObjectURL); },
    level(k) { const v = (S.ambLv || {})[k]; return v == null ? 0.5 : +v; },
    gainOf(k, v) { return Math.min(1, (v == null ? this.level(k) : v) * (k === 'white' ? 0.5 : 1)); },
    ensure() {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return false;
      if (!this.ctx || this.ctx.state === 'closed') {
        try { this.ctx = new C({ latencyHint: 'playback' }); } catch (e) { this.ctx = new C(); }
        this.master = this.ctx.createGain(); this.master.gain.value = 0.9; this.master.connect(this.ctx.destination);
        this.ctx.onstatechange = () => this.ui();
        if (!this.wired) {
          this.wired = true;
          const wake = () => { if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed' && Object.values(this.live).some(L => L.wa)) this.ctx.resume().catch(() => { }); };
          document.addEventListener('touchend', wake, { passive: true }); document.addEventListener('click', wake, true);
          document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });
        }
      }
      if (this.ctx.state !== 'running') { try { this.ctx.resume().catch(() => { }); } catch (e) { } }
      return true;
    },
    noise(n, kind) {
      const d = new Float32Array(n); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        if (kind === 'white') d[i] = w * 0.35;
        else if (kind === 'pink') { b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852; b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898; d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.1; b6 = w * 0.115926; }
        else { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
      }
      return d;
    },
    loopify(d, sr) { const f = Math.floor(sr * 0.25), n = d.length - f; const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = d[i]; for (let i = 0; i < f; i++) { const a = i / f; o[i] = d[i] * a + d[n + i] * (1 - a); } return o; },
    lowpass(d, sr, hz) { const a = 1 - Math.exp(-2 * Math.PI * hz / sr); let y = 0; for (let i = 0; i < d.length; i++) { y += a * (d[i] - y); d[i] = y; } return d; },
    drops(d, sr, perSec, amp, decayMs) {
      const n = Math.floor(d.length / sr * perSec), dec = sr * decayMs / 1000;
      for (let k = 0; k < n; k++) { const at = Math.floor(Math.random() * d.length), a = amp * (0.3 + Math.random() * 0.7), len = Math.floor(dec * 5);
        for (let j = 0; j < len && at + j < d.length; j++) d[at + j] += a * (Math.random() * 2 - 1) * Math.exp(-j / dec); }
      return d;
    },
    // the sound itself, as plain sample arrays (no audio system needed to make it)
    data(k, sr) {
      const key = k + '@' + sr; if (this.dat[key]) return this.dat[key];
      const secs = k === 'waves' ? 16 : k === 'storm' ? 24 : 10, n = Math.floor(sr * secs);
      let d;
      if (k === 'white') d = this.noise(n, 'white');
      else if (k === 'brown') d = this.noise(n, 'brown');
      else if (k === 'rain') { d = this.noise(n, 'pink'); for (let i = 0; i < n; i++) d[i] *= 0.8; this.drops(d, sr, 90, 0.22, 2.5); }
      else if (k === 'storm') {
        d = this.noise(n, 'pink'); for (let i = 0; i < n; i++) d[i] *= 0.75; this.drops(d, sr, 120, 0.2, 2.5);
        const rum = this.lowpass(this.noise(n, 'white'), sr, 90);
        [0.22, 0.68].forEach((p, idx) => { const at = Math.floor(n * p), len = Math.floor(sr * (5 + idx * 2)), atk = sr * 0.35;
          for (let j = 0; j < len && at + j < n; j++) { const env = j < atk ? j / atk : Math.exp(-(j - atk) / (sr * 1.6)); d[at + j] += rum[at + j] * env * 7; } });
      } else if (k === 'waves') {
        const br = this.noise(n, 'brown'), pk = this.lowpass(this.noise(n, 'pink'), sr, 2400); d = new Float32Array(n);
        for (let i = 0; i < n; i++) { const ph = (i / n) * 2 * Math.PI * 2, e = 0.18 + 0.82 * Math.pow(Math.sin(ph / 2), 2), e2 = 0.05 + 0.6 * Math.pow(Math.max(0, Math.sin(ph / 2 - 0.35)), 4); d[i] = br[i] * e * 0.9 + pk[i] * e2 * 0.9; }
        return (this.dat[key] = [d]);   // the swell repeats exactly, so it loops by itself
      } else if (k === 'wind') {
        // gusts: a slowly moving filter over soft noise (baked in, so every device sounds the same)
        const pk = this.noise(n, 'pink'); d = new Float32Array(n); let lp = 0, lp2 = 0;
        for (let i = 0; i < n; i++) { const t = i / sr, fc = 520 + 360 * Math.sin(2 * Math.PI * t / secs) + 140 * Math.sin(2 * Math.PI * 3 * t / secs), a = 1 - Math.exp(-2 * Math.PI * fc / sr);
          lp += a * (pk[i] - lp); lp2 += 0.02 * (lp - lp2); d[i] = (lp - lp2) * 2.4 * (0.6 + 0.4 * Math.sin(2 * Math.PI * 2 * t / secs + 1)); }
      }
      else if (k === 'fire') { d = this.lowpass(this.noise(n, 'brown'), sr, 700); for (let i = 0; i < n; i++) d[i] *= 0.9; this.drops(d, sr, 7, 0.55, 0.6); this.drops(d, sr, 2, 0.8, 1.6); }
      else if (k === 'night') {
        d = this.noise(n, 'pink'); for (let i = 0; i < n; i++) d[i] *= 0.06;
        [[4400, 0], [5100, 0.37]].forEach(([hz, off]) => { for (let c = off; c < secs; c += 0.95 + Math.random() * 0.4) for (let p = 0; p < 3; p++) { const at = Math.floor((c + p * 0.06) * sr), len = Math.floor(sr * 0.028);
          for (let j = 0; j < len && at + j < n; j++) d[at + j] += Math.sin(2 * Math.PI * hz * j / sr) * Math.sin(Math.PI * j / len) * 0.09; } });
      }
      const L = this.loopify(d, sr), R = new Float32Array(L.length), sh = Math.floor(sr * 0.011);
      for (let i = 0; i < L.length; i++) R[i] = L[(i + sh) % L.length];
      return (this.dat[key] = [L, R]);
    },
    make(k) {
      if (this.bufs[k]) return this.bufs[k];
      const chs = this.data(k, this.ctx.sampleRate), b = this.ctx.createBuffer(chs.length, chs[0].length, this.ctx.sampleRate);
      chs.forEach((c, i) => (b.copyToChannel ? b.copyToChannel(c, i) : b.getChannelData(i).set(c)));
      return (this.bufs[k] = b);
    },
    wav(chs, sr, gain) {
      const ch = chs.length, n = chs[0].length, out = new DataView(new ArrayBuffer(44 + n * ch * 2));
      const W = (o, str) => { for (let i = 0; i < str.length; i++) out.setUint8(o + i, str.charCodeAt(i)); };
      W(0, 'RIFF'); out.setUint32(4, 36 + n * ch * 2, true); W(8, 'WAVE'); W(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true); out.setUint16(22, ch, true);
      out.setUint32(24, sr, true); out.setUint32(28, sr * ch * 2, true); out.setUint16(32, ch * 2, true); out.setUint16(34, 16, true); W(36, 'data'); out.setUint32(40, n * ch * 2, true);
      let o = 44; for (let i = 0; i < n; i++) for (let c = 0; c < ch; c++) { const v = Math.max(-1, Math.min(1, chs[c][i] * gain)); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
      return new Blob([out], { type: 'audio/wav' });
    },
    // audio-element version (iPhone/iPad, or any device where Web Audio stays silent). iPhone ignores element
    // volume, so the volume is baked into the sound and re-made when you move the slider.
    elPlay(k) {
      const L = this.live[k]; if (!L) return Promise.resolve(false);
      const url = URL.createObjectURL(this.wav(this.data(k, 32000), 32000, this.gainOf(k) * 0.9)), el = new Audio();
      el.loop = true; el.preload = 'auto'; el.setAttribute('playsinline', ''); el.setAttribute('x-webkit-airplay', 'deny'); el.src = url;
      try { el.volume = this.gainOf(k) > 0 ? 1 : 0; } catch (e) { }
      const old = L.el, oldUrl = L.url;
      return el.play().then(() => {
        if (this.live[k] !== L) { el.pause(); URL.revokeObjectURL(url); return false; }
        try { if (old) { el.currentTime = Math.min(old.currentTime || 0, (el.duration || 9) - 0.5); old.pause(); URL.revokeObjectURL(oldUrl); } } catch (e) { }
        L.el = el; L.url = url; return true;
      }).catch(() => { URL.revokeObjectURL(url); return false; });
    },
    waStart(k) {
      const c = this.ctx, src = c.createBufferSource(); src.buffer = this.make(k); src.loop = true;
      const g = c.createGain(); g.gain.value = 0; let tail = src;
      if (k === 'rain' || k === 'storm') { const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 250; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 8500; src.connect(hp); hp.connect(lp); tail = lp; }
      tail.connect(g); g.connect(this.master);
      src.start(0, Math.random() * Math.max(0, src.buffer.duration - 1));
      g.gain.setTargetAtTime(this.gainOf(k), c.currentTime, 0.6);
      return { g, nodes: [src], wa: true };
    },
    start(k) {
      if (this.live[k] || !this.supported()) return;
      const musicWas = curPlaying();
      if (this.engine() === 'el') {
        const L = this.live[k] = { el: null }; this.ui();
        this.elPlay(k).then(ok => { if (!ok && this.live[k] === L) { delete this.live[k]; this.ui(); toast('Couldn’t start that sound — tap it again'); } else this.check(k, musicWas); });
        return;
      }
      if (!this.ensure()) return;
      // the tap unlocks audio on browsers that need it
      try { const b = this.ctx.createBuffer(1, 1, 22050), u = this.ctx.createBufferSource(); u.buffer = b; u.connect(this.ctx.destination); u.start(0); } catch (e) { }
      this.live[k] = this.waStart(k);
      this.check(k, musicWas);
    },
    // worst-case checks: if a device won't play these, or stops the music to play them, switch them off there
    check(k, musicWas) {
      const L = this.live[k], P0 = Player.el; let clash = false;
      const onPause = () => { clash = true; };
      if (musicWas && P0) P0.addEventListener('pause', onPause, { once: true });
      const t0 = L && L.el ? L.el.currentTime : (this.ctx ? this.ctx.currentTime : 0);
      setTimeout(async () => {
        if (P0) P0.removeEventListener('pause', onPause);
        const cur = this.live[k]; if (!cur) return;
        if (clash && Player.cur && !curPlaying()) {
          this.stopAll(); try { Player.remotePlay(); } catch (e) { }
          S.ambOff = 1; save2(); this.ui(); closeSheet();
          return toast('This device can’t play background sounds together with music, so they’re turned off here');
        }
        if (cur.wa) {
          const running = this.ctx && this.ctx.state === 'running' && this.ctx.currentTime > t0 + 0.3;
          if (!running) {   // Web Audio is stuck: try the audio-element version
            this.stop(k, true); const L2 = this.live[k] = { el: null };
            const ok = await this.elPlay(k);
            if (!ok && this.live[k] === L2) { delete this.live[k]; this.ui(); if (!Object.keys(this.live).length) { S.ambOff = 1; save2(); closeSheet(); toast('Background sounds can’t play on this device, so they’re turned off here'); } }
          }
        } else if (cur.el && cur.el.paused) {
          delete this.live[k]; this.ui(); toast('That sound was stopped by your device — tap it again');
        }
      }, 1800);
    },
    stop(k, quiet) {
      const L = this.live[k]; if (!L) return; delete this.live[k];
      if (L.el) { try { L.el.pause(); L.el.removeAttribute('src'); L.el.load(); URL.revokeObjectURL(L.url); } catch (e) { } }
      if (L.wa) {
        try { L.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25); } catch (e) { }
        setTimeout(() => { L.nodes.forEach(n => { try { n.stop(); } catch (e) { } }); try { L.g.disconnect(); } catch (e) { } }, quiet ? 0 : 1400);
      }
    },
    stopAll() { Object.keys(this.live).forEach(k => this.stop(k)); this.ui(); },
    toggle(k) { if (this.live[k]) this.stop(k); else this.start(k); buzz(); this.ui(); },
    setLevel(k, v) {
      S.ambLv = S.ambLv || {}; S.ambLv[k] = v; save2(); const L = this.live[k]; if (!L) return;
      if (L.wa) { try { L.g.gain.setTargetAtTime(this.gainOf(k, v), this.ctx.currentTime, 0.1); } catch (e) { } }
      else if (L.el) { clearTimeout(L.vt); L.vt = setTimeout(() => this.elPlay(k), 260); }
    },
    count() { return Object.keys(this.live).length; },
    sheet() {
      if (!this.supported()) return toast('Background sounds aren’t available on this device');
      openSheet(`<div class="sg form ttx-amb ttx-form"><b class="ft">Background sounds</b><p class="fsub">Mix gentle sounds under your music — or play them on their own for sleep and focus. Made on your device, no data used.</p>
        <div class="ttx-ambl">${AMB.map(([k, l, e]) => `<div class="ttx-ambr" data-k="${k}"><button class="ttx-ambb" data-a="ttxambt" data-k="${k}" aria-pressed="false"><span class="ttx-e">${e}</span><span>${l}</span></button><input type="range" class="ttx-ambv" data-k="${k}" min="0" max="100" value="${Math.round(this.level(k) * 100)}" aria-label="${l} volume"></div>`).join('')}</div>
        <div class="fbtns"><button class="fb" data-a="ttxambstop">Stop all</button><button class="fb pri" data-a="sclose">Done</button></div></div>`);
      this.ui();
    },
    ui() { document.querySelectorAll('.ttx-ambr').forEach(r => { const onv = !!this.live[r.dataset.k]; r.classList.toggle('on', onv); const b = r.querySelector('.ttx-ambb'); if (b) b.setAttribute('aria-pressed', onv); }); },
  };
  /* =====================================================================
     Music alarm & Bedside mode
     ===================================================================== */
  const ALARM_SRC = [['liked', 'My favorites'], ['mood:Feel good', 'Feel good'], ['mood:Devotional', 'Devotional'], ['mood:Chill', 'Gentle & chill'], ['mood:Workout', 'Energetic'], ['last', 'What I played last']];
  const alarmMixes = () => { try { return Stats.artists(8).filter(a => a && a.seed && (a.seed.source === 'saavn' || ytIdOf(a.seed))).slice(0, 6); } catch (e) { return []; } };
  const alarmLabel = src => {
    const s0 = ALARM_SRC.find(x => x[0] === src); if (s0) return s0[1];
    if (/^pl:/.test(src)) { const p = (S.playlists || []).find(x => x.id === src.slice(3)); return p ? p.name : 'A playlist'; }
    if (/^mix:/.test(src)) return src.slice(4) + ' Mix';
    return 'My favorites';
  };
  const okTrack = t => !!(t && t.id && t.title && !t.live && t.source !== 'podcast');
  // songs from the chosen source (playlists can hold songs from this device too)
  async function alarmTracks(src, net = true) {
    if (src === 'liked') return shuffleArr((S.liked || []).filter(okTrack));
    if (/^pl:/.test(src)) { const p = (S.playlists || []).find(x => x.id === src.slice(3)); return p ? shuffleArr(p.tracks.filter(okTrack)) : []; }
    if (/^mix:/.test(src) && net) { const a = alarmMixes().find(x => x.name === src.slice(4)); if (a) { try { return (await Promise.race([mixTracks(a.seed), sleep(15000).then(() => [])])) || []; } catch (e) { } } return []; }
    if (src === 'last') return (S.history || []).filter(okTrack).slice(0, 30);
    return [];
  }
  /* A few alarm songs are saved on the device, so the alarm still plays with no internet. */
  const APack = {
    busy: false,
    list() { return [...(S.cached || []).filter(x => x.alarm), ...(S.downloads || []).filter(x => x.alarmDl)]; },
    offlineAll() {
      const seen = new Set(), out = [];
      [...this.list(), ...(S.downloads || []), ...(S.cached || [])].forEach(t => { if (okTrack(t) && !seen.has(t.id) && (isDl(t.id) || Offline.has(t.id))) { seen.add(t.id); out.push(t); } });
      return out;
    },
    async fill(src) {
      if (this.busy || !navigator.onLine) return; this.busy = true;
      try {
        let cands = await alarmTracks(src);
        if (!cands.length || /^mood:/.test(src)) { try { cands = cands.concat(Stats.top(20).map(p => p.t)); } catch (e) { } cands = cands.concat(S.liked || []); }
        cands = cands.filter(t => okTrack(t) && t.source !== 'local');
        // songs already saved for an old alarm stop being "alarm songs" (they stay as normal offline songs)
        const want = new Set(cands.map(t => t.id));
        (S.cached || []).forEach(x => { if (x.alarm && !want.has(x.id)) x.alarm = 0; });
        let have = (S.cached || []).filter(x => x.alarm).length + cands.filter(t => isDl(t.id)).slice(0, 3).length;
        for (const t of cands) {
          if (have >= 3) break;
          if (isDl(t.id)) continue;
          const c = (S.cached || []).find(x => x.id === t.id);
          if (c) { if (!c.alarm) { c.alarm = 1; have++; } continue; }
          if (!['saavn', 'audius', 'yt'].includes(t.source)) continue;
          try {
            const s2 = await mediaSource(t); if (!s2 || !s2.url || /googlevideo|\/api\/stream/.test(s2.url)) continue;
            const blob = await Promise.race([fetchMediaAny(s2.url, s2.mime), sleep(60000).then(() => null)]);
            if (!blob || blob.size < 5000) continue;
            await DB.put('c:' + t.id, blob);
            S.cached = (S.cached || []).filter(x => x.id !== t.id); S.cached.unshift({ ...clean(t), at: Date.now(), size: blob.size, alarm: 1 }); have++;
            save2(); try { UI.dlMark(); } catch (e) { }
          } catch (e) { }
        }
        save2();
      } finally { this.busy = false; }
    },
  };
  /* last resort: a gentle chime made on the device, so the alarm is never silent */
  const Chime = {
    el: null, url: '', t: null,
    // a soft four-note bell, made on the device and played like music (works everywhere, also with no internet)
    start() {
      this.stop();
      try {
        const sr = 32000, n = Math.floor(sr * 3.2), d = new Float32Array(n), notes = [659.25, 783.99, 987.77, 1318.5];
        notes.forEach((f, k) => { const at = Math.floor(k * 0.28 * sr); for (let i = 0; at + i < n; i++) { const t = i / sr; d[at + i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 2.6) * Math.min(1, t * 80) * 0.24; } });
        this.url = URL.createObjectURL(Amb.wav([d, d], sr, 1)); const el = this.el = new Audio(this.url); el.loop = true; el.setAttribute('playsinline', '');
        el.play().catch(() => { });
      } catch (e) { }
      this.t = 1;
    },
    stop() { if (this.el) { try { this.el.pause(); this.el.removeAttribute('src'); URL.revokeObjectURL(this.url); } catch (e) { } } this.el = null; this.t = null; },
  };
  const Alarm = {
    ringing: false, fadeT: null,
    nextAt(h, m) { const d = new Date(); d.setHours(h, m, 0, 0); if (d.getTime() <= Date.now() + 5000) d.setDate(d.getDate() + 1); return d.getTime(); },
    note() {
      if (IS_CAP) return 'Rings with a notification at the time — tap it to start your music. Works with the screen off.';
      if (IS_DESKTOP) return 'Rings from the tray — your computer needs to be awake (not asleep).';
      if (IS_IOS) return 'iPhone and iPad don’t let web apps start music by themselves: before bed, open Bedside mode and leave Tune Tune on screen, plugged in.';
      return 'Keep Tune Tune open — Bedside mode keeps the screen awake. (The Android and desktop apps ring even when closed.)';
    },
    sheet() {
      const a = S.alarm || { h: 7, m: 0, daily: true, src: 'liked', fade: 60, on: false };
      this.draft = { ...a };
      const chip = (g, v, l, cur) => `<button class="chip ${String(cur) === String(v) ? 'on' : ''}" data-a="ttxalpick" data-g="${g}" data-v="${esc(String(v))}">${esc(l)}</button>`;
      openSheet(`<div class="sg form ttx-al ttx-form"><b class="ft">Music Alarm ⏰</b><p class="fsub">${esc(this.note())}</p>
        <input type="time" class="tin ttx-time" id="ttx-alt" value="${String(a.h).padStart(2, '0')}:${String(a.m).padStart(2, '0')}" aria-label="Alarm time">
        <p class="fsub">Wake up to</p><div class="chips" data-g="src">${ALARM_SRC.map(([v, l]) => chip('src', v, l, a.src)).join('')}</div>
        ${(S.playlists || []).length ? `<p class="fsub">…or one of your playlists</p><div class="chips ttx-hchips" data-g="src">${S.playlists.slice(0, 40).map(p => chip('src', 'pl:' + p.id, p.name, a.src)).join('')}</div>` : ''}
        ${alarmMixes().length ? `<p class="fsub">…or a mix made for you</p><div class="chips ttx-hchips" data-g="src">${alarmMixes().map(m => chip('src', 'mix:' + m.name, m.name + ' Mix', a.src)).join('')}</div>` : ''}
        <p class="ttx-small ttx-left" id="ttx-alpack">${esc(this.packNote())}</p>
        <p class="fsub">Fade in</p><div class="chips" data-g="fade">${[[0, 'Off'], [30, '30 sec'], [60, '1 min'], [120, '2 min']].map(([v, l]) => chip('fade', v, l, a.fade)).join('')}</div>
        <p class="fsub">Repeat</p><div class="chips" data-g="daily">${chip('daily', 1, 'Every day', a.daily ? 1 : 0)}${chip('daily', 0, 'Just once', a.daily ? 1 : 0)}</div>
        <button class="fb ttx-bedbtn" data-a="ttxbed">${I.moon}Bedside mode</button>
        <div class="fbtns">${a.on ? '<button class="fb" data-a="ttxaloff">Turn off</button>' : '<button class="fb" data-a="sclose">Cancel</button>'}<button class="fb pri" data-a="ttxalsave">${a.on ? 'Update' : 'Set alarm'}</button></div></div>`);
    },
    packNote() { const n = APack.offlineAll().length; return n ? `✓ ${plural(Math.min(n, 99), 'song')} saved on this device — the alarm plays even without internet.` : 'A few alarm songs are saved on this device when you set it, so it plays even without internet.'; },
    pick(g, v) {
      if (!this.draft) return;
      this.draft[g] = g === 'fade' ? +v : g === 'daily' ? v === '1' : v;
      document.querySelectorAll(`.ttx-al .chips[data-g="${g}"] .chip`).forEach(c => c.classList.toggle('on', c.dataset.v === String(v)));
    },
    async saveIt() {
      const v = String((byId('ttx-alt') || {}).value || '07:00').split(':'), h = +v[0] || 0, m = +v[1] || 0;
      const a = S.alarm = { ...(this.draft || {}), h, m, on: true, snooze: 0 }; a.next = this.nextAt(h, m); a.label = alarmLabel(a.src || 'liked'); save2(); closeSheet();
      await this.schedule(true);
      APack.fill(a.src || 'liked');   // save a few songs for offline, quietly in the background
      const mins = Math.round((a.next - Date.now()) / 60000), hh = Math.floor(mins / 60), mm = mins % 60;
      toast(`Alarm set for ${clockTime(a.next)} — in ${hh ? hh + ' h ' : ''}${mm} min ⏰`);
    },
    off() { if (S.alarm) S.alarm.on = false; save2(); closeSheet(); this.schedule(); toast('Alarm off'); },
    async schedule(ask2) {
      const a = S.alarm, when = a && a.on ? (a.snooze || a.next) : 0;
      const D = window.ttDesktop; if (D && D.setAlarm) D.setAlarm(when || 0);
      const LN = Native.plug && Native.plug('LocalNotifications'); if (!LN) return;
      try {
        await LN.cancel({ notifications: [{ id: 7401 }] }).catch(() => { });
        if (!when) return;
        let p = await LN.checkPermissions(); if (p.display !== 'granted' && ask2) p = await LN.requestPermissions();
        if (p.display !== 'granted') return toast('Allow notifications so the alarm can ring');
        const nm = myName();
        await LN.schedule({ notifications: [{ id: 7401, title: `⏰ Good morning${nm ? ', ' + nm : ''}!`, body: 'Tap to wake up with your music', schedule: { at: new Date(when), allowWhileIdle: true },
          smallIcon: 'ic_stat_tunetune', iconColor: '#FF375F', extra: { url: 'tunetune://open/alarm' } }] });
      } catch (e) { warn(e); }
    },
    check() {
      const a = S.alarm; if (!a || !a.on || this.ringing) return;
      const due = a.snooze || a.next; if (!due || Date.now() < due) return;
      const late = Date.now() - due;
      if (a.daily) a.next = this.nextAt(a.h, a.m); else a.on = false;
      a.snooze = 0; save2();
      if (late < 30 * 60e3) this.ring(); else this.schedule();
    },
    opened() {   // the alarm notification was tapped (Android)
      const a = S.alarm; if (this.ringing) return;
      if (a && a.on && (a.snooze || a.next) && Date.now() >= (a.snooze || a.next) - 60e3) return this.check();
      if (a && a.rangAt && Date.now() - a.rangAt < 30 * 60e3) return;   // already handled
      this.ring();
    },
    async ring() {
      if (this.ringing) return; this.ringing = true;
      const a = S.alarm || {}; a.rangAt = Date.now(); save2(); this.schedule();
      const nm = myName(), now = new Date();
      overlay('ttx-ring', 'ttx-ringv', `<div class="ttx-rclock">${now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</div><div class="ttx-rhi">Good ${now.getHours() < 12 ? 'morning' : now.getHours() < 17 ? 'afternoon' : 'evening'}${nm ? ', ' + esc(nm) : ''} ☀️</div><div class="ttx-rsong" id="ttx-rsong"></div>
        <div class="ttx-rbtns"><button class="fb ttx-big" data-a="ttxsnooze">Snooze 9 min</button><button class="fb pri ttx-big" data-a="ttxalstop">Stop</button></div>`);
      try { if (navigator.vibrate) navigator.vibrate([400, 200, 400]); } catch (e) { }
      const fade = +a.fade || 0;
      if (fade && !IS_IOS) { Player.duckMul = 0.06; try { Player.applyVol(); } catch (e) { } }
      const src = a.src || 'liked', tok = this.tok = (this.tok || 0) + 1;
      const offline = () => { const L = shuffleArr(APack.offlineAll()); if (L.length) { Player.playList(L, 0, 'Music Alarm'); return true; } Chime.start(); return false; };
      try {
        if (!navigator.onLine) offline();
        else if (src === 'last' && Player.cur) { if (!curPlaying()) Player.toggle(); }
        else if (/^mood:/.test(src)) await Stations.moodStart(src.slice(5));
        else { const L = await alarmTracks(src); if (tok !== this.tok || !this.ringing) return; if (L.length) Player.playList(L, 0, 'Music Alarm'); else await Stations.moodStart('Feel good'); }
      } catch (e) { warn(e); }
      // worst case: no internet or no source answers — switch to the saved songs, then to the chime
      setTimeout(() => { if (tok === this.tok && this.ringing && !curPlaying()) { if (!offline()) { const el = byId('ttx-rsong'); if (el) el.textContent = 'No internet — playing the alarm chime'; } } }, 15000);
      setTimeout(() => { if (tok === this.tok && this.ringing && Player.cur && !curPlaying() && APack.offlineAll().length && !Chime.t) Chime.start(); }, 30000);
      const show = () => { const el = byId('ttx-rsong'); if (el && Player.cur && curPlaying()) el.textContent = `${Player.cur.title} · ${Player.cur.artist || ''}`; };
      setTimeout(show, 3000); setTimeout(show, 17000);
      if (fade && !IS_IOS) {
        const t0 = Date.now(); clearInterval(this.fadeT);
        this.fadeT = setInterval(() => { const p = Math.min(1, (Date.now() - t0) / (fade * 1000)); Player.duckMul = 0.06 + 0.94 * p; try { Player.applyVol(); } catch (e) { } if (p >= 1) clearInterval(this.fadeT); }, 500);
      }
    },
    endRing() { this.tok = (this.tok || 0) + 1; Chime.stop(); clearInterval(this.fadeT); Player.duckMul = 1; try { Player.applyVol(); } catch (e) { } this.ringing = false; closeOv('ttx-ring'); },
    stop() { this.endRing(); toast('Have a great day ☀️'); if (S.alarm && S.alarm.on) setTimeout(() => APack.fill(S.alarm.src || 'liked'), 60e3); },
    snooze() { try { Player.userPause(); } catch (e) { } this.endRing(); const a = S.alarm || (S.alarm = { on: false }); a.on = true; a.snooze = Date.now() + 9 * 60e3; if (!a.next) a.next = this.nextAt(a.h || 7, a.m || 0); save2(); this.schedule(); toast('Snoozed — ringing again in 9 minutes 😴'); },
    bedside() {
      closeSheet();
      const tick = () => {
        const o = byId('ttx-bed'); if (!o) return clearInterval(this.bedT);
        const now = new Date(), a = S.alarm, when = a && a.on ? (a.snooze || a.next) : 0;
        o.querySelector('.ttx-bclock').textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
        o.querySelector('.ttx-bnext').textContent = when ? `⏰ Alarm at ${clockTime(when)}` : 'No alarm set';
      };
      overlay('ttx-bed', 'ttx-bedv', `<div class="ttx-bclock"></div><div class="ttx-bnext"></div>
        <div class="ttx-bbtns">${Amb.supported() ? `<button class="pill" data-a="ttxambsheet">${I.leaf}Sounds</button>` : ''}<button class="pill" data-a="ttxalarm">${I.alarm}Alarm</button><button class="pill" data-a="ttxbedclose">${I.x}Close</button></div>
        <p class="ttx-small">Keep your phone plugged in. The screen stays on and dims.</p>`);
      tick(); clearInterval(this.bedT); this.bedT = setInterval(tick, 5000);
      try { if (navigator.wakeLock) navigator.wakeLock.request('screen').then(l => { this.lock = l; }).catch(() => { }); } catch (e) { }
    },
    bedClose() { clearInterval(this.bedT); try { if (this.lock) this.lock.release(); } catch (e) { } this.lock = null; closeOv('ttx-bed'); },
  };

  /* =====================================================================
     Floating lyrics (desktop) and Discord status (desktop)
     ===================================================================== */
  const Float = {
    last: '', lyr: null, lyrId: '', pip: null,
    app() { return !!(window.ttDesktop && window.ttDesktop.lyricsWin); },
    // the website on a computer: Chrome / Edge can float a small window over other apps (Picture-in-Picture)
    web() { return !this.app() && 'documentPictureInPicture' in window && !!window.isSecureContext && !(IS_IOS || IS_ANDROID || IS_CAP); },
    ok() { return this.app() || this.web(); },
    isOn() { return this.app() ? on('floatLyr', false) : !!this.pip; },
    async set(v) {
      if (!this.ok()) return toast('Floating lyrics work in the desktop app, or in Chrome / Edge on a computer');
      if (this.app()) { st().floatLyr = !!v; save2(); try { await window.ttDesktop.lyricsWin(!!v); } catch (e) { } }
      else if (v) { if (!(await this.openPip())) return; }
      else this.closePip();
      this.last = ''; if (v) this.tick(Player.cur, +Player.pos() || 0);
      toast(v ? 'Floating lyrics on — drag the window anywhere' : 'Floating lyrics off');
      try { if (npOpen) renderLyrics(); } catch (e) { }
    },
    async openPip() {
      if (this.pip) { try { this.pip.focus(); } catch (e) { } return true; }
      let w; try { w = await window.documentPictureInPicture.requestWindow({ width: 560, height: 160 }); } catch (e) { toast('Your browser didn’t allow the floating window — try the button again'); return false; }
      this.pip = w; const d = w.document;
      d.title = 'Tune Tune lyrics';
      const css = d.createElement('style');
      css.textContent = `html,body{margin:0;height:100%;background:#141418;color:#fff;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Noto Sans",sans-serif;overflow:hidden}
        .box{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:10px 52px;box-sizing:border-box}
        .now{font-size:clamp(18px,20vh,44px);font-weight:700;line-height:1.25}.now.in{animation:up .32s ease}.next{margin-top:6px;font-size:clamp(12px,11vh,22px);opacity:.55}
        .meta{position:absolute;left:0;right:0;bottom:6px;font-size:11px;opacity:.5;text-align:center}
        .side{position:absolute;left:8px;top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:4px;opacity:.25;transition:opacity .2s}
        body:hover .side{opacity:.9}
        button{width:30px;height:30px;border:0;border-radius:50%;background:rgba(255,255,255,.16);color:#fff;font-size:14px;cursor:pointer}button:hover{background:rgba(255,255,255,.3)}
        @keyframes up{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:none}}`;
      d.head.appendChild(css);
      d.body.innerHTML = '<div class="box"><div class="now" id="now">♪</div><div class="next" id="next"></div><div class="meta" id="meta"></div></div><div class="side"><button id="p" title="Previous">⏮</button><button id="t" title="Play / Pause">⏯</button><button id="n" title="Next">⏭</button></div>';
      d.getElementById('p').onclick = () => { try { Player.prev(); } catch (e) { } };
      d.getElementById('t').onclick = () => { try { Player.toggle(); } catch (e) { } };
      d.getElementById('n').onclick = () => { try { Player.next(); } catch (e) { } };
      w.addEventListener('pagehide', () => { this.pip = null; this.last = ''; try { if (npOpen) renderLyrics(); } catch (e) { } });
      return true;
    },
    closePip() { if (this.pip) { try { this.pip.close(); } catch (e) { } } this.pip = null; },
    show(d) {
      if (this.app()) { try { window.ttDesktop.lyric(d); } catch (e) { } return; }
      const w = this.pip; if (!w) return; const doc = w.document, now = doc.getElementById('now'); if (!now) return;
      if (now.textContent !== d.line) { now.classList.remove('in'); void now.offsetWidth; now.textContent = d.line; now.classList.add('in'); }
      doc.getElementById('next').textContent = d.next || '';
      doc.getElementById('meta').textContent = d.title ? d.title + (d.artist ? ' · ' + d.artist : '') : '';
    },
    async load(t) {
      if (this.lyrId === t.id) return; this.lyrId = t.id; this.lyr = null;
      try { const r = await Lyrics.get(t); if (this.lyrId === t.id) this.lyr = r; } catch (e) { }
    },
    tick(t, cur) {
      if (!t || !this.ok() || !this.isOn()) return;
      if (this.lyrId !== t.id) this.load(t);
      const r = this.lyr; let line = '', next = '';
      if (t.live) line = '📻 ' + t.title;
      else if (r && r.synced && r.synced.length) { const L = r.synced; let k = -1; for (let j = 0; j < L.length; j++) { if (L[j].t <= cur + 0.25) k = j; else break; } line = k >= 0 ? (L[k].text || '♪') : '♪'; next = L[k + 1] ? L[k + 1].text || '' : ''; }
      else if (r && r.instrumental) line = '♪ Instrumental';
      else line = '♪ ' + t.title;
      const d = { line, next, title: t.title, artist: t.artist || '' }, key = JSON.stringify(d);
      if (key === this.last) return; this.last = key;
      this.show(d);
    },
  };
  const Pres = {
    ok: false, last: '', at: 0, sent: false,
    init() {
      const D = window.ttDesktop; if (!D || !D.presenceOk) return;
      D.presenceOk().then(v => { this.ok = !!v; }).catch(() => { });
      setInterval(() => this.push(), 15000);
    },
    push(force) {
      if (!this.ok) return; const D = window.ttDesktop;
      if (!on('discord', false)) { if (this.sent) { try { D.presence(null); } catch (e) { } this.sent = false; this.last = ''; } return; }
      const t = Player.cur; if (!t) return;
      const playing = curPlaying(), k = t.id + '|' + playing;
      if (!force && k === this.last && Date.now() - this.at < 120000) return;
      this.last = k; this.at = Date.now();
      const art = t.artLarge || t.art || '';
      try { D.presence({ title: t.title, artist: t.artist || '', art: /^https:\/\//.test(art) ? art : '', playing, pos: +Player.pos() || 0, duration: +(Player.loaded && isFinite(Player.el.duration) ? Player.el.duration : t.duration) || 0 }); this.sent = true; } catch (e) { }
    },
  };

  /* =====================================================================
     Shake to shuffle · flip face-down to pause (switches in Settings, off by default)
     ===================================================================== */
  const Motion = {
    attached: false, hits: [], lastShake: 0, downSince: 0, flipPaused: 0,
    want() { return on('shakeShuffle', false) || on('flipPause', false); },
    supported() { return typeof window.DeviceMotionEvent !== 'undefined' || typeof window.DeviceOrientationEvent !== 'undefined'; },
    async enable(gesture) {
      if (!this.supported()) { toast('This device has no motion sensor'); return false; }
      const need = [window.DeviceMotionEvent, window.DeviceOrientationEvent].filter(E => E && typeof E.requestPermission === 'function');
      for (const E of need) {
        try { const r = await E.requestPermission(); if (r !== 'granted') { if (gesture) toast('Motion access wasn’t allowed — allow it to use gestures'); return false; } }
        catch (e) { if (!gesture) { this.armTap(); return false; } }
      }
      this.attach(); return true;
    },
    armTap() { if (this.armed) return; this.armed = true; document.addEventListener('touchend', () => { this.armed = false; if (this.want()) this.enable(true); }, { once: true, capture: true }); },
    attach() {
      if (this.attached) return; this.attached = true;
      this.hm = e => this.motion(e); this.ho = e => this.orient(e);
      addEventListener('devicemotion', this.hm); addEventListener('deviceorientation', this.ho);
    },
    detach() { if (!this.attached) return; this.attached = false; removeEventListener('devicemotion', this.hm); removeEventListener('deviceorientation', this.ho); },
    update(gesture) { if (this.want()) this.enable(gesture); else this.detach(); },
    motion(e) {
      if (!on('shakeShuffle', false) || document.hidden || Game.on) return;
      const now = Date.now(), a = e.acceleration, g = e.accelerationIncludingGravity;
      let m = 0; if (a && a.x != null) m = Math.hypot(a.x, a.y, a.z); else if (g && g.x != null) m = Math.abs(Math.hypot(g.x, g.y, g.z) - 9.81);
      if (m < 14) return;
      this.hits = this.hits.filter(x => now - x < 900); this.hits.push(now);
      if (this.hits.length >= 3 && now - this.lastShake > 2500) {
        this.lastShake = now; this.hits = [];
        if (!Player.cur || Player.queue.length < 2) return;
        try { Player.setShuffle(true, true); Player.next(); } catch (e) { }
        try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { } buzz(); toast('Shake! Shuffled 🔀');
      }
    },
    orient(e) {
      if (!on('flipPause', false) || document.hidden || e.beta == null) return;
      const down = Math.abs(e.beta) > 150 && Math.abs(e.gamma || 0) < 30, now = Date.now();
      if (down) {
        if (!this.downSince) this.downSince = now;
        if (now - this.downSince > 800 && curPlaying() && !this.flipPaused) { this.flipPaused = now; try { Player.userPause(); } catch (x) { } try { if (navigator.vibrate) navigator.vibrate(40); } catch (x) { } }
      } else {
        this.downSince = 0;
        if (this.flipPaused && Math.abs(e.beta) < 60) {
          const ago = now - this.flipPaused; this.flipPaused = 0;
          if (ago < 30 * 60e3 && Player.cur && !curPlaying()) { try { Player.toggle(); } catch (x) { } toast('Welcome back — playing ▶️'); }
        }
      }
    },
  };

  /* =====================================================================
     Wiring into the app
     ===================================================================== */
  X.hub = () => {
    actionSheet({ head: textHead('Fun & Tools', 'Extras that make Tune Tune yours'), acts: [
      { label: 'Guess the Song', icon: 'game', fn: () => Game.start() },
      { label: 'Party Queue — friends add songs by QR', icon: 'qr', fn: () => PQ.hostSheet() },
      Amb.supported() && { label: Amb.count() ? `Background sounds · ${Amb.count()} on` : 'Background sounds', icon: 'leaf', fn: () => Amb.sheet() },
      { label: S.alarm && S.alarm.on ? `Music alarm · ${clockTime(S.alarm.snooze || S.alarm.next)} · ${alarmLabel(S.alarm.src || 'liked')}` : 'Music alarm', icon: 'alarm', fn: () => Alarm.sheet() },
      { label: 'Bedside mode', icon: 'moon', fn: () => Alarm.bedside() },
      { label: Array.isArray(S.words) && S.words.length ? `My words · ${S.words.length}` : 'My words', icon: 'book', fn: () => Learn.myWords() },
      S.wxLoc && S.wxNow ? { label: `Weather mix · ${Wx.mood(S.wxNow).title}`, icon: 'cloud', fn: () => Wx.play() } : { label: 'Music for your weather', icon: 'cloud', fn: () => Wx.setup() },
      Float.ok() && { label: Float.isOn() ? 'Floating lyrics: On — turn off' : 'Floating lyrics', icon: 'pip', fn: () => Float.set(!Float.isOn()) },
    ] });
  };

  X.menuItems = (t, meta = {}) => {
    const out = []; if (!t) return out;
    const song = !t.live && t.source !== 'podcast';
    if (PQ.guest && song && t.source !== 'local') out.push({ label: `Add to ${PQ.guest.h}’s Party`, icon: 'disco', fn: () => PQ.add(t) });
    if (meta.np && song && t.source !== 'local') {
      if (on('chorusBtn', true)) out.push({ label: 'Jump to the Chorus', icon: 'chorus', fn: () => Chorus.jump() });
      if (!/^english$/i.test(String(t.lang || '').trim())) out.push({ label: 'Learn the Words', icon: 'book', fn: () => Learn.open() });
    }
    if (song && t.source !== 'local') out.push({ label: 'Dedicate this Song', icon: 'mail', fn: () => Ded.sheet(t) });
    if (meta.np && Amb.supported()) out.push({ label: Amb.count() ? `Background Sounds · ${Amb.count()} on` : 'Background Sounds', icon: 'leaf', fn: () => Amb.sheet() });
    if (meta.np && song && Float.ok()) out.push({ label: Float.isOn() ? 'Floating Lyrics: On — turn off' : 'Floating Lyrics', icon: 'pip', fn: () => Float.set(!Float.isOn()) });
    return out;
  };

  X.lyrButtons = r => {
    const t = Player.cur; if (!t || !r || r.id !== t.id) return '';
    let h = '';
    if (on('chorusBtn', true) && r.synced && Chorus.find(r.synced)) h += `<button class="lyb" data-a="ttxchorus" aria-label="Jump to the chorus">${I.chorus}<span>Chorus</span></button>`;
    const code = Learn.codeOf(r, t); if (on('learnBtn', true) && code && code !== 'en') h += `<button class="lyb" data-a="ttxlearn" aria-label="Learn the words">${I.book}<span>Learn</span></button>`;
    if (Float.ok() && r.synced && r.synced.length) h += `<button class="lyb ${Float.isOn() ? 'on' : ''}" data-a="ttxfloat" aria-label="Floating lyrics">${I.pip}<span>Float</span></button>`;
    return h;
  };

  X.homeHTML = () => {
    let h = '';
    try {
      if (on('onThisDay', true)) { const p = Day.pick(); if (p) { const list = p.list.map(unpackT).filter(x => x.id && x.title); if (list.length) h += sec(p.title, cardsHTML(list, reg(list, { from: p.title })), { sub: p.sub }); } }
      if (on('wxHome', true)) h += Wx.card();
    } catch (e) { warn(e); }
    return h;
  };

  X.libraryRow = row => row('ttxhub', 'sparkle', 'Fun & Tools');

  X.settingsCat = () => {
    const touch = IS_CAP || IS_IOS || IS_ANDROID || ('ontouchstart' in window && Motion.supported());
    const a = S.alarm;
    return ['extras', 'Extras & Fun', 'sparkle', '#ff9f0a', '', () => sGrp('Fun & tools',
      sLi({ icon: 'game', color: '#ff9f0a', label: 'Guess the Song', hint: 'A quick quiz made from your own music', a: 'ttxgame', chev: true }) +
      sLi({ icon: 'qr', color: '#bf5af2', label: 'Party Queue', hint: 'Friends add songs from their phones by QR — no server', a: 'ttxpq', chev: true }) +
      (Amb.supported() ? sLi({ icon: 'leaf', color: '#30d158', label: 'Background sounds', hint: 'Rain, waves, fire and more under your music', value: Amb.count() ? `${Amb.count()} on` : undefined, a: 'ttxambsheet', chev: true }) : '') +
      (S.ambOff ? sLi({ icon: 'leaf', color: '#8e8e93', label: 'Background sounds are off on this device', hint: 'They couldn’t play here last time — tap to try again', a: 'ttxambretry', chev: true }) : '') +
      sLi({ icon: 'alarm', color: '#ff453a', label: 'Music alarm', value: a && a.on ? clockTime(a.snooze || a.next) : 'Off', a: 'ttxalarm', chev: true }) +
      sLi({ icon: 'moon', color: '#5e5ce6', label: 'Bedside mode', hint: 'A calm clock that keeps the screen on overnight', a: 'ttxbed', chev: true }) +
      sLi({ icon: 'book', color: '#0a84ff', label: 'My words', value: Array.isArray(S.words) && S.words.length ? String(S.words.length) : 'None', a: 'ttxwords', chev: true }))
      + sGrp('Listening',
        sLi({ icon: 'dj', color: '#5e5ce6', label: 'DJ voice between songs', hint: 'A friendly voice says what’s playing next (uses your device’s voices)', ctl: sSw('djVoice', on('djVoice', false)) }) +
        sSeg('djEvery', [['few', 'Now and then'], ['every', 'Every song']], st().djEvery || 'few') +
        sLi({ icon: 'chorus', color: '#ff375f', label: 'Chorus button', hint: 'Jump straight to the best part (songs with timed lyrics)', ctl: sSw('chorusBtn', on('chorusBtn', true)) }) +
        sLi({ icon: 'book', color: '#0a84ff', label: 'Learn button in lyrics', hint: 'Tap any word for its meaning — songs in other languages', ctl: sSw('learnBtn', on('learnBtn', true)) }), 'DJ voice speaks over the start of a song and lowers the music for a moment (iPhone keeps the music at full volume).')
      + sGrp('Home', sLi({ icon: 'cloud', color: '#64d2ff', label: 'Music for your weather', hint: S.wxLoc ? `Using ${S.wxLoc.name || 'your area'} — tap to change` : 'A mix that matches the sky outside', ctl: sSw('wxHome', on('wxHome', true)) }) +
        (S.wxLoc ? sLi({ icon: 'globe', color: '#64d2ff', label: 'Weather place', value: S.wxLoc.name || 'My location', a: 'ttxwx', chev: true }) : '') +
        sLi({ icon: 'cal', color: '#ff9f0a', label: 'On this day', hint: 'What you were playing a year, a month or a week ago', ctl: sSw('onThisDay', on('onThisDay', true)) }))
      + (touch ? sGrp('Gestures', sLi({ icon: 'shake', color: '#ff9f0a', label: 'Shake to shuffle', hint: 'Shake your phone firmly to shuffle and skip', ctl: sSw('shakeShuffle', on('shakeShuffle', false)) }) +
        sLi({ icon: 'phone', color: '#8e8e93', label: 'Flip to pause', hint: 'Put your phone face down to pause; pick it up to continue', ctl: sSw('flipPause', on('flipPause', false)) }), 'Gestures work while Tune Tune is on screen.') : '')
      + (Float.ok() || Pres.ok ? sGrp('Desktop', (Float.app() ? sLi({ icon: 'pip', color: '#bf5af2', label: 'Floating lyrics', hint: 'A small always-on-top window with the line being sung', ctl: sSw('floatLyr', on('floatLyr', false)) })
          : Float.web() ? sLi({ icon: 'pip', color: '#bf5af2', label: Float.isOn() ? 'Close floating lyrics' : 'Open floating lyrics', hint: 'A small window that stays on top of your other apps, with the line being sung', a: 'ttxfloat', chev: true }) : '') +
        (Pres.ok ? sLi({ icon: 'user', color: '#5865f2', label: 'Show in Discord status', hint: '“Listening to …” on your Discord profile (Discord must be open)', ctl: sSw('discord', on('discord', false)) }) : '')) : '')];
  };

  X.onSetting = (k, el) => {
    const v = !!(el && el.checked);
    if (k === 'djVoice' && v) { if (!DJ.ok()) toast('This device can’t speak — DJ voice won’t be heard'); else DJ.say(`DJ voice on. Enjoy the music${myName() ? ', ' + myName() : ''}!`); }
    if (k === 'shakeShuffle' || k === 'flipPause') { if (v) Motion.enable(true).then(ok => { if (ok) toast(k === 'shakeShuffle' ? 'Shake your phone to shuffle 🔀' : 'Put your phone face down to pause'); }); else Motion.update(); }
    if (k === 'floatLyr') Float.set(v);
    if (k === 'discord') { Pres.last = ''; Pres.push(true); toast(v ? 'Discord status on' : 'Discord status off'); }
  };

  // links: ?ded= dedication · ?pq= join a party · ?pqa= songs for the party · ?gts= Guess the Song challenge
  X.shared = () => {
    let u; try { u = new URL(location.href); } catch (e) { return false; }
    const g = k => u.searchParams.get(k);
    const ded = g('ded'), pq = g('pq'), pqa = g('pqa'), gts = g('gts');
    if (!ded && !pq && !pqa && !gts) return false;
    urlStrip(['ded', 'pq', 'pqa', 'gts']);
    if (ded) return Ded.open(ded);
    if (pqa) return PQ.receive(pqa, false);
    if (pq) return PQ.join(pq);
    if (gts) return Game.openChallenge(gts);
    return false;
  };
  X.shortcut = k => { if (k === 'alarm') { Alarm.opened(); return true; } if (k === 'bedside') { Alarm.bedside(); return true; } return false; };

  let lastId = '', loggedId = '';
  X.tick = (t, cur) => {
    if (!t) return;
    try {
      if (t.id !== lastId) { lastId = t.id; DJ.track(t); Float.last = ''; }
      if (Player.counted && loggedId !== t.id) { loggedId = t.id; Day.log(t); }
      Float.tick(t, cur); Pres.push(); Learn.tick(cur);
    } catch (e) { }
  };

  const ACTIONS = {
    ttxhub() { X.hub(); },
    ttxgame() { Game.start(); }, ttxpq() { PQ.hostSheet(); },
    ttxambsheet() { Amb.sheet(); }, ttxambretry() { delete S.ambOff; save2(); softRender(); Amb.sheet(); }, ttxambt(el, d) { Amb.toggle(d.k); }, ttxambstop() { Amb.stopAll(); },
    ttxalarm() { Alarm.sheet(); }, ttxalpick(el, d) { Alarm.pick(d.g, d.v); }, ttxalsave() { Alarm.saveIt(); }, ttxaloff() { Alarm.off(); },
    ttxalstop() { Alarm.stop(); }, ttxsnooze() { Alarm.snooze(); }, ttxbed() { Alarm.bedside(); }, ttxbedclose() { Alarm.bedClose(); },
    ttxwords() { Learn.myWords(); }, ttxwordsclose() { closeOv('ttx-words'); }, ttxwordslist() { Learn.list(); },
    ttxwordsagain() { Learn.myWords(); }, ttxfcflip() { Learn.flip = !Learn.flip; Learn.card(); }, ttxfcnext(el, d) { if (d.g === '0') Learn.cards.push(Learn.cards[Learn.ci]); Learn.ci++; Learn.flip = false; Learn.card(); },
    ttxchorus() { Chorus.jump(); }, ttxlearn() { Learn.open(); }, ttxlearnclose() { closeOv('ttx-learn'); },
    ttxword(el, d) { Learn.word(d.w, d.k); }, ttxline(el, d) { Learn.line(d.k); }, ttxsay(el, d) { Learn.say(d.w); }, ttxsave(el, d) { Learn.saveWord(d.w, d.k); },
    ttxwclose() { const c = byId('ttx-wcard'); if (c) c.hidden = true; },
    ttxfloat() { Float.set(!Float.isOn()); },
    ttxwx() { Wx.setup(); }, ttxwxplay() { Wx.play(); }, ttxwxhide() { st().wxHome = false; save2(); softRender(); toast('Hidden — turn it on in Settings → Extras & Fun'); },
    ttxdedat(el, d) { Ded.pick = +d.v; document.querySelectorAll('#ttx-dat .chip').forEach(c => c.classList.toggle('on', c === el)); },
    ttxdedgo() { Ded.create(); }, ttxdedclose() { closeOv('ttx-dedv'); }, ttxdedplay() { Ded.play(); },
    ttxdedlike() { const r = Ded.recv; if (r && !isLiked(r.t.id)) toggleLike(r.t); else toast('Already in Favorites'); },
    ttxqrclose() { closeOv('ttx-qr'); }, ttxqrcopy() { copyText(X.qrText || '', 'Link copied'); },
    ttxscanclose() { Scan.close(); },
    ttxpqsend() { PQ.send(0); }, ttxpqpage(el, d) { PQ.send(+d.p); }, ttxpqdone() { PQ.basket = []; PQ.keep(); PQ.bar(); closeOv('ttx-qr'); toast('Sent! Add more any time 🎉'); },
    ttxpqleave() { PQ.guest = null; PQ.basket = []; PQ.keep(); PQ.bar(); toast('You left the party'); },
    ttxgans(el, d) { Game.answer(d.k); }, ttxgreplay() { Game.replay(); }, ttxgameq() { Game.quit(); },
    ttxgagain() { const ch = Game.from; Game.quit(); setTimeout(() => Game.start(ch || undefined), 320); }, ttxgshare() { Game.share(); },
    ttxgsongs() { const list = Game.rounds.map(r => r.t); Game.quit(); if (list.length) { Player.playList(list, 0, 'Guess the Song'); setTimeout(openNP, 300); } },
  };

  X.init = () => {
    icons();
    Object.assign(Actions, ACTIONS);
    PQ.load();
    // volume sliders in the background-sounds sheet
    document.addEventListener('input', e => { const t = e.target; if (t && t.classList && t.classList.contains('ttx-ambv')) Amb.setLevel(t.dataset.k, (+t.value || 0) / 100); });
    document.addEventListener('keydown', e => {
      if (e.key !== 'Escape' || sheetOpen) return;   // an open sheet closes first
      for (const [id, fn] of [['ttx-scan', () => Scan.close()], ['ttx-qr', () => closeOv('ttx-qr')], ['ttx-learn', () => closeOv('ttx-learn')], ['ttx-words', () => closeOv('ttx-words')], ['ttx-dedv', () => closeOv('ttx-dedv')], ['ttx-game', () => Game.quit()], ['ttx-bed', () => Alarm.bedClose()]])
        if (byId(id)) { fn(); e.stopPropagation(); return; }
    }, true);
    if ('speechSynthesis' in window) { try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = () => { DJ.voice = null; }; } catch (e) { } }
  };
  X.start = () => {
    if (S.gameKeep !== undefined) { st().pauseHistory = S.gameKeep; delete S.gameKeep; save2(); }   // the app was closed mid-game
    PQ.bar();
    Pres.init();
    if (Motion.want()) Motion.update(false);
    const D = window.ttDesktop;
    if (D && D.onAlarm) D.onAlarm(() => Alarm.ring());
    if (D && D.onLyricsClosed) D.onLyricsClosed(() => { if (on('floatLyr', false)) { st().floatLyr = false; save2(); try { if (npOpen) renderLyrics(); } catch (e) { } } });
    if (Float.app() && on('floatLyr', false)) setTimeout(() => { try { D.lyricsWin(true); } catch (e) { } }, 2500);
    // alarm: keep the schedule fresh, ring when due while the app is open
    const a = S.alarm;
    if (a && a.on && !a.snooze && (!a.next || a.next < Date.now() - 30 * 60e3)) { if (a.daily) { a.next = Alarm.nextAt(a.h, a.m); save2(); } else if (a.next && a.next < Date.now() - 30 * 60e3) { a.on = false; save2(); } }
    Alarm.schedule();
    if (S.alarm && S.alarm.on) setTimeout(() => APack.fill(S.alarm.src || 'liked'), 20000);
    setInterval(() => Alarm.check(), 10000); setTimeout(() => Alarm.check(), 1500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) Alarm.check(); });
  };

  // for tests
  if (window.__TT_TEST__) X._ = { nav, cv: () => cv(), DB, Offline, APack, Chime, Chorus, DJ, Ded, Day, Wx, PQ, Game, Learn, Amb, Alarm, Float, Pres, Motion, Scan, Lyrics, Together, openShared: () => openShared(), closeSheet: () => closeSheet() };
})();

try { init(); }
catch (err) {
  console.error(err);
  const v = document.getElementById('view');
  if (v) v.innerHTML = `<div style="padding:40px 24px;font-family:system-ui;max-width:520px;margin:auto"><h2>Tune Tune couldn’t start</h2><p>${esc(err && err.message || err)}</p><p>Reload the page. If it keeps happening, clear this site’s data in your browser settings.</p></div>`;
}
})();
