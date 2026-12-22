'use strict';
const list = document.getElementById('l');
let items = [], sel = 0;
function draw() {
  list.replaceChildren(...items.map((it, i) => {
    const li = document.createElement('li');
    li.className = i === sel ? 'on' : '';
    const s = document.createElement('span'); s.textContent = it.label; li.append(s);
    if (it.value != null) { const b = document.createElement('b'); b.textContent = it.value; li.append(b); }
    li.onclick = () => { sel = i; draw(); window.fullLuna.act(it.id); };
    return li;
  }));
  list.children[sel]?.scrollIntoView({ block: 'nearest' });
}
window.fullLuna.on((m) => {
  if (m.items) { items = m.items; if (m.reset) sel = 0; draw(); }
  if (m.nav === 'up') { sel = (sel + items.length - 1) % items.length; draw(); }
  if (m.nav === 'down') { sel = (sel + 1) % items.length; draw(); }
  if (m.nav === 'ok') window.fullLuna.act(items[sel].id);
});
