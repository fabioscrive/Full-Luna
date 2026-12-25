'use strict';
const L = { abc: ['1234567890', 'qwertyuiop', 'asdfghjkl@', 'zxcvbnm.-_'], sym: ['1234567890', '!?"\'£$€%&/', '()[]{}=+*#', ';:,<>|\\^~°'], acc: ['1234567890', 'àèéìòù', 'áíóúâê', 'äëïöüñç'] };
let set = 'abc', shift = false, at = [1, 0]; const box = document.getElementById('k'); let grid = [];
function draw() {
  const rows = L[set].map((r) => [...r].map((c) => { const k = shift ? c.toUpperCase() : c; return [k, () => { mini.key(k); if (shift) { shift = false; draw(); } }]; }));
  rows[3] = [['⇧', () => { shift = !shift; draw(); }, 'f' + (shift ? ' on' : ''), 1.4], ...rows[3], ['⌫', () => mini.key('Backspace'), 'f', 1.4]];
  rows.push([[set === 'abc' ? '!?#' : 'abc', () => { set = set === 'abc' ? 'sym' : 'abc'; draw(); }, 'f', 1.3], ['àè', () => { set = 'acc'; draw(); }, 'f'], ['◀', () => mini.key('Left'), 'f'], ['spazio', () => mini.key(' '), 'f', 4], ['▶', () => mini.key('Right'), 'f'], ['.it', () => { for (const c of '.it') mini.key(c); }, 'f'], ['.com', () => { for (const c of '.com') mini.key(c); }, 'f'], ['Avanti', () => mini.key('Tab'), 'f', 1.5], ['Invio', () => mini.key('Enter'), 'f', 1.6], ['Chiudi', () => mini.key('Hide'), 'f', 1.5]]);
  grid = rows.map((r) => r.map(([t, f, c = '', g = 1]) => { const b = document.createElement('button'); b.textContent = t; b.className = c; b.style.flexGrow = g; b.onmousedown = (e) => e.preventDefault(); b.onclick = f; return b; }));
  box.replaceChildren(...grid.map((r) => { const d = document.createElement('div'); d.append(...r); return d; })); if (sel) mark();
}
let sel = false;
function mark() { for (const b of box.querySelectorAll('.sel')) b.classList.remove('sel'); at[0] = Math.min(at[0], grid.length - 1); at[1] = Math.min(at[1], grid[at[0]].length - 1); if (sel) grid[at[0]][at[1]].classList.add('sel'); }
function move(d) {
  if (!sel) { sel = true; mark(); return; }
  if (d === 'left' || d === 'right') at[1] = (at[1] + (d === 'left' ? -1 : 1) + grid[at[0]].length) % grid[at[0]].length;
  else { const r = grid[at[0]][at[1]].getBoundingClientRect(), x = r.left + r.width / 2; at[0] = (at[0] + (d === 'up' ? -1 : 1) + grid.length) % grid.length;
    let best = 1e9; grid[at[0]].forEach((b, i) => { const q = b.getBoundingClientRect(), g = x < q.left ? q.left - x : x > q.right ? x - q.right : 0; if (g < best) { best = g; at[1] = i; } }); }
  mark();
}
mini.onKb((m) => { if (m.move) move(m.move); if (m.press && sel) grid[at[0]][at[1]].click(); if (m.sel === false) { sel = false; mark(); } if (m.shift) { shift = !shift; draw(); } if (m.open) { set = 'abc'; shift = false; draw(); } });
draw();
