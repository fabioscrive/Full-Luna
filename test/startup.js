// Startup with a page visible right away but with a resource that never finishes; and recovery after a freeze.
// Usage: electron test/startup.js --data=<data folder>
const { app } = require('electron'); const http = require('http'); const fs = require('fs'); const path = require('path');
const dir = process.argv.find((a) => a.startsWith('--data=')).slice(7);
app.setPath('userData', dir); app.fullLunaArm = true;
const s = http.createServer((q, r) => { if (q.url === '/slow') return; r.setHeader('content-type', 'text/html'); r.end('<title>x</title>ready<img src="/slow">'); });
s.listen(0, '127.0.0.1', () => { app.fullLunaUrl = `http://127.0.0.1:${s.address().port}/`; const t = Date.now();
  app.on('fullLuna-ready', (v) => { const i = setInterval(() => { if (v.splash) return; clearInterval(i);
    console.log(`splash removed after ${((Date.now() - t) / 1000).toFixed(1)} s, video ${(() => { try { return JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'))).video; } catch { return '?'; } })()}, running ${fs.existsSync(path.join(dir, 'running'))}`);
    process.kill(process.pid, 'SIGTERM'); }, 50); });
  require(process.env.MAIN || '../src/main.js'); });
