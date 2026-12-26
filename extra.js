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
window.persist = function () { const ok = oldPersist(); setTimeout(() => { search(); banner(); }); return ok; };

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
  if (!out.length) el('p', 'Nessun libro in prestito. Per prestarne uno, apri la sua scheda.', view, 'color:var(--mut)');
  out.forEach(b => {
    const row = el('div', '', view, 'padding:12px 0;border-bottom:1px solid var(--line)');
    el('div', by(b), row, 'font-family:var(--serif);font-weight:700');
    el('div', 'A ' + b.loanTo + (b.loanDate ? ' · dal ' + fmt(b.loanDate, true) : ''), row, 'color:var(--mut);font-size:13px;margin:4px 0 8px');
    btn('Restituito', row, () => { delete b.loanTo; delete b.loanDate; persist(); loans(); }, true);
  });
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

const fetchImg = src => new Promise(done => {
  const i = new Image();
  const t = setTimeout(() => done(null), 8000);
  i.crossOrigin = 'anonymous';
  i.onload = () => { clearTimeout(t); done(i); };
  i.onerror = () => { clearTimeout(t); done(null); };
  i.src = src;
});
const PROXY = 'https://booki-share.vincenzo-nuzzolese.workers.dev/img?u=';
// per ogni libro prova più fonti: diretta, proprio Worker, proxy di immagini
async function load(book) {
  const i = cleanIsbn(book.isbn);
  const sources = [book.cover, i && 'https://www.lafeltrinelli.it/images/' + i + '_0_0_536_0_75.jpg',
    i && 'https://www.ibs.it/images/' + i + '_0_0_536_0_75.jpg',
    i && 'https://covers.openlibrary.org/b/isbn/' + i + '-L.jpg?default=false',
    i && 'https://books.google.com/books/content?vid=ISBN' + i + '&printsec=frontcover&img=1&zoom=1'].filter(u => /^https:/.test(u || ''));
  for (const u of sources) {
    for (const url of [u, PROXY + encodeURIComponent(u), 'https://images.weserv.nl/?url=' + encodeURIComponent(u)]) {
      const img = await fetchImg(url);
      if (img && img.width > 50) return img;
    }
  }
  return null;
}
function wrap(x, text, px, py, width, line, max) {
  let row = '', n = 0;
  for (const word of text.split(' ')) {
    if (row && x.measureText(row + ' ' + word).width > width) {
      x.fillText(row, px, py + n * line, width); row = word;
      if (++n === max) return;
    } else row = row ? row + ' ' + word : word;
  }
  x.fillText(row, px, py + n * line, width);
}
async function recap(year = today().slice(0, 4)) {
  const list = yearPage('Il tuo anno', year, recap).sort((a, b) => a.endDate.localeCompare(b.endDate) || (a.startDate || '').localeCompare(b.startDate || ''));
  if (!list.length) { el('p', 'Nessun libro letto in questo anno.', view); return; }
  const status = el('p', 'Preparo l’immagine…', view);
  const n = list.length, cols = n <= 4 ? 2 : n <= 9 ? 3 : n <= 20 ? 4 : n <= 35 ? 5 : 6;
  const M = 70, gap = 26, w = (1080 - M * 2 - gap * (cols - 1)) / cols, h = w * 1.5, rowH = h + 28;
  const rows = Math.ceil(n / cols), top = 370;
  const c = document.createElement('canvas');
  c.width = 1080; c.height = Math.max(1350, top + rows * rowH + 130);
  const x = c.getContext('2d');
  x.fillStyle = '#f4f0e8'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#111'; x.textAlign = 'center';
  x.font = 'italic 40px Georgia, serif'; x.fillText('Il mio anno in libri', 540, 100);
  x.font = 'bold 170px Georgia, serif'; x.fillText(year, 540, 260);
  x.fillStyle = '#d90429'; x.fillRect(490, 290, 100, 6);
  x.fillStyle = '#111'; x.font = '30px Georgia, serif'; x.fillText(n + (n === 1 ? ' libro letto' : ' libri letti'), 540, 340);
  const images = [];
  for (let i = 0; i < n; i += 6) {
    status.textContent = 'Carico le copertine… ' + i + ' di ' + n;
    images.push(...await Promise.all(list.slice(i, i + 6).map(load)));
  }
  const free = c.height - top - 100 - rows * rowH;
  list.forEach((b, i) => {
    const row = Math.floor(i / cols), inRow = Math.min(cols, n - row * cols);
    const px = (1080 - inRow * w - (inRow - 1) * gap) / 2 + (i % cols) * (w + gap);
    const py = top + free / 2 + row * rowH;
    x.save();
    x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = 18; x.shadowOffsetY = 8;
    x.fillStyle = '#222'; x.fillRect(px, py, w, h);
    x.restore();
    const img = images[i];
    if (img) {
      const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
      x.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, px, py, w, h);
    } else {
      x.fillStyle = '#fff'; x.font = Math.round(w / 10) + 'px Georgia, serif';
      wrap(x, b.title, px + w / 2, py + h / 3, w - 24, w / 8, 5);
    }
  });
  x.fillStyle = '#111'; x.font = 'italic bold 34px Georgia, serif'; x.fillText('Bookì', 540, c.height - 45);
  status.textContent = images.every(Boolean) ? '' : 'Senza copertina: ' + images.filter(i => !i).length;
  el('img', '', view, 'width:100%').src = c.toDataURL('image/png');
  btn('Salva o condividi', view, () => c.toBlob(async blob => {
    const file = new File([blob], 'booki-' + year + '.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch (e) {} return; }
    const a = el('a'); a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
  }), false, 'width:100%;margin-top:12px');
}

const grid = el('div', '', box, 'display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:8px');
[['Statistiche', stats], ['Il tuo anno', recap]].forEach(([t, f]) => btn(t, grid, () => f(), true, 'padding:10px 4px'));

// Banner e pulsante Prestiti
const note = el('button', '', null, 'display:block;width:100%;margin:0 0 10px;text-align:left;border-color:#d90429;color:#d90429;border-radius:14px');
note.type = 'button'; note.className = 'ghost'; note.onclick = loans;
box.prepend(note);
function banner() {
  const n = books.filter(b => b.loanTo).length;
  note.style.display = n ? 'block' : 'none';
  note.textContent = (n === 1 ? '1 libro in prestito' : n + ' libri in prestito') + ' →';
}
banner();
btn('Prestiti', anchor, loans, true).className = 'small-btn ghost';

// Prestito nella scheda del libro
const loanBox = el('div', '');
const desc = $('m-desc');
(desc.previousElementSibling || desc).before(loanBox);
function loanCard() {
  loanBox.replaceChildren();
  const b = books.find(x => x.id === detailId);
  if (!b || (stOf(b) === 'buy' && !b.loanTo)) return;
  el('p', 'Prestito', loanBox, 'margin-top:20px').className = 'label';
  if (b.loanTo) {
    el('p', 'Prestato a ' + b.loanTo + (b.loanDate ? ' dal ' + fmt(b.loanDate, true) : ''), loanBox);
    btn('Restituito', loanBox, () => { delete b.loanTo; delete b.loanDate; persist(); loanCard(); }, true, 'width:100%');
  } else {
    const who = el('input', '', loanBox, field);
    who.placeholder = 'A chi lo presti?';
    btn('Presta questo libro', loanBox, () => {
      if (!who.value.trim()) return who.focus();
      b.loanTo = who.value.trim(); b.loanDate = today(); persist(); loanCard();
    }, true, 'width:100%');
  }
}
const oldOpen = window.openDetails;
window.openDetails = function (b) { oldOpen(b); loanCard(); };
$('m-status').addEventListener('change', () => setTimeout(loanCard));

// Backup automatico, cifrato sul telefono prima dell'invio
const BK = 'booki_backup_v1';
const SERVER = 'https://booki-share.vincenzo-nuzzolese.workers.dev/';
let conf = {};
try { conf = JSON.parse(localStorage.getItem(BK)) || {}; } catch (e) {}
const hex = a => Array.from(new Uint8Array(a), x => x.toString(16).padStart(2, '0')).join('');
const sha = t => crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
const pipe = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());
const b64 = a => { let t = ''; a.forEach(x => { t += String.fromCharCode(x); }); return btoa(t); };
const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function derive(code) {
  return {
    id: hex(await sha('id:' + code)).slice(0, 24),
    secret: hex(await sha('auth:' + code)),
    key: await crypto.subtle.importKey('raw', await sha('key:' + code), 'AES-GCM', false, ['encrypt', 'decrypt'])
  };
}
async function upload() {
  // mai sovrascrivere il backup con una libreria vuota
  if (!conf.code || !books.length) return;
  const d = await derive(conf.code);
  const plain = JSON.stringify({ books, goals, share: localStorage.getItem('booki_share_v1') });
  const zipped = await pipe(new TextEncoder().encode(plain), new CompressionStream('gzip'));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, d.key, zipped));
  const r = await fetch(SERVER + d.id, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Secret': d.secret },
    body: JSON.stringify({ iv: b64(iv), data: b64(data) })
  });
  if (!r.ok) throw new Error(r.status);
  conf.last = Date.now();
  localStorage.setItem(BK, JSON.stringify(conf));
}
async function restore(code) {
  const d = await derive(code);
  const r = await fetch(SERVER + d.id, { cache: 'no-store' });
  if (!r.ok) throw new Error(r.status);
  const saved = await r.json();
  const zipped = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(saved.iv) }, d.key, unb64(saved.data));
  const plain = JSON.parse(new TextDecoder().decode(await pipe(zipped, new DecompressionStream('gzip'))));
  if (!confirm('Sostituire la libreria di questo telefono con il backup (' + plain.books.length + ' libri)?')) return;
  books.splice(0, books.length, ...plain.books);
  goals = plain.goals || {};
  if (plain.share) localStorage.setItem('booki_share_v1', plain.share);
  if (!persist()) throw new Error('salvataggio');
  saveGoals();
  localStorage.setItem(BK, JSON.stringify({ code }));
  location.reload();
}
let pending;
const later = () => { clearTimeout(pending); pending = setTimeout(() => upload().catch(() => {}), 3000); };
const beforePersist = window.persist;
window.persist = function () { const ok = beforePersist(); if (ok) later(); return ok; };
const beforeGoals = window.saveGoals;
window.saveGoals = function () { beforeGoals(); later(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) later(); });

function backup() {
  page('Backup automatico');
  if (conf.code) {
    el('p', 'Attivo. Conserva questo codice fuori dall’app e non darlo a nessuno.', view);
    el('p', conf.code, view, 'word-break:break-all;font-family:monospace;font-size:16px');
    el('p', conf.last ? 'Ultimo salvataggio: ' + new Date(conf.last).toLocaleString('it-IT') : 'Non ancora salvato.', view, 'color:var(--mut)');
    btn('Copia il codice', view, () => navigator.clipboard.writeText(conf.code), false, 'width:100%;margin-bottom:10px');
    btn('Salva ora', view, () => upload().then(backup, () => alert('Salvataggio non riuscito.')), true, 'width:100%;margin-bottom:10px');
  } else {
    btn('Attiva il backup', view, () => {
      conf = { code: hex(crypto.getRandomValues(new Uint8Array(16))) };
      localStorage.setItem(BK, JSON.stringify(conf));
      upload().catch(() => alert('Salvataggio non riuscito.')).then(backup);
    }, false, 'width:100%;margin-bottom:10px');
  }
  btn('Ripristina da un codice', view, () => {
    const code = (prompt('Codice di recupero:') || '').trim().toLowerCase();
    if (/^[a-f0-9]{32}$/.test(code)) restore(code).catch(() => alert('Ripristino non riuscito: controlla il codice e la connessione.'));
  }, true, 'width:100%');
}
btn('Backup automatico', anchor, backup, true).className = 'small-btn ghost';
later();
})();
