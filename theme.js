'use strict';
// Grafica "Editoriale": serif, linee sottili, barra in basso. Non tocca i dati.
(() => {
const el = (tag, text, parent, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; if (parent) parent.appendChild(e); return e; };
el('style', `
body,button,input,select,textarea{font-family:var(--serif)!important}
body{padding-bottom:calc(84px + env(safe-area-inset-bottom))!important}
button,input,select,textarea,.card,.goal,#goal-box>*,.modal-content{border-radius:0!important}
.card,#goal-box>*{background:transparent!important;border-width:1px 0 0!important;padding-left:0!important;padding-right:0!important}
header{border-bottom-width:1px!important}
header h1{margin-left:auto;margin-right:auto}
#tab-bar{position:fixed;left:0;right:0;bottom:0;z-index:40;display:flex;background:var(--bg);border-top:1px solid var(--fg);padding-bottom:env(safe-area-inset-bottom)}
#tab-bar button{flex:1;width:auto;min-width:0;margin:0;background:none!important;color:var(--mut)!important;border:0!important;border-top:3px solid transparent!important;padding:14px 2px;font-size:13px}
#tab-bar button.on{color:var(--fg)!important;border-top-color:var(--fg)!important}
.menu{display:block;width:100%;text-align:left;background:none!important;color:var(--fg)!important;border:0!important;border-bottom:1px solid var(--line)!important;padding:16px 0;margin:0;font-size:18px}
.view-off{display:none!important}
`, document.head);

const goal = document.getElementById('goal-box');
const shareButton = goal.nextElementSibling;
const backupRow = document.querySelector('.backup-row');
const extras = backupRow.previousElementSibling;
const addCard = document.querySelector('.max-w > section.card');
const list = document.getElementById('tabs').parentElement;

// Menu "Altro"
const more = el('div');
list.after(more);
const grid = extras.lastElementChild;
[...grid.children].forEach(b => { b.className = 'menu'; b.style.cssText = ''; more.appendChild(b); });
grid.remove();
const item = (text, fn) => { const b = el('button', text, more, 'menu'); b.type = 'button'; b.onclick = fn; };
item('Libri letti, per mese', () => openCalendar(Number(today().slice(0, 4))));
item('Condivisione', () => window.shareSettings());
el('p', 'Backup', more, 'label').style.marginTop = '24px';
more.append(backupRow, document.getElementById('backup-msg'));
shareButton.classList.add('view-off');

const views = { Libreria: [goal, extras, list], Aggiungi: [addCard], Altro: [more] };
const bar = el('nav', '', document.body);
bar.id = 'tab-bar';
function show(name) {
  Object.entries(views).forEach(([k, nodes]) => nodes.forEach(n => n.classList.toggle('view-off', k !== name)));
  [...bar.children].forEach(b => b.classList.toggle('on', b.textContent === name));
  window.scrollTo(0, 0);
  current = name;
  sync();
}
['Libreria', 'Aggiungi', 'Amici', 'Altro'].forEach(name => {
  const b = el('button', name, bar);
  b.type = 'button';
  b.onclick = () => name === 'Amici' ? shareButton.click() : show(name);
});

// Tasto "indietro" del telefono: chiude l'ultima schermata invece di uscire dall'app
let current = 'Libreria', pushed = 0, skip = false, ready = false;
const shown = e => !e.hidden && getComputedStyle(e).display !== 'none';
const closeButton = e => e.querySelector('#cal-back, #i-close, #btn-close-modal, #btn-close-scanner') ||
  [...e.querySelectorAll('button')].find(b => b.textContent === 'Chiudi');
// schermate sovrapposte, dalla più bassa alla più alta
function layers() {
  const fixed = [...document.body.children].filter(e => e.tagName === 'DIV' && e.style.position === 'fixed');
  const all = [document.getElementById('scanner-container'), ...fixed, ...['cal-view', 'info-modal', 'detail-modal'].map(id => document.getElementById(id))];
  return all.filter(shown);
}
const depth = () => layers().length + (current === 'Libreria' ? 0 : 1);
function sync() {
  if (!ready || skip) return;
  const d = depth();
  while (pushed < d) history.pushState({ booki: ++pushed }, '');
  if (pushed > d) { const n = pushed - d; pushed = d; skip = true; history.go(-n); }
}
window.addEventListener('popstate', () => {
  if (skip) { skip = false; sync(); return; }
  if (!pushed) return;
  pushed--;
  const top = layers().pop();
  if (top) { const b = closeButton(top); if (b) b.click(); }
  else if (current !== 'Libreria') show('Libreria');
});
new MutationObserver(() => setTimeout(sync)).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] });
show('Libreria');
ready = true;
})();
