'use strict';
/*
 * The heart of the controls. The same function runs in two worlds:
 *  - role "lib":   in the preload, to read the gamepad (menu, cursor);
 *  - role "patch": inside the page, where it replaces navigator.getGamepads.
 * It is serialized: it must NOT use anything defined outside itself.
 */
function padShim(opts) {
  const native = navigator.getGamepads.bind(navigator);
  const state = { blocked: !!opts.blocked, swap: !!opts.swap, allPads: !!opts.allPads, arm: !!opts.arm, hidden: !!opts.hidden, padOnly: !!opts.padOnly };
  const ghost = new Map();     // triggers that have not reported a real value yet
  const slots = [];            // physical gamepad key -> stable index seen by Luna
  let virtualUsed = false, physicalUsed = false;
  const latch = new Set();     // buttons still held when the menu closes

  const ids = (id) => {
    const m = /Vendor:\s*([0-9a-f]{4})\s+Product:\s*([0-9a-f]{4})/i.exec(id) ||
              /^([0-9a-f]{4})-([0-9a-f]{4})-/i.exec(id);
    return m ? [m[1].toLowerCase(), m[2].toLowerCase()] : ['', ''];
  };
  const isVirtual = (p) => { const [v, d] = ids(p.id); return v === '28de' && d === '11ff'; };
  const keyOf = (p) => p.index + '|' + p.id;
  const active = (p) => p.buttons.some((b) => b.pressed);

  // With Steam Input on, Chromium sees BOTH the real gamepad AND Steam's virtual one:
  // every press arrives twice, or Luna latches onto the silent one. We keep one.
  function select(raw) {
    const pads = raw.filter((p) => p && p.connected && p.buttons.length >= 4);
    if (state.allPads) return pads;
    const virt = pads.filter(isVirtual), phys = pads.filter((p) => !isVirtual(p));
    if (!virt.length || !phys.length) return pads;
    if (virt.some(active)) virtualUsed = true;
    else if (!virtualUsed && phys.some(active)) physicalUsed = true;
    return !virtualUsed && physicalUsed ? phys : virt;
  }

  // Maps a "raw" gamepad (xpad driver order) to the W3C standard layout.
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
    // Armada OS: Steam's virtual gamepad may lose stick presses (L3, R3).
    // With a single player we also read them from the real gamepad, if its button order is known.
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

  // ---- inside the page ----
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
    if (!state.hidden) for (const r of read()) out[r.index] = wrap(r);   // mouse only: for Luna there is no gamepad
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
  // The original events report duplicate gamepads: we stop them and emit our own.
  for (const t of ['gamepadconnected', 'gamepaddisconnected']) {
    window.addEventListener(t, (e) => {
      if (!e.isTrusted) return;
      e.stopImmediatePropagation();
      setTimeout(sync, 0);
    }, true);
  }
  setInterval(sync, 250);

  // Controller only: mouse and keyboard (including those simulated by Steam) do not reach the page,
  // so Luna does not switch to mouse controls. Screen touches and Shift+Tab still work.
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

  // In Gaming Mode the system may report "no network" even when there is one, and the site stops.
  // If the network is really missing, requests fail anyway: the flag is not needed.
  Object.defineProperty(Navigator.prototype, 'onLine', { configurable: true, enumerable: true, get: () => true });
  window.addEventListener('offline', (e) => { if (e.isTrusted) e.stopImmediatePropagation(); }, true);

  // ---- stream statistics ----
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
        `ping ${rtt == null ? '?' : Math.round(rtt * 1000)} ms  dropped ${v.framesDropped || 0}  ${v.decoderImplementation || ''}`;
    }
    return 'no active stream';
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
module.exports = { padShim };
