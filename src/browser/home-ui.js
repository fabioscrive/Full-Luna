'use strict';
const $ = (i) => document.getElementById(i);
const base = [['Gmail', 'https://mail.google.com/'], ['Outlook', 'https://outlook.live.com/mail/'], ['Libero Mail', 'https://mail.libero.it/']];
$('w').onclick = () => mini.send('wifi'); $('a').onclick = () => mini.send('address'); let sure = 0;
$('c').onclick = () => { if (Date.now() - sure < 4000) { mini.send('clear'); $('c').textContent = 'Cancellati'; sure = 0; } else { sure = Date.now(); $('c').textContent = 'Premi ancora per confermare'; } };
function links(fav) { $('g').replaceChildren(...[...base, ...fav.map((f) => [f.title, f.url])].map(([t, u]) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => mini.send(u); return b; })); }
links([]);
mini.on((d) => { links(d.fav); const n = $('n'); n.className = d.online === 'no' ? 'no' : '';
  n.textContent = { yes: 'Sei connesso a internet.', portal: 'La rete chiede di accedere: usa "Accedi al Wi-Fi".', no: 'Nessuna connessione. Scegli il Wi-Fi dalle impostazioni di Steam, poi torna qui.' }[d.online] || 'Controllo la connessione…'; });
try { const h = JSON.parse(decodeURIComponent(location.hash.slice(1))); $('e').className = 'on';
  $('e').textContent = `Non riesco ad aprire ${h.u}. ` + (h.tls ? 'Il certificato del sito non è valido, quindi la pagina non è stata aperta. Se sei in hotel, prova prima "Accedi al Wi-Fi".' : 'Controlla la connessione. Se sei in hotel, prova "Accedi al Wi-Fi".'); } catch {}
mini.send('ready');
