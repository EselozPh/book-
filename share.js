'use strict';
(() => {
const SHARE_URL = 'https://booki-share.vincenzo-nuzzolese.workers.dev';
const KEY = 'booki_share_v1';
const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(16).padStart(2, '0')).join('');
let s = {};
try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
const save = () => localStorage.setItem(KEY, JSON.stringify(s));
let timer, watching = false, current = 'reading', data = null, raw = '';

async function publish() {
  if (!SHARE_URL || !s.code) return;
  const list = books.map(b => ({ title: b.title, author: b.author, status: stOf(b), rating: b.rating, end: b.endDate || '', isbn: b.isbn || '', cover: /^https:/.test(b.cover || '') ? b.cover : '' }));
  const r = await fetch(SHARE_URL + '/' + s.code, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', 'X-Secret': s.secret },
    body: JSON.stringify({ name: s.name, books: list })
  });
  if (!r.ok) throw new Error(r.status);
}
const later = () => { clearTimeout(timer); timer = setTimeout(() => publish().catch(() => {}), 2000); };
const oldPersist = window.persist;
window.persist = function () { const ok = oldPersist(); if (ok) later(); return ok; };

const el = (tag, text, parent) => { const e = document.createElement(tag); if (text) e.textContent = text; if (parent) parent.appendChild(e); return e; };
const btn = (text, parent, fn) => { const b = el('button', text, parent); b.type = 'button'; b.style.cssText = 'width:100%;margin-top:12px'; b.onclick = fn; return b; };

const view = el('div', '', document.body);
view.style.cssText = 'position:fixed;inset:0;z-index:999;background:var(--bg);color:var(--fg);overflow:auto;padding:24px 20px;display:none';

function home() {
  watching = false;
  view.replaceChildren();
  view.style.display = 'block';
  el('h2', 'Condivisione', view);
  if (!SHARE_URL) el('p', 'Manca l’indirizzo del Worker in share.js.', view);
  if (!s.code) {
    btn('Condividi le mie liste', view, async () => {
      const name = prompt('Il tuo nome:');
      if (!name || !SHARE_URL) return;
      Object.assign(s, { name, code: rnd(), secret: rnd() + rnd() });
      save();
      try { await publish(); } catch (e) { alert('Pubblicazione non riuscita.'); }
      home();
    });
  } else {
    el('p', 'Il tuo codice: ' + s.code, view).style.wordBreak = 'break-all';
    btn('Copia il codice', view, () => navigator.clipboard.writeText(s.code));
    btn('Aggiorna ora', view, () => publish().then(() => alert('Aggiornato.'), () => alert('Non riuscito.')));
  }
  btn(s.friend ? 'Vedi le liste dell’altra persona' : 'Aggiungi un codice', view, () => s.friend ? friend() : add());
  if (s.friend) btn('Cambia codice', view, add);
  btn('Chiudi', view, () => { view.style.display = 'none'; });
}
function add() {
  const c = (prompt('Incolla il codice dell’altra persona:') || '').trim().toLowerCase();
  if (!/^[a-f0-9]{24}$/.test(c)) return;
  s.friend = c; s.friendName = ''; data = null; raw = ''; save(); home.label(); friend();
}
const TABS = [['reading', 'In lettura'], ['pile', 'Da leggere'], ['buy', 'Desideri'], ['read', 'Letti'], ['months', 'Per mese']];
function draw() {
  const top = view.scrollTop;
  view.replaceChildren();
  const head = el('div', '', view);
  head.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:12px';
  el('h2', data ? data.name : 'Carico…', head).style.cssText = 'font-family:var(--serif);margin:0';
  const x = el('button', 'Chiudi', head);
  x.className = 'ghost';
  x.onclick = () => { watching = false; view.style.display = 'none'; };
  if (!data) return;
  const tabs = el('div', '', view);
  tabs.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:18px 0';
  for (const [k, label] of TABS) {
    const t = el('button', k === 'months' ? label : label + ' ' + data.books.filter(b => b.status === k).length, tabs);
    if (k === 'months') t.style.gridColumn = '1 / -1';
    if (k !== current) t.className = 'ghost';
    t.onclick = () => { current = k; draw(); view.scrollTop = 0; };
  }
  const months = current === 'months';
  const list = data.books.filter(b => b.status === (months ? 'read' : current));
  if (months) list.sort((a, b) => (b.end || '').localeCompare(a.end || ''));
  const key = b => (b.end || '').slice(0, 7);
  let last = null;
  if (!list.length) el('p', 'Nessun libro in questa lista.', view).style.color = 'var(--mut)';
  for (const b of list) {
    if (months && key(b) !== last) {
      last = key(b);
      const h = el('div', '', view);
      h.className = 'month-h';
      el('span', last ? monthLabel(last) : 'Senza data', h);
      el('span', String(list.filter(x => key(x) === last).length), h);
    }
    const row = el('div', '', view);
    row.style.cssText = 'display:flex;gap:14px;padding:12px 0;border-bottom:1px solid var(--line)';
    const img = el('img', '', row);
    img.style.cssText = 'width:52px;height:76px;object-fit:cover;flex:none;background:var(--soft)';
    img.src = b.cover || fallbackCover(b.title);
    img.onerror = () => { img.onerror = null; img.src = fallbackCover(b.title); };
    const text = el('div', '', row);
    el('div', b.title, text).style.cssText = 'font-family:var(--serif);font-weight:700';
    el('div', b.author, text).style.cssText = 'color:var(--mut);font-size:13px;margin-top:4px';
    if (b.rating) el('div', b.rating + ' ★', text).style.cssText = 'font-size:13px;margin-top:6px';
    const mine = findDuplicate(b);
    const want = el('button', mine ? 'Già nella tua libreria' : 'Lo voglio anch’io', text);
    want.className = 'ghost';
    want.disabled = !!mine;
    want.style.cssText = 'margin-top:8px;padding:6px 12px;font-size:11px';
    want.onclick = () => {
      if (addBookObject(newBook({ title: b.title, author: b.author, isbn: b.isbn, cover: b.cover, status: 'buy' }))) {
        want.textContent = 'Aggiunto ai Desideri';
        want.disabled = true;
      }
    };
  }
  const set = el('button', 'Impostazioni condivisione', view);
  set.className = 'ghost';
  set.style.cssText = 'width:100%;margin-top:24px';
  set.onclick = home;
  view.scrollTop = top;
}
async function friend(silent) {
  watching = true;
  view.style.display = 'block';
  if (!silent) draw();
  const code = s.friend;
  try {
    const r = await fetch(SHARE_URL + '/' + code, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const body = await r.text();
    if (!watching || code !== s.friend || (silent && body === raw)) return;
    raw = body;
    data = JSON.parse(body);
    s.friendName = data.name; save(); home.label();
    draw();
  } catch (e) { if (!silent) el('p', 'Liste non disponibili. Riprova.', view); }
}
const open = document.createElement('button');
open.type = 'button'; open.className = 'ghost'; open.style.cssText = 'display:block;width:100%;margin:0 0 18px';
home.label = () => { open.textContent = s.friendName ? 'Le letture di ' + s.friendName : 'Condivisione'; };
home.label();
open.onclick = () => s.friend ? friend() : home();
document.getElementById('goal-box').after(open);
window.shareSettings = home;
later();
const refresh = () => { if (watching && !document.hidden) friend(true); };
setInterval(refresh, 30000);
document.addEventListener('visibilitychange', () => { if (document.hidden) return; later(); refresh(); });
})();
