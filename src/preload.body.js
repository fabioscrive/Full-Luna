// ---- preload della pagina di Luna (mondo isolato) ----
const { ipcRenderer, contextBridge } = require('electron');
const init = ipcRenderer.sendSync('pl:init');
if (init) {
  const channel = 'pl' + Array.from(crypto.getRandomValues(new Uint32Array(3)), (n) => n.toString(36)).join('');
  const top = window === window.top;
  const lib = padShim({ role: 'lib', arm: init.arm, swap: init.swap, allPads: init.allPads });
  contextBridge.executeInMainWorld({ func: padShim, args: [{ role: 'patch', channel, ...init }] });

  let ui = { ...init };
  let cursor = null, bar = null, diag = null, devices = '', seen = false;
  const pos = { x: innerWidth / 2, y: innerHeight / 2 };
  const toPage = (m) => document.dispatchEvent(new CustomEvent(channel, { detail: JSON.stringify(m) }));

  function floating(css) {
    const el = document.createElement('div');
    el.setAttribute('popover', 'manual');
    Object.assign(el.style, { position: 'fixed', inset: 'auto', margin: '0', border: '0', pointerEvents: 'none', overflow: 'visible' }, css);
    return el;
  }
  function show(el) {
    if (!document.documentElement) return;
    if (!el.isConnected) document.documentElement.append(el);
    // richiamato di continuo: riporta l'elemento sopra a video a schermo intero e finestre modali
    try { if (el.matches(':popover-open')) return; el.showPopover(); } catch {}
  }
  document.addEventListener('fullscreenchange', () => { for (const el of [cursor, bar, diag]) { try { el && el.hidePopover(); } catch {} } }, true);

  const noPointer = new CSSStyleSheet();
  noPointer.replaceSync('*{cursor:none!important}'); noPointer.disabled = !init.padOnly;
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, noPointer];
  let note = null, noteTimer = 0;
  function toast(text) {
    if (note) note.remove();
    note = floating({ left: '50%', top: '24px', transform: 'translateX(-50%)', padding: '12px 22px', borderRadius: '8px',
      background: 'rgba(12,15,30,.94)', color: '#ffd666', font: '600 20px sans-serif' });
    note.textContent = text; show(note);
    clearTimeout(noteTimer); noteTimer = setTimeout(() => note.remove(), 1800);
  }

  function drawCursor(on) {
    if (!on) { if (cursor) cursor.remove(); return; }
    if (!cursor) cursor = floating({ width: '22px', height: '22px', borderRadius: '50%', padding: '0', boxSizing: 'border-box',
      background: 'rgba(255,214,102,.9)', outline: '3px solid #14182b', transform: 'translate(-50%,-50%)' });
    show(cursor);
    cursor.style.left = pos.x + 'px'; cursor.style.top = pos.y + 'px';
  }
  document.addEventListener(channel, (e) => {
    let m; try { m = JSON.parse(e.detail); } catch { return; }
    if (!('out' in m) || !top || !ui.stats) return;
    if (!bar) bar = floating({ left: '12px', top: '12px', padding: '6px 10px', borderRadius: '6px', background: 'rgba(12,15,30,.85)', color: '#fff', font: '14px sans-serif' });
    bar.textContent = m.out; show(bar);
  });

  ipcRenderer.on('pl:state', (_e, s) => {
    ui = { ...ui, ...s };
    lib.state.swap = ui.swap; lib.state.allPads = ui.allPads;
    toPage({ blocked: ui.blocked, swap: ui.swap, allPads: ui.allPads, hidden: ui.hidden, padOnly: ui.padOnly, stats: ui.stats && top });
    noPointer.disabled = !ui.padOnly;
    if (s.toast && top) toast(s.toast);
    if (!ui.stats && bar) bar.remove();
    if (top && !ui.cursor) drawCursor(false);
  });

  if (top) {
    ipcRenderer.send('pl:rete', navigator.onLine);
    // alcuni fotogrammi disegnati davvero: la grafica risponde
    let frames = 0;
    const paint = () => { if (++frames < 5) requestAnimationFrame(paint); else ipcRenderer.send('pl:painted'); };
    requestAnimationFrame(paint);
    if (init.stats) toPage({ stats: true });
    const prev = {};
    let comboSince = 0, comboDone = false, modeSince = 0, modeDone = false, repeatAt = 0, lastT = performance.now();
    // Avviso se il pad manca, e pagina di prova: che cosa vede il sistema e che cosa arriva all'app.
    const born = performance.now();
    setInterval(async () => {
      const raw = lib.raw();
      if (raw.length) seen = true;
      const missing = !seen && !ui.cursor && !ui.errorPage && performance.now() - born > 6000;
      if (!ui.padTest && !missing) { if (diag) { diag.remove(); diag = null; } return; }
      devices = await ipcRenderer.invoke('pl:devices').catch(() => '?');
      if (!diag) diag = floating({ left: '12px', bottom: '12px', padding: '12px 16px', borderRadius: '8px', maxWidth: '92vw',
        background: 'rgba(12,15,30,.94)', color: '#fff', font: '17px/1.45 sans-serif', whiteSpace: 'pre-wrap' });
      diag.textContent = (missing ? 'Full-Luna! non vede il pad. Premi un tasto.\nSe non basta: tasto STEAM > impostazioni controller > modello "Gamepad".\n' : 'PROVA PAD\n') +
        'Pad nel sistema: ' + (devices || 'nessuno') + '\n' +
        'Pad ricevuti: ' + (raw.map((p) => p.id + (p.mapping ? '' : ' [grezzo]') + (p.on.length ? ' tasti ' + p.on.join(',') : '')).join('\n   ') || 'nessuno') +
        (ui.padTest ? '\nPassati a Luna: ' + lib.read().length : '');
      show(diag);
    }, 300);
    const send = (type, data) => ipcRenderer.send('pl:pad', { type, ...data });
    setInterval(() => {
      const t = performance.now(), dt = Math.min(50, t - lastT) / 1000; lastT = t;
      const pads = lib.read();
      const down = (i) => pads.some((p) => p.b[i] > 0.5);
      const axis = (i) => pads.reduce((m, p) => Math.abs(p.a[i]) > Math.abs(m) ? p.a[i] : m, 0);
      const edge = (n, v) => { const was = prev[n]; prev[n] = v; return v && !was; };
      const release = (n, v) => { const was = prev['r' + n]; prev['r' + n] = v; return !v && was; };

      // L3 + R3 tenuti: menu
      // STEAM/guida tenuto un secondo: stessa cosa, se il tasto arriva all'app invece che a Steam
      const stick = down(10) && down(11);
      if (stick || down(16)) {
        if (!comboSince) comboSince = t;
        if (!comboDone && t - comboSince > (stick ? 500 : 1000)) { comboDone = true; send('menu'); }
        if (t - comboSince > 3000) { comboSince = t; send('quit'); }   // uscita d'emergenza
      } else { comboSince = 0; comboDone = false; }

      // Visualizza + Menu tenuti: passa da controller a mouse e viceversa
      if (down(8) && down(9)) {
        if (!modeSince) modeSince = t;
        if (!modeDone && t - modeSince > 500) { modeDone = true; send('mode'); }
      } else { modeSince = 0; modeDone = false; }

      const ok = edge('a', down(0)), okUp = release('a', down(0)), back = edge('b', down(1)), y = edge('y', down(3)), x = edge('x', down(2)), xUp = release('x', down(2));
      const lx = axis(0), ly = axis(1), ry = axis(3);
      if (ui.menu) {
        const dir = down(12) || ly < -0.6 ? 'up' : down(13) || ly > 0.6 ? 'down' : '';
        if (dir && (prev.dir !== dir || t > repeatAt)) { send(dir); repeatAt = t + (prev.dir === dir ? 130 : 380); }
        prev.dir = dir;
        if (ok) send('ok');
        if (back) send('back');
        return;
      }
      if (ui.errorPage) { if (ok) send('retry'); if (y) send('browser'); return; }
      if (!ui.cursor) return;
      const curve = (v) => Math.abs(v) < 0.15 ? 0 : Math.sign(v) * ((Math.abs(v) - 0.15) / 0.85) ** 2;
      const speed = innerWidth * 0.9, vx = curve(lx), vy = curve(ly), vs = curve(ry);
      if (vx || vy) {
        pos.x = Math.max(0, Math.min(innerWidth - 1, pos.x + vx * speed * dt));
        pos.y = Math.max(0, Math.min(innerHeight - 1, pos.y + vy * speed * dt));
        send('move', { ...pos, dx: vx * speed * dt, dy: vy * speed * dt });
      }
      drawCursor(true);
      if (vs) send('scroll', { ...pos, dy: -vs * 1400 * dt });
      if (ok) send('press', pos);
      if (okUp) send('release', pos);
      if (x) send('press', { ...pos, right: true });
      if (xUp) send('release', { ...pos, right: true });
      if (back) send('history-back');
      if (y) send('keyboard');
    }, 16);
  }
}
