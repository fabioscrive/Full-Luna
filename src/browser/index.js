'use strict';
// The browser inside Full-Luna!: bar at the top, page in the middle, keyboard at the bottom. All from the gamepad.
const { app, WebContentsView, ipcMain, session, net } = require('electron');
const fs = require('fs'); const path = require('path');
const ARM = process.arch === 'arm64';

const MAJOR = process.versions.chrome.split('.')[0];
const UA = `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${MAJOR}.0.0.0 Safari/537.36`;
const HOME = 'file://' + path.join(__dirname, 'home.html');
const CHECK = app.miniTest?.check || 'http://connectivitycheck.gstatic.com/generate_204';
const PORTAL = app.miniTest?.portal || 'http://neverssl.com/';
// favorites and zoom
const FILE = () => path.join(app.getPath('userData'), 'favorites.json');
let cfg = { zoom: ARM ? 1.25 : 1, fav: [] };
try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(FILE(), 'utf8')) }; } catch {}
const save = () => { try { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(FILE(), JSON.stringify(cfg)); } catch {} };

let win = null, bar, kb, opts = {}, tabs = [], cur = null, kbOpen = false, target = null, online = null;
const pos = { x: 0, y: 0, on: false };
const isHome = (u) => u.startsWith('file:') && u.split('#')[0] === HOME;
const web = (u) => { try { return ['http:', 'https:'].includes(new URL(u).protocol); } catch { return false; } };
const load = (wc, u) => wc.loadURL(u).catch(() => {});

// ---------- layout ----------
function layout() {
  if (!win || win.isDestroyed()) return;
  const [w, h] = win.getContentSize();
  const bh = Math.round(Math.max(60, h * 0.08)) + (tabs.length > 1 ? 44 : 0), kh = kbOpen ? Math.round(h * 0.44) : 0;
  bar.setBounds({ x: 0, y: 0, width: w, height: bh });
  kb.setBounds({ x: 0, y: h - kh, width: w, height: Math.max(kh, 1) }); kb.setVisible(kbOpen);
  for (const t of tabs) { t.view.setBounds({ x: 0, y: bh, width: w, height: h - bh - kh }); t.view.setVisible(t === cur); }
}
function refresh() {
  if (!win || !cur) return;
  const wc = cur.view.webContents, url = wc.getURL();
  bar.webContents.send('ui', { url: isHome(url) ? '' : url, title: wc.getTitle(), loading: wc.isLoadingMainFrame(), fav: cfg.fav.some((f) => f.url === url), web: web(url),
    tabs: tabs.map((t) => ({ id: t.id, title: isHome(t.view.webContents.getURL()) ? 'Home' : t.view.webContents.getTitle() || '…', on: t === cur })) });
  if (isHome(url)) wc.send('home', { fav: cfg.fav, online });
}
function toast(text) { if (win) bar.webContents.send('ui', { toast: text }); }

// ---------- tabs ----------
function addTab(url, wc) {
  const prefs = { preload: path.join(__dirname, 'page.js'), partition: 'persist:mini', sandbox: true, contextIsolation: true, nodeIntegrationInSubFrames: true, spellcheck: false };
  const view = wc ? new WebContentsView({ webContents: wc }) : new WebContentsView({ webPreferences: prefs });
  const t = { id: view.webContents.id, view }; tabs.push(t); win.contentView.addChildView(view); wc = view.webContents;
  wc.setUserAgent(UA);
  const upd = () => { if (cur === t) refresh(); };
  for (const e of ['did-navigate', 'did-navigate-in-page', 'page-title-updated', 'did-start-loading', 'did-stop-loading']) wc.on(e, upd);
  wc.on('did-navigate', () => { if (t === cur && target !== bar.webContents) keyboard(false); });
  wc.on('dom-ready', () => wc.setZoomFactor(isHome(wc.getURL()) ? 1 : cfg.zoom));
  wc.on('did-fail-load', (_e, code, desc, u, main) => { if (main && code !== -3) load(wc, HOME + '#' + encodeURIComponent(JSON.stringify({ u, desc, tls: code <= -200 && code > -300 }))); });
  wc.on('will-navigate', (e) => { if (!web(e.url)) e.preventDefault(); });
  wc.on('will-prevent-unload', (e) => e.preventDefault());
  wc.on('render-process-gone', () => load(wc, HOME));
  wc.once('destroyed', () => closeTab(t));
  wc.setWindowOpenHandler(({ url: u }) => {
    if (!(web(u) || u === 'about:blank') || tabs.length >= 6) return { action: 'deny' };
    return { action: 'allow', overrideBrowserWindowOptions: { webPreferences: prefs }, createWindow: (o) => addTab(null, o.webContents || new WebContentsView({ webPreferences: { ...o.webPreferences, ...prefs } }).webContents).view.webContents };
  });
  show(t); if (url) load(wc, url);
  return t;
}
function show(t) { cur = t; keyboard(false); layout(); t.view.webContents.focus(); refresh(); drawCursor(); }
function closeTab(t) {
  const i = tabs.indexOf(t); if (i < 0 || !win || win.isDestroyed()) return;
  tabs.splice(i, 1); try { win.contentView.removeChildView(t.view); if (!t.view.webContents.isDestroyed()) t.view.webContents.close(); } catch {}
  if (!tabs.length) return close(); else if (cur === t) show(tabs[Math.max(0, i - 1)]); else { layout(); refresh(); }
}

// ---------- keyboard ----------
function keyboard(on, wc) {
  if (on) target = wc || target || cur.view.webContents;
  if (kbOpen !== on) { kbOpen = on; kb.webContents.send('kb', { open: on }); layout(); drawCursor(); }
  if (!on) target = null;
}
// One key at a time, in a queue: accented letters take another route and could arrive out of order.
let queue = Promise.resolve();
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
function type(k) { const wc = target; queue = queue.then(() => typeOne(k, wc)).catch(() => {}); }
async function typeOne(k, wc) {
  if (!wc || wc.isDestroyed()) return;
  wc.focus();
  const ev = (keyCode, ch) => { wc.sendInputEvent({ type: 'keyDown', keyCode }); if (ch) wc.sendInputEvent({ type: 'char', keyCode: ch }); wc.sendInputEvent({ type: 'keyUp', keyCode }); };
  if (k === 'Enter') { ev('Return', '\r'); if (wc === bar.webContents) keyboard(false); }
  else if (k === 'Backspace' || k === 'Tab' || k === 'Left' || k === 'Right') ev(k);
  else if (k === 'Hide') keyboard(false);
  else if ([...k].length === 1) { if (k >= ' ' && k <= '~') ev(k === ' ' ? 'Space' : k, k); else { await pause(40); await Promise.race([wc.insertText(k), pause(500)]); await pause(20); } }
}

// ---------- addresses and bar commands ----------
function go(text) {
  text = text.trim(); if (!text) return;
  const local = /^(localhost|\d{1,3}(\.\d{1,3}){3})(:\d+)?(\/|$)/.test(text);
  const u = /^https?:\/\//i.test(text) ? text : local ? 'http://' + text : /^[^\s/]+\.[a-z]{2,}(:\d+)?([/?#]|$)/i.test(text) ? 'https://' + text : 'https://duckduckgo.com/?q=' + encodeURIComponent(text);
  keyboard(false); load(cur.view.webContents, u); cur.view.webContents.focus();
}
const back = () => { if (!cur) return; const h = cur.view.webContents.navigationHistory; if (h.canGoBack()) h.goBack(); else if (tabs.length > 1) closeTab(cur); else if (!isHome(cur.view.webContents.getURL())) load(cur.view.webContents, HOME); };
function zoom(d) {
  const Z = [0.8, 1, 1.25, 1.5, 1.75, 2]; const i = Z.reduce((b, z, j) => Math.abs(z - cfg.zoom) < Math.abs(Z[b] - cfg.zoom) ? j : b, 0);
  cfg.zoom = Z[Math.max(0, Math.min(Z.length - 1, i + d))]; save();
  if (!isHome(cur.view.webContents.getURL())) cur.view.webContents.setZoomFactor(cfg.zoom);
  toast('Zoom ' + Math.round(cfg.zoom * 100) + '%');
}
const fromUi = (e, v) => !!win && !!cur && e.sender === v.webContents;
ipcMain.on('bar', (e, m) => {
  if (!fromUi(e, bar)) return;
  const wc = cur.view.webContents;
  switch (m.do) {
    case 'ready': refresh(); break;
    case 'go': go(String(m.text)); break;
    case 'back': back(); break;
    case 'reload': wc.isLoading() ? wc.stop() : wc.reload(); break;
    case 'home': load(wc, HOME); break;
    case 'edit': keyboard(true, bar.webContents); break;
    case 'kb': kbOpen ? keyboard(false) : keyboard(true, wc); break;
    case 'tab': { const t = tabs.find((x) => x.id === m.id); if (t) show(t); break; }
    case 'close': { const t = tabs.find((x) => x.id === m.id); if (t) closeTab(t); break; }
    case 'fav': { const url = wc.getURL(); if (!web(url)) break;
      if (cfg.fav.some((f) => f.url === url)) { cfg.fav = cfg.fav.filter((f) => f.url !== url); toast('Removed from the home page'); }
      else { cfg.fav = [...cfg.fav, { url, title: (wc.getTitle() || new URL(url).hostname).slice(0, 40) }].slice(-8); toast('Added to the home page'); }
      save(); refresh(); break; }
    case 'quit': close(); break;
  }
});
ipcMain.on('key', (e, k) => { if (fromUi(e, kb)) type(String(k)); });
ipcMain.on('home', async (e, m) => {
  if (!win || !isHome(e.senderFrame?.url || '')) return;                   // only our own home page
  if (m === 'wifi') load(e.sender, PORTAL);
  else if (m === 'address') bar.webContents.send('ui', { focus: true });
  else if (m === 'clear') { await session.fromPartition('persist:mini').clearStorageData(); await session.fromPartition('persist:mini').clearCache(); toast('Sign-ins and cookies cleared'); }
  else if (m === 'ready') refresh();
  else if (web(String(m))) load(e.sender, String(m));
});
ipcMain.on('edit', (e, on) => { if (cur && e.sender === cur.view.webContents) keyboard(!!on, e.sender); });

// ---------- gamepad ----------
let src = null, srcAt = 0, prev = {}, lastT = 0, rep = 0, dir = '', dpad = false, combo = 0;
const viewAt = (x, y) => [kbOpen && kb, bar, cur?.view].filter(Boolean).find((v) => { const b = v.getBounds(); return x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height; });
function drawCursor() {
  if (!win || win.isDestroyed()) return;
  const at = pos.on && viewAt(pos.x, pos.y);
  for (const v of [bar, kb, ...tabs.map((t) => t.view)]) {
    if (v.webContents.isDestroyed()) continue;
    const b = v.getBounds(); v.webContents.send('cursor', v === at ? { x: pos.x - b.x, y: pos.y - b.y, z: v.webContents.getZoomFactor() } : null);
  }
}
function mouse(typ, extra = {}) {
  const v = viewAt(pos.x, pos.y); if (!v) return;
  const b = v.getBounds(), p = { x: Math.round(pos.x - b.x), y: Math.round(pos.y - b.y) };
  if (typ === 'mouseDown' && v !== kb) v.webContents.focus();
  v.webContents.sendInputEvent({ type: typ, ...p, ...extra });
}
ipcMain.on('pad', (e, s) => {
  if (!win) return;
  const now = Date.now();
  if (e.sender !== src && now - srcAt < 300) return;               // several views read the same gamepad: we listen to one
  src = e.sender; srcAt = now;
  if (!s || !Array.isArray(s.b) || !Array.isArray(s.a) || !cur) return;
  const dt = Math.min(50, now - lastT) / 1000; lastT = now;
  const down = (i) => +s.b[i] > 0.5, edge = (i) => { const w = prev[i]; prev[i] = down(i); return down(i) && !w; };
  const was = !!prev[0], a = edge(0), up = was && !down(0), [w, h] = win.getContentSize();
  const curve = (v) => Math.abs(v = +v || 0) < 0.15 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.15) / 0.85) ** 2;
  if (down(10) && down(11)) { combo ||= now; if (now - combo > 1000) { combo = 0; return close(); } } else combo = 0;
  const dx = curve(s.a[0]), dy = curve(s.a[1]), sy = curve(s.a[3]);
  if (dx || dy) {
    if (!pos.on) Object.assign(pos, { x: w / 2, y: h / 2, on: true });
    pos.x = Math.max(0, Math.min(w - 1, pos.x + dx * w * 0.9 * dt)); pos.y = Math.max(0, Math.min(h - 1, pos.y + dy * w * 0.9 * dt));
    if (dpad) { dpad = false; kb.webContents.send('kb', { sel: false }); }
    drawCursor(); mouse('mouseMove');
  }
  if (sy) { const b = cur.view.getBounds(); cur.view.webContents.sendInputEvent({ type: 'mouseWheel', x: Math.round(b.width / 2), y: Math.round(b.height / 2), deltaX: 0, deltaY: -sy * 1500 * dt, canScroll: true }); }
  const d = down(12) ? 'up' : down(13) ? 'down' : down(14) ? 'left' : down(15) ? 'right' : '';
  if (d && (d !== dir || now > rep)) {
    rep = now + (d === dir ? 110 : 350);
    if (kbOpen) { dpad = true; kb.webContents.send('kb', { move: d }); }
    else if (d === 'up' || d === 'down') cur.view.webContents.sendInputEvent({ type: 'mouseWheel', x: 50, y: 50, deltaX: 0, deltaY: d === 'up' ? 160 : -160, canScroll: true });
  }
  dir = d;
  if (kbOpen && dpad) { if (a) kb.webContents.send('kb', { press: true }); }
  else if (a) { if (!pos.on) { Object.assign(pos, { x: w / 2, y: h / 2, on: true }); drawCursor(); } else mouse('mouseDown', { button: 'left', clickCount: 1 }); }
  else if (up) mouse('mouseUp', { button: 'left', clickCount: 1 });
  if (edge(1)) kbOpen ? keyboard(false) : back();
  if (edge(2)) kbOpen ? type('Backspace') : bar.webContents.send('ui', { focus: true });
  if (edge(3)) kbOpen ? keyboard(false) : keyboard(true, cur.view.webContents);
  if (edge(4)) kbOpen ? kb.webContents.send('kb', { shift: true }) : zoom(-1);
  if (edge(5)) kbOpen ? type(' ') : zoom(1);
  if (edge(9) && kbOpen) type('Enter');
});

// ---------- is there a network sign-in page? ----------
function probe() {
  return new Promise((ok) => {
    let done = false; const end = (r) => { if (!done) { done = true; ok(r); } };
    const r = net.request({ url: CHECK, session: session.fromPartition('persist:mini'), redirect: 'manual', cache: 'no-store' });
    r.on('redirect', () => { end('portal'); r.abort(); });
    r.on('response', (x) => { end(x.statusCode === 204 ? 'yes' : 'portal'); x.on('data', () => {}); });
    r.on('error', () => end('no')); setTimeout(() => { end('no'); try { r.abort(); } catch {} }, 6000); r.end();
  });
}
async function watchNetwork(turn) {
  const first = online === null, was = online, now = await probe();
  if (!win || win.isDestroyed() || turn !== opened) return;
  online = now;
  if (online === 'portal' && was !== 'portal' && isHome(cur.view.webContents.getURL())) { toast('The network asks you to sign in: opening the page'); load(cur.view.webContents, PORTAL); }
  if (online === 'yes' && !first && was !== 'yes') toast('You are connected to the internet');
  if (online !== was) refresh();
  if (online !== 'yes') setTimeout(watchNetwork, app.miniTest ? 500 : 5000, turn);
}

// ---------- opening and closing ----------
let opened = 0, ready = false;
function setup() {
  if (ready) return; ready = true;
  const ses = session.fromPartition('persist:mini'); ses.setUserAgent(UA, [...new Set([...app.getPreferredSystemLanguages(), 'en-US', 'en'])].filter((l) => /^[a-z]{2,3}(-[A-Z]{2})?$/.test(l)).join(',')); ses.setSpellCheckerEnabled(false);
  ses.setPermissionRequestHandler((_w, p, cb) => cb(p === 'fullscreen')); ses.setPermissionCheckHandler((_w, p) => p === 'fullscreen');
  ses.on('will-download', (e) => { e.preventDefault(); toast('Downloads are disabled'); });
}
function open(window, onClose) {
  if (win) return;
  setup(); win = window; opts = { onClose }; online = null; opened++; kbOpen = false; target = null; src = null; dir = ''; dpad = false; combo = 0;
  prev = Object.fromEntries(Array.from({ length: 17 }, (_, i) => [i, true]));   // buttons still held from the menu do not count
  pos.on = false;
  const ui = (f) => { const v = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'ui.js'), partition: 'ui', sandbox: true, contextIsolation: true } }); v.webContents.loadFile(path.join(__dirname, f)); win.contentView.addChildView(v); return v; };
  bar = ui('bar.html'); kb = ui('kb.html');
  win.on('resize', layout); win.once('closed', gone);
  addTab(HOME); setTimeout(watchNetwork, 300, opened);
}
function gone() { win = null; cur = null; tabs = []; }
function close() {
  if (!win) return;
  const w = win, views = [bar, kb, ...tabs.map((t) => t.view)];
  gone(); w.off('resize', layout); w.off('closed', gone);
  for (const v of views) { try { w.contentView.removeChildView(v); if (!v.webContents.isDestroyed()) v.webContents.close(); } catch {} }
  opts.onClose?.();
}
module.exports = { open, close, isOpen: () => !!win,
  test: { get bar() { return bar; }, get kb() { return kb; }, get cur() { return cur; }, get tabs() { return tabs; }, get kbOpen() { return kbOpen; }, pos } };
