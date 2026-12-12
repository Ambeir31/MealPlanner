const $ = s => document.querySelector(s), app = $('#app');
const S = { code: localStorage.code, person: localStorage.person || '', tab: 'week', weekStart: monday(new Date()), store: localStorage.store || 'colruyt', recipes: [] };
const SLOTS = [['dinner', 'Avondeten'], ['lunch', 'Lunch']];
const DAYS = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo'];

function monday(d) { d = new Date(d); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); }
function iso(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
function addDays(s, n) { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); }
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const pic = (r, cls = '') => `<div class="pic ${cls}" style="background-image:url('${esc(r?.image || '')}'),linear-gradient(135deg,#3a2a1c,#1d1713)">${r?.image ? '' : '🍽️'}</div>`;
const nl = d => new Date(d + 'T12:00').toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' });
const greet = () => { const h = new Date().getHours(); return h < 6 ? 'Goeienacht' : h < 12 ? 'Goeiemorgen' : h < 18 ? 'Goeiemiddag' : 'Goeieavond'; };
async function api(path, opts = {}) {
  const r = await fetch('/api' + path, { ...opts, headers: { 'content-type': 'application/json', 'x-household': S.code || '' }, body: opts.body && JSON.stringify(opts.body) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
}

async function start() {
  const p = new URLSearchParams(location.search);
  if (p.get('code')) { localStorage.code = S.code = p.get('code'); history.replaceState({}, '', '/'); }
  if (!S.code) return welcome();
  if (!S.person) return pickPerson();
  $('#who').textContent = `${greet()}, ${S.person}`; $('#tabs').hidden = false;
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
  S.sub = false;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.t === S.tab));
  ({ week: renderWeek, recipes: () => renderRecipes(), history: renderHistory, shop: renderShop })[S.tab]();
}

/* ---------- Week ---------- */
async function renderWeek() {
  const from = S.weekStart, to = addDays(from, 6);
  const plan = await api(`/plan?from=${from}&to=${to}`);
  const get = (d, s) => plan.find(p => p.date === d && p.slot === s);
  const today = iso(new Date()), tp = get(today, 'dinner'), tr = tp && S.recipes.find(r => r.id === tp.recipe_id);
  const hero = from === monday(new Date()) ? `<div class="hero" id="hero" style="background-image:linear-gradient(transparent 20%,#000c),url('${esc(tr?.image || '')}'),linear-gradient(135deg,#3a2a1c,#1d1713)">
    <small>VANAVOND</small><h2>${tr ? esc(tr.title) : tp?.note ? esc(tp.note) : 'Nog niets gepland'}</h2><span class="muted">${tr ? '▶ Bekijk recept' : '+ Kies een gerecht'}</span></div>` : '';
  app.innerHTML = `${hero}<div class="row"><button class="sec" id="pw">‹</button><b style="text-align:center;flex:2">${nl(from)} – ${nl(to)}</b><button class="sec" id="nw">›</button></div>
  <div class="card">${DAYS.map((n, i) => { const d = addDays(from, i); return `<div class="day"><b style="width:28px">${n}</b><div style="flex:1">${SLOTS.map(([s, l]) => {
    const p = get(d, s); return `<button class="slot ${p ? '' : 'empty'}" data-d="${d}" data-s="${s}">${p?.image ? `<i class="thumb" style="background-image:url('${esc(p.image)}')"></i>` : ''}<span>${l}: ${p ? esc(p.title || p.note) : '+ kies'}</span></button>`; }).join('')}</div></div>`; }).join('')}</div>
  <p class="muted">Deel dit huishouden: <input readonly value="${location.origin}/?code=${S.code}" onclick="this.select()"></p>
  <div class="card"><b>Instellingen</b>
  <div class="row" style="margin-top:8px"><button class="sec" id="leave">Dit toestel loskoppelen</button><button class="sec danger" id="wipe">Huishouden verwijderen</button></div></div>`;
  $('#leave').onclick = () => { if (confirm('Dit toestel loskoppelen? Je data blijft bestaan en je kan opnieuw deelnemen met de link.')) { localStorage.clear(); location.href = '/'; } };
  $('#wipe').onclick = async () => {
    const t = prompt(`Hiermee verwijder je het huishouden en ALLE recepten, planning en beoordelingen, ook voor je vriendin. Dit kan niet ongedaan worden gemaakt.\n\nTyp VERWIJDER om te bevestigen:`);
    if (t?.trim().toUpperCase() !== 'VERWIJDER') return;
    await api('/household', { method: 'DELETE' }); localStorage.clear(); location.href = '/';
  };
  $('#pw').onclick = () => { S.weekStart = addDays(from, -7); renderWeek(); };
  $('#nw').onclick = () => { S.weekStart = addDays(from, 7); renderWeek(); };
  app.querySelectorAll('.slot').forEach(b => b.onclick = () => pickRecipe(b.dataset.d, b.dataset.s, get(b.dataset.d, b.dataset.s)));
  if ($('#hero')) $('#hero').onclick = () => tr ? viewRecipe(tr) : pickRecipe(today, 'dinner', tp);
}
function pickRecipe(date, slot, cur) {
  S.sub = true;
    app.innerHTML = `<div class="card"><h3>${date} · ${slot === 'dinner' ? 'Avondeten' : 'Lunch'}</h3>
  <input id="q" placeholder="Zoek op gerecht of ingrediënten: kip, rijst" autofocus><div id="list"></div>
  <input id="note" placeholder="Of vrije notitie (bv. restjes, uit eten)" value="${esc(cur?.note || '')}">
  <div class="row"><button class="sec" id="back">Terug</button><button class="sec" id="clr">Leegmaken</button><button class="pri" id="sv">Notitie opslaan</button></div></div>`;
  const draw = () => { const q = $('#q').value;
    const res = q.trim() ? search(q) : [...S.recipes].sort((a, b) => score(b) - score(a)).map(r => ({ r, hits: 0, total: 0 }));
    $('#list').innerHTML = res.map(x => { const r = x.r; return `<button class="slot" data-id="${r.id}" style="display:flex;align-items:center;gap:10px;width:100%;margin:4px 0">${pic(r, 'sm')}${badge(x)}${esc(r.title)} <span class="muted">⭐${avg(r).toFixed(1)} · ${r.eaten_count}×</span></button>`; }).join('') || '<p class="muted">Niets gevonden. Voeg recepten toe bij "Recepten".</p>';
    $('#list').querySelectorAll('button').forEach(b => b.onclick = () => set(+b.dataset.id)); };
  const set = async (id, note = '') => { await api('/plan', { method: 'PUT', body: { date, slot, recipe_id: id, note } }); renderWeek(); };
  $('#q').oninput = draw; draw();
  $('#back').onclick = renderWeek; $('#clr').onclick = () => set(null);
  $('#sv').onclick = () => set(null, $('#note').value.trim());
}
// Zoeken: "kip, rijst" -> recepten waarvan titel/hoofdingrediënt/ingrediënten de termen bevatten, meeste treffers eerst
function search(q, list = S.recipes) {
  const terms = q.toLowerCase().split(/[,;\n]+|\s+en\s+/).map(t => t.trim()).filter(Boolean);
  if (!terms.length) return list.map(r => ({ r, hits: 0, total: 0 }));
  return list.map(r => {
    const hay = [r.title, r.main_ingredient, ...r.ingredients.map(i => i.name)].join(' | ').toLowerCase();
    return { r, hits: terms.filter(t => hay.includes(t)).length, total: terms.length };
  }).filter(x => x.hits).sort((a, b) => b.hits - a.hits || score(b.r) - score(a.r));
}
const badge = x => x.total > 1 ? `<span class="muted">${x.hits}/${x.total} · </span>` : '';
const avg = r => { const v = Object.values(r.ratings || {}); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 3; };
// voorkeur: gemiddelde score + lichte bonus voor vaker gegeten, malus als recent gegeten
function score(r) { const days = r.last_eaten ? (Date.now() - new Date(r.last_eaten)) / 864e5 : 99; return avg(r) + Math.min(r.eaten_count, 5) * 0.1 - (days < 7 ? 1.5 : 0); }

/* ---------- Recepten ---------- */
function renderRecipes(q = '') {
  const res = search(q).map(x => ({ ...x, r: x.r }));
  app.innerHTML = `<input id="q" class="search" placeholder="🔍 Zoek recepten, ingrediënten: kip, rijst" value="${esc(q)}"><button class="pri" id="add" style="width:100%">+ Nieuw recept</button>${res.map(({ r, ...x }) => `<div class="card rc" data-id="${r.id}">${pic(r)}<div class="rb"><b>${badge(x)}${esc(r.title)}</b>
  <div class="muted">${r.ingredients.length} ingrediënten · ${r.eaten_count}× gegeten · ⭐${avg(r).toFixed(1)}</div></div></div>`).join('') || '<p class="muted">Geen recepten gevonden.</p>'}`;
  $('#add').onclick = () => editRecipe();
  $('#q').oninput = e => { const v = e.target.value; clearTimeout(S.qt); S.qt = setTimeout(() => { renderRecipes(v); const i = $('#q'); i.focus(); i.setSelectionRange(v.length, v.length); }, 250); };
  app.querySelectorAll('.card').forEach(c => {
    const id = +c.dataset.id;
    c.onclick = () => viewRecipe(S.recipes.find(r => r.id === id));
  });
}
function editRecipe(r = { title: '', servings: 2, ingredients: [], steps: '', main_ingredient: '' }) {
  S.sub = true;
  const lines = r.ingredients.map(i => [i.qty ?? '', i.unit ?? '', i.name].join(' ').trim()).join('\n');
  app.innerHTML = `<div class="card"><h3>${r.id ? 'Recept bewerken' : 'Nieuw recept'}</h3>
  ${r.id ? '' : `<input id="url" placeholder="Plak link (website, Instagram, TikTok…)">
  <textarea id="cap" rows="2" placeholder="Lukt de link niet? Plak hier het onderschrift van de post"></textarea>
  <div class="row"><input id="img" type="file" accept="image/*"><button class="pri" id="imp" style="flex:0">Haal recept op</button></div><p class="muted" id="msg">Ingrediënten en werkwijze worden automatisch ingevuld. Screenshots werken ook.</p>`}
  <input id="t" placeholder="Titel" value="${esc(r.title)}"><input id="m" placeholder="Hoofdingrediënt (bv. kip)" value="${esc(r.main_ingredient)}">
  <input id="s" type="number" min="1" value="${r.servings}"><textarea id="i" rows="6" placeholder="Eén ingrediënt per lijn, bv. 400 g kipfilet">${esc(lines)}</textarea>
  <textarea id="st" rows="5" placeholder="Bereiding">${esc(r.steps)}</textarea><input id="src" placeholder="Bronlink (bv. Instagram)" value="${esc(r.source_url || '')}">
  <div class="row">${pic({ image: r.image }, 'sm')}<label class="muted">Foto van het gerecht<input id="photo" type="file" accept="image/*"></label></div>
  <div class="row"><button class="sec" id="back">Terug</button>${r.id ? '<button class="sec" id="del">Verwijderen</button>' : ''}<button class="pri" id="sv">Opslaan</button></div></div>`;
  let image = r.image || null;
  const parse = txt => txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.match(/^([\d.,\/]+)?\s*(g|kg|ml|l|el|tl|stuks?|blik(?:ken)?|teentjes?)?\s*(.+)$/i); const q = m[1] ? Number(m[1].replace(',', '.')) : undefined;
    return { name: m[3], qty: Number.isNaN(q) ? undefined : q, unit: m[2] || undefined }; });
  $('#back').onclick = renderRecipes;
  if ($('#imp')) $('#imp').onclick = async () => { $('#msg').textContent = 'Bezig…'; try {
    const f = $('#img').files[0]; const image = f ? await shrink(f) : undefined;
    const d = await api('/recipes/import', { method: 'POST', body: { url: $('#url').value || undefined, text: $('#cap').value || undefined, image } });
    if (!image) image = d.image || (f ? await shrink(f, 600, 0.8) : null);
    $('#t').value = d.title; $('#m').value = d.main_ingredient || ''; $('#s').value = d.servings; $('#st').value = d.steps; $('#src').value = d.source_url;
    $('#i').value = d.ingredients.map(i => [i.qty ?? '', i.unit ?? '', i.name].join(' ').trim()).join('\n'); $('#msg').textContent = 'Gevonden. Controleer en bewaar.'; } catch (e) { $('#msg').textContent = e.message; } };
  $('#photo').onchange = async e => { image = await shrink(e.target.files[0], 700, 0.8); };
  if ($('#del')) $('#del').onclick = async () => { if (confirm('Verwijderen?')) { await api('/recipes/' + r.id, { method: 'DELETE' }); S.recipes = await api('/recipes'); renderRecipes(); } };
  $('#sv').onclick = async () => { const body = { title: $('#t').value, main_ingredient: $('#m').value, servings: +$('#s').value, ingredients: parse($('#i').value), steps: $('#st').value, source_url: $('#src').value || null, image };
    if (!body.title) return; await api(r.id ? '/recipes/' + r.id : '/recipes', { method: r.id ? 'PUT' : 'POST', body }); S.recipes = await api('/recipes'); renderRecipes(); };
}

function shrink(file, max = 1600, q = 0.85) { // afbeelding verkleinen vóór upload
  return new Promise((ok, no) => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
    c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', q)); }; im.onerror = no; im.src = URL.createObjectURL(file); });
}
function viewRecipe(r) {
  S.sub = true; scrollTo(0, 0);
  const steps = (r.steps || '').split('\n').map(x => x.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);
  app.innerHTML = `<div class="dhero" style="background-image:linear-gradient(transparent 50%,var(--bg)),url('${esc(r.image || '')}'),linear-gradient(135deg,#3a2a1c,#1d1713)">
    <button class="round" id="back">‹</button><button class="round" id="edit" style="right:12px;left:auto">✎</button></div>
  <h2 style="margin:4px 0">${esc(r.title)}</h2>
  <div class="chips"><span>👥 ${r.servings} pers.</span><span>🥕 ${r.ingredients.length} ingr.</span><span>⭐ ${avg(r).toFixed(1)}</span><span>🍴 ${r.eaten_count}×</span></div>
  <div class="stars">Jouw score: ${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${(r.ratings[S.person] || 0) >= n ? 'on' : ''}">★</button>`).join('')}</div>
  ${r.source_url ? `<a class="pri btn big" href="${esc(r.source_url)}" target="_blank" rel="noopener">▶ ${/instagram|tiktok|youtu/i.test(r.source_url) ? 'Bekijk video' : 'Bekijk bron'}</a>` : ''}
  <h3>Ingrediënten</h3>${r.ingredients.map(i => `<label class="ck"><input type="checkbox"><span>${i.qty ?? ''} ${esc(i.unit ?? '')} ${esc(i.name)}</span></label>`).join('') || '<p class="muted">Nog geen ingrediënten.</p>'}
  <h3>Werkwijze</h3>${steps.map((t, n) => `<div class="card step"><i>${n + 1}</i><span>${esc(t)}</span></div>`).join('') || '<p class="muted">Nog geen werkwijze.</p>'}`;
  $('#back').onclick = () => render(); $('#edit').onclick = () => editRecipe(r);
  app.querySelectorAll('.stars button').forEach(b => b.onclick = async () => { await api(`/recipes/${r.id}/rate`, { method: 'POST', body: { person: S.person, stars: +b.dataset.n } }); S.recipes = await api('/recipes'); viewRecipe(S.recipes.find(x => x.id === r.id)); });
}

/* ---------- Gegeten (historiek) ---------- */
function renderHistory() {
  const list = S.recipes.filter(r => r.eaten_count > 0).sort((a, b) => (b.last_eaten || '').localeCompare(a.last_eaten || ''));
  app.innerHTML = `<h3>Database: alles wat we al gegeten hebben</h3>${list.map(r => `<div class="card" data-id="${r.id}"><div class="rc" style="margin:0 0 8px">${pic(r)}<div class="rb"><b>${esc(r.title)}</b>
  <div class="muted">${r.eaten_count}× gegeten · laatst op ${r.last_eaten} · ⭐${avg(r).toFixed(1)}</div></div></div>
  <div class="row"><button class="sec view">Bekijken</button><button class="pri plan">Opnieuw inplannen</button></div></div>`).join('') || '<p class="muted">Hier verschijnen gerechten zodra hun dag voorbij is.</p>'}`;
  app.querySelectorAll('.card').forEach(c => { const r = S.recipes.find(x => x.id === +c.dataset.id);
    c.querySelector('.view').onclick = () => viewRecipe(r);
    c.querySelector('.plan').onclick = () => planAgain(r); });
}
function planAgain(r) {
  S.sub = true;
  const days = Array.from({ length: 14 }, (_, i) => addDays(monday(new Date()), i));
  app.innerHTML = `<div class="card"><h3>${esc(r.title)} inplannen</h3><select id="d">${days.map(d => `<option>${d}</option>`).join('')}</select>
  <select id="sl"><option value="dinner">Avondeten</option><option value="lunch">Lunch</option></select>
  <div class="row"><button class="sec" id="back">Terug</button><button class="pri" id="ok">Inplannen</button></div></div>`;
  $('#back').onclick = renderHistory;
  $('#ok').onclick = async () => { await api('/plan', { method: 'PUT', body: { date: $('#d').value, slot: $('#sl').value, recipe_id: r.id } }); S.tab = 'week'; S.weekStart = monday($('#d').value); render(); };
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
setInterval(() => { if (S.code && S.person && !document.activeElement?.matches('input,textarea,select') && S.tab !== 'recipes' && !S.sub) render(); }, 8000);

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
start();
