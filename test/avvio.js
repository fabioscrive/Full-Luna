// Avvio con una pagina visibile subito ma con una risorsa che non finisce mai; e recupero dopo un blocco.
// Uso: electron test/avvio.js <cartella dati>
const { app } = require('electron'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dir = process.argv.find((a) => a.startsWith('--dati=')).slice(7);
app.setPath('userData', dir); app.fullLunaArm = true;
const s = http.createServer((q, r) => { if (q.url === '/lento') return; r.setHeader('content-type', 'text/html'); r.end('<title>x</title>pronta<img src="/lento">'); });
s.listen(0, '127.0.0.1', () => { app.fullLunaUrl = `http://127.0.0.1:${s.address().port}/`; const t = Date.now();
  app.on('fullLuna-ready', (v) => { const i = setInterval(() => { if (v.splash) return; clearInterval(i);
    console.log(`luna tolta dopo ${((Date.now() - t) / 1000).toFixed(1)} s, video ${(() => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'impostazioni.json'))).video; } catch { return '?'; } })()}, in-corso ${fs.existsSync(path.join(dir, 'in-corso'))}`);
    process.kill(process.pid, 'SIGTERM'); }, 50); });
  require(process.env.MAIN || '../src/main.js'); });
