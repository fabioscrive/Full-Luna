'use strict';
const { app, session } = require('electron'); const http = require('http'); const fs = require('fs'); const path = require('path'); const assert = require('assert'); const os = require('os');
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pl-')));
const page = `<!doctype html><title>finta Luna</title><style>body{margin:0;background:#223;color:#fff;font:20px sans-serif}video{width:100vw;height:100vh;object-fit:cover;display:block}button{position:absolute;left:600px;top:380px;width:120px;height:60px}</style>
<video id=v autoplay muted></video><button onclick="window.clicks=(window.clicks||0)+1">Gioca</button><iframe id=f src="/frame" style="position:absolute;right:0;bottom:0;width:200px;height:100px"></iframe>
<script>window.keys=[];addEventListener('keydown',e=>keys.push((e.shiftKey?'Shift+':'')+e.key));window.conn=0;addEventListener('gamepadconnected',()=>conn++);
const c=document.createElement('canvas');c.width=1280;c.height=720;const x=c.getContext('2d');setInterval(()=>{x.fillStyle='hsl('+(Date.now()/20%360)+' 50% 30%)';x.fillRect(0,0,1280,720)},33);
(async()=>{const a=new RTCPeerConnection,b=new RTCPeerConnection;a.onicecandidate=e=>b.addIceCandidate(e.candidate);b.onicecandidate=e=>a.addIceCandidate(e.candidate);b.ontrack=e=>v.srcObject=e.streams[0];
const s=c.captureStream(30);a.addTrack(s.getTracks()[0],s);await a.setLocalDescription();await b.setRemoteDescription(a.localDescription);await b.setLocalDescription();await a.setRemoteDescription(b.localDescription)})()</script>`;
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(q.url === '/frame' ? '<!doctype html>cornice' : q.url.startsWith('/ap/') ? '<!doctype html><title>Accesso finto</title><body style="font:24px sans-serif;height:3000px"><input id=i style="position:absolute;left:560px;top:380px;width:200px;height:50px">' : page); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
app.on('will-quit', () => srv.close());
srv.listen(0, '127.0.0.1', () => {
  app.fullLunaUrl = `http://127.0.0.1:${srv.address().port}/`;
  app.whenReady().then(() => session.fromPartition('persist:luna').registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'fake-pads.js') }));
  app.on('fullLuna-ready', (v) => run(v).then(() => { console.log('E2E superato'); app.exit(0); }, (e) => { console.error('E2E FALLITO', e); app.exit(1); }));
  require('../src/main.js');
});
async function run(v) {
  const { wc } = v; const js = (s) => wc.executeJavaScript(s, true); const ok = (m) => console.log('ok', m);
  const pad = (b = [], a = [0, 0, 0, 0]) => js(`document.documentElement.dataset.pad=${JSON.stringify(JSON.stringify({ b, a }))};0`);
  const tap = async (...b) => { await pad(b); await wait(90); await pad(); await wait(90); };
  const shot = async (n) => { if (process.env.SHOTS) { const i = await v.win.capturePage(); fs.writeFileSync(path.join(process.env.SHOTS, n + '.png'), i.toPNG()); const m = await v.menu.webContents.capturePage(); if (v.menuOpen) fs.writeFileSync(path.join(process.env.SHOTS, n + '-menu.png'), m.toPNG()); } };
  await wait(1000); assert(v.splash); if (process.env.SHOTS) fs.writeFileSync(process.env.SHOTS + '/avvio.png', (await v.splash.webContents.capturePage()).toPNG()); await wait(2500); assert(!v.splash); ok('schermata di avvio mostrata e tolta');
  console.log('UA', await js('navigator.userAgent'));
  assert(!/Electron|fullLuna/i.test(await js('navigator.userAgent')));
  console.log('codec', await js(`[...new Set(RTCRtpReceiver.getCapabilities('video').codecs.map(c=>c.mimeType))].join()`));
  assert(await js(`RTCRtpReceiver.getCapabilities('video').codecs.some(c=>c.mimeType==='video/H264')`)); ok('H.264 presente');
  assert.equal(await js('typeof require + typeof process'), 'undefinedundefined'); ok('pagina isolata da Node');
  assert.equal(await js('navigator.getGamepads().filter(Boolean).length'), 1); assert.equal(await js('conn'), 1); ok('un solo pad e un solo evento');
  const fr = wc.mainFrame.frames[0]; assert.equal(await fr.executeJavaScript('navigator.getGamepads().filter(Boolean).length'), 1); ok('filtro attivo anche negli iframe');
  await pad([0]); await wait(50); assert(await js('navigator.getGamepads()[0].buttons[0].pressed')); await pad(); ok('A arriva al gioco');
  await pad([10, 11]); await wait(800); assert(v.menuOpen); await pad(); await wait(150); ok('L3+R3 apre il menu');
  await pad([0], [1, 0, 0, 0]); assert.equal(await js('navigator.getGamepads()[0].axes[0]'), 0); await wait(90); await pad(); await wait(150);
  // A ha confermato "Riprendi"
  assert(!v.menuOpen); ok('nel menu il gioco non riceve nulla; A su Riprendi chiude');
  await pad([10, 11]); await wait(800); await pad(); await wait(150); await shot('menu'); await tap(13); await tap(0); await wait(200);
  assert(!v.menuOpen); assert((await js('keys')).includes('Shift+Tab'), JSON.stringify(await js('keys'))); ok('Menu di Luna invia Shift+Tab');
  const { ipcMain: ipc0 } = require('electron'); const menu0 = (id) => ipc0.emit('pl:act', { sender: v.menu.webContents }, id);
  // modalita' esclusive
  await js(`window.ev=[];for(const t of ['mousemove','mousedown','keydown'])addEventListener(t,e=>ev.push(t+(e.key||'')));0`);
  const real = async () => { await js('ev.length=0'); wc.sendInputEvent({ type: 'mouseMove', x: 50, y: 60 }); wc.sendInputEvent({ type: 'mouseDown', x: 50, y: 60, button: 'left', clickCount: 1 }); wc.sendInputEvent({ type: 'mouseUp', x: 50, y: 60, button: 'left', clickCount: 1 }); wc.sendInputEvent({ type: 'keyDown', keyCode: 'Down' }); wc.sendInputEvent({ type: 'keyUp', keyCode: 'Down' }); await wait(150); return js('ev.join()'); };
  assert.match(await real(), /mousemove.*mousedown.*keydownArrowDown/); ok('automatici: mouse e tastiera passano');
  menu0('mode'); await wait(150); assert.equal(await real(), ''); await pad([0]); await wait(50); assert(await js('navigator.getGamepads()[0].buttons[0].pressed')); await pad(); ok('solo controller: mouse e tastiera bloccati, pad attivo');
  menu0('lunaMenu'); await wait(200); assert.match(await js('ev.join()'), /keydownTab/); ok('Maiusc+Tab passa comunque');
  await pad([8, 9]); await wait(750); await pad(); await wait(400); assert(v.cursor); assert.equal(await js('navigator.getGamepads().filter(Boolean).length'), 0); assert.match(await real(), /mousedown/); ok('Visualizza+Menu: solo mouse, il pad sparisce per Luna');
  await js('ev.length=0'); await tap(1); assert.match(await js('ev.join()'), /keydownEscape/); ok('in Luna B vale Esc');
  const { x, y } = { x: 660, y: 410 }; const size = await js('[innerWidth,innerHeight]'); console.log('viewport', size);
  await pad([], [0.5, 0, 0, 0]); await wait(60); await pad(); await wait(100); const over = await js(`(()=>{const b=document.querySelector('button');b.style.left='0';b.style.top='0';b.style.width='100vw';b.style.height='100vh';return 1})()`);
  await tap(0); assert.equal(await js('clicks'), 1); ok('A clicca una volta sola col cursore');
  await js(`document.querySelector('button').removeAttribute('style')`);
  for (let i = 0; i < 6; i++) await wc.executeJavaScript('0');
  const { ipcMain } = require('electron'); const fakeMenu = (id) => ipcMain.emit('pl:act', { sender: v.menu.webContents }, id);
  fakeMenu('stats'); await wait(2600); await shot('stats'); fakeMenu('stats');
  fakeMenu('zoom'); await wait(200); assert.equal(wc.getZoomFactor(), 1.25); ok('zoom'); for (let i = 0; i < 3; i++) fakeMenu('zoom');
  fakeMenu('mode'); await wait(100);
  await wc.loadURL(app.fullLunaUrl + 'ap/signin'); await wait(500); assert(v.cursor); ok('pagina di accesso: cursore automatico');
  await wc.loadURL(app.fullLunaUrl); await wait(500); assert(!v.cursor); ok('di nuovo in Luna: cursore spento');
  const u = app.fullLunaUrl; app.fullLunaUrl = 'http://127.0.0.1:1/'; await wc.loadURL(app.fullLunaUrl).catch(() => {}); await wait(800); assert(v.error); await shot('errore');
  app.fullLunaUrl = u; await tap(0); await wait(1500); assert(!v.error); assert.equal(await wc.getTitle(), 'finta Luna'); ok('senza rete: errore, A riprova');
  console.log('permessi', await js(`Promise.all(['keyboard-lock','pointer-lock'].map(n=>navigator.permissions.query({name:n}).then(r=>n+'='+r.state,e=>n+' '+e.message))).then(r=>r.join(' '))`));
  console.log('blocchi', await js(`(async()=>{const r=[];await document.documentElement.requestFullscreen().catch(e=>r.push('fs '+e));await navigator.keyboard.lock().then(()=>r.push('tastiera ok'),e=>r.push('tastiera '+e));await Promise.resolve(document.body.requestPointerLock()).then(()=>r.push('mouse ok'),e=>r.push('mouse '+e));document.exitPointerLock();return r.join(' | ')})()`)); await js('document.exitFullscreen()');
  const diag = () => js(`[...document.querySelectorAll('[popover]')].map(e=>e.textContent).join('|')`);
  await wc.loadURL(app.fullLunaUrl); await js(`document.documentElement.dataset.pad='{"none":1,"b":[],"a":[0,0,0,0]}';0`); await wait(600);
  fakeMenu('padTest'); await pad([3]); await wait(700); assert.match(await diag(), /PROVA PAD[^]*tasti 3[^]*Passati a Luna: 1/); await shot('provapad'); fakeMenu('padTest'); await wait(500); assert.equal(await diag(), ''); await pad(); ok('prova pad');
  console.log('webgl', await js(`!!document.createElement('canvas').getContext('webgl')`));
  await pad([16]); await wait(1300); assert(v.menuOpen); await pad(); await wait(150); await tap(1); assert(!v.menuOpen); ok('tasto guida tenuto apre il menu');
  await js(`addEventListener('beforeunload',e=>{e.preventDefault();e.returnValue='x'});0`);
  await wc.loadURL(app.fullLunaUrl); await wait(500); assert.equal(await js('conn>=0'), true); ok('home raggiungibile anche con la conferma di uscita');
  await js(`addEventListener('beforeunload',e=>{e.preventDefault();e.returnValue='x'});0`);
  console.log('E2E superato, ora L3+R3 per 3 secondi'); if (process.env.USCITA_PAD) await pad([10, 11]); else process.kill(process.pid, 'SIGTERM'); await wait(5000); throw new Error('SIGTERM non chiude');
}
