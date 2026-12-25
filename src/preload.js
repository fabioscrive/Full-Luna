// GENERATO da build.sh: modifica shim.js e preload.body.js
'use strict';
/*
 * Cuore dei controlli. La stessa funzione gira in due mondi:
 *  - role "lib":   nel preload, per leggere il pad (menu, cursore);
 *  - role "patch": dentro la pagina, dove sostituisce navigator.getGamepads.
 * Viene serializzata: NON deve usare nulla di esterno a se stessa.
 */
function padShim(opts) {
  const native = navigator.getGamepads.bind(navigator);
  const state = { blocked: !!opts.blocked, swap: !!opts.swap, allPads: !!opts.allPads, arm: !!opts.arm, hidden: !!opts.hidden, padOnly: !!opts.padOnly };
  const ghost = new Map();     // grilletti che non hanno ancora dato un valore vero
  const slots = [];            // chiave pad fisico -> indice stabile visto da Luna
  let virtualUsed = false, physicalUsed = false;
  const latch = new Set();     // tasti ancora premuti quando si chiude il menu

  const ids = (id) => {
    const m = /Vendor:\s*([0-9a-f]{4})\s+Product:\s*([0-9a-f]{4})/i.exec(id) ||
              /^([0-9a-f]{4})-([0-9a-f]{4})-/i.exec(id);
    return m ? [m[1].toLowerCase(), m[2].toLowerCase()] : ['', ''];
  };
  const isVirtual = (p) => { const [v, d] = ids(p.id); return v === '28de' && d === '11ff'; };
  const keyOf = (p) => p.index + '|' + p.id;
  const active = (p) => p.buttons.some((b) => b.pressed);

  // Con Steam Input attivo Chromium vede SIA il pad vero SIA quello virtuale di Steam:
  // ogni pressione arriva doppia, o Luna si aggancia a quello muto. Ne teniamo uno.
  function select(raw) {
    const pads = raw.filter((p) => p && p.connected && p.buttons.length >= 4);
    if (state.allPads) return pads;
    const virt = pads.filter(isVirtual), phys = pads.filter((p) => !isVirtual(p));
    if (!virt.length || !phys.length) return pads;
    if (virt.some(active)) virtualUsed = true;
    else if (!virtualUsed && phys.some(active)) physicalUsed = true;
    return !virtualUsed && physicalUsed ? phys : virt;
  }

  // Riporta un pad "grezzo" (ordine del driver xpad) al layout standard W3C.
  function normalize(p) {
    let b, a;
    const btn = (i) => { const x = p.buttons[i]; return x ? x.value || (x.pressed ? 1 : 0) : 0; };
    if (p.mapping !== 'standard' && p.axes.length >= 8 && p.buttons.length >= 11) {
      const trig = (i) => {
        const k = keyOf(p) + i, v = p.axes[i];
        if (v !== 0) ghost.set(k, true);
        return ghost.has(k) ? Math.max(0, Math.min(1, (v + 1) / 2)) : 0;
      };
      const hx = p.axes[6], hy = p.axes[7];
      b = [btn(0), btn(1), btn(2), btn(3), btn(4), btn(5), trig(2), trig(5), btn(6), btn(7),
        btn(9), btn(10), +(hy < -0.5), +(hy > 0.5), +(hx < -0.5), +(hx > 0.5), btn(8)];
      a = [p.axes[0], p.axes[1], p.axes[3], p.axes[4]];
    } else {
      b = Array.from({ length: Math.max(17, p.buttons.length) }, (_, i) => btn(i));
      a = Array.from({ length: Math.max(4, p.axes.length) }, (_, i) => p.axes[i] || 0);
    }
    if (state.swap) { [b[0], b[1]] = [b[1], b[0]]; [b[2], b[3]] = [b[3], b[2]]; }
    return { b, a };
  }

  function read() {
    const chosen = select(Array.from(native() || []));
    const keys = chosen.map(keyOf);
    for (let i = 0; i < slots.length; i++) if (slots[i] && !keys.includes(slots[i])) slots[i] = null;
    keys.forEach((k) => {
      if (slots.includes(k)) return;
      const free = slots.indexOf(null);
      if (free >= 0) slots[free] = k; else slots.push(k);
    });
    const out = chosen.map((p, i) => ({ index: slots.indexOf(keys[i]), raw: p, ...normalize(p) }));
    // Armada OS: il pad virtuale di Steam puo' perdere la pressione degli stick (L3, R3).
    // Con un solo giocatore la si prende anche dal pad vero, se il suo ordine dei tasti e' noto.
    if (state.arm && out.length === 1 && isVirtual(chosen[0])) {
      for (const p of Array.from(native() || [])) {
        if (!p || isVirtual(p) || !(p.mapping === 'standard' || p.buttons.length === 11)) continue;
        const r = normalize(p);
        for (const k of [10, 11]) out[0].b[k] = Math.max(out[0].b[k], r.b[k]);
      }
    }
    return out;
  }

  if (opts.role === 'lib') return { read, state,
    raw: () => Array.from(native() || []).filter(Boolean).map((p) => ({ id: p.id, mapping: p.mapping,
      on: p.buttons.map((b, i) => (b.pressed ? i : -1)).filter((i) => i >= 0) })) };

  // ---- dentro la pagina ----
  const GP = window.Gamepad && window.Gamepad.prototype || Object.prototype;
  const GB = window.GamepadButton && window.GamepadButton.prototype || Object.prototype;
  const make = (proto, props) => {
    const o = Object.create(proto);
    for (const k in props) Object.defineProperty(o, k, { value: props[k], enumerable: true });
    return o;
  };
  const wrap = (r) => {
    const buttons = r.b.map((v, i) => {
      const k = r.index + ':' + i;
      if (state.blocked) { if (v > 0.1) latch.add(k); v = 0; }
      else if (latch.has(k)) { if (v <= 0.1) latch.delete(k); v = 0; }
      return make(GB, { value: v, pressed: v > 0.1, touched: v > 0 });
    });
    return make(GP, {
      id: 'Xbox 360 Controller (STANDARD GAMEPAD Vendor: 045e Product: 028e)',
      index: r.index, connected: true, mapping: 'standard', timestamp: r.raw.timestamp,
      axes: state.blocked ? r.a.map(() => 0) : r.a, buttons,
      vibrationActuator: r.raw.vibrationActuator || null,
    });
  };
  const known = new Map();
  const emit = (type, gamepad) => {
    const e = new Event(type);
    Object.defineProperty(e, 'gamepad', { value: gamepad });
    window.dispatchEvent(e);
  };
  function snapshot() {
    const out = [null, null, null, null];
    if (!state.hidden) for (const r of read()) out[r.index] = wrap(r);   // solo mouse: per Luna il pad non esiste
    return out;
  }
  function sync() {
    const now = snapshot();
    now.forEach((g, i) => {
      if (g && !known.has(i)) { known.set(i, g); emit('gamepadconnected', g); }
      else if (!g && known.has(i)) {
        const old = known.get(i); known.delete(i);
        emit('gamepaddisconnected', make(GP, { id: old.id, index: i, connected: false,
          mapping: 'standard', timestamp: performance.now(), axes: [0, 0, 0, 0], buttons: [], vibrationActuator: null }));
      }
    });
  }
  Object.defineProperty(Navigator.prototype, 'getGamepads', {
    configurable: true, writable: true, enumerable: true, value: function getGamepads() { return snapshot(); },
  });
  // Gli eventi originali parlano dei pad doppi: li fermiamo ed emettiamo i nostri.
  for (const t of ['gamepadconnected', 'gamepaddisconnected']) {
    window.addEventListener(t, (e) => {
      if (!e.isTrusted) return;
      e.stopImmediatePropagation();
      setTimeout(sync, 0);
    }, true);
  }
  setInterval(sync, 250);

  // Solo controller: mouse e tastiera (anche quelli simulati da Steam) non arrivano alla pagina,
  // cosi' Luna non passa ai comandi da mouse. Restano il tocco sullo schermo e Maiusc+Tab.
  let touched = -1e9;
  const swallow = (e) => {
    if (e.pointerType === 'touch') touched = performance.now();
    if (!state.padOnly || !e.isTrusted) return;
    if (e.pointerType === 'touch' || performance.now() - touched < 1000) return;
    if (e.type.startsWith('key') && (e.key === 'Shift' || (e.key === 'Tab' && e.shiftKey))) return;
    e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault();
  };
  for (const t of ['mousemove', 'mousedown', 'mouseup', 'mouseover', 'mouseout', 'mouseenter', 'mouseleave', 'click', 'dblclick', 'auxclick', 'contextmenu', 'wheel',
    'pointermove', 'pointerrawupdate', 'pointerdown', 'pointerup', 'pointerover', 'pointerout', 'pointerenter', 'pointerleave', 'keydown', 'keyup', 'keypress'])
    window.addEventListener(t, swallow, { capture: true, passive: false });

  // In Modalita' Gioco il sistema puo' dire "nessuna rete" anche quando c'e', e il sito si ferma.
  // Se la rete manca davvero le richieste falliscono comunque: l'indicazione non serve.
  Object.defineProperty(Navigator.prototype, 'onLine', { configurable: true, enumerable: true, get: () => true });
  window.addEventListener('offline', (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);

  // ---- statistiche dello stream ----
  const peers = new Set();
  let statsTimer = null, last = null;
  if (window.RTCPeerConnection) {
    const Native = window.RTCPeerConnection;
    window.RTCPeerConnection = new Proxy(Native, { construct(t, args, nt) {
      const pc = Reflect.construct(t, args, nt); peers.add(pc); return pc;
    } });
  }
  async function stats() {
    for (const pc of peers) {
      if (pc.connectionState === 'closed') { peers.delete(pc); continue; }
      let v = null, rtt = null;
      (await pc.getStats()).forEach((s) => {
        if (s.type === 'inbound-rtp' && s.kind === 'video') v = s;
        if (s.type === 'candidate-pair' && s.nominated && s.currentRoundTripTime != null) rtt = s.currentRoundTripTime;
      });
      if (!v) continue;
      const mbps = last && v.timestamp > last.t ? (v.bytesReceived - last.b) * 8 / (v.timestamp - last.t) / 1000 : 0;
      last = { t: v.timestamp, b: v.bytesReceived };
      return `${v.frameWidth || '?'}×${v.frameHeight || '?'}  ${Math.round(v.framesPerSecond || 0)} fps  ${mbps.toFixed(1)} Mbps  ` +
        `ping ${rtt == null ? '?' : Math.round(rtt * 1000)} ms  persi ${v.framesDropped || 0}  ${v.decoderImplementation || ''}`;
    }
    return 'nessuno stream attivo';
  }
  document.addEventListener(opts.channel, (e) => {
    let m; try { m = JSON.parse(e.detail); } catch { return; }
    if (m.out) return;
    for (const k of ['blocked', 'swap', 'allPads', 'hidden', 'padOnly']) if (k in m) state[k] = !!m[k];
    if ('stats' in m) {
      clearInterval(statsTimer); last = null;
      if (m.stats) statsTimer = setInterval(async () => {
        const text = await stats().catch(() => '');
        document.dispatchEvent(new CustomEvent(opts.channel, { detail: JSON.stringify({ out: text }) }));
      }, 1000);
    }
  });
}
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
