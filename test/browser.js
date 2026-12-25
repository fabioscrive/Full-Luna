const { app, session } = require('electron'); const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
app.setPath('userData', fs.mkdtempSync(os.tmpdir() + '/mb-')); let logged = false;
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8');
  if (q.url === '/204') { if (logged) { r.statusCode = 204; return r.end(); } r.writeHead(302, { location: '/hotel' }); return r.end(); }
  if (q.url.startsWith('/entra')) { logged = q.url.includes('stanza=214'); return r.end('<title>Benvenuto</title><h1>Accesso ' + (logged ? 'riuscito' : 'negato') + '</h1>'); }
  if (q.url === '/posta') return r.end('<title>Posta</title><body style="margin:0"><a href="/conferma" target="_blank" style="display:block;height:100vh;font-size:40px">Autorizza accesso</a>');
  if (q.url === '/conferma') return r.end('<title>Confermato</title><p>ok</p>');
  if (!logged) return r.end('<title>Hotel</title><body style="margin:0;font:24px sans-serif;background:#fff"><form action="/entra"><h2 style="margin:0;height:80px">Hotel di prova: benvenuto</h2><input name="stanza" id="s" placeholder="Numero di stanza" style="display:block;width:100%;height:220px;font-size:40px"><button>Accedi</button></form>');
  r.end('<title>Sito</title>ciao'); });
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ok = (m) => console.log('ok', m);
srv.listen(0, '127.0.0.1', () => { const B = `http://127.0.0.1:${srv.address().port}`; app.miniTest = { check: B + '/204', portal: B + '/' }; app.fullLunaUrl = B + '/posta';
  app.whenReady().then(() => { for (const p of ['persist:luna', 'persist:mini', 'interfaccia']) session.fromPartition(p).registerPreloadScript({ type: 'frame', filePath: path.join(__dirname, 'browser-pad.js') }); });
  app.on('fullLuna-ready', (v) => setTimeout(() => run(B, v).then(() => { console.log('TUTTO OK'); app.exit(0); }, (e) => { console.log('FALLITO', e); app.exit(1); }), 2500));
  require('../src/main.js'); });
async function run(B, v) {
  const m = require('../src/browser').test, S = process.env.SHOTS, js = (c) => m.cur.view.webContents.executeJavaScript(c, true);
  const all = () => !m.cur ? [{ webContents: v.wc }] : [{ webContents: v.wc }, m.bar, m.kb, ...m.tabs.map((t) => t.view)];
  const pad = (b = [], a = [0, 0, 0, 0]) => all().forEach((v) => v.webContents.send('fakepad', { b, a }));
  const tap = async (b) => { pad([b]); await wait(80); pad(); await wait(110); };
  const shot = async (n) => { if (!S) return; for (const [k, v] of [['bar', m.bar], ['page', m.cur.view], ['kb', m.kb]]) if (k !== 'kb' || m.kbOpen) fs.writeFileSync(`${S}/${n}-${k}.png`, (await v.webContents.capturePage()).toPNG()); };
  pad([10, 11]); await wait(700); pad(); await wait(150); assert(v.menuOpen); await tap(13); await tap(13); await tap(0); await wait(250); assert(v.browser && !v.menuOpen); ok('dal menu di Full-Luna si apre il browser');
  assert.equal(await v.wc.executeJavaScript('navigator.getGamepads()[0].buttons.some(b=>b.pressed)'), false); await shot('home');
  await wait(1800); assert.equal(await js('document.title'), 'Hotel'); ok('la pagina di accesso si apre da sola');
  pad([], [0, -0.6, 0, 0]); await wait(200); pad(); await wait(60); assert(m.pos.on); const b = m.cur.view.getBounds(); m.pos.x = b.width / 2; m.pos.y = b.y + 180;
  await tap(0); await wait(300); assert(m.kbOpen); assert.equal(await js('document.activeElement.id'), 's'); ok('tocco sulla casella: si apre la tastiera');
  await tap(13); await tap(12); await wait(50); // prima riga
  const press = async (t) => { for (let i = 0; i < 40; i++) { const c = await m.kb.webContents.executeJavaScript(`document.querySelector('.sel').textContent`); if (c === t) return tap(0); await tap(15); } throw new Error('tasto ' + t); };
  for (const c of '2194') await press(c); await tap(2); assert.equal(await js('s.value'), '219'); await tap(2); await tap(2); await press('1'); await press('4'); assert.equal(await js('s.value'), '214'); ok('numero scritto con la croce, X cancella'); await shot('tastiera');
  await tap(9); await wait(700); assert.match(await js('document.body.textContent'), /riuscito/); ok('Menu = Invio: accesso riuscito'); assert(!m.kbOpen);
  await wait(1000); await shot('dopo');
  await tap(2); await wait(200); assert(m.kbOpen); const key = (k) => m.kb.webContents.executeJavaScript(`mini.key(${JSON.stringify(k)})`); for (const c of B.slice(7) + '/posta') await key(c); await wait(150);
  assert.equal(await m.bar.webContents.executeJavaScript('u.value'), B.slice(7) + '/posta'); await key('Enter'); await wait(700); assert.equal(await js('document.title'), 'Posta'); ok('indirizzo scritto dalla barra');
  await tap(0); await wait(700); assert.equal(m.tabs.length, 2); assert.equal(await js('document.title'), 'Confermato'); await shot('schede'); ok('il link di conferma si apre in una nuova scheda');
  await tap(1); await wait(300); assert.equal(m.tabs.length, 1); assert.equal(await js('document.title'), 'Posta'); ok('B torna alla posta');
  await js(`document.body.innerHTML='<textarea id=t style="width:100vw;height:50vh"></textarea>';t.focus();0`); await tap(3); for (const c of ['P', '@', 'è', ' ', '€', '.']) await key(c); await wait(500); assert.equal(await js('t.value'), 'P@è €.'); await js(`t.value='';0`); const w='Perché è così €5 àèìòù, aXéYòZ!'; for (const c of w) await key(c); await wait(1500); assert.equal(await js('t.value'), w); ok('maiuscole, simboli e accenti'); await tap(1); assert(!m.kbOpen);
  assert.equal(await js('typeof require+typeof mini'), 'undefinedundefined'); ok('le pagine web non hanno accesso ai comandi');
  await js(`location.href='http://127.0.0.1:1/'`).catch(() => {}); await wait(700); assert.match(await js(`e.textContent`), /Non riesco/); await shot('errore'); ok('pagina di errore');
  await js(`location.href='${B}/posta'`); await wait(500); await m.bar.webContents.executeJavaScript("document.getElementById('f').click()"); await wait(200); await m.bar.webContents.executeJavaScript("document.querySelector('[data-do=home]').click()"); await wait(600);
  assert.match(await js(`document.getElementById('g').textContent`), /Posta/); await shot('preferiti'); ok('preferito salvato nella pagina iniziale');
  await js(`document.getElementById('a').click()`); await wait(300); assert(m.kbOpen); await tap(1); ok('Scrivi un indirizzo');
  pad([10, 11]); await wait(1300); pad(); await wait(300); assert(!v.browser && !m.cur && !v.menuOpen); assert.equal(v.win.contentView.children.length, 1); ok('L3+R3 torna a Luna');
  app.fullLunaUrl = 'http://127.0.0.1:1/'; await v.wc.loadURL(app.fullLunaUrl).catch(() => {}); await wait(700); assert(v.error); if (S) fs.writeFileSync(S + '/senzarete.png', (await v.wc.capturePage()).toPNG());
  await tap(3); await wait(500); assert(v.browser); assert.match(await js(`document.getElementById('g').textContent`), /Posta/); ok('senza rete: Y apre il browser, preferiti ancora li');
  app.fullLunaUrl = B + '/posta'; await m.bar.webContents.executeJavaScript("document.querySelector('[data-do=quit]').click()"); await wait(700); assert(!v.browser && !v.error); ok('chiuso il browser, Luna si ricarica');
  await tap(0); await wait(200); pad([0]); await wait(60); assert(await v.wc.executeJavaScript('navigator.getGamepads()[0].buttons[0].pressed')); pad(); ok('il pad torna a Luna');
}
