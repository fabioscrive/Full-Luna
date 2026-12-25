// Opens the keyboard when a text box is selected (inside frames too).
const editable = (el) => !!el && (el.isContentEditable || el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(button|submit|reset|checkbox|radio|range|color|file|image|hidden)$/.test(el.type)));
addEventListener('pointerup', (e) => { if (e.isTrusted) setTimeout(() => ipcRenderer.send('edit', editable(document.activeElement?.shadowRoot?.activeElement || document.activeElement)), 60); }, true);
addEventListener('resize', () => { const a = document.activeElement; if (editable(a)) a.scrollIntoView({ block: 'center' }); });
if (window === window.top && location.protocol === 'file:') contextBridge.exposeInMainWorld('mini', { send: (m) => ipcRenderer.send('home', m), on: (f) => ipcRenderer.on('home', (_e, d) => f(d)) });
