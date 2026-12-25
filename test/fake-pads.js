// TEST-ONLY preload: simulates a real gamepad + Steam's virtual gamepad in both worlds.
const { contextBridge } = require('electron');
function fake() {
  Object.defineProperty(Navigator.prototype, 'getGamepads', { configurable: true, writable: true, value() {
    const d = JSON.parse((document.documentElement && document.documentElement.dataset.pad) || '{"b":[],"a":[0,0,0,0]}');
    const mk = (index, id) => ({ index, id, connected: true, mapping: 'standard', timestamp: performance.now(), axes: d.a, buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: d.b.includes(i), value: d.b.includes(i) ? 1 : 0 })) });
    if (d.none) return []; return [mk(0, 'Xbox (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'), mk(1, 'X360 (STANDARD GAMEPAD Vendor: 28de Product: 11ff)')];
  } });
}
fake(); contextBridge.executeInMainWorld({ func: fake });
