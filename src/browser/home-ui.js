'use strict';
const $ = (i) => document.getElementById(i);
const base = [['Gmail', 'https://mail.google.com/'], ['Outlook', 'https://outlook.live.com/mail/'], ['Libero Mail', 'https://mail.libero.it/']];
$('w').onclick = () => mini.send('wifi'); $('a').onclick = () => mini.send('address'); let sure = 0;
$('c').onclick = () => { if (Date.now() - sure < 4000) { mini.send('clear'); $('c').textContent = 'Cleared'; sure = 0; } else { sure = Date.now(); $('c').textContent = 'Press again to confirm'; } };
function links(fav) { $('g').replaceChildren(...[...base, ...fav.map((f) => [f.title, f.url])].map(([t, u]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => mini.send(u); return b; })); }
links([]);
mini.on((d) => { links(d.fav); const n = $('n'); n.className = d.online === 'no' ? 'no' : '';
  n.textContent = { yes: 'You are connected to the internet.', portal: 'The network asks you to sign in: use "Sign in to Wi-Fi".', no: 'No connection. Choose a Wi-Fi network in Steam settings, then come back here.' }[d.online] || 'Checking the connection…'; });
try { const h = JSON.parse(decodeURIComponent(location.hash.slice(1))); $('e').className = 'on';
  $('e').textContent = `Can't open ${h.u}. ` + (h.tls ? 'The site certificate is not valid, so the page was not opened. In a hotel, try "Sign in to Wi-Fi" first.' : 'Check the connection. In a hotel, try "Sign in to Wi-Fi".'); } catch {}
mini.send('ready');
