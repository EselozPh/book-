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
item('Condivisione', () => shareButton.click());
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
}
['Libreria', 'Aggiungi', 'Amici', 'Altro'].forEach(name => {
  const b = el('button', name, bar);
  b.type = 'button';
  b.onclick = () => name === 'Amici' ? shareButton.click() : show(name);
});
show('Libreria');
})();
