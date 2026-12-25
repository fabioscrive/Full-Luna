'use strict';
const { app, BrowserWindow, WebContentsView, ipcMain, session, shell, powerSaveBlocker } = require('electron');
const fs = require('fs');
const path = require('path');

// ---------- settings ----------
const REGIONS = {
  it: ['Italy', 'https://luna.amazon.it/'], us: ['United States', 'https://luna.amazon.com/'],
  uk: ['United Kingdom', 'https://luna.amazon.co.uk/'], de: ['Germany', 'https://luna.amazon.de/'],
  fr: ['France', 'https://luna.amazon.fr/'], es: ['Spain', 'https://luna.amazon.es/'], ca: ['Canada', 'https://luna.amazon.ca/'],
};
// Language requested from the site, by country
const LANGUAGES = { it: 'it-IT,it,en-US,en', us: 'en-US,en', uk: 'en-GB,en', de: 'de-DE,de,en-US,en', fr: 'fr-FR,fr,en-US,en', es: 'es-ES,es,en-US,en', ca: 'en-CA,en' };
const MAJOR = process.versions.chrome.split('.')[0];
const ZOOMS = [0.8, 1, 1.25, 1.5];
const ARM = process.arch === 'arm64';
// First launch: country from the system locale (LANG=it_IT -> it), otherwise the United States.
const COUNTRY = (/_([A-Z]{2})/.exec(process.env.LC_ALL || process.env.LANG || '') || [])[1]?.toLowerCase().replace('gb', 'uk');
const DEFAULTS = { region: REGIONS[COUNTRY] ? COUNTRY : 'us', zoom: 1, swap: false, allPads: false, stats: false, padTest: false, mode: 'auto', 
  // On ARM graphics run on the GPU and the CPU decodes the video: this is the combination tested on Armada OS.
  video: ARM ? 'software' : 'auto' };
// from the boldest to the safest: if graphics crash, we go down one step
const MODES = { auto: 'Automatic', pad: 'Controller only', mouse: 'Mouse only' };
const VIDEO = { force: 'Forced hardware', auto: 'Automatic', software: 'GPU', none: 'No GPU' };
if (ARM) delete VIDEO.force;   // it prevents startup on Armada OS and brings no benefit
// Older versions used Italian file names: rename them, so settings, favorites and freeze recovery are kept.
for (const [was, now] of [['impostazioni.json', 'settings.json'], ['preferiti.json', 'favorites.json'], ['in-corso', 'running'], ['avvio.txt', 'startup.txt']]) {
  try { const at = (n) => path.join(app.getPath('userData'), n); if (fs.existsSync(at(was)) && !fs.existsSync(at(now))) fs.renameSync(at(was), at(now)); } catch {}
}
const file = () => path.join(app.getPath('userData'), 'settings.json');
const save = () => { try { fs.mkdirSync(app.getPath('userData'), { recursive: true }); fs.writeFileSync(file(), JSON.stringify(cfg, null, 2)); } catch (e) { console.error(e); } };
let cfg = { ...DEFAULTS };
try { cfg = { ...cfg, ...JSON.parse(fs.readFileSync(file(), 'utf8')) }; } catch {}
cfg.video = { forza: 'force', minima: 'none' }[cfg.video] || cfg.video;   // names used by older versions
if (!REGIONS[cfg.region]) cfg.region = DEFAULTS.region;
if (!ZOOMS.includes(cfg.zoom)) cfg.zoom = 1;
if (!MODES[cfg.mode]) cfg.mode = DEFAULTS.mode;
if (!VIDEO[cfg.video]) cfg.video = DEFAULTS.video;
// A new version keeps the chosen video mode, but tries the GPU again if it was off.
const VERSION = app.getVersion();
if (cfg.version !== VERSION) { if (cfg.video === 'none' || !cfg.version) cfg.video = DEFAULTS.video; cfg.version = VERSION; }
const FIRST = app.requestSingleInstanceLock();   // a second instance must not touch this data
// On ARM a hung graphics driver freezes the whole console, so no automatic recovery can run.
// The "running" file is left behind only if the app did not close: if the console has been rebooted since,
// we start without the GPU.
const RUNNING = path.join(app.getPath('userData'), 'running');
const bootId = () => { try { return fs.readFileSync('/proc/sys/kernel/random/boot_id', 'utf8').trim(); } catch { return ''; } };
if (FIRST) try {
  const old = fs.readFileSync(RUNNING, 'utf8').trim(); fs.unlinkSync(RUNNING);
  if ((ARM || app.fullLunaArm) && old && bootId() && old !== bootId() && cfg.video !== 'none') {
    cfg.video = 'none'; console.error('Full-Luna: the console had frozen, starting without the GPU');
  }
} catch {}
// If nothing ever reached the screen last time, go down one step.
if (FIRST && cfg.unseen) { console.error(`Full-Luna: the last launch in "${cfg.video}" mode showed nothing`); saferVideo(); }
cfg.unseen = false;
const startedAt = Date.now();
function seen() { if (cfg.unseen) { cfg.unseen = false; save(); mark('first picture on screen'); } }
function markRunning() {
  try { fs.mkdirSync(path.dirname(RUNNING), { recursive: true }); const f = fs.openSync(RUNNING, 'w'); fs.writeSync(f, bootId()); fs.fsyncSync(f); fs.closeSync(f); } catch {}
}
// If closing gets stuck (black screen), the process is killed from outside after 3 seconds.
// The guard leaves as soon as the app is gone: Steam counts it as part of the game.
let guard = false;
function watchdog() {
  if (guard) return; guard = true;
  try { require('child_process').spawn('/bin/sh', ['-c', `for i in $(seq 30); do kill -0 ${process.pid} 2>/dev/null || exit; sleep 0.1; done; kill -9 ${process.pid}`], { detached: true, stdio: 'ignore' }).unref(); } catch {}
}
app.on('before-quit', () => { quitting = true; watchdog(); });
app.on('quit', () => {          // always reached: menu, Alt+F4 or closing from Steam
  if (!FIRST) return;
  try { fs.unlinkSync(RUNNING); } catch {}
  if (cfg.unseen && Date.now() - startedAt < 8000) { cfg.unseen = false; save(); }   // closed right away: it means nothing
});
// Startup times, measured from the launch script: they go to startup.txt and show where the time is spent.
const T0 = +process.env.FULL_LUNA_T0 || Date.now(), times = [];
function mark(what) {
  times.push(`${((Date.now() - T0) / 1000).toFixed(1)} s  ${what}`);
  try { fs.writeFileSync(path.join(app.getPath('userData'), 'startup.txt'), `Full-Luna ${VERSION}, video: ${VIDEO[cfg.video]}\n${times.join('\n')}\n`); } catch {}
}
function saferVideo() {
  const steps = Object.keys(VIDEO), i = steps.indexOf(cfg.video);
  if (i === steps.length - 1) return false;
  cfg.video = steps[i + 1]; save();
  console.error(`Full-Luna: restarting in "${cfg.video}" mode`);
  return true;
}
if (process.env.FULL_LUNA_CRASH) saferVideo();   // the app died suddenly: launch.sh tells us
const home = () => app.fullLunaUrl || REGIONS[cfg.region][1];
const userAgent = () => `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${MAJOR}.0.0.0 Safari/537.36`;

// ---------- Chromium ----------
// X11 (--ozone-platform=x11) is passed by the launch script: from here it would be too late.
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (cfg.video === 'force') {
  app.commandLine.appendSwitch('ignore-gpu-blocklist');
  app.commandLine.appendSwitch('enable-features', 'AcceleratedVideoDecodeLinuxGL,AcceleratedVideoDecodeLinuxZeroCopyGL,VaapiIgnoreDriverChecks');
} else if (cfg.video !== 'auto') app.commandLine.appendSwitch('disable-accelerated-video-decode');
if (cfg.video === 'none') { app.disableHardwareAcceleration(); app.commandLine.appendSwitch('enable-unsafe-swiftshader'); }

const AMAZON = /(^|\.)amazon\.(it|com|co\.uk|de|fr|es|ca)$/;
const parse = (u) => { try { return new URL(u); } catch { return null; } };
const isAmazon = (u) => { const x = parse(u); return !!x && ((x.protocol === 'https:' && AMAZON.test(x.hostname)) || (!!app.fullLunaUrl && u.startsWith(new URL(app.fullLunaUrl).origin))); };
const isLuna = (u) => { const x = parse(u); return !!x && isAmazon(u) && (x.hostname.startsWith('luna.') || !!app.fullLunaUrl) && !x.pathname.startsWith('/ap/'); };

const ERROR = path.join(__dirname, 'error.html');
const browser = require('./browser');
const views = new Map(); // webContents.id of the page -> window state
const stateOf = (v) => ({ arm: ARM || !!app.fullLunaArm, swap: cfg.swap, allPads: cfg.allPads, stats: cfg.stats, padTest: cfg.padTest, menu: v.menuOpen, cursor: v.cursor,
  errorPage: v.error, hidden: cfg.mode === 'mouse' && !!v.wasLuna, padOnly: cfg.mode === 'pad' && !v.cursor && !v.menuOpen && !v.error, blocked: v.menuOpen || v.cursor || !!v.browser });
function push(v) {
  if (v.win.isDestroyed()) return;
  for (const f of v.wc.mainFrame.framesInSubtree) { try { f.send('pl:state', stateOf(v)); } catch {} }
}

// Sign-in pages always use the cursor; inside Luna the chosen mode decides.
function applyMode(v) { v.cursor = !v.error && (cfg.mode === 'mouse' || !v.wasLuna); }
function setMode(mode) {
  cfg.mode = mode; save();
  for (const v of views.values()) { applyMode(v); push(v); }
}

function menuItems(v) {
  const yes = (b) => b ? 'Yes' : 'No';
  return [
    { id: 'close', label: 'Resume' },
    { id: 'lunaMenu', label: 'Luna in-game menu' },
    { id: 'browser', label: 'Browser and favorites' },
    { id: 'mode', label: 'Controls', value: MODES[cfg.mode] },
    { id: 'keyboard', label: 'Steam keyboard' },
    { id: 'home', label: 'Back to Luna home' },
    { id: 'reload', label: 'Reload page' },
    ...(v.child ? [{ id: 'closeWindow', label: 'Close this window' }] : []),
    { id: 'stats', label: 'Stream statistics', value: yes(cfg.stats) },
    { id: 'padTest', label: 'Gamepad test', value: yes(cfg.padTest) },
    { id: 'swap', label: 'Swap A/B and X/Y', value: yes(cfg.swap) },
    { id: 'allPads', label: 'Duplicate gamepad filter', value: yes(!cfg.allPads) },
    { id: 'zoom', label: 'Zoom', value: Math.round(cfg.zoom * 100) + '%' },
    { id: 'region', label: 'Country', value: REGIONS[cfg.region][0] },
    { id: 'video', label: 'Video (after restart)', value: VIDEO[cfg.video] },
    { id: 'quit', label: 'Quit Full-Luna!' },
  ];
}
const next = (arr, x) => arr[(arr.indexOf(x) + 1) % arr.length];

function setMenu(v, open) {
  if (v.splash || !v.menu || (open && v.browser)) return;
  if (v.menuOpen === open || v.win.isDestroyed()) return;
  v.menuOpen = open;
  if (open) { layout(v); v.menu.webContents.send('pl:menu', { items: menuItems(v), reset: true }); }
  v.menu.setVisible(open);
  v.wc.focus();
  push(v);
}
function layout(v) { const [width, height] = v.win.getContentSize(); if (v.menu) v.menu.setBounds({ x: 0, y: 0, width, height }); if (v.splash) v.splash.setBounds({ x: 0, y: 0, width, height }); }
function steamKeyboard() { shell.openExternal('steam://open/keyboard').catch(() => {}); }
function key(wc, keyCode, modifiers = []) {
  wc.sendInputEvent({ type: 'keyDown', keyCode, modifiers }); wc.sendInputEvent({ type: 'keyUp', keyCode, modifiers });
}

// The browser sits on top of the Luna page, in the same window: no second app to launch.
function openBrowser(v) {
  if (v.browser || v.splash) return;
  setMenu(v, false); v.browser = true; push(v);
  browser.open(v.win, () => { v.browser = false; if (v.win.isDestroyed()) return; v.wc.focus(); push(v); if (v.error) v.wc.loadURL(home()).catch(() => {}); });
}

function act(v, id) {
  const { wc } = v;
  let keep = false;
  switch (id) {
    case 'lunaMenu': setMenu(v, false); key(wc, 'Tab', ['shift']); break;
    case 'mode': setMode(next(Object.keys(MODES), cfg.mode)); keep = true; break;
    case 'keyboard': setMenu(v, false); setTimeout(steamKeyboard, 150); break;
    case 'browser': openBrowser(v); return;
    case 'home': wc.loadURL(home()).catch(() => {}); break;
    case 'reload': v.error ? wc.loadURL(home()).catch(() => {}) : wc.reload(); break;
    case 'closeWindow': v.win.close(); return;
    case 'stats': cfg.stats = !cfg.stats; keep = true; break;
    case 'padTest': cfg.padTest = !cfg.padTest; keep = true; break;
    case 'swap': cfg.swap = !cfg.swap; keep = true; break;
    case 'allPads': cfg.allPads = !cfg.allPads; keep = true; break;
    case 'zoom': cfg.zoom = next(ZOOMS, cfg.zoom); wc.setZoomFactor(cfg.zoom); keep = true; break;
    case 'region': cfg.region = next(Object.keys(REGIONS), cfg.region); v.reopen = true; keep = true; break;
    case 'video': cfg.video = next(Object.keys(VIDEO), cfg.video); keep = true; break;
    case 'quit': quit(); return;
  }
  save();
  if (keep) { v.menu.webContents.send('pl:menu', { items: menuItems(v) }); push(v); return; }
  // the country is applied when the menu closes
  if (v.reopen) { v.reopen = false; applyAgent(); wc.loadURL(home()).catch(() => {}); }
  setMenu(v, false); push(v);
}

function applyAgent() {
  const ua = userAgent();
  session.fromPartition('persist:luna').setUserAgent(ua, LANGUAGES[cfg.region]);
  for (const v of views.values()) v.wc.setUserAgent(ua);
}

// From the error screen we retry automatically as soon as the site responds.
function retryWhenOnline(v) {
  clearTimeout(v.retry);
  v.retry = setTimeout(async () => {
    if (v.win.isDestroyed() || !v.error) return;
    let ok = false;
    if (!v.browser) { try { await session.fromPartition('persist:luna').fetch(home(), { method: 'HEAD', signal: AbortSignal.timeout(6000) }); ok = true; } catch {} }
    if (v.win.isDestroyed() || !v.error) return;
    if (ok && !v.browser) { mark('network is back, retrying'); v.wc.loadURL(home()).catch(() => {}); } else retryWhenOnline(v);
  }, 3000);
}

function wire(win, child) {
  const wc = win.webContents;
  const v = { win, wc, child, menuOpen: false, cursor: false, error: false };
  views.set(wc.id, v);
  const makeMenu = () => {                          // after startup, so it is not slowed down
    v.menu = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'menu-preload.js'), sandbox: true, contextIsolation: true } });
    v.menu.setBackgroundColor('#00000000');
    v.menu.webContents.loadFile(path.join(__dirname, 'menu.html'));
    v.menu.setVisible(false);
    win.contentView.addChildView(v.menu);
    layout(v);
  };
  if (!child) {                                   // splash screen, until Luna is ready
    v.splash = new WebContentsView({ webPreferences: { sandbox: true } });
    v.splash.setBackgroundColor('#0b0f1e');
    v.splash.webContents.loadFile(path.join(__dirname, 'splash.html'));
    win.contentView.addChildView(v.splash);
    const born = Date.now();
    const hide = (what, wait) => setTimeout(() => {
      if (!v.splash || win.isDestroyed()) return;
      mark(what); makeMenu();
      win.contentView.removeChildView(v.splash); v.splash.webContents.close(); v.splash = null; wc.focus();
    }, Math.max(wait, 900 - (Date.now() - born)));
    // The page only needs something to show: no need to wait until everything has loaded.
    wc.once('dom-ready', () => { mark('page received'); hide('splash screen removed', 500); });
    wc.once('did-stop-loading', () => mark('loading complete'));
    hide('splash screen removed (maximum wait)', 12000);
  } else makeMenu();
  layout(v);
  win.on('resize', () => layout(v));
  const id = wc.id;
  win.on('closed', () => { views.delete(id); try { v.menu.webContents.close(); } catch {} });

  wc.on('did-navigate', (_e, url) => {
    v.error = url.startsWith('file:');
    // Inside Luna the gamepad is in charge; sign-in and account linking pages need a mouse.
    const luna = isLuna(url);
    v.wasLuna = luna;
    applyMode(v);
    push(v);
  });
  wc.on('dom-ready', () => { wc.setZoomFactor(cfg.zoom); push(v); });
  wc.on('did-fail-load', (_e, code, desc, u, isMain) => {
    if (!isMain || code === -3) return;
    mark(`error ${code} ${desc} on ${parse(u)?.hostname || u}`); wc.loadFile(ERROR); retryWhenOnline(v);
  });
  wc.on('will-prevent-unload', (e) => e.preventDefault());   // allows home, reload and closing even during a game
  wc.on('render-process-gone', () => { if (!win.isDestroyed()) wc.loadURL(home()).catch(() => {}); });
  wc.on('will-navigate', (e) => { if (parse(e.url)?.protocol !== 'https:' && !isAmazon(e.url)) e.preventDefault(); });
  wc.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    const k = input.key;
    if (k === 'F10') { e.preventDefault(); setMenu(v, !v.menuOpen); return; }
    if (v.menuOpen) {
      e.preventDefault();
      const nav = { ArrowUp: 'up', ArrowDown: 'down', Enter: 'ok' }[k];
      if (nav) v.menu.webContents.send('pl:menu', { nav });
      if (k === 'Escape') act(v, 'close');
    } else if (v.error && k === 'Enter') wc.loadURL(home()).catch(() => {});
  });
  wc.setWindowOpenHandler(({ url }) => {
    if (isLuna(url)) { wc.loadURL(url).catch(() => {}); return { action: 'deny' }; }
    // account linking (Ubisoft, GOG...): needs a real child window
    if (parse(url)?.protocol === 'https:' || url === 'about:blank' || isAmazon(url)) return { action: 'allow', overrideBrowserWindowOptions: windowOptions() };
    return { action: 'deny' };
  });
  wc.on('did-create-window', (w) => wire(w, true));
  return v;
}

const windowOptions = () => ({
  width: 1280, height: 800, fullscreen: true, backgroundColor: '#0b0f1e', title: 'Full-Luna!', autoHideMenuBar: true,
  webPreferences: { preload: path.join(__dirname, 'preload.js'), partition: 'persist:luna', sandbox: true, contextIsolation: true,
    nodeIntegration: false, nodeIntegrationInSubFrames: true, backgroundThrottling: false, v8CacheOptions: 'bypassHeatCheck', spellcheck: false },
});

// ---------- gamepad messages ----------
ipcMain.on('pl:init', (e) => {
  const v = views.get(e.sender.id);
  const s = v ? stateOf(v) : { swap: cfg.swap, allPads: cfg.allPads, stats: false, menu: false, cursor: false, blocked: false };
  e.returnValue = s;
});
ipcMain.on('pl:painted', seen);
let netSaid = null;
ipcMain.on('pl:net', (_e, on) => { if (on !== netSaid) { netSaid = on; mark(`network according to the system: ${on ? 'yes' : 'no'}`); } });
ipcMain.on('pl:pad', (e, m) => {
  const v = views.get(e.sender.id);
  if (!v || v.browser || e.senderFrame !== e.sender.mainFrame || !m) return;
  const z = v.wc.getZoomFactor(), x = Math.round((+m.x || 0) * z), y = Math.round((+m.y || 0) * z);
  const nav = (n) => v.menuOpen && v.menu.webContents.send('pl:menu', { nav: n });
  switch (m.type) {
    case 'quit': quit(); return;
    case 'menu': setMenu(v, !v.menuOpen); break;
    case 'up': case 'down': case 'ok': nav(m.type); break;
    case 'back': if (v.menuOpen) act(v, 'close'); break;
    case 'mode': {
      if (v.menuOpen) break;
      setMode(cfg.mode === 'mouse' ? 'pad' : 'mouse');
      v.wc.send('pl:state', { ...stateOf(v), toast: MODES[cfg.mode] }); break;
    }
    case 'browser': if (v.error) openBrowser(v); return;
    case 'retry': if (v.error) v.wc.loadURL(home()).catch(() => {}); break;
  }
  if (!v.cursor || v.menuOpen) return;
  switch (m.type) {
    case 'move': v.wc.sendInputEvent({ type: 'mouseMove', x, y, movementX: Math.round(+m.dx || 0), movementY: Math.round(+m.dy || 0) }); break;
    case 'press': v.wc.focus(); v.wc.sendInputEvent({ type: 'mouseDown', x, y, button: m.right ? 'right' : 'left', clickCount: 1 }); break;
    case 'release': v.wc.sendInputEvent({ type: 'mouseUp', x, y, button: m.right ? 'right' : 'left', clickCount: 1 }); break;
    case 'scroll': v.wc.sendInputEvent({ type: 'mouseWheel', x, y, deltaX: 0, deltaY: +m.dy || 0, canScroll: true }); break;
    case 'history-back': if (v.wasLuna) key(v.wc, 'Escape'); else if (v.wc.navigationHistory.canGoBack()) v.wc.navigationHistory.goBack(); break;
    case 'keyboard': steamKeyboard(); break;
  }
});
// Gamepads seen by the kernel: tells whether one is missing upstream (Steam) or in the browser.
ipcMain.handle('pl:devices', () => {
  try {
    return fs.readFileSync('/proc/bus/input/devices', 'utf8').split('\n\n').filter((b) => /Handlers=.*\bjs\d/.test(b)).map((b) => {
      const m = /Vendor=(\w+) Product=(\w+)/.exec(b) || [];
      return `${(/Name="(.*)"/.exec(b) || [])[1]} (${m[1]}:${m[2]})`;
    }).join(', ');
  } catch { return '?'; }
});
ipcMain.on('pl:act', (e, id) => { for (const v of views.values()) if (v.menu && v.menu.webContents.id === e.sender.id) return act(v, id); });

// During a game the page may ask "do you really want to leave?": Electron does not show the question
// and cancels closing, leaving the app open. Here we save the session and quit anyway.
let quitting = false;
function quit() {
  if (quitting) return;
  quitting = true; watchdog(); save();
  const bye = () => app.exit(0);
  setTimeout(bye, 1500);
  const ses = session.fromPartition('persist:luna');
  ses.flushStorageData();
  ses.cookies.flushStore().then(() => setTimeout(bye, 200), bye);
}

// ---------- startup ----------
if (!FIRST) app.quit();
else {
  app.on('second-instance', () => { const v = [...views.values()][0]; if (v) { v.win.show(); v.win.focus(); } });
  app.on('window-all-closed', quit);
  // When Steam closes a game it ends all processes together, and graphics may disappear a moment
  // before the app: that is not a crash. So we wait to see whether we are being closed.
  let gpuTimer = null;
  app.on('child-process-gone', (_e, d) => {
    if (d.type !== 'GPU' || gpuTimer || !['crashed', 'abnormal-exit', 'launch-failed'].includes(d.reason)) return;
    gpuTimer = setTimeout(() => {
      gpuTimer = null;
      if (quitting) return;
      console.error(`Full-Luna: graphics crashed (${d.reason} ${d.exitCode}) in "${cfg.video}" mode`);
      if (!saferVideo()) return;
      cfg.unseen = false; save();
      quitting = true; app.exit(75);   // launch.sh restarts
    }, 700);
  });
  for (const s of ['SIGTERM', 'SIGINT']) process.on(s, quit);   // Steam's "Exit game"
  app.whenReady().then(() => {
    mark('app ready'); cfg.unseen = true; save(); markRunning();
    const ses = session.fromPartition('persist:luna');
    if (!app.fullLunaUrl) ses.preconnect({ url: home(), numSockets: 4 });
    const OK = new Set(['fullscreen', 'pointerLock', 'keyboardLock', 'clipboard-sanitized-write', 'storage-access', 'top-level-storage-access']);
    ses.setPermissionRequestHandler((wc, perm, cb, d) => cb(OK.has(perm) && isAmazon(d.requestingUrl || wc.getURL())));
    ses.setPermissionCheckHandler((_wc, perm, origin) => OK.has(perm) && isAmazon(origin));
    ses.setSpellCheckerEnabled(false);
    applyAgent();
    powerSaveBlocker.start('prevent-display-sleep');
    const v = wire(new BrowserWindow(windowOptions()), false);
    v.wc.setUserAgent(userAgent());
    v.wc.loadURL(home()).catch(() => {});
    app.emit('fullLuna-ready', v);
  });
}
