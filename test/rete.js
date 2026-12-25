// Rete segnalata assente, rete che torna dopo l'avvio, chiusura che si inceppa.
const { app, session } = require('electron'); const http = require('http'), fs = require('fs'), os = require('os'), assert = require('assert');
const d = fs.mkdtempSync(os.tmpdir() + '/rt-'); app.setPath('userData', d); const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end('<title>sito</title>ciao'); });
srv.listen(0, '127.0.0.1', () => { const port = srv.address().port; srv.close(); app.fullLunaUrl = `http://127.0.0.1:${port}/`;
  app.on('fullLuna-ready', async (v) => { try {
    await wait(3500); assert(v.error); console.log('ok senza rete: schermata di errore');
    srv.listen(port, '127.0.0.1'); await wait(5500); assert(!v.error); assert.equal(v.wc.getTitle(), 'sito'); console.log('ok la rete torna: si ricarica da solo');
    v.wc.debugger.attach(); await v.wc.debugger.sendCommand('Network.enable'); await v.wc.debugger.sendCommand('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }); await wait(300);
    assert.equal(await v.wc.executeJavaScript('navigator.onLine'), true); console.log('ok il sito non si crede offline');
    console.log(fs.readFileSync(d + '/avvio.txt', 'utf8').trim()); app.on('quit', () => { const t = Date.now(); while (Date.now() - t < 15000); }); console.log('chiudo, inceppata apposta'); require('electron').app.quit();
  } catch (e) { console.log('FALLITO', e); app.exit(1); } });
  require('../src/main.js'); });
