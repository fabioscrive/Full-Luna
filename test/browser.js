const { app, session } = require('electron'); const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
app.setPath('userData', fs.mkdtempSync(os.tmpdir() + '/mb-')); let logged = false;
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8');
  if (q.url === '/204') { if (logged) { r.statusCode = 204; return r.end(); } r.writeHead(302, { location: '/hotel' }); return r.end(); }
  if (q.url.startsWith('/enter')) { logged = q.url.includes('room=214'); return r.end('<title>Welcome</title><h1>Sign-in ' + (logged ? 'successful' : 'denied') + '</h1>'); }
  if (q.url === '/mail') return r.end('<title>Inbox</title><body style="margin:0"><a href="/confirm" target="_blank" style="display:block;height:100vh;font-size:40px">Approve sign-in</a>');
  if (q.url === '/confirm') return r.end('<title>Confirmed</title><p>ok</p>');
  if (!logged) return r.end('<title>Hotel</title><body style="margin:0;font:24px sans-serif;background:#fff"><form action="/enter"><h2 style="margin:0;height:80px">Test hotel: welcome</h2><input name="room" id="s" placeholder="Room number" style="display:block;width:100%;height:220px;font-size:40px"><button>Sign in</button></form>');
  r.end('<title>Site</title>hello'); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ok = (m) => console.log('ok', m);
srv.listen(0, '127.0.0.1', () => { const B = `http://127.0.0.1:${srv.address().port}`; app.miniTest = { check: B + '/204', portal: B + '/' }; app.fullLunaUrl = B + '/mail';
  app.whenReady().then(() => { for (const p of ['persist:luna', 'persist:mini', 'ui']) session.fromPartition(p).registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'browser-pad.js') }); });
  app.on('fullLuna-ready', (v) => setTimeout(() => run(B, v).then(() => { console.log('ALL OK'); app.exit(0); }, (e) => { console.log('FAILED', e); app.exit(1); }), 2500));
  require('../src/main.js'); });
async function run(B, v) {
  const m = require('../src/browser').test, S = process.env.SHOTS, js = (c) => m.cur.view.webContents.executeJavaScript(c, true);
  const all = () => !m.cur ? [{ webContents: v.wc }] : [{ webContents: v.wc }, m.bar, m.kb, ...m.tabs.map((t) => t.view)];
  const pad = (b = [], a = [0, 0, 0, 0]) => all().forEach((v) => v.webContents.send('fakepad', { b, a }));
  const tap = async (b) => { pad([b]); await wait(80); pad(); await wait(110); };
  const shot = async (n) => { if (!S) return; for (const [k, v] of [['bar', m.bar], ['page', m.cur.view], ['kb', m.kb]]) if (k !== 'kb' || m.kbOpen) fs.writeFileSync(`${S}/${n}-${k}.png`, (await v.webContents.capturePage()).toPNG()); };
  pad([10, 11]); await wait(700); pad(); await wait(150); assert(v.menuOpen); await tap(13); await tap(13); await tap(0); await wait(250); assert(v.browser && !v.menuOpen); ok('the browser opens from the Full-Luna menu');
  assert.equal(await v.wc.executeJavaScript('navigator.getGamepads()[0].buttons.some(b=>b.pressed)'), false); await shot('home');
  await wait(1800); assert.equal(await js('document.title'), 'Hotel'); ok('the sign-in page opens by itself');
  pad([], [0, -0.6, 0, 0]); await wait(200); pad(); await wait(60); assert(m.pos.on); const b = m.cur.view.getBounds(); m.pos.x = b.width / 2; m.pos.y = b.y + 180;
  await tap(0); await wait(300); assert(m.kbOpen); assert.equal(await js('document.activeElement.id'), 's'); ok('selecting the box opens the keyboard');
  await tap(13); await tap(12); await wait(50); // first row
  const press = async (t) => { for (let i = 0; i < 40; i++) { const c = await m.kb.webContents.executeJavaScript(`document.querySelector('.sel').textContent`); if (c === t) return tap(0); await tap(15); } throw new Error('key ' + t); };
  for (const c of '2194') await press(c); await tap(2); assert.equal(await js('s.value'), '219'); await tap(2); await tap(2); await press('1'); await press('4'); assert.equal(await js('s.value'), '214'); ok('number typed with the d-pad, X deletes'); await shot('keyboard');
  await tap(9); await wait(700); assert.match(await js('document.body.textContent'), /successful/); ok('Menu = Enter: sign-in successful'); assert(!m.kbOpen);
  await wait(1000); await shot('after');
  await tap(2); await wait(200); assert(m.kbOpen); const key = (k) => m.kb.webContents.executeJavaScript(`mini.key(${JSON.stringify(k)})`); for (const c of B.slice(7) + '/mail') await key(c); await wait(150);
  assert.equal(await m.bar.webContents.executeJavaScript('u.value'), B.slice(7) + '/mail'); await key('Enter'); await wait(700); assert.equal(await js('document.title'), 'Inbox'); ok('address typed in the bar');
  await tap(0); await wait(700); assert.equal(m.tabs.length, 2); assert.equal(await js('document.title'), 'Confirmed'); await shot('tabs'); ok('the confirmation link opens in a new tab');
  await tap(1); await wait(300); assert.equal(m.tabs.length, 1); assert.equal(await js('document.title'), 'Inbox'); ok('B goes back to the mail');
  await js(`document.body.innerHTML='<textarea id=t style="width:100vw;height:50vh"></textarea>';t.focus();0`); await tap(3); for (const c of ['P', '@', 'è', ' ', '€', '.']) await key(c); await wait(500); assert.equal(await js('t.value'), 'P@è €.'); await js(`t.value='';0`); const w='Perché è così €5 àèìòù, aXéYòZ!'; for (const c of w) await key(c); await wait(1500); assert.equal(await js('t.value'), w); ok('capitals, symbols and accents'); await tap(1); assert(!m.kbOpen);
  assert.equal(await js('typeof require+typeof mini'), 'undefinedundefined'); ok('web pages have no access to the commands');
  await js(`location.href='http://127.0.0.1:1/'`).catch(() => {}); await wait(700); assert.match(await js(`e.textContent`), /Can't open/); await shot('error'); ok('error page');
  await js(`location.href='${B}/mail'`); await wait(500); await m.bar.webContents.executeJavaScript("document.getElementById('f').click()"); await wait(200); await m.bar.webContents.executeJavaScript("document.querySelector('[data-do=home]').click()"); await wait(600);
  assert.match(await js(`document.getElementById('g').textContent`), /Inbox/); await shot('favorites'); ok('favorite saved on the home page');
  await js(`document.getElementById('a').click()`); await wait(300); assert(m.kbOpen); await tap(1); ok('Type an address');
  pad([10, 11]); await wait(1300); pad(); await wait(300); assert(!v.browser && !m.cur && !v.menuOpen); assert.equal(v.win.contentView.children.length, 1); ok('L3+R3 returns to Luna');
  app.fullLunaUrl = 'http://127.0.0.1:1/'; await v.wc.loadURL(app.fullLunaUrl).catch(() => {}); await wait(700); assert(v.error); if (S) fs.writeFileSync(S + '/nonetwork.png', (await v.wc.capturePage()).toPNG());
  await tap(3); await wait(500); assert(v.browser); assert.match(await js(`document.getElementById('g').textContent`), /Inbox/); ok('no network: Y opens the browser, favorites still there');
  app.fullLunaUrl = B + '/mail'; await m.bar.webContents.executeJavaScript("document.querySelector('[data-do=quit]').click()"); await wait(700); assert(!v.browser && !v.error); ok('browser closed, Luna reloads');
  await tap(0); await wait(200); pad([0]); await wait(60); assert(await v.wc.executeJavaScript('navigator.getGamepads()[0].buttons[0].pressed')); pad(); ok('the gamepad returns to Luna');
}
