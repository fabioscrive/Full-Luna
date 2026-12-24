'use strict';
// Prove del filtro/normalizzatore con pad finti, senza Electron.
const assert = require('assert'); const vm = require('vm'); const path = require('path');
const { padShim } = require(path.join(__dirname, '../src/shim.js'));
const btns = (n, on = []) => Array.from({ length: n }, (_, i) => ({ pressed: on.includes(i), value: on.includes(i) ? 1 : 0 }));
const pad = (index, id, o = {}) => ({ index, id, connected: true, mapping: 'standard', timestamp: 1, axes: [0, 0, 0, 0], buttons: btns(17), ...o });
const STEAM = 'Microsoft X-Box 360 pad 0 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)', XBOX = 'Xbox Pad (STANDARD GAMEPAD Vendor: 045e Product: 0b13)';
function env(opts = {}) {
  const w = new EventTarget(); const doc = new EventTarget(); const e = { pads: [] };
  class Navigator { getGamepads() { return e.pads; } }
  class Gamepad {} class GamepadButton {}
  Object.assign(w, { Gamepad, GamepadButton });
  const timers = [];
  const ctx = vm.createContext({ window: w, document: doc, navigator: new Navigator(), Navigator, Event, CustomEvent, performance, console,
    setTimeout, clearInterval() {}, setInterval: (f) => timers.push(f) });
  e.lib = vm.runInContext(`(${padShim})`, ctx)({ role: 'patch', channel: 'c', ...opts });
  e.get = () => [...ctx.navigator.getGamepads()]; e.w = w; e.tick = () => timers.forEach((f) => f()); e.Gamepad = Gamepad;
  e.msg = (m) => doc.dispatchEvent(new CustomEvent('c', { detail: JSON.stringify(m) }));
  return e;
}
let n = 0; const t = (name, f) => { f(); n++; console.log('ok', name); };
t('pad vero + pad Steam: ne resta uno, a indice 0', () => { const e = env(); e.pads = [pad(0, XBOX, { buttons: btns(17, [0]) }), pad(1, STEAM, { buttons: btns(17, [0]) })];
  const g = e.get().filter(Boolean); assert.equal(g.length, 1); assert.equal(g[0].index, 0); assert(g[0].buttons[0].pressed); assert(g[0] instanceof e.Gamepad); assert.match(g[0].id, /045e/); });
t('pad Steam muto: passa quello vero', () => { const e = env(); e.pads = [pad(0, XBOX, { buttons: btns(17, [2]) }), pad(1, STEAM)]; const g = e.get().filter(Boolean); assert.equal(g.length, 1); assert(g[0].buttons[2].pressed); });
t('due pad Steam: due giocatori', () => { const e = env(); e.pads = [pad(0, XBOX), pad(1, STEAM), pad(2, STEAM)]; assert.equal(e.get().filter(Boolean).length, 2); });
t('indice stabile se un pad si stacca', () => { const e = env(); e.pads = [pad(0, STEAM), pad(1, STEAM)]; e.get(); e.pads = [null, pad(1, STEAM)]; const g = e.get(); assert.equal(g[0], null); assert.equal(g[1].index, 1); });
t('pad grezzo: croce, grilletti, stick destro', () => { const e = env(); const raw = (axes, on) => pad(0, 'x (Vendor: 1234 Product: 5678)', { mapping: '', axes, buttons: btns(11, on) });
  e.pads = [raw([0, 0, 0, 0, 0, 0, 0, 0], [])]; assert.equal(e.get()[0].buttons[6].value, 0, 'grilletto fantasma');
  e.pads = [raw([0, 0, 1, 0.5, -0.5, -1, 0, -1], [7, 9])]; const g = e.get()[0]; assert.equal(g.buttons[6].value, 1); assert.equal(g.buttons[7].value, 0); assert(g.buttons[12].pressed && g.buttons[9].pressed && g.buttons[10].pressed); assert.deepEqual([...g.axes], [0, 0, 0.5, -0.5]); assert.equal(g.mapping, 'standard'); });
t('Armada: L3 e R3 dal pad vero se quello di Steam non li ha', () => { for (const arm of [true, false]) { const e = env({ arm }); e.pads = [pad(0, XBOX, { buttons: btns(17, [0, 10]) }), pad(1, STEAM, { buttons: btns(17, [2]) })]; const g = e.get().filter(Boolean); assert.equal(g.length, 1); assert.equal(g[0].buttons[10].pressed, arm); assert(!g[0].buttons[0].pressed && g[0].buttons[2].pressed); } });
t('scambio A/B', () => { const e = env({ swap: true }); e.pads = [pad(0, STEAM, { buttons: btns(17, [0]) })]; assert(e.get()[0].buttons[1].pressed && !e.get()[0].buttons[0].pressed); });
t('menu aperto: gioco fermo, e il tasto di chiusura non passa', () => { const e = env(); e.pads = [pad(0, STEAM, { buttons: btns(17, [1]), axes: [1, 0, 0, 0] })];
  e.msg({ blocked: true }); let g = e.get()[0]; assert(!g.buttons[1].pressed); assert.equal(g.axes[0], 0); e.msg({ blocked: false }); assert(!e.get()[0].buttons[1].pressed);
  e.pads = [pad(0, STEAM)]; e.get(); e.pads = [pad(0, STEAM, { buttons: btns(17, [1]) })]; assert(e.get()[0].buttons[1].pressed); });
t('eventi di connessione e distacco', () => { const e = env(); const log = []; for (const k of ['gamepadconnected', 'gamepaddisconnected']) e.w.addEventListener(k, (ev) => log.push(k + ev.gamepad.index));
  e.pads = [pad(0, XBOX), pad(1, STEAM)]; e.tick(); e.tick(); e.pads = []; e.tick(); assert.deepEqual(log, ['gamepadconnected0', 'gamepaddisconnected0']); });
console.log(n + ' prove superate');
