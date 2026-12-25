'use strict';
const $ = (i) => document.getElementById(i), u = $('u'); let url = '', timer;
for (const b of document.querySelectorAll('button[data-do]')) b.onclick = () => mini.bar({ do: b.dataset.do });
document.querySelector('form').onsubmit = (e) => { e.preventDefault(); mini.bar({ do: 'go', text: u.value }); u.blur(); };
u.addEventListener('pointerup', () => { mini.bar({ do: 'edit' }); if (document.activeElement === u && u.value === url) u.select(); });
mini.onUi((m) => {
  if (m.toast) { $('m').textContent = m.toast; $('m').className = 'on'; clearTimeout(timer); timer = setTimeout(() => { $('m').className = ''; }, 2200); return; }
  if (m.focus) { u.focus(); u.select(); mini.bar({ do: 'edit' }); return; }
  if (m.url !== url || document.activeElement !== u) { url = m.url; u.value = url; }
  $('s').textContent = m.url.startsWith('http:') ? 'Non protetto' : '';
  $('f').className = m.fav ? 'on' : ''; $('l').className = m.loading ? 'on' : '';
  $('t').className = m.tabs.length > 1 ? 'on' : '';
  $('t').replaceChildren(...m.tabs.map((t) => { const d = document.createElement('div'), s = document.createElement('span'), x = document.createElement('button');
    d.className = t.on ? 'on' : ''; s.textContent = t.title; s.onclick = () => mini.bar({ do: 'tab', id: t.id }); x.textContent = '✕'; x.onclick = () => mini.bar({ do: 'close', id: t.id }); d.append(s, x); return d; }));
});
mini.bar({ do: 'ready' });
