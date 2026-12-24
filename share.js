'use strict';
(() => {
const SHARE_URL = 'https://booki-share.vincenzo-nuzzolese.workers.dev'; // incolla qui l'indirizzo del Worker, senza / finale
const KEY = 'booki_share_v1';
const rnd = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), x => x.toString(16).padStart(2, '0')).join('');
let s = {};
try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
const save = () => localStorage.setItem(KEY, JSON.stringify(s));
let timer;

async function publish() {
  if (!SHARE_URL || !s.code) return;
  const list = books.map(b => ({ title: b.title, author: b.author, status: stOf(b), rating: b.rating }));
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
view.style.cssText = 'position:fixed;inset:0;z-index:999;background:#000;color:#fff;overflow:auto;padding:24px 20px;display:none';

function home() {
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
  s.friend = c; save(); friend();
}
async function friend() {
  view.replaceChildren();
  btn('Indietro', view, home);
  const status = el('p', 'Carico…', view);
  try {
    const r = await fetch(SHARE_URL + '/' + s.friend, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    const d = await r.json();
    status.remove();
    el('h2', 'Le liste di ' + d.name, view);
    for (const [k, label] of [['reading', 'In lettura'], ['pile', 'Da leggere'], ['buy', 'Desideri'], ['read', 'Letti']]) {
      const list = d.books.filter(b => b.status === k);
      el('h3', label + ' · ' + list.length, view);
      list.forEach(b => el('p', b.title + (b.author ? ', ' + b.author : '') + (b.rating ? ' · ' + b.rating + '★' : ''), view));
    }
  } catch (e) { status.textContent = 'Liste non disponibili.'; }
}
const open = document.createElement('button');
open.type = 'button'; open.textContent = 'Condivisione'; open.style.cssText = 'display:block;margin:24px auto'; open.onclick = home;
document.body.insertBefore(open, view);
later();
})();
