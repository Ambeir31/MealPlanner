const $ = s => document.querySelector(s), app = $('#app'), nav = $('#tabs');
const S = { code: localStorage.code, person: localStorage.person || '', tab: 'home', day: iso(new Date()), month: iso(new Date()).slice(0, 8) + '01', shopStart: monday(new Date()),
  store: localStorage.store || 'colruyt', recipes: [], plan: [], filter: 'all', pending: null, sub: false };
const SLOTS = [['dinner', 'Avondeten'], ['lunch', 'Lunch']];
const WD = ['ma', 'di', 'wo', 'do', 'vr', 'za', 'zo'];

/* ---------- helpers ---------- */
function iso(d) { return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }
function monday(d) { d = new Date(typeof d === 'string' ? d + 'T12:00' : d); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); }
function addDays(s, n) { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return iso(d); }
const fmt = (d, o) => new Date(d + 'T12:00').toLocaleDateString('nl-BE', o);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const IC = {
  home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>', cal: '<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M8 3v4M16 3v4M3 10h18"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', cart: '<path d="M3 4h3l2.5 11h9L20 8H7"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
  db: '<ellipse cx="12" cy="6" rx="8" ry="3"/><path d="M4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  play: '<path d="M8 5l11 7-11 7z"/>', spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>', fork: '<path d="M7 3v8M4 3v5a3 3 0 006 0V3M7 11v10M17 3c-3 2-3 8 0 10v8"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3M14 9l2 2"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  out: '<path d="M9 4H6a2 2 0 00-2 2v12a2 2 0 002 2h3M15 8l4 4-4 4M19 12H9"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
};
const ic = n => `<svg class="i" viewBox="0 0 24 24">${IC[n]}</svg>`;
const bg = (img, shade = '') => `background-image:${shade}url('${esc(img || '')}')`;
const SHADE = 'linear-gradient(transparent 25%,rgba(0,0,0,.72)),';
const avg = r => { const v = Object.values(r.ratings || {}); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0; };

S.cache = {}; S.tok = 0;
async function rawApi(path, opts = {}) {
  const r = await fetch('/api' + path, { ...opts, headers: { 'content-type': 'application/json', 'x-household': S.code || '' }, body: opts.body && JSON.stringify(opts.body) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
}
async function api(path, opts = {}) {
  const d = await rawApi(path, opts);
  // na een wijziging de bewaarde planning/lijsten meteen vernieuwen, zodat het scherm direct klopt
  if (opts.method && opts.method !== 'GET' && path !== '/shopping/check' && !path.startsWith('/household')) await Promise.all(Object.keys(S.cache).map(k => load(k)));
  return d;
}
// Haalt data op en bewaart ze; geeft true terug als ze veranderd is
async function load(path) { const d = await rawApi(path), old = JSON.stringify(S.cache[path]); S.cache[path] = d; return JSON.stringify(d) !== old; }
// Toon meteen wat we al hebben en ververs op de achtergrond (alleen als je nog op hetzelfde scherm bent)
function swr(paths, draw) {
  const tok = S.tok; draw();
  paths.forEach(p => load(p).then(changed => { if (changed && tok === S.tok && !S.sub) draw(); }).catch(() => {}));
}
const loadRecipes = async () => (S.recipes = await api('/recipes'));
const planAt = (d, s) => S.plan.find(p => p.date === d && p.slot === s);
const recipeOf = p => p && S.recipes.find(r => r.id === p.recipe_id);

// Zoeken: "kip, rijst" -> recepten met die termen in titel/hoofdingrediënt/ingrediënten, meeste treffers eerst
function search(q, list = S.recipes) {
  const terms = q.toLowerCase().split(/[,;\n]+|\s+en\s+/).map(t => t.trim()).filter(Boolean);
  if (!terms.length) return list.map(r => ({ r, hits: 0, total: 0 }));
  return list.map(r => {
    const hay = [r.title, r.main_ingredient, ...r.ingredients.map(i => i.name)].join(' | ').toLowerCase();
    return { r, hits: terms.filter(t => hay.includes(t)).length, total: terms.length };
  }).filter(x => x.hits).sort((a, b) => b.hits - a.hits || avg(b.r) - avg(a.r));
}

/* ---------- start ---------- */
async function start() {
  const p = new URLSearchParams(location.search);
  if (p.get('code')) { localStorage.code = S.code = p.get('code'); history.replaceState({}, '', '/'); }
  if (!S.code) return welcome();
  if (!S.person) return pickPerson();
  try { await loadRecipes(); } catch { delete localStorage.code; S.code = ''; return welcome(); }
  nav.hidden = false;
  nav.innerHTML = [['home', 'home', 'Start'], ['cal', 'cal', 'Kalender'], ['search', 'search', 'Zoeken'], ['db', 'db', 'Database'], ['shop', 'cart', 'Lijst']]
    .map(([t, i, l]) => `<button data-t="${t}">${ic(i)}${l}</button>`).join('');
  nav.querySelectorAll('button').forEach(b => b.onclick = () => go(b.dataset.t));
  render();
}
function go(t) { S.tab = t; S.pending = t === 'search' || t === 'db' ? S.pending : null; render(); scrollTo(0, 0); }
function welcome() {
  nav.hidden = true;
  app.innerHTML = `<div class="top"><div><h1>MealPlanner</h1><small>Samen plannen wat jullie eten</small></div></div>
  <div class="card"><h3 style="margin-top:0">Nieuw huishouden starten</h3><p class="muted">Kies zelf een code van 6 tot 12 cijfers. Jullie delen die met elkaar om samen in dezelfde planning te zitten.</p>
  <input id="nc" inputmode="numeric" pattern="[0-9]*" maxlength="12" placeholder="Jouw code, bv. 482915" autocomplete="off"><p class="warn" id="e1"></p>
  <button class="pri" id="new" style="width:100%">Huishouden starten</button></div>
  <div class="card"><h3 style="margin-top:0">Deelnemen aan een huishouden</h3><input id="c" inputmode="numeric" pattern="[0-9]*" maxlength="12" placeholder="Code" autocomplete="off"><p class="warn" id="e2"></p>
  <button class="sec" id="join" style="width:100%">Deelnemen</button></div>`;
  const digits = e => { e.target.value = e.target.value.replace(/\D/g, ''); };
  $('#nc').oninput = digits; $('#c').oninput = digits;
  $('#new').onclick = async () => {
    const code = $('#nc').value;
    if (!/^\d{6,12}$/.test(code)) { $('#e1').textContent = 'Kies een code van 6 tot 12 cijfers.'; return; }
    try { await rawApi('/household', { method: 'POST', body: { code } }); localStorage.code = S.code = code; start(); } catch (e) { $('#e1').textContent = e.message; }
  };
  $('#join').onclick = async () => {
    const code = $('#c').value.trim(); if (!code) return;
    try { await rawApi('/household/join', { method: 'POST', body: { code } }); localStorage.code = S.code = code; start(); } catch (e) { $('#e2').textContent = e.message; }
  };
}
function pickPerson() {
  nav.hidden = true;
  app.innerHTML = `<div class="card"><h3 style="margin-top:0">Hoe heet je?</h3><input id="n" placeholder="Je naam"><button class="pri" id="ok" style="width:100%">Verder</button></div>`;
  $('#ok').onclick = () => { if ($('#n').value.trim()) { localStorage.person = S.person = $('#n').value.trim(); start(); } };
}
function render() {
  S.tok++; S.sub = false; nav.hidden = false;
  nav.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === S.tab));
  ({ home: renderHome, cal: renderCal, search: renderSearch, db: renderDb, shop: renderShop })[S.tab]();
}
const greet = () => { const h = new Date().getHours(); return h < 6 ? 'Goeienacht' : h < 12 ? 'Goeiemorgen' : h < 18 ? 'Goeiemiddag' : 'Goeieavond'; };
const topbar = (title, sub) => `<div class="top"><div><h1>${title}</h1><small>${sub}</small></div><button class="avatar" id="me">${esc(S.person[0] || '?').toUpperCase()}</button></div>`;
const bindTop = () => { const m = $('#me'); if (m) m.onclick = () => renderSettings(); };

/* ---------- dag + maaltijden ---------- */
function dayMeals(d) {
  return SLOTS.map(([s, l]) => {
    const p = planAt(d, s), r = recipeOf(p), small = s !== 'dinner';
    if (r) return `<button class="meal ${small ? 'sm' : ''}" data-d="${d}" data-s="${s}" style="${small ? '' : bg(r.image, SHADE)}">${small ? `<div class="pic" style="width:52px;height:52px;${bg(r.image)}"></div>` : ''}<div style="${small ? 'color:var(--tx)' : ''}"><small>${l}</small><h3>${esc(r.title)}</h3></div></button>`;
    if (p?.note) return `<button class="meal sm" data-d="${d}" data-s="${s}" style="color:var(--tx);background:var(--card)"><div><small>${l}</small><h3>${esc(p.note)}</h3></div></button>`;
    return `<button class="meal empty ${small ? 'sm' : ''}" data-d="${d}" data-s="${s}">${ic('plus')}<span>${l} kiezen</span></button>`;
  }).join('');
}
function bindMeals() {
  app.querySelectorAll('.meal').forEach(b => b.onclick = () => {
    const { d, s } = b.dataset, p = planAt(d, s), r = recipeOf(p);
    r ? viewRecipe(r, { d, s }) : pickRecipe(d, s, p);
  });
}

/* ---------- Start ---------- */
function renderHome() {
  const from = monday(S.day), to = addDays(from, 6), pp = `/plan?from=${from}&to=${to}`, sp = `/shopping?from=${from}&to=${to}&store=${S.store}`;
  swr([pp, sp], () => {
    S.plan = S.cache[pp] || [];
    const t = iso(new Date()), shop = S.cache[sp], unchecked = shop ? shop.flatMap(x => x.items).filter(i => !i.checked).length + ' nog te kopen' : 'Bekijk je lijst';
    app.innerHTML = `${topbar(`${greet()}, ${esc(S.person)}`, fmt(t, { weekday: 'long', day: 'numeric', month: 'long' }))}
  <div class="strip">${Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i), has = S.plan.some(p => p.date === d);
    return `<button data-d="${d}" class="${d === S.day ? 'on' : ''}"><small>${WD[i]}</small><b>${+d.slice(8)}</b>${has ? '<i class="dot"></i>' : '<i class="dot" style="opacity:0"></i>'}</button>`; }).join('')}</div>
  <h2>${S.day === t ? 'Vandaag' : fmt(S.day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${dayMeals(S.day)}
  <h2>Snel naar</h2><div class="blocks">
   <button class="block" data-g="search"><div class="ic">${ic('search')}</div><div><b>Recepten zoeken</b><span>Eigen, online en AI</span></div></button>
   <button class="block" data-g="shop"><div class="ic">${ic('cart')}</div><div><b>Boodschappen</b><span>${unchecked}</span></div></button>
   <button class="block" data-g="cal"><div class="ic">${ic('cal')}</div><div><b>Kalender</b><span>Hele maand</span></div></button>
   <button class="block" data-g="db"><div class="ic">${ic('db')}</div><div><b>Database</b><span>${S.recipes.length} recepten</span></div></button></div>`;
    bindTop(); bindMeals();
    app.querySelectorAll('.strip button').forEach(b => b.onclick = () => { S.day = b.dataset.d; renderHome(); });
    app.querySelectorAll('.block').forEach(b => b.onclick = () => go(b.dataset.g));
  });
}

/* ---------- Kalender ---------- */
function renderCal() {
  const first = S.month, start = monday(first), pp = `/plan?from=${start}&to=${addDays(start, 41)}`;
  swr([pp], () => {
    S.plan = S.cache[pp] || [];
    const t = iso(new Date());
    app.innerHTML = `${topbar('Kalender', '')}<div class="mhead"><button id="pm">${ic('back')}</button><b style="font-size:1.15rem;text-transform:capitalize">${fmt(first, { month: 'long', year: 'numeric' })}</b><button id="nm">${ic('next')}</button></div>
  <div class="cal">${WD.map(w => `<div class="wd">${w}</div>`).join('')}${Array.from({ length: 42 }, (_, i) => { const d = addDays(start, i), n = S.plan.filter(p => p.date === d).length;
    return `<button class="d ${d.slice(0, 7) !== first.slice(0, 7) ? 'out' : ''} ${d === t ? 'today' : ''} ${d === S.day ? 'on' : ''}" data-d="${d}">${+d.slice(8)}<i class="dot" style="${n ? '' : 'opacity:0'}"></i></button>`; }).join('')}</div>
  <h2>${fmt(S.day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${dayMeals(S.day)}`;
    bindTop(); bindMeals();
    const shift = n => { const d = new Date(first + 'T12:00'); d.setMonth(d.getMonth() + n); S.month = iso(d).slice(0, 8) + '01'; renderCal(); };
    $('#pm').onclick = () => shift(-1); $('#nm').onclick = () => shift(1);
    app.querySelectorAll('.cal .d').forEach(b => b.onclick = () => { S.day = b.dataset.d; renderCal(); });
  });
}

/* ---------- Kies een gerecht voor een dag ---------- */
function pickRecipe(date, slot, cur) {
  S.sub = true;
  const label = SLOTS.find(x => x[0] === slot)[1];
  app.innerHTML = `<div class="top"><div><h1>${label}</h1><small>${fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })}</small></div><button class="avatar" id="back" style="background:var(--card2);color:var(--tx)">${ic('back')}</button></div>
  <div class="search">${ic('search')}<input id="q" placeholder="Zoek op gerecht of ingrediënten: kip, rijst"></div><div id="list" style="margin-top:10px"></div>
  <button class="sec" id="more" style="width:100%;margin-top:8px">${ic('spark')} Zoek meer online of met AI</button>
  <h3>Of een notitie</h3><input id="note" placeholder="Bv. restjes, uit eten" value="${esc(cur?.note || '')}">
  <div class="row"><button class="sec danger" id="clr">Leegmaken</button><button class="pri" id="sv">Notitie opslaan</button></div>`;
  const set = async (id, note = '') => { await api('/plan', { method: 'PUT', body: { date, slot, recipe_id: id, note } }); render(); };
  const draw = () => { const q = $('#q').value, res = q.trim() ? search(q) : [...S.recipes].sort((a, b) => b.eaten_count - a.eaten_count).map(r => ({ r, hits: 0, total: 0 }));
    $('#list').innerHTML = res.map(x => rc(x)).join('') || '<p class="muted">Niets gevonden in je eigen recepten.</p>';
    $('#list').querySelectorAll('.rc').forEach(b => b.onclick = () => set(+b.dataset.id)); };
  $('#q').oninput = draw; draw();
  $('#back').onclick = () => render(); $('#clr').onclick = () => set(null); $('#sv').onclick = () => set(null, $('#note').value.trim());
  $('#more').onclick = () => { S.pending = { date, slot }; S.tab = 'search'; render(); };
}
const rc = ({ r, hits, total }) => `<button class="rc" data-id="${r.id}"><div class="pic" style="width:64px;height:64px;${bg(r.image)}">${r.image ? '' : ic('fork')}</div><div class="rb"><b>${total > 1 ? `<span class="muted">${hits}/${total} · </span>` : ''}${esc(r.title)}</b>
  <div class="muted">${r.ingredients.length} ingrediënten · ${r.eaten_count}× gegeten${avg(r) ? ` · ★ ${avg(r).toFixed(1)}` : ''}</div></div></button>`;

/* ---------- Zoeken: eigen + online + AI ---------- */
function renderSearch() {
  const pend = S.pending && `<div class="chips"><span class="on">Kiezen voor ${fmt(S.pending.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${SLOTS.find(x => x[0] === S.pending.slot)[1]}</span></div>`;
  app.innerHTML = `${topbar('Zoeken', 'In al je recepten, online en met AI')}${pend || ''}
  <div class="search">${ic('search')}<input id="q" placeholder="Bv. lasagne, of kip, rijst" autofocus></div><div id="res"><p class="muted" style="margin-top:14px">Typ een gerecht of ingrediënten. Je ziet eerst je eigen recepten, daarna online voorstellen.</p></div>`;
  bindTop(); let timer, seq = 0;
  $('#q').oninput = e => { clearTimeout(timer); const q = e.target.value.trim(); if (!q) return; timer = setTimeout(() => run(q, ++seq), 450); };
  const run = async (q, id) => {
    const mine = search(q);
    $('#res').innerHTML = `<h2>Mijn recepten</h2>${mine.map(x => rc(x)).join('') || '<p class="muted">Niets in je eigen recepten.</p>'}
      <h2>Online</h2><div id="on" class="spin">Zoeken…</div><button class="pri" id="ai" style="width:100%;margin-top:14px">${ic('spark')} Laat AI een recept maken voor "${esc(q)}"</button>`;
    $('#res').querySelectorAll('.rc').forEach(b => b.onclick = () => openMine(S.recipes.find(r => r.id === +b.dataset.id)));
    $('#ai').onclick = async () => { $('#ai').disabled = true; $('#ai').textContent = 'AI schrijft het recept…'; try { editRecipe(await api('/ai/recipe', { method: 'POST', body: { query: q } })); } catch (e) { $('#ai').textContent = e.message; } };
    try { const on = await api('/discover?q=' + encodeURIComponent(q)); if (id !== seq || !$('#on')) return;
      $('#on').outerHTML = on.length ? `<div class="grid">${on.map(m => `<button class="gc" data-m="${m.id}"><div class="pic" style="${bg(m.image)}"></div><div class="t"><b>${esc(m.title)}</b><span class="muted">${esc(m.info)}</span></div></button>`).join('')}</div>` : '<p class="muted">Niets online gevonden. Probeer het AI-recept.</p>';
      $('#res').querySelectorAll('.gc').forEach(b => b.onclick = async () => { b.style.opacity = .5; try { editRecipe(await api('/discover/import', { method: 'POST', body: { id: b.dataset.m } })); } catch (e) { alert(e.message); b.style.opacity = 1; } });
    } catch { if ($('#on')) $('#on').textContent = 'Online zoeken lukt nu niet.'; }
  };
}
async function openMine(r) {
  if (S.pending) { const { date, slot } = S.pending; S.pending = null; await api('/plan', { method: 'PUT', body: { date, slot, recipe_id: r.id } }); S.tab = 'home'; S.day = date; return render(); }
  viewRecipe(r);
}

/* ---------- Database ---------- */
function renderDb() {
  const draw = () => {
    const q = $('#q')?.value || '', f = S.filter;
    let list = search(q).map(x => x.r);
    if (f === 'eaten') list = list.filter(r => r.eaten_count > 0).sort((a, b) => (b.last_eaten || '').localeCompare(a.last_eaten || ''));
    if (f === 'fav') list = list.filter(r => avg(r) >= 4);
    $('#grid').innerHTML = list.map(r => `<button class="gc" data-id="${r.id}"><div class="pic" style="${bg(r.image)}">${r.image ? '' : ic('fork')}</div><div class="t"><b>${esc(r.title)}</b><span class="muted">${f === 'eaten' ? `${r.eaten_count}× · ${r.last_eaten}` : `${r.ingredients.length} ingrediënten`}</span></div></button>`).join('') || '<p class="muted">Niets gevonden.</p>';
    $('#grid').querySelectorAll('.gc').forEach(b => b.onclick = () => openMine(S.recipes.find(r => r.id === +b.dataset.id)));
  };
  app.innerHTML = `${topbar('Database', `${S.recipes.length} recepten`)}${S.pending ? '<div class="chips"><span class="on">Kies een recept om in te plannen</span></div>' : ''}
  <div class="search">${ic('search')}<input id="q" placeholder="Zoek in je recepten"></div>
  <div class="chips">${[['all', 'Alles'], ['eaten', 'Gegeten'], ['fav', 'Favorieten']].map(([k, l]) => `<button data-f="${k}" class="${S.filter === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  <div id="grid" class="grid"></div><button class="pri" id="add" style="width:100%;margin-top:16px">${ic('plus')} Nieuw recept</button>`;
  bindTop(); draw(); $('#q').oninput = draw; $('#add').onclick = () => editRecipe();
  app.querySelectorAll('.chips button').forEach(b => b.onclick = () => { S.filter = b.dataset.f; renderDb(); });
}

/* ---------- Receptdetail ---------- */
function viewRecipe(r, ctx) {
  S.sub = true; scrollTo(0, 0);
  const steps = (r.steps || '').split('\n').map(x => x.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);
  const vid = r.source_url && /instagram|tiktok|youtu/i.test(r.source_url);
  app.innerHTML = `<div class="dhero" style="${bg(r.image, 'linear-gradient(transparent 55%,var(--bg)),')}"><button class="round" id="back">${ic('back')}</button><button class="round r" id="edit">${ic('edit')}</button></div>
  <h1 style="font-size:1.6rem">${esc(r.title)}</h1>
  <div class="chips"><span>${r.servings} personen</span><span>${r.ingredients.length} ingrediënten</span><span>${r.eaten_count}× gegeten</span></div>
  <div class="stars">Jouw score ${[1, 2, 3, 4, 5].map(n => `<button data-n="${n}" class="${(r.ratings[S.person] || 0) >= n ? 'on' : ''}">★</button>`).join('')}</div>
  ${r.source_url ? `<a class="pri big" href="${esc(r.source_url)}" target="_blank" rel="noopener">${ic('play')} ${vid ? 'Bekijk video' : 'Bekijk bron'}</a>` : ''}
  <h2>Ingrediënten</h2><div class="card" style="padding:4px 14px">${r.ingredients.map(i => `<label class="ck"><input type="checkbox"><span>${i.qty ?? ''} ${esc(i.unit ?? '')} ${esc(i.name)}</span></label>`).join('') || '<p class="muted">Nog geen ingrediënten.</p>'}</div>
  <h2>Werkwijze</h2>${steps.map((t, n) => `<div class="card step"><i>${n + 1}</i><span>${esc(t)}</span></div>`).join('') || '<p class="muted">Nog geen werkwijze.</p>'}
  ${ctx ? '<button class="sec danger" id="rm" style="width:100%;margin-top:10px">Van deze dag halen</button>' : ''}`;
  $('#back').onclick = () => render(); $('#edit').onclick = () => editRecipe(r);
  if ($('#rm')) $('#rm').onclick = async () => { await api('/plan', { method: 'PUT', body: { date: ctx.d, slot: ctx.s, recipe_id: null } }); render(); };
  app.querySelectorAll('.stars button').forEach(b => b.onclick = async () => { await api(`/recipes/${r.id}/rate`, { method: 'POST', body: { person: S.person, stars: +b.dataset.n } }); await loadRecipes(); viewRecipe(S.recipes.find(x => x.id === r.id), ctx); });
}

/* ---------- Recept bewerken / importeren ---------- */
function shrink(file, max = 1600, q = 0.85) {
  return new Promise((ok, no) => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
    c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', q)); }; im.onerror = no; im.src = URL.createObjectURL(file); });
}
const lineOf = i => [i.qty ?? '', i.unit ?? '', i.name].join(' ').replace(/\s+/g, ' ').trim();
function editRecipe(r = { title: '', servings: 2, ingredients: [], steps: '', main_ingredient: '' }) {
  S.sub = true; scrollTo(0, 0);
  let image = r.image || null;
  app.innerHTML = `<div class="top"><h1>${r.id ? 'Recept bewerken' : 'Nieuw recept'}</h1><button class="avatar" id="back" style="background:var(--card2);color:var(--tx)">${ic('back')}</button></div>
  ${r.id || r.title ? '' : `<div class="card"><b>Importeren</b><input id="url" placeholder="Plak link (website, Instagram, TikTok…)">
  <textarea id="cap" rows="2" placeholder="Lukt de link niet? Plak het onderschrift van de post"></textarea>
  <div class="row"><input id="img" type="file" accept="image/*"><button class="pri" id="imp" style="flex:0;white-space:nowrap">Haal recept op</button></div><p class="muted" id="msg">Ingrediënten en werkwijze worden automatisch ingevuld. Een screenshot werkt ook.</p></div>`}
  <div class="card"><input id="t" placeholder="Titel" value="${esc(r.title)}"><input id="m" placeholder="Hoofdingrediënt (bv. kip)" value="${esc(r.main_ingredient || '')}">
  <input id="s" type="number" min="1" value="${r.servings || 2}"><textarea id="i" rows="6" placeholder="Eén ingrediënt per lijn, bv. 400 g kipfilet">${esc(r.ingredients.map(lineOf).join('\n'))}</textarea>
  <textarea id="st" rows="6" placeholder="Bereiding">${esc(r.steps || '')}</textarea><input id="src" placeholder="Bronlink (bv. Instagram)" value="${esc(r.source_url || '')}">
  <div class="row"><div class="pic" id="prev" style="width:56px;height:56px;flex:none;${bg(image)}"></div><label class="muted">Foto<input id="photo" type="file" accept="image/*"></label></div></div>
  <div class="row"><button class="sec" id="back2">Terug</button>${r.id ? '<button class="sec danger" id="del">Verwijderen</button>' : ''}<button class="pri" id="sv">Opslaan</button></div>`;
  const parse = txt => txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.match(/^([\d.,\/]+)?\s*(g|kg|ml|l|el|tl|stuks?|blik(?:ken)?|teentjes?)?\s*(.+)$/i), q = m[1] ? Number(m[1].replace(',', '.')) : undefined;
    return { name: m[3], qty: Number.isNaN(q) ? undefined : q, unit: m[2] || undefined }; });
  const back = () => (r.id ? viewRecipe(r) : render()); $('#back').onclick = back; $('#back2').onclick = back;
  if ($('#imp')) $('#imp').onclick = async () => { $('#msg').textContent = 'Bezig…'; try {
    const f = $('#img').files[0], shot = f ? await shrink(f) : undefined;
    const d = await api('/recipes/import', { method: 'POST', body: { url: $('#url').value || undefined, text: $('#cap').value || undefined, image: shot } });
    if (!image) image = d.image || (f ? await shrink(f, 600, 0.8) : null);
    $('#prev').style.backgroundImage = `url('${image || ''}')`;
    $('#t').value = d.title; $('#m').value = d.main_ingredient || ''; $('#s').value = d.servings; $('#st').value = d.steps; $('#src').value = d.source_url || '';
    $('#i').value = d.ingredients.map(lineOf).join('\n'); $('#msg').textContent = 'Gevonden. Controleer en bewaar.'; } catch (e) { $('#msg').textContent = e.message; } };
  $('#photo').onchange = async e => { image = await shrink(e.target.files[0], 700, 0.8); $('#prev').style.backgroundImage = `url('${image}')`; };
  if ($('#del')) $('#del').onclick = async () => { if (confirm('Dit recept verwijderen?')) { await api('/recipes/' + r.id, { method: 'DELETE' }); await loadRecipes(); render(); } };
  $('#sv').onclick = async () => {
    const body = { title: $('#t').value.trim(), main_ingredient: $('#m').value, servings: +$('#s').value || 2, ingredients: parse($('#i').value), steps: $('#st').value, source_url: $('#src').value || null, image };
    if (!body.title) return;
    const res = await api(r.id ? '/recipes/' + r.id : '/recipes', { method: r.id ? 'PUT' : 'POST', body }); await loadRecipes();
    if (!r.id && S.pending) { const { date, slot } = S.pending; S.pending = null; await api('/plan', { method: 'PUT', body: { date, slot, recipe_id: res.id } }); S.tab = 'home'; S.day = date; }
    render();
  };
}

/* ---------- Boodschappen ---------- */
function renderShop() {
  const from = S.shopStart, to = addDays(from, 6), sp = `/shopping?from=${from}&to=${to}&store=${S.store}`;
  swr([sp], () => {
    const groups = S.cache[sp] || [], all = groups.flatMap(g => g.items), done = all.filter(i => i.checked).length;
    app.innerHTML = `${topbar('Boodschappen', S.cache[sp] ? `${all.length - done} nog te kopen` : 'Laden…')}
  <div class="mhead"><button id="pw">${ic('back')}</button><b>${fmt(from, { day: 'numeric', month: 'short' })} – ${fmt(to, { day: 'numeric', month: 'short' })}</b><button id="nw">${ic('next')}</button></div>
  <div class="seg"><button data-s="colruyt" class="${S.store === 'colruyt' ? 'on' : ''}">Colruyt</button><button data-s="delhaize" class="${S.store === 'delhaize' ? 'on' : ''}">Delhaize / AH</button></div>
  <div class="bar"><i style="width:${all.length ? done / all.length * 100 : 0}%"></i></div>
  ${groups.length ? groups.map(g => `<div class="dept">${g.dept}</div>${g.items.map(i => `<label class="item ${i.checked ? 'done' : ''}"><input type="checkbox" data-k="${esc(i.key)}" ${i.checked ? 'checked' : ''}><span>${i.qty ? Math.round(i.qty * 10) / 10 + ' ' : ''}${esc(i.unit)} ${esc(i.name)}</span></label>`).join('')}`).join('') : `<p class="muted">${S.cache[sp] ? 'Plan eerst gerechten, dan verschijnt hier je lijst.' : ''}</p>`}`;
    bindTop();
    $('#pw').onclick = () => { S.shopStart = addDays(from, -7); renderShop(); }; $('#nw').onclick = () => { S.shopStart = addDays(from, 7); renderShop(); };
    app.querySelectorAll('.seg button').forEach(b => b.onclick = () => { localStorage.store = S.store = b.dataset.s; renderShop(); });
    app.querySelectorAll('input[type=checkbox]').forEach(c => c.onchange = async () => {
      c.closest('label').classList.toggle('done', c.checked);
      const it = groups.flatMap(g => g.items).find(i => i.key === c.dataset.k); if (it) it.checked = c.checked;
      await api('/shopping/check', { method: 'POST', body: { week: from, key: c.dataset.k, checked: c.checked } }); });
  });
}

/* ---------- Instellingen ---------- */
const TILES = [['code', 'key', 'Huishoudcode', 'Code en delen'], ['naam', 'user', 'Jouw naam', 'Naam wijzigen'], ['loskoppelen', 'out', 'Loskoppelen', 'Dit toestel'], ['verwijderen', 'trash', 'Verwijderen', 'Huishouden wissen']];
const settingsHead = (title, back) => `<div class="top"><h1>${title}</h1><button class="avatar" id="back" style="background:var(--card2);color:var(--tx)">${ic('back')}</button></div>`;
function renderSettings(section) {
  S.sub = true; nav.hidden = true; scrollTo(0, 0);
  if (!section) {
    app.innerHTML = `${settingsHead('Instellingen')}<div class="tiles">${TILES.map(([k, i, t, d]) => `<button class="tile ${k === 'verwijderen' ? 'danger' : ''}" data-k="${k}"><div class="ic">${ic(i)}</div><div><b>${t}</b><span>${d}</span></div></button>`).join('')}</div>`;
    $('#back').onclick = () => render();
    app.querySelectorAll('.tile').forEach(b => b.onclick = () => renderSettings(b.dataset.k));
    return;
  }
  const digits = e => { e.target.value = e.target.value.replace(/\D/g, ''); };
  const [, , title] = TILES.find(t => t[0] === section);
  const body = {
    code: `<div class="card"><b>Code van jullie huishouden</b><div style="font-size:2rem;font-weight:700;letter-spacing:.12em;margin:6px 0">${esc(S.code)}</div>
      <p class="muted">Wie deze code intikt of de link opent, komt in jullie huishouden. Deel hem alleen met mensen die je vertrouwt.</p><input readonly value="${location.origin}/?code=${S.code}" onclick="this.select()"></div>
      <div class="card"><b>Code wijzigen</b><p class="muted">Kies een nieuwe code van 6 tot 12 cijfers. Andere toestellen moeten daarna de nieuwe code invoeren.</p>
      <input id="newcode" inputmode="numeric" pattern="[0-9]*" maxlength="12" placeholder="Nieuwe code"><p class="warn" id="ce"></p><button class="pri" id="chg" style="width:100%">Code wijzigen</button></div>`,
    naam: `<div class="card"><b>Jouw naam</b><p class="muted">Zo zie je jezelf in de app en bij beoordelingen.</p><input id="nm" value="${esc(S.person)}"><button class="pri" id="svn" style="width:100%">Naam opslaan</button></div>`,
    loskoppelen: `<div class="card"><b>Dit toestel loskoppelen</b><p class="muted">Dit toestel vergeet het huishouden. Je recepten en planning blijven bewaard en je kan opnieuw deelnemen met de code.</p><button class="pri" id="leave" style="width:100%">Loskoppelen</button></div>`,
    verwijderen: `<div class="card"><b>Huishouden verwijderen</b><p class="muted">Dit wist het huishouden en alle recepten, planning en beoordelingen, ook voor je vriendin. Dit kan niet ongedaan worden gemaakt.</p>
      <input id="conf" placeholder="Typ VERWIJDER om te bevestigen" autocomplete="off"><button class="pri danger-fill" id="wipe" style="width:100%" disabled>Definitief verwijderen</button></div>`,
  }[section];
  app.innerHTML = settingsHead(title) + body;
  $('#back').onclick = () => renderSettings();
  if (section === 'code') {
    $('#newcode').oninput = digits;
    $('#chg').onclick = async () => {
      const code = $('#newcode').value;
      if (!/^\d{6,12}$/.test(code)) { $('#ce').textContent = 'Kies een code van 6 tot 12 cijfers.'; return; }
      try { await api('/household/code', { method: 'PUT', body: { code } }); localStorage.code = S.code = code; S.cache = {}; renderSettings('code'); } catch (e) { $('#ce').textContent = e.message; }
    };
  }
  if (section === 'naam') $('#svn').onclick = () => { if ($('#nm').value.trim()) { localStorage.person = S.person = $('#nm').value.trim(); renderSettings(); } };
  if (section === 'loskoppelen') $('#leave').onclick = () => { localStorage.clear(); location.href = '/'; };
  if (section === 'verwijderen') {
    $('#conf').oninput = e => { $('#wipe').disabled = e.target.value.trim().toUpperCase() !== 'VERWIJDER'; };
    $('#wipe').onclick = async () => { await api('/household', { method: 'DELETE' }); localStorage.clear(); location.href = '/'; };
  }
}

// Live-sync: ververs elke 10s op Start, Kalender en Lijst, tenzij je iets aan het invullen bent
setInterval(() => { if (S.code && S.person && !S.sub && ['home', 'cal', 'shop'].includes(S.tab) && !document.activeElement?.matches('input,textarea,select')) render(); }, 10000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
start();
