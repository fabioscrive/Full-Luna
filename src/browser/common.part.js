const { ipcRenderer, contextBridge } = require('electron');
if (window === window.top) {
  const lib = padShim({ role: 'lib', arm: true });
  let busy = false;
  setInterval(() => {
    const p = lib.read()[0]; if (!p) return;
    const live = p.b.some((v) => v > 0.1) || p.a.slice(0, 4).some((v) => Math.abs(v) > 0.12);
    if (live || busy) ipcRenderer.send('pad', { b: p.b.slice(0, 17), a: p.a.slice(0, 4) });
    busy = live;
  }, 16);
  let dot = null;
  ipcRenderer.on('cursor', (_e, c) => {
    if (!c) { if (dot) dot.remove(); return; }
    if (!dot) { dot = document.createElement('div'); dot.setAttribute('popover', 'manual');
      Object.assign(dot.style, { position: 'fixed', inset: 'auto', margin: '0', padding: '0', border: '0', width: '22px', height: '22px', boxSizing: 'border-box', borderRadius: '50%', background: '#ffb84d', outline: '3px solid #10151c', transform: 'translate(-50%,-50%)', pointerEvents: 'none' }); }
    if (!dot.isConnected && document.documentElement) { document.documentElement.append(dot); try { dot.showPopover(); } catch {} }
    dot.style.left = c.x / c.z + 'px'; dot.style.top = c.y / c.z + 'px';
  });
}
