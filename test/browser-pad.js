// ONLY for tests: a fake gamepad, driven by the test, in both page worlds.
const { ipcRenderer, contextBridge } = require('electron'); let s = { b: [], a: [0, 0, 0, 0] }; ipcRenderer.on('fakepad', (_e, x) => { s = x; });
Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, value: () => [{ index: 0, id: 'X (STANDARD GAMEPAD Vendor: 28de Product: 11ff)', connected: true, mapping: 'standard', timestamp: 1, axes: s.a, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: s.b.includes(i), value: +s.b.includes(i) })) }] });
contextBridge.executeInMainWorld({ func: () => { let s = { b: [], a: [0, 0, 0, 0] }; document.addEventListener('fakepad', (e) => { s = JSON.parse(e.detail); });
  Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, writable: true, value: () => [{ index: 0, id: 'X (STANDARD GAMEPAD Vendor: 28de Product: 11ff)', connected: true, mapping: 'standard', timestamp: 1, axes: s.a, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: s.b.includes(i), value: +s.b.includes(i) })) }] }); } });
ipcRenderer.on('fakepad', (_e, x) => document.dispatchEvent(new CustomEvent('fakepad', { detail: JSON.stringify(x) })));
