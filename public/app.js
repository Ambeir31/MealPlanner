const $ = s => document.querySelector(s), app = $('#app');
const S = { code: localStorage.code, person: localStorage.person || '', tab: 'week', weekStart: monday(new Date()), store: localStorage.store || 'colruyt', recipes: [] };
const SLOTS = [['dinner', 'Avondeten'], ['lunch', 'Lunch']];
const DAYS = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'];

function monday(d) { d = new Date(d); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); }
function iso(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
function addDays(s, n) { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); }
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function api(path, opts = {}) {
  const r = await fetch('/api' + path, { ...opts, headers: { 'content-type': 'application/json', 'x-household': S.code || '' }, body: opts.body && JSON.stringify(opts.body) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
}

async function start() {
  const p = new URLSearchParams(location.search);
  if (p.get('code')) { localStorage.code = S.code = p.get('code'); history.replaceState({}, '', '/'); }
  if (!S.code) return welcome();
  if (!S.person) return pickPerson();
  $('#who').textContent = S.person; $('#tabs').hidden = false;
  S.recipes = await api('/recipes').catch(() => { delete localStorage.code; S.code = ''; return []; });
  if (!S.code) return welcome();
  render();
}

function welcome() {
  app.innerHTML = `<div class="card"><h2>Welkom!</h2><button class="pri" id="new">Nieuw huishouden starten</button>
  <p class="muted">Of voer de code in die je vriend(in) deelde:</p><input id="c" placeholder="code"><button class="sec" id="join">Deelnemen</button></div>`;
  $('#new').onclick = async () => { localStorage.code = S.code = (await api('/household', { method: 'POST' })).code; start(); };
  $('#join').onclick = () => { localStorage.code = S.code = $('#c').value.trim(); start(); };
}
function pickPerson() {
  app.innerHTML = `<div class="card"><h2>Wie ben jij?</h2><input id="n" placeholder="Jouw naam"><button class="pri" id="ok">Verder</button></div>`;
  $('#ok').onclick = () => { if ($('#n').value.trim()) { localStorage.person = S.person = $('#n').value.trim(); start(); } };
}

document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { S.tab = b.dataset.t; render(); });
function render() {
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === S.tab));
  ({ week: renderWeek, recipes: renderRecipes, shop: renderShop })[S.tab]();
}

/* ---------- Week ---------- */
async function renderWeek() {
  const from = S.weekStart, to = addDays(from, 6);
  const plan = await api(`/plan?from=${from}&to=${to}`);
  const get = (d, s) => plan.find(p => p.date === d && p.slot === s);
  const dinners = plan.filter(p => p.slot === 'dinner' && p.recipe_id).sort((a, b) => a.date.localeCompare(b.date));
  const warn = d => { // afwisseling: zelfde hoofdingrediënt of recept binnen 2 dagen
    const p = get(d, 'dinner'); if (!p?.recipe_id) return '';
    const r = S.recipes.find(x => x.id === p.recipe_id);
    for (const o of dinners) if (o.date !== d && Math.abs((new Date(o.date) - new Date(d)) / 864e5) <= 2) {
      const or = S.recipes.find(x => x.id === o.recipe_id);
      if (or && (or.id === r.id || (r.main_ingredient && or.main_ingredient === r.main_ingredient))) return `<div class="warn">⚠ ${esc(r.main_ingredient || r.title)} komt kort na elkaar</div>`;
    }
    return '';
  };
  app.innerHTML = `<div class="row"><button class="sec" id="pw">‹</button><b style="text-align:center">${from} – ${to}</b><button class="sec" id="nw">›</button></div>
  <div class="card">${DAYS.map((n, i) => { const d = addDays(from, i); return `<div class="day"><b style="width:28px">${n}</b><div style="flex:1">${SLOTS.map(([s, l]) => {
    const p = get(d, s); return `<button class="slot ${p ? '' : 'empty'}" data-d="${d}" data-s="${s}">${l}: ${p ? esc(p.title || p.note) : '+ kies'}</button>`; }).join('')}${warn(d)}</div></div>`; }).join('')}</div>
  <p class="muted">Deel dit huishouden: <input readonly value="${location.origin}/?code=${S.code}" onclick="this.select()"></p>`;
  $('#pw').onclick = () => { S.weekStart = addDays(from, -7); renderWeek(); };
  $('#nw').onclick = () => { S.weekStart = addDays(from, 7); renderWeek(); };
  app.querySelectorAll('.slot').forEach(b => b.onclick = () => pickRecipe(b.dataset.d, b.dataset.s, get(b.dataset.d, b.dataset.s)));
}
function pickRecipe(date, slot, cur) {
  const sorted = [...S.recipes].sort((a, b) => score(b) - score(a));
  app.innerHTML = `<div class="card"><h3>${date} · ${slot === 'dinner' ? 'Avondeten' : 'Lunch'}</h3>
  <input id="q" placeholder="Zoeken..."><div id="list"></div>
  <input id="note" placeholder="Of vrije notitie (bv. restjes, uit eten)" value="${esc(cur?.note || '')}">
  <div class="row"><button class="sec" id="back">Terug</button><button class="sec" id="clr">Leegmaken</button><button class="pri" id="sv">Notitie opslaan</button></div></div>`;
  const draw = () => { const q = $('#q').value.toLowerCase();
    $('#list').innerHTML = sorted.filter(r => r.title.toLowerCase().includes(q)).map(r => `<button class="slot" data-id="${r.id}" style="display:block;width:100%;margin:4px 0">${esc(r.title)} <span class="muted">⭐${avg(r).toFixed(1)} · ${r.eaten_count}×</span></button>`).join('') || '<p class="muted">Nog geen recepten. Voeg ze toe bij "Recepten".</p>';
    $('#list').querySelectorAll('button').forEach(b => b.onclick = () => set(+b.dataset.id)); };
  const set = async (id, note = '') => { await api('/plan', { method: 'PUT', body: { date, slot, recipe_id: id, note } }); renderWeek(); };
  $('#q').oninput = draw; draw();
  $('#back').onclick = renderWeek; $('#clr').onclick = () => set(null);
  $('#sv').onclick = () => set(null, $('#note').value.trim());
}
const avg = r => { const v = Object.values(r.ratings || {}); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 3; };
// voorkeur: gemiddelde score + lichte bonus voor vaker gegeten, malus als recent gegeten
function score(r) { const days = r.last_eaten ? (Date.now() - new Date(r.last_eaten)) / 864e5 : 99; return avg(r) + Math.min(r.eaten_count, 5) * 0.1 - (days < 7 ? 1.5 : 0); }

/* ---------- Recepten ---------- */
function renderRecipes() {
  app.innerHTML = `<button class="pri" id="add">+ Nieuw recept</button>${S.recipes.map(r => `<div class="card" data-id="${r.id}"><b>${esc(r.title)}</b>
  <div class="muted">${r.ingredients.length} ingrediënten · ${r.eaten_count}× gegeten</div>
  <div class="stars">${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${(r.ratings[S.person] || 0) >= n ? 'on' : ''}">★</button>`).join('')}</div>
  <div class="row"><button class="sec edit">Bewerken</button>${r.source_url ? `<a href="${esc(r.source_url)}" target="_blank" rel="noopener">Bron ↗</a>` : ''}</div></div>`).join('')}`;
  $('#add').onclick = () => editRecipe();
  app.querySelectorAll('.card').forEach(c => {
    const id = +c.dataset.id;
    c.querySelectorAll('.stars button').forEach(b => b.onclick = async () => { await api(`/recipes/${id}/rate`, { method: 'POST', body: { person: S.person, stars: +b.dataset.n } }); S.recipes = await api('/recipes'); renderRecipes(); });
    c.querySelector('.edit').onclick = () => editRecipe(S.recipes.find(r => r.id === id));
  });
}
function editRecipe(r = { title: '', servings: 2, ingredients: [], steps: '', main_ingredient: '' }) {
  const lines = r.ingredients.map(i => [i.qty ?? '', i.unit ?? '', i.name].join(' ').trim()).join('\n');
  app.innerHTML = `<div class="card"><h3>${r.id ? 'Recept bewerken' : 'Nieuw recept'}</h3>
  ${r.id ? '' : `<div class="row"><input id="url" placeholder="Plak receptlink (website)"><button class="sec" id="imp" style="flex:0">Importeer</button></div><p class="muted" id="msg"></p>`}
  <input id="t" placeholder="Titel" value="${esc(r.title)}"><input id="m" placeholder="Hoofdingrediënt (bv. kip)" value="${esc(r.main_ingredient)}">
  <input id="s" type="number" min="1" value="${r.servings}"><textarea id="i" rows="6" placeholder="Eén ingrediënt per lijn, bv. 400 g kipfilet">${esc(lines)}</textarea>
  <textarea id="st" rows="5" placeholder="Bereiding">${esc(r.steps)}</textarea><input id="src" placeholder="Bronlink (bv. Instagram)" value="${esc(r.source_url || '')}">
  <div class="row"><button class="sec" id="back">Terug</button>${r.id ? '<button class="sec" id="del">Verwijderen</button>' : ''}<button class="pri" id="sv">Opslaan</button></div></div>`;
  const parse = txt => txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.match(/^([\d.,\/]+)?\s*(g|kg|ml|l|el|tl|stuks?|blik(?:ken)?|teentjes?)?\s*(.+)$/i); const q = m[1] ? Number(m[1].replace(',', '.')) : undefined;
    return { name: m[3], qty: Number.isNaN(q) ? undefined : q, unit: m[2] || undefined }; });
  $('#back').onclick = renderRecipes;
  if ($('#imp')) $('#imp').onclick = async () => { $('#msg').textContent = 'Bezig…'; try { const d = await api('/recipes/import', { method: 'POST', body: { url: $('#url').value } });
    $('#t').value = d.title; $('#s').value = d.servings; $('#st').value = d.steps; $('#src').value = d.source_url;
    $('#i').value = d.ingredients.map(i => [i.qty ?? '', i.unit ?? '', i.name].join(' ').trim()).join('\n'); $('#msg').textContent = 'Gevonden. Controleer en bewaar.'; } catch (e) { $('#msg').textContent = e.message; } };
  if ($('#del')) $('#del').onclick = async () => { if (confirm('Verwijderen?')) { await api('/recipes/' + r.id, { method: 'DELETE' }); S.recipes = await api('/recipes'); renderRecipes(); } };
  $('#sv').onclick = async () => { const body = { title: $('#t').value, main_ingredient: $('#m').value, servings: +$('#s').value, ingredients: parse($('#i').value), steps: $('#st').value, source_url: $('#src').value || null };
    if (!body.title) return; await api(r.id ? '/recipes/' + r.id : '/recipes', { method: r.id ? 'PUT' : 'POST', body }); S.recipes = await api('/recipes'); renderRecipes(); };
}

/* ---------- Boodschappen ---------- */
async function renderShop() {
  const from = S.weekStart, to = addDays(from, 6);
  const groups = await api(`/shopping?from=${from}&to=${to}&store=${S.store}`);
  app.innerHTML = `<select id="st"><option value="colruyt">Colruyt</option><option value="delhaize">Delhaize / Albert Heijn</option></select>
  ${groups.length ? groups.map(g => `<div class="dept">${g.dept}</div>${g.items.map(i => `<label class="item ${i.checked ? 'done' : ''}"><input type="checkbox" data-k="${esc(i.key)}" ${i.checked ? 'checked' : ''}><span>${i.qty ? Math.round(i.qty * 10) / 10 + ' ' : ''}${esc(i.unit)} ${esc(i.name)}</span></label>`).join('')}`).join('') : '<p class="muted">Plan eerst gerechten in het weekoverzicht.</p>'}`;
  $('#st').value = S.store; $('#st').onchange = e => { localStorage.store = S.store = e.target.value; renderShop(); };
  app.querySelectorAll('input[type=checkbox]').forEach(c => c.onchange = async () => { c.closest('label').classList.toggle('done', c.checked); await api('/shopping/check', { method: 'POST', body: { week: from, key: c.dataset.k, checked: c.checked } }); });
}
// eenvoudige live-sync: ververs elke 8s als er niets wordt ingevuld
setInterval(() => { if (S.code && S.person && !document.activeElement?.matches('input,textarea,select') && S.tab !== 'recipes') render(); }, 8000);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
start();
