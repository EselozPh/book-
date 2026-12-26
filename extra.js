'use strict';
(() => {
const el = (tag, text, parent, css) => { const e = document.createElement(tag); if (text) e.textContent = text; if (css) e.style.cssText = css; if (parent) parent.appendChild(e); return e; };
const btn = (text, parent, fn, ghost, css) => { const b = el('button', text, parent, css); b.type = 'button'; if (ghost) b.className = 'ghost'; b.onclick = fn; return b; };
const field = 'width:100%;box-sizing:border-box;padding:12px 14px;margin:0 0 10px;font:inherit;font-size:16px;border:1px solid var(--line);border-radius:14px;background:var(--bg);color:var(--fg)';
const by = b => b.title + (b.author ? ', ' + b.author : '');
const anchor = document.querySelector('.backup-row');
const box = el('div', '', null, 'margin:0 0 18px');
anchor.before(box);

// Cerca nella libreria
const q = el('input', '', box, field);
q.type = 'search'; q.placeholder = 'Cerca nella tua libreria';
const results = el('div', '', box);
function search() {
  const t = normalize(q.value);
  results.replaceChildren();
  if (!t) return;
  const found = books.filter(b => normalize(b.title + ' ' + b.author).includes(t));
  if (!found.length) el('p', 'Non è nella tua libreria.', results, 'color:var(--mut)');
  found.forEach(b => {
    results.appendChild(bookRow(b, true));
    if (b.loanTo) el('p', 'Prestato a ' + b.loanTo, results, 'font-size:12px;color:var(--mut);margin:4px 0');
  });
}
q.oninput = search;
const oldPersist = window.persist;
window.persist = function () { const ok = oldPersist(); setTimeout(search); return ok; };

// Schermata a tutto schermo
const view = el('div', '', document.body, 'position:fixed;inset:0;z-index:998;background:var(--bg);color:var(--fg);overflow:auto;padding:24px 20px;display:none');
function page(title) {
  view.replaceChildren(); view.style.display = 'block';
  const head = el('div', '', view, 'display:flex;justify-content:space-between;align-items:center;margin-bottom:18px');
  el('h2', title, head, 'font-family:var(--serif);margin:0');
  btn('Chiudi', head, () => { view.style.display = 'none'; }, true);
}

function loans() {
  page('Prestiti');
  const out = books.filter(b => b.loanTo);
  if (!out.length) el('p', 'Nessun libro in prestito.', view, 'color:var(--mut)');
  out.forEach(b => {
    const row = el('div', '', view, 'padding:12px 0;border-bottom:1px solid var(--line)');
    el('div', by(b), row, 'font-family:var(--serif);font-weight:700');
    el('div', 'A ' + b.loanTo + (b.loanDate ? ' · dal ' + fmt(b.loanDate, true) : ''), row, 'color:var(--mut);font-size:13px;margin:4px 0 8px');
    btn('Restituito', row, () => { delete b.loanTo; delete b.loanDate; persist(); loans(); }, true);
  });
  el('h3', 'Nuovo prestito', view);
  const sel = el('select', '', view, field);
  books.filter(b => stOf(b) !== 'buy' && !b.loanTo).sort((a, b) => a.title.localeCompare(b.title, 'it')).forEach(b => { el('option', by(b), sel).value = b.id; });
  const who = el('input', '', view, field);
  who.placeholder = 'A chi?';
  btn('Registra prestito', view, () => {
    const b = books.find(x => x.id === sel.value);
    if (!b || !who.value.trim()) return;
    b.loanTo = who.value.trim(); b.loanDate = today(); persist(); loans();
  }, false, 'width:100%');
}

const readIn = y => books.filter(b => stOf(b) === 'read' && (b.endDate || '').slice(0, 4) === y);
function yearPage(title, year, again) {
  page(title);
  const years = [...new Set(books.filter(b => stOf(b) === 'read').map(b => (b.endDate || '').slice(0, 4)).concat(today().slice(0, 4)))].filter(Boolean).sort().reverse();
  const sel = el('select', '', view, field);
  years.forEach(y => { el('option', y, sel).value = y; });
  sel.value = year; sel.onchange = () => again(sel.value);
  return readIn(year);
}

function stats(year = today().slice(0, 4)) {
  const list = yearPage('Statistiche', year, stats);
  const rated = list.filter(b => b.rating);
  el('p', 'Libri letti: ' + list.length, view);
  if (rated.length) el('p', 'Voto medio: ' + (rated.reduce((n, b) => n + b.rating, 0) / rated.length).toLocaleString('it-IT', { maximumFractionDigits: 1 }) + ' ★', view);
  const top = (title, values) => {
    const c = new Map();
    values.filter(Boolean).forEach(v => c.set(v, (c.get(v) || 0) + 1));
    if (!c.size) return;
    el('h3', title, view);
    [...c].sort((a, b) => b[1] - a[1]).slice(0, 5).forEach(([k, n]) => el('p', k + ' · ' + n, view, 'margin:6px 0'));
  };
  top('Autori più letti', list.map(b => b.author));
  top('Editori più letti', list.map(b => b.publisher));
  top('Formati', list.flatMap(b => b.formats || []));
  el('h3', 'Per mese', view);
  const months = Array.from({ length: 12 }, (_, i) => list.filter(b => Number(b.endDate.slice(5, 7)) === i + 1).length);
  const max = Math.max(1, ...months);
  months.forEach((n, i) => {
    const row = el('div', '', view, 'display:flex;gap:10px;align-items:center;font-size:12px;margin:4px 0');
    el('span', new Date(2000, i, 1).toLocaleDateString('it-IT', { month: 'short' }), row, 'width:32px');
    el('span', '', row, 'height:10px;background:#d90429;width:' + (n / max * 70) + '%');
    el('span', String(n), row);
  });
}

const load = src => new Promise(done => {
  if (!src) return done(null);
  const i = new Image();
  i.crossOrigin = 'anonymous'; i.onload = () => done(i); i.onerror = () => done(null); i.src = src;
});
async function recap(year = today().slice(0, 4)) {
  const list = yearPage('Il tuo anno', year, recap);
  if (!list.length) { el('p', 'Nessun libro letto in questo anno.', view); return; }
  const status = el('p', 'Preparo l’immagine…', view);
  const cols = Math.max(3, Math.ceil(Math.sqrt(list.length))), w = 1000 / cols, h = w * 1.5;
  const c = document.createElement('canvas');
  c.width = 1080; c.height = Math.ceil(list.length / cols) * h + 260;
  const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#fff'; x.font = 'bold 72px Georgia, serif'; x.fillText('Il mio ' + year, 40, 110);
  x.font = '36px Georgia, serif'; x.fillText(list.length + (list.length === 1 ? ' libro letto' : ' libri letti'), 40, 170);
  const images = await Promise.all(list.map(b => load(b.cover)));
  list.forEach((b, i) => {
    const px = 40 + (i % cols) * w, py = 220 + Math.floor(i / cols) * h;
    if (images[i]) x.drawImage(images[i], px + 6, py + 6, w - 12, h - 12);
    else {
      x.fillStyle = '#333'; x.fillRect(px + 6, py + 6, w - 12, h - 12);
      x.fillStyle = '#fff'; x.font = Math.round(w / 10) + 'px Georgia, serif'; x.fillText(b.title, px + 16, py + h / 2, w - 32);
    }
  });
  status.remove();
  el('img', '', view, 'width:100%').src = c.toDataURL('image/png');
  btn('Salva o condividi', view, () => c.toBlob(async blob => {
    const file = new File([blob], 'booki-' + year + '.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) {} return; }
    const a = el('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  }), false, 'width:100%;margin-top:12px');
}

const grid = el('div', '', box, 'display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:8px');
[['Prestiti', loans], ['Statistiche', stats], ['Il tuo anno', recap]].forEach(([t, f]) => btn(t, grid, () => f(), true, 'padding:10px 4px'));
})();
