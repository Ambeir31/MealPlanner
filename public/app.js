import { PALETTE, onColor, fmtQty, scaleQty, blockedBy, isFish, shareText, relTime } from '/lib.js';
const $ = s => document.querySelector(s), app = $('#app'), nav = $('#tabs');
const jget = (k, d) => { try { return JSON.parse(localStorage[k]) ?? d; } catch { return d; } };
// Per toestel: uiterlijk en gebruik
const L = { theme: 'auto', size: 'm', meta: true, scale: true, accent: 'groen', awake: true, sound: false, hideCode: false, units: 'auto', store: localStorage.store || 'colruyt', ...jget('look', {}) };
const saveL = () => { localStorage.look = JSON.stringify(L); localStorage.store = L.store; applyLook(); };
const dark = () => L.theme === 'dark' || (L.theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
function applyLook() {
  const r = document.documentElement, d = dark(), c = PALETTE.find(p => p.id === L.accent) || PALETTE[0];
  r.dataset.theme = d ? 'dark' : 'light'; r.dataset.size = L.size;
  const hex = d ? c.dark : c.light; r.style.setProperty('--ac', hex); r.style.setProperty('--acon', onColor(hex));
  localStorage.lookCss = JSON.stringify({ la: c.light, lo: onColor(c.light), da: c.dark, do: onColor(c.dark) });
  const tc = document.getElementById('tc'); if (tc) tc.content = d ? '#0e1311' : '#f3f5f4';
}
matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => L.theme === 'auto' && applyLook());
const device = localStorage.device || (localStorage.device = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(36).slice(2)));
const STORES = { colruyt: ['Colruyt', 'https://www.colruyt.be/nl'], delhaize: ['Delhaize', 'https://www.delhaize.be'], aldi: ['Aldi', 'https://www.aldi.be'], ah: ['Albert Heijn', 'https://www.ah.be'] };
const DEF_PREFS = { store: 'colruyt', people: 2, meals: { breakfast: false, lunch: true, dinner: true, snack: false }, diet: [], allergies: '', never: [], budget: null, fishDay: null };
const S = { code: localStorage.code, person: localStorage.person || '', tab: 'home', day: iso(new Date()), month: iso(new Date()).slice(0, 8) + '01', shopStart: monday(new Date()),
  store: 'colruyt', prefs: DEF_PREFS, label: '', recipes: [], plan: [], filter: 'all', pending: null, sub: false };
const ALL = { breakfast: 'Ontbijt', lunch: 'Lunch', dinner: 'Avondeten', snack: 'Snack' };
// Actieve maaltijden; de grote kaart is het avondeten (of de eerste die aan staat)
const slotList = () => { const on = ['dinner', 'breakfast', 'lunch', 'snack'].filter(k => S.prefs.meals[k]); const big = on[0]; return [big, ...['breakfast', 'lunch', 'dinner', 'snack'].filter(k => k !== big && S.prefs.meals[k])].map(k => [k, ALL[k]]); };
const slotName = k => ALL[k] || k;
const WDF = ['maandag', 'dinsdag', 'woensdag', 'donderdag', 'vrijdag', 'zaterdag', 'zondag'];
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
  out: '<path d="M9 4H6a2 2 0 00-2 2v12a2 2 0 002 2h3M15 8l4 4-4 4M19 12H9"/>', palette: '<path d="M12 3a9 9 0 100 18c1.5 0 2-1 1.4-2-.7-1.3.1-2.6 1.6-2.6H17a4 4 0 004-4c0-5-4-9.4-9-9.4z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7" r="1"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="3"/><path d="M11 18.5h2"/>', fish: '<path d="M3 12c3-5 9-6 13-3l5-3v12l-5-3c-4 3-10 2-13-3z"/><circle cx="8" cy="11" r=".8"/>', share: '<path d="M12 15V3M8 7l4-4 4 4M5 12v7h14v-7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', minus: '<path d="M5 12h14"/>', star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>', check: '<path d="M5 12l5 5 9-10"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', cook: '<path d="M4 11h16v3a6 6 0 01-6 6h-4a6 6 0 01-6-6zM8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
};
// Metaballs-loader: twee bolletjes die in elkaar vloeien (SVG-filter, geen extra bibliotheek)
let mbN = 0;
const loader = (size = 36, text = '') => { const id = 'mb' + ++mbN; return `<span class="ld" role="status" aria-label="${esc(text || 'Laden')}"><svg width="${size}" height="${size}" viewBox="0 0 100 100"><defs><filter id="${id}"><feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b"/><feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -8"/></filter></defs><g filter="url(#${id})" fill="currentColor"><circle cy="50" r="15" cx="30"><animate attributeName="cx" values="30;70;30" keyTimes="0;.5;1" calcMode="spline" keySplines=".42 0 .58 1;.42 0 .58 1" dur="1.6s" repeatCount="indefinite"/></circle><circle cy="50" r="15" cx="70"><animate attributeName="cx" values="70;30;70" keyTimes="0;.5;1" calcMode="spline" keySplines=".42 0 .58 1;.42 0 .58 1" dur="1.6s" repeatCount="indefinite"/></circle></g></svg>${text ? `<span>${esc(text)}</span>` : ''}</span>`; };
// Pictogramwissel: het oude icoon vervaagt (blur) terwijl het nieuwe verschijnt
function swapIcon(box, name) { const old = box.querySelector('svg'), n = document.createRange().createContextualFragment(ic(name)).firstChild; n.classList.add('in'); old.classList.add('out'); box.append(n); setTimeout(() => old.remove(), 220); }
const ic = n => `<svg class="i" viewBox="0 0 24 24">${IC[n]}</svg>`;
const bg = (img, shade = '') => `background-image:${shade}url('${esc(img || '')}')`;
const SHADE = 'linear-gradient(in oklch, transparent 25%, oklch(0 0 0 / .72)),';
// Favoriet = iemand van het huishouden heeft het gerecht een sterretje gegeven
const isFav = r => Object.values(r.ratings || {}).some(v => v >= 4);
const avg = r => (isFav(r) ? 1 : 0);

// Geluidje bij acties (iPhone laat websites niet trillen, daarom enkel geluid)
let ac;
function tick() {
  if (!L.sound) return;
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.08, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + .09); o.connect(g); g.connect(ac.destination); o.start(); o.stop(ac.currentTime + .1); } catch {}
  try { navigator.vibrate?.(12); } catch {}
}
let lock = null;
async function keepAwake(on) { try { if (on && L.awake && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); else { await lock?.release(); lock = null; } } catch {} }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && document.body.classList.contains('cooking')) keepAwake(true); });

S.cache = {}; S.tok = 0;
async function rawApi(path, opts = {}) {
  const r = await fetch('/api' + path, { ...opts, headers: { 'content-type': 'application/json', 'x-household': S.code || '', 'x-device': device }, body: opts.body && JSON.stringify(opts.body) });
  const d = await r.json();
  if (d.revoked) { sessionStorage.msg = d.error; delete localStorage.code; location.reload(); throw new Error(d.error); }
  if (!r.ok) throw new Error(d.error); return d;
}
async function api(path, opts = {}) {
  const d = await rawApi(path, opts);
  // na een wijziging de bewaarde planning/lijsten meteen vernieuwen, zodat het scherm direct klopt
  if (opts.method && opts.method !== 'GET' && path !== '/shopping/check' && !path.startsWith('/household') && !path.startsWith('/members')) await Promise.all(Object.keys(S.cache).map(k => load(k)));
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
const allowed = r => !blockedBy(r, S.prefs);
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
  try { S.prefs = { ...DEF_PREFS, ...(await api('/prefs')) }; S.store = S.prefs.store; } catch {}
  rawApi('/members', { method: 'POST', body: { name: S.person } }).catch(() => {});
  delete sessionStorage.msg; nav.hidden = false;
  nav.innerHTML = [['home', 'home', 'Home'], ['cal', 'cal', 'Kalender'], ['search', 'search', 'Zoeken'], ['db', 'db', 'Database'], ['shop', 'cart', 'Lijst']]
    .map(([t, i, l]) => `<button data-t="${t}" aria-label="${l}" title="${l}">${ic(i)}<span>${l}</span></button>`).join('');
  nav.querySelectorAll('button').forEach(b => b.onclick = () => go(b.dataset.t));
  render();
}
function go(t) { S.tab = t; S.pending = t === 'search' || t === 'db' ? S.pending : null; render(); scrollTo(0, 0); }
function welcome() {
  nav.hidden = true; const gone = sessionStorage.msg;
  app.innerHTML = `<div class="top"><div><h1>MealPlanner</h1><small>Samen plannen wat jullie eten</small></div></div>${gone ? `<div class="card"><p class="warn">${esc(gone)}</p></div>` : ''}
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
const isFishDay = d => S.prefs.fishDay !== null && S.prefs.fishDay === (new Date(d + 'T12:00').getDay() + 6) % 7;
const fishChip = d => isFishDay(d) ? `<div class="chips"><span class="on">${ic('fish')} Visdag</span></div>` : '';
function dayMeals(d) {
  const big = slotList()[0][0];
  return slotList().map(([s, l]) => {
    const p = planAt(d, s), r = recipeOf(p), small = s !== big;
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
    const t = iso(new Date()), shop = S.cache[sp]?.groups, unchecked = shop ? shop.flatMap(x => x.items).filter(i => !i.checked).length + ' nog te kopen' : 'Bekijk je lijst';
    app.innerHTML = `${topbar(`${greet()}, ${esc(S.person)}`, fmt(t, { weekday: 'long', day: 'numeric', month: 'long' }))}
  <div class="strip">${Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i), has = S.plan.some(p => p.date === d);
    return `<button data-d="${d}" class="${d === S.day ? 'on' : ''}"><small>${WD[i]}</small><b>${+d.slice(8)}</b>${has ? '<i class="dot"></i>' : '<i class="dot" style="opacity:0"></i>'}</button>`; }).join('')}</div>
  <h2>${S.day === t ? 'Vandaag' : fmt(S.day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${fishChip(S.day)}${dayMeals(S.day)}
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
  <h2>${fmt(S.day, { weekday: 'long', day: 'numeric', month: 'long' })}</h2>${fishChip(S.day)}${dayMeals(S.day)}`;
    bindTop(); bindMeals();
    const shift = n => { const d = new Date(first + 'T12:00'); d.setMonth(d.getMonth() + n); S.month = iso(d).slice(0, 8) + '01'; renderCal(); };
    $('#pm').onclick = () => shift(-1); $('#nm').onclick = () => shift(1);
    app.querySelectorAll('.cal .d').forEach(b => b.onclick = () => { S.day = b.dataset.d; renderCal(); });
  });
}

/* ---------- Kies een gerecht voor een dag ---------- */
function pickRecipe(date, slot, cur) {
  S.sub = true;
  const label = slotName(slot);
  app.innerHTML = `<div class="top"><div><h1>${label}</h1><small>${fmt(date, { weekday: 'long', day: 'numeric', month: 'long' })}</small></div><button class="avatar" id="back" style="background:var(--card2);color:var(--tx)">${ic('back')}</button></div>
  <div class="search">${ic('search')}<input id="q" placeholder="Zoek op gerecht of ingrediënten: kip, rijst"></div><div id="list" style="margin-top:10px"></div>
  <button class="sec" id="more" style="width:100%;margin-top:8px">${ic('spark')} Zoek meer online of met AI</button>
  <h3>Of een notitie</h3><input id="note" placeholder="Bv. restjes, uit eten" value="${esc(cur?.note || '')}">
  <div class="row"><button class="sec danger" id="clr">Leegmaken</button><button class="pri" id="sv">Notitie opslaan</button></div>`;
  const set = async (id, note = '') => { tick(); await api('/plan', { method: 'PUT', body: { date, slot, recipe_id: id, note } }); render(); };
  const draw = () => { const q = $('#q').value, fish = isFishDay(date);
    let res = (q.trim() ? search(q) : [...S.recipes].sort((a, b) => b.eaten_count - a.eaten_count).map(r => ({ r, hits: 0, total: 0 })));
    const hidden = res.filter(x => !allowed(x.r)).length; res = res.filter(x => allowed(x.r));
    if (fish) res = [...res.filter(x => isFish(x.r)), ...res.filter(x => !isFish(x.r))];
    $('#list').innerHTML = (fish ? '<div class="chips"><span class="on">Visdag: visgerechten eerst</span></div>' : '') + (res.map(x => rc(x)).join('') || '<p class="muted">Niets gevonden in je eigen recepten.</p>') + (hidden ? `<p class="muted">${hidden} recept${hidden > 1 ? 'en' : ''} verborgen door je dieet of nooit-lijst.</p>` : '');
    $('#list').querySelectorAll('.rc').forEach(b => b.onclick = () => set(+b.dataset.id)); };
  $('#q').oninput = draw; draw();
  $('#back').onclick = () => render(); $('#clr').onclick = () => set(null); $('#sv').onclick = () => set(null, $('#note').value.trim());
  $('#more').onclick = () => { S.pending = { date, slot }; S.tab = 'search'; render(); };
}
const metaBits = r => L.meta ? [r.minutes ? `${r.minutes} min` : '', r.difficulty || ''].filter(Boolean) : [];
const meta = r => metaBits(r).map(x => x + ' · ').join('');
const rc = ({ r, hits, total }) => `<button class="rc" data-id="${r.id}"><div class="pic" style="width:64px;height:64px;${bg(r.image)}">${r.image ? '' : ic('fork')}</div><div class="rb"><b>${total > 1 ? `<span class="muted">${hits}/${total} · </span>` : ''}${esc(r.title)}</b>
  <div class="muted">${meta(r)}${r.eaten_count}× gegeten${isFav(r) ? ' · ★' : ''}</div></div></button>`;

/* ---------- Zoeken: eigen + online + AI ---------- */
function renderSearch() {
  const pend = S.pending && `<div class="chips"><span class="on">Kiezen voor ${fmt(S.pending.date, { weekday: 'short', day: 'numeric', month: 'short' })} · ${slotName(S.pending.slot)}</span></div>`;
  app.innerHTML = `${topbar('Zoeken', 'In al je recepten, online en met AI')}${pend || ''}
  <div class="search">${ic('search')}<input id="q" placeholder="Bv. lasagne, of kip, rijst" autofocus></div><div id="res"><p class="muted" style="margin-top:14px">Typ een gerecht of ingrediënten. Je ziet eerst je eigen recepten, daarna online voorstellen.</p></div>`;
  bindTop(); let timer, seq = 0;
  $('#q').oninput = e => { clearTimeout(timer); const q = e.target.value.trim(); if (!q) return; timer = setTimeout(() => run(q, ++seq), 450); };
  const run = async (q, id) => {
    const mine = search(q).filter(x => allowed(x.r));
    $('#res').innerHTML = `<h2>Mijn recepten</h2>${mine.map(x => rc(x)).join('') || '<p class="muted">Niets in je eigen recepten.</p>'}
      <h2>Online</h2><div id="on" class="spin">${loader(36, 'Online zoeken…')}</div><button class="pri" id="ai" style="width:100%;margin-top:14px">${ic('spark')} Laat AI een recept maken voor "${esc(q)}"</button>`;
    $('#res').querySelectorAll('.rc').forEach(b => b.onclick = () => openMine(S.recipes.find(r => r.id === +b.dataset.id)));
    $('#ai').onclick = async () => { $('#ai').disabled = true; $('#ai').innerHTML = loader(28, 'AI schrijft het recept…'); try { editRecipe(await api('/ai/recipe', { method: 'POST', body: { query: q + (S.pending && isFishDay(S.pending.date) ? ' (een visgerecht)' : '') } })); } catch (e) { $('#ai').textContent = e.message; } };
    try { const on = await api('/discover?q=' + encodeURIComponent(q)); if (id !== seq || !$('#on')) return;
      $('#on').outerHTML = on.length ? `<div class="grid">${on.filter(m => !blockedBy({ title: m.title, ingredients: [] }, S.prefs)).map(m => `<button class="gc" data-m="${m.id}"><div class="pic" style="${bg(m.image)}"></div><div class="t"><b>${esc(m.title)}</b><span class="muted">${esc(m.info)}</span></div></button>`).join('')}</div>` : '<p class="muted">Niets online gevonden. Probeer het AI-recept.</p>';
      $('#res').querySelectorAll('.gc').forEach(b => b.onclick = async () => { b.style.opacity = .5; try { editRecipe(await api('/discover/import', { method: 'POST', body: { id: b.dataset.m } })); } catch (e) { alert(e.message); b.style.opacity = 1; } });
    } catch { if ($('#on')) $('#on').textContent = 'Online zoeken lukt nu niet.'; }
  };
}
async function openMine(r) {
  if (S.pending) { const { date, slot } = S.pending; S.pending = null; await api('/plan', { method: 'PUT', body: { date, slot, recipe_id: r.id } }); S.tab = 'home'; S.day = date; return render(); }
  viewRecipe(r);
}

/* ---------- Database ---------- */
const allLabels = () => [...new Set(S.recipes.flatMap(r => r.labels || []))].sort();
function renderDb() {
  const draw = () => {
    const q = $('#q')?.value || '', f = S.filter;
    let list = search(q).map(x => x.r);
    if (f === 'eaten') list = list.filter(r => r.eaten_count > 0).sort((a, b) => (b.last_eaten || '').localeCompare(a.last_eaten || ''));
    if (f === 'fav') list = list.filter(isFav);
    if (S.label) list = list.filter(r => (r.labels || []).includes(S.label));
    $('#grid').innerHTML = list.map(r => `<button class="gc" data-id="${r.id}"><div class="pic" style="${bg(r.image)}">${r.image ? '' : ic('fork')}</div><div class="t"><b>${esc(r.title)}</b><span class="muted">${f === 'eaten' ? `${r.eaten_count}× · ${r.last_eaten}` : metaBits(r).concat(`${r.ingredients.length} ingrediënten`).slice(0, 2).join(' · ')}</span></div></button>`).join('') || '<p class="muted">Niets gevonden.</p>';
    $('#grid').querySelectorAll('.gc').forEach(b => b.onclick = () => openMine(S.recipes.find(r => r.id === +b.dataset.id)));
  };
  app.innerHTML = `${topbar('Database', `${S.recipes.length} recepten`)}${S.pending ? '<div class="chips"><span class="on">Kies een recept om in te plannen</span></div>' : ''}
  <div class="search">${ic('search')}<input id="q" placeholder="Zoek in je recepten"></div>
  <div class="chips">${[['all', 'Alles'], ['eaten', 'Gegeten'], ['fav', 'Favorieten']].map(([k, l]) => `<button data-f="${k}" class="${S.filter === k ? 'on' : ''}">${l}</button>`).join('')}</div>
  ${allLabels().length ? `<div class="chips scroll">${allLabels().map(l => `<button data-l="${esc(l)}" class="${S.label === l ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>` : ''}
  <div id="grid" class="grid"></div><button class="pri" id="add" style="width:100%;margin-top:16px">${ic('plus')} Nieuw recept</button>`;
  bindTop(); draw(); $('#q').oninput = draw; $('#add').onclick = () => editRecipe();
  app.querySelectorAll('.chips.scroll').forEach(el => el.classList.toggle('fade', el.scrollWidth > el.clientWidth + 2));
  app.querySelectorAll('.chips button[data-f]').forEach(b => b.onclick = () => { S.filter = b.dataset.f; renderDb(); });
  app.querySelectorAll('.chips button[data-l]').forEach(b => b.onclick = () => { S.label = S.label === b.dataset.l ? '' : b.dataset.l; renderDb(); });
}

/* ---------- Receptdetail + kookmodus ---------- */
const ingLine = (i, from, to) => [fmtQty(L.scale ? scaleQty(i.qty, from, to) : i.qty, i.unit, L.units), i.name].filter(Boolean).join(' ');
function cookMode(r, people, steps, done) {
  let n = 0, showIng = false; const el = document.createElement('div'); el.className = 'cook'; document.body.append(el); document.body.classList.add('cooking'); nav.hidden = true; keepAwake(true);
  const close = () => { el.remove(); document.body.classList.remove('cooking'); keepAwake(false); nav.hidden = false; done(); };
  const draw = () => {
    el.innerHTML = `<div class="top" style="margin:0"><div><h1 style="font-size:1.2rem">${esc(r.title)}</h1><small>Stap ${n + 1} van ${steps.length}</small></div><button class="avatar" id="x" style="background:var(--card2);color:var(--tx)">${ic('close')}</button></div>
    <div class="bar"><i style="width:${(n + 1) / steps.length * 100}%"></i></div><div class="txt">${esc(steps[n])}</div>
    <div class="btns"><button class="sec" id="ing">Ingrediënten</button><button class="sec" id="pv" ${n ? '' : 'disabled'}>${ic('back')}</button><button class="pri" id="nx">${n === steps.length - 1 ? 'Klaar' : 'Volgende'}</button></div>
    ${showIng ? `<div class="ing"><b>Ingrediënten voor ${people}</b>${r.ingredients.map(i => `<p style="margin:8px 0">${esc(ingLine(i, r.servings, people))}</p>`).join('')}<button class="pri" id="hi" style="width:100%;margin-top:10px">Sluiten</button></div>` : ''}`;
    $('#x').onclick = close; $('#ing').onclick = () => { showIng = true; draw(); }; if ($('#hi')) $('#hi').onclick = () => { showIng = false; draw(); };
    $('#pv').onclick = () => { tick(); n--; draw(); }; $('#nx').onclick = () => { tick(); if (n === steps.length - 1) close(); else { n++; draw(); } };
  };
  draw();
}
function viewRecipe(r, ctx, people = L.scale ? S.prefs.people : r.servings) {
  S.sub = true; scrollTo(0, 0);
  const steps = (r.steps || '').split('\n').map(x => x.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean);
  const vid = r.source_url && /instagram|tiktok|youtu/i.test(r.source_url);
  app.innerHTML = `<div class="dhero" style="${bg(r.image, 'linear-gradient(in oklch, transparent 55%, var(--bg)),')}"><button class="round" id="back">${ic('back')}</button><button class="round r" id="edit">${ic('edit')}</button></div>
  <h1 style="font-size:1.6rem">${esc(r.title)}</h1>
  <div class="chips">${r.minutes && L.meta ? `<span>${ic('clock')} ${r.minutes} min</span>` : ''}${r.difficulty && L.meta ? `<span>${esc(r.difficulty)}</span>` : ''}<span>${r.eaten_count}× gegeten</span>${(r.labels || []).map(l => `<span>${esc(l)}</span>`).join('')}</div>
  <button class="favbtn ${(r.ratings[S.person] || 0) >= 4 ? 'on' : ''}" id="fav"><span class="swap">${ic('star')}</span><span class="lbl">${(r.ratings[S.person] || 0) >= 4 ? 'Favoriet' : 'Toevoegen aan favorieten'}</span></button>
  ${r.source_url ? `<a class="pri big" href="${esc(r.source_url)}" target="_blank" rel="noopener">${ic('play')} ${vid ? 'Bekijk video' : 'Bekijk bron'}</a>` : ''}
  <div class="opt"><span><b>Personen</b>${people !== r.servings ? `<small>Recept is voor ${r.servings}</small>` : ''}</span><div class="stepper"><button id="pm" aria-label="Minder">${ic('minus')}</button><b>${people}</b><button id="pp" aria-label="Meer">${ic('plus')}</button></div></div>
  <h2>Ingrediënten</h2><div class="card" style="padding:4px 14px">${r.ingredients.map(i => `<label class="ck"><input type="checkbox"><span>${esc(ingLine(i, r.servings, people))}</span></label>`).join('') || '<p class="muted">Nog geen ingrediënten.</p>'}</div>
  ${steps.length ? `<button class="pri big" id="cook" style="width:100%;margin-top:14px">${ic('cook')} Start kookmodus</button>` : ''}
  <h2>Werkwijze</h2>${steps.map((t, n) => `<div class="card step"><i>${n + 1}</i><span>${esc(t)}</span></div>`).join('') || '<p class="muted">Nog geen werkwijze.</p>'}
  ${ctx ? '<button class="sec danger" id="rm" style="width:100%;margin-top:10px">Van deze dag halen</button>' : ''}`;
  $('#back').onclick = () => render(); $('#edit').onclick = () => editRecipe(r);
  $('#pm').onclick = () => { tick(); viewRecipe(r, ctx, Math.max(1, people - 1)); }; $('#pp').onclick = () => { tick(); viewRecipe(r, ctx, Math.min(20, people + 1)); };
  if ($('#cook')) $('#cook').onclick = () => cookMode(r, people, steps, () => viewRecipe(r, ctx, people));
  if ($('#rm')) $('#rm').onclick = async () => { await api('/plan', { method: 'PUT', body: { date: ctx.d, slot: ctx.s, recipe_id: null } }); render(); };
  $('#fav').onclick = async () => {
    tick(); const on = (r.ratings[S.person] || 0) >= 4;
    await api(`/recipes/${r.id}/rate`, { method: 'POST', body: { person: S.person, stars: on ? 0 : 5 } });
    if (on) delete r.ratings[S.person]; else r.ratings[S.person] = 5; loadRecipes();
    const b = $('#fav'); b.classList.toggle('on', !on); b.querySelector('.lbl').textContent = on ? 'Toevoegen aan favorieten' : 'Favoriet'; swapIcon(b.querySelector('.swap'), 'star');
  };
}

/* ---------- Recept bewerken / importeren ---------- */
function shrink(file, max = 1600, q = 0.85) {
  return new Promise((ok, no) => { const im = new Image(); im.onload = () => { const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
    c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', q)); }; im.onerror = no; im.src = URL.createObjectURL(file); });
}
const lineOf = i => [i.qty ?? '', i.unit ?? '', i.name].join(' ').replace(/\s+/g, ' ').trim();
function editRecipe(r = { title: '', servings: S.prefs.people, ingredients: [], steps: '', main_ingredient: '' }) {
  S.sub = true; scrollTo(0, 0);
  let image = r.image || null;
  app.innerHTML = `<div class="top"><h1>${r.id ? 'Recept bewerken' : 'Nieuw recept'}</h1><button class="avatar" id="back" style="background:var(--card2);color:var(--tx)">${ic('back')}</button></div>
  ${r.id || r.title ? '' : `<div class="card"><b>Importeren</b><input id="url" placeholder="Plak link (website, Instagram, TikTok…)">
  <textarea id="cap" rows="2" placeholder="Lukt de link niet? Plak het onderschrift van de post"></textarea>
  <div class="row"><input id="img" type="file" accept="image/*"><button class="pri" id="imp" style="flex:0;white-space:nowrap">Haal recept op</button></div><p class="muted" id="msg">Ingrediënten en werkwijze worden automatisch ingevuld. Een screenshot werkt ook.</p></div>`}
  <div class="card"><input id="t" placeholder="Titel" value="${esc(r.title)}"><input id="m" placeholder="Hoofdingrediënt (bv. kip)" value="${esc(r.main_ingredient || '')}">
  <div class="row"><input id="s" type="number" min="1" value="${r.servings || 2}" title="Personen"><input id="mn" type="number" min="1" placeholder="Minuten" value="${r.minutes || ''}"><select id="df"><option value="">Moeilijkheid</option>${['makkelijk', 'gemiddeld', 'moeilijk'].map(x => `<option ${r.difficulty === x ? 'selected' : ''}>${x}</option>`).join('')}</select></div>
  <input id="lb" placeholder="Labels, gescheiden met komma (bv. snel, pasta)" value="${esc((r.labels || []).join(', '))}"><textarea id="i" rows="6" placeholder="Eén ingrediënt per lijn, bv. 400 g kipfilet">${esc(r.ingredients.map(lineOf).join('\n'))}</textarea>
  <textarea id="st" rows="6" placeholder="Bereiding">${esc(r.steps || '')}</textarea><input id="src" placeholder="Bronlink (bv. Instagram)" value="${esc(r.source_url || '')}">
  <div class="row"><div class="pic" id="prev" style="width:56px;height:56px;flex:none;${bg(image)}"></div><label class="muted">Foto<input id="photo" type="file" accept="image/*"></label></div></div>
  <div class="row"><button class="sec" id="back2">Terug</button>${r.id ? '<button class="sec danger" id="del">Verwijderen</button>' : ''}<button class="pri" id="sv">Opslaan</button></div>`;
  const parse = txt => txt.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const m = l.match(/^([\d.,\/]+)?\s*(g|kg|ml|l|el|tl|stuks?|blik(?:ken)?|teentjes?)?\s*(.+)$/i), q = m[1] ? Number(m[1].replace(',', '.')) : undefined;
    return { name: m[3], qty: Number.isNaN(q) ? undefined : q, unit: m[2] || undefined }; });
  const back = () => (r.id ? viewRecipe(r) : render()); $('#back').onclick = back; $('#back2').onclick = back;
  if ($('#imp')) $('#imp').onclick = async () => { $('#msg').innerHTML = loader(28, 'Recept ophalen…'); try {
    const f = $('#img').files[0], shot = f ? await shrink(f) : undefined;
    const d = await api('/recipes/import', { method: 'POST', body: { url: $('#url').value || undefined, text: $('#cap').value || undefined, image: shot } });
    if (!image) image = d.image || (f ? await shrink(f, 600, 0.8) : null);
    $('#prev').style.backgroundImage = `url('${image || ''}')`;
    $('#t').value = d.title; $('#m').value = d.main_ingredient || ''; $('#s').value = d.servings; if (d.minutes) $('#mn').value = d.minutes; if (d.difficulty) $('#df').value = d.difficulty; $('#st').value = d.steps; $('#src').value = d.source_url || '';
    $('#i').value = d.ingredients.map(lineOf).join('\n'); $('#msg').textContent = 'Gevonden. Controleer en bewaar.'; } catch (e) { $('#msg').textContent = e.message; } };
  $('#photo').onchange = async e => { image = await shrink(e.target.files[0], 700, 0.8); $('#prev').style.backgroundImage = `url('${image}')`; };
  if ($('#del')) $('#del').onclick = async () => { if (confirm('Dit recept verwijderen?')) { await api('/recipes/' + r.id, { method: 'DELETE' }); await loadRecipes(); render(); } };
  $('#sv').onclick = async () => {
    const body = { title: $('#t').value.trim(), main_ingredient: $('#m').value, servings: +$('#s').value || 2, minutes: +$('#mn').value || null, difficulty: $('#df').value || null, labels: $('#lb').value.split(',').map(x => x.trim()).filter(Boolean), ingredients: parse($('#i').value), steps: $('#st').value, source_url: $('#src').value || null, image };
    if (!body.title) return;
    const res = await api(r.id ? '/recipes/' + r.id : '/recipes', { method: r.id ? 'PUT' : 'POST', body }); await loadRecipes();
    if (!r.id && S.pending) { const { date, slot } = S.pending; S.pending = null; await api('/plan', { method: 'PUT', body: { date, slot, recipe_id: res.id } }); S.tab = 'home'; S.day = date; }
    render();
  };
}

/* ---------- Boodschappen ---------- */
const euro = n => '€ ' + n.toFixed(2).replace('.', ',');
const tried = new Set();
function renderShop() {
  const from = S.shopStart, to = addDays(from, 6), sp = `/shopping?from=${from}&to=${to}`, st = STORES[S.store] || STORES.colruyt;
  swr([sp], () => {
    const d = S.cache[sp], groups = d?.groups || [], all = groups.flatMap(g => g.items), done = all.filter(i => i.checked).length;
    const priced = all.filter(i => i.price != null), total = priced.reduce((a, i) => a + i.price, 0), est = priced.some(i => i.source === 'schatting');
    const todo = all.filter(i => i.price == null && !tried.has(S.store + i.key));
    app.innerHTML = `${topbar('Boodschappen', d ? `${all.length - done} nog te kopen` : 'Laden…')}
  <div class="mhead"><button id="pw">${ic('back')}</button><b>${fmt(from, { day: 'numeric', month: 'short' })} – ${fmt(to, { day: 'numeric', month: 'short' })}</b><button id="nw">${ic('next')}</button></div>
  <div class="shopbar"><a href="${st[1]}" target="_blank" rel="noopener"><b>${st[0]}</b></a><button id="chst" class="sec">Andere winkel</button></div>
  <div class="bar"><i style="width:${all.length ? done / all.length * 100 : 0}%"></i></div>
  ${all.length ? `<div class="card total"><span>Totaal${est || priced.length < all.length ? ' (geschat)' : ''}</span><b>${euro(total)}</b>${S.prefs.budget ? `<small class="${total > S.prefs.budget ? 'warn' : 'muted'}">Budget € ${S.prefs.budget}</small>` : ''}</div>
  ${todo.length ? `<div class="spin">${loader(26, 'Prijzen opzoeken…')}</div>` : ''}<button class="sec" id="share" style="width:100%;margin:8px 0">${ic('share')} Lijst delen</button>` : ''}
  ${groups.length ? groups.map(g => `<div class="dept">${g.dept}</div>${g.items.map(i => `<div class="item ${i.checked ? 'done' : ''}"><label><input type="checkbox" data-k="${esc(i.key)}" ${i.checked ? 'checked' : ''}><span>${esc([fmtQty(i.qty, i.unit, L.units), i.name].filter(Boolean).join(' '))}</span></label><button class="price ${i.source === 'schatting' ? 'est' : ''}" data-p="${esc(i.key)}">${i.price != null ? (i.source === 'schatting' ? '~' : '') + euro(i.price) : '€ –'}</button></div>`).join('')}`).join('') : (d ? '<p class="muted">Plan eerst gerechten, dan verschijnt hier je lijst.</p>' : `<div class="spin">${loader(36, 'Lijst laden…')}</div>`)}
  ${priced.length ? '<p class="muted" style="font-size:.8rem">Prijs per verpakking, één per product. ~ is een schatting. Tik op een prijs om hem zelf in te vullen.</p>' : ''}`;
    bindTop();
    $('#pw').onclick = () => { S.shopStart = addDays(from, -7); renderShop(); }; $('#nw').onclick = () => { S.shopStart = addDays(from, 7); renderShop(); };
    $('#chst').onclick = () => renderSettings('shop');
    if ($('#share')) $('#share').onclick = async () => {
      const text = shareText(groups, L.units, `Boodschappen ${fmt(from, { day: 'numeric', month: 'short' })} – ${fmt(to, { day: 'numeric', month: 'short' })}`);
      try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); $('#share').textContent = 'Gekopieerd naar je klembord'; } } catch {}
    };
    app.querySelectorAll('input[type=checkbox]').forEach(c => c.onchange = async () => {
      tick(); c.closest('.item').classList.toggle('done', c.checked);
      const it = all.find(i => i.key === c.dataset.k); if (it) it.checked = c.checked;
      await api('/shopping/check', { method: 'POST', body: { week: from, key: c.dataset.k, checked: c.checked } }); });
    app.querySelectorAll('.price').forEach(b => b.onclick = async () => {
      const it = all.find(i => i.key === b.dataset.p), v = prompt(`Prijs van ${it.name} (€), leeg = automatisch`, it.price ?? ''); if (v === null) return;
      await api('/prices', { method: 'PUT', body: { key: it.key, price: v.trim() === '' ? null : v.replace(',', '.') } }); if (v.trim() === '') tried.delete(S.store + it.key); await load(sp); renderShop();
    });
    // ontbrekende prijzen opzoeken, telkens enkele tegelijk
    if (todo.length) { const batch = todo.slice(0, 8), tok = S.tok; batch.forEach(i => tried.add(S.store + i.key));
      rawApi('/prices/refresh', { method: 'POST', body: { items: batch.map(i => ({ key: i.key, name: i.name })) } }).then(() => load(sp)).then(() => { if (tok === S.tok && S.tab === 'shop') renderShop(); }).catch(() => {}); }
  });
}

/* ---------- Instellingen ---------- */
const TILES = [['naam', 'user', 'Profiel', 'Naam wijzigen'], ['look', 'palette', 'Uiterlijk', 'Kleur, thema, tekstgrootte'], ['plan', 'cal', 'Planning', 'Personen en maaltijden'],
  ['eten', 'fish', 'Eten & dieet', 'Dieet, allergieën, visdag'], ['shop', 'cart', 'Boodschappen', 'Winkel, eenheden, budget'], ['gebruik', 'spark', 'Koken & gebruik', 'Kookmodus, geluid'],
  ['code', 'key', 'Huishoudcode', 'Code en delen'], ['toestellen', 'phone', 'Toestellen', 'Wie heeft toegang'], ['beheer', 'out', 'Beheer', 'Verlaten en verwijderen']];
const settingsHead = title => `<div class="top"><h1>${title}</h1><button class="avatar" id="back" style="background:var(--card2);color:var(--tx)">${ic('back')}</button></div>`;
const sw = (id, on, t, sub = '') => `<label class="opt"><span>${t}${sub ? `<small>${sub}</small>` : ''}</span><input type="checkbox" class="sw" id="${id}" ${on ? 'checked' : ''}></label>`;
const seg = (id, opts, cur) => `<div class="seg" id="${id}">${opts.map(([k, l]) => `<button data-v="${k}" class="${String(cur) === String(k) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
const bindSeg = (id, fn) => app.querySelectorAll(`#${id} button`).forEach(b => b.onclick = () => { tick(); fn(b.dataset.v); });
const savePrefs = async patch => { S.prefs = { ...DEF_PREFS, ...(await api('/prefs', { method: 'PUT', body: patch })) }; S.store = S.prefs.store; };
const tags = (list, rm = true) => list.map(x => `<span>${esc(x)}${rm ? `<button data-rm="${esc(x)}" style="border:0;background:none;color:inherit;padding:0">${ic('close')}</button>` : ''}</span>`).join('');

function renderSettings(section) {
  S.sub = true; nav.hidden = true; scrollTo(0, 0);
  if (!section) {
    app.innerHTML = `${settingsHead('Instellingen')}<div class="tiles">${TILES.map(([k, i, t, d]) => `<button class="tile" data-k="${k}"><div class="ic">${ic(i)}</div><div><b>${t}</b><span>${d}</span></div></button>`).join('')}</div>`;
    $('#back').onclick = () => render();
    app.querySelectorAll('.tile').forEach(b => b.onclick = () => renderSettings(b.dataset.k));
    return;
  }
  const digits = e => { e.target.value = e.target.value.replace(/\D/g, ''); };
  const [, , title] = TILES.find(t => t[0] === section), P = S.prefs;
  const shown = L.hideCode ? '••••••' : esc(S.code);
  const body = {
    code: `<div class="card"><b>Code van jullie huishouden</b><div style="font-size:2rem;font-weight:700;letter-spacing:.12em;margin:6px 0" id="codeview">${shown}</div>
      <p class="muted">Wie deze code intikt of de link opent, komt in jullie huishouden. Deel hem alleen met mensen die je vertrouwt.</p>
      ${sw('hc', L.hideCode, 'Code verbergen op het scherm', 'Handig als iemand meekijkt')}${L.hideCode ? '<button class="sec" id="showc" style="width:100%;margin-top:8px">Tonen</button>' : ''}
      <input readonly id="lnk" value="${L.hideCode ? 'Link verborgen' : `${location.origin}/?code=${S.code}`}" onclick="this.select()"></div>
      <div class="card"><b>Code wijzigen</b><p class="muted">Kies een nieuwe code van 6 tot 12 cijfers. Andere toestellen moeten daarna de nieuwe code invoeren.</p>
      <input id="newcode" inputmode="numeric" pattern="[0-9]*" maxlength="12" placeholder="Nieuwe code"><p class="warn" id="ce"></p><button class="pri" id="chg" style="width:100%">Code wijzigen</button></div>`,
    naam: `<div class="card"><b>Jouw naam</b><p class="muted">Zo zie je jezelf in de app en bij beoordelingen.</p><input id="nm" value="${esc(S.person)}"><button class="pri" id="svn" style="width:100%">Naam opslaan</button></div>`,
    look: `<div class="card"><b>Accentkleur</b><div class="swatches">${PALETTE.map(c => `<button class="swatch ${c.id === L.accent ? 'on' : ''}" data-c="${c.id}" aria-label="${c.name}" style="background:${dark() ? c.dark : c.light};color:${onColor(dark() ? c.dark : c.light)}">${c.id === L.accent ? ic('check') : ''}</button>`).join('')}</div></div>
      <div class="card"><b>Thema</b>${seg('th', [['auto', 'Automatisch'], ['light', 'Licht'], ['dark', 'Donker']], L.theme)}</div>
      <div class="card"><b>Tekstgrootte</b>${seg('sz', [['s', 'Klein'], ['m', 'Normaal'], ['l', 'Groot'], ['xl', 'Extra groot']], L.size)}</div>`,
    plan: `<div class="card"><div class="opt"><span><b>Standaard aantal personen</b><small>Voor nieuwe recepten, schalen en boodschappen</small></span><div class="stepper"><button id="pm">${ic('minus')}</button><b id="pn">${P.people}</b><button id="pp">${ic('plus')}</button></div></div></div>
      <div class="card"><b>Welke maaltijden plan je?</b>${Object.keys(ALL).map(k => sw('m_' + k, P.meals[k], ALL[k])).join('')}</div>`,
    eten: `<div class="card"><b>Dieet</b><div class="tags" id="diet">${['vegetarisch', 'veganistisch', 'glutenvrij', 'lactosevrij', 'notenvrij', 'geen varkensvlees'].map(d => `<button data-d="${d}" class="${P.diet.includes(d) ? 'on' : ''}">${d}</button>`).join('')}</div>
      <p class="muted">Recepten die hier niet bij passen worden verborgen bij het kiezen van een gerecht en bij het zoeken.</p></div>
      <div class="card"><b>Allergieën</b><input id="al" placeholder="Bv. pinda, schaaldieren" value="${esc(P.allergies)}"><button class="sec" id="sal" style="width:100%">Opslaan</button></div>
      <div class="card"><b>Ingrediënten die je nooit wil</b><div class="tags" id="nv">${tags(P.never)}</div><div class="row"><input id="nvi" placeholder="Bv. koriander"><button class="pri" id="nva" style="flex:0">${ic('plus')}</button></div></div>
      <div class="card"><b>Visdag</b><p class="muted">Op deze dag staan visgerechten bovenaan en krijgt de AI de hint om vis te kiezen.</p>${seg('fd', [['', 'Geen'], ...WD.map((w, i) => [i, w])], P.fishDay ?? '')}</div>`,
    shop: `<div class="card"><b>Standaardwinkel van jullie huishouden</b><p class="muted">Hier zoekt de app de prijzen op en volgt de lijst de volgorde van de winkel. Geldt voor jullie allebei.</p>${seg('st', Object.entries(STORES).map(([k, v]) => [k, v[0]]), P.store)}<a class="sec" style="display:block;text-align:center;margin-top:10px" target="_blank" rel="noopener" href="${STORES[P.store][1]}">Website van ${STORES[P.store][0]} openen</a></div>
      <div class="card"><b>Eenheden</b>${seg('un', [['auto', 'Kg en liter'], ['basic', 'Altijd g en ml']], L.units)}</div>
      <div class="card"><b>Budget per week</b><p class="muted">Wordt getoond op je lijst. Prijzen van de winkels zijn nog niet gekoppeld.</p><div class="row"><input id="bd" type="number" min="0" placeholder="€" value="${P.budget ?? ''}"><button class="pri" id="sbd" style="flex:0;white-space:nowrap">Opslaan</button></div></div>`,
    gebruik: `<div class="card">${sw('aw', L.awake, 'Scherm aan tijdens het koken', 'Niet op slot in de kookmodus')}${sw('sc', L.scale, 'Hoeveelheden per persoon schalen', 'Recepten rekenen naar je aantal personen')}${sw('mt', L.meta, 'Kooktijd en moeilijkheid tonen')}${sw('sd', L.sound, 'Geluidjes bij acties', 'Trillen kan op iPhone niet vanuit een webapp')}</div>`,
    toestellen: `<div class="card" id="devs"><div class="spin">${loader(32)}</div></div><p class="muted">Een toestel dat je verwijdert krijgt geen toegang meer. Wil je zeker zijn, wijzig dan ook de code.</p>`,
    beheer: `<div class="card"><b>Huishouden verlaten</b><p class="muted">Alleen dit toestel verlaat het huishouden. De recepten en de planning blijven bestaan voor de anderen. Je kan opnieuw deelnemen met de code.</p><button class="pri" id="leave" style="width:100%">Verlaten</button></div>
      <div class="card"><b style="color:var(--danger)">Huishouden verwijderen</b><p class="muted">Dit wist het huishouden en alle recepten, planning en beoordelingen, ook voor je vriendin. Dit kan niet ongedaan worden gemaakt.</p>
      <input id="conf" placeholder="Typ VERWIJDER om te bevestigen" autocomplete="off"><button class="pri danger-fill" id="wipe" style="width:100%" disabled>Definitief verwijderen</button></div>`,
  }[section];
  app.innerHTML = settingsHead(title) + body;
  $('#back').onclick = () => renderSettings();
  const again = () => renderSettings(section);
  if (section === 'code') {
    $('#newcode').oninput = digits;
    $('#hc').onchange = e => { L.hideCode = e.target.checked; saveL(); again(); };
    if ($('#showc')) $('#showc').onclick = () => { $('#codeview').textContent = S.code; $('#lnk').value = `${location.origin}/?code=${S.code}`; $('#showc').remove(); };
    $('#chg').onclick = async () => {
      const code = $('#newcode').value;
      if (!/^\d{6,12}$/.test(code)) { $('#ce').textContent = 'Kies een code van 6 tot 12 cijfers.'; return; }
      try { await api('/household/code', { method: 'PUT', body: { code } }); localStorage.code = S.code = code; S.cache = {}; again(); } catch (e) { $('#ce').textContent = e.message; }
    };
  }
  if (section === 'naam') $('#svn').onclick = () => { if ($('#nm').value.trim()) { localStorage.person = S.person = $('#nm').value.trim(); rawApi('/members', { method: 'POST', body: { name: S.person } }).catch(() => {}); renderSettings(); } };
  if (section === 'look') {
    app.querySelectorAll('.swatch').forEach(b => b.onclick = () => { L.accent = b.dataset.c; saveL(); tick(); again(); });
    bindSeg('th', v => { L.theme = v; saveL(); again(); }); bindSeg('sz', v => { L.size = v; saveL(); again(); });
  }
  if (section === 'plan') {
    const setP = n => { n = Math.min(20, Math.max(1, n)); $('#pn').textContent = n; savePrefs({ people: n }); };
    $('#pm').onclick = () => setP(S.prefs.people - 1); $('#pp').onclick = () => setP(S.prefs.people + 1);
    Object.keys(ALL).forEach(k => $('#m_' + k).onchange = async e => { tick(); await savePrefs({ meals: { [k]: e.target.checked } }); again(); });
  }
  if (section === 'eten') {
    app.querySelectorAll('#diet button').forEach(b => b.onclick = async () => { tick(); const d = b.dataset.d; await savePrefs({ diet: P.diet.includes(d) ? P.diet.filter(x => x !== d) : [...P.diet, d] }); again(); });
    $('#sal').onclick = async () => { await savePrefs({ allergies: $('#al').value }); $('#sal').textContent = 'Opgeslagen'; };
    const addNever = async () => { const v = $('#nvi').value.trim().toLowerCase(); if (v && !P.never.includes(v)) await savePrefs({ never: [...P.never, v] }); again(); };
    $('#nva').onclick = addNever; $('#nvi').onkeydown = e => { if (e.key === 'Enter') addNever(); };
    app.querySelectorAll('#nv [data-rm]').forEach(b => b.onclick = async () => { await savePrefs({ never: P.never.filter(x => x !== b.dataset.rm) }); again(); });
    bindSeg('fd', async v => { await savePrefs({ fishDay: v === '' ? null : +v }); again(); });
  }
  if (section === 'shop') {
    bindSeg('st', async v => { await savePrefs({ store: v }); S.cache = {}; again(); }); bindSeg('un', v => { L.units = v; saveL(); again(); });
    $('#sbd').onclick = async () => { await savePrefs({ budget: $('#bd').value === '' ? null : +$('#bd').value }); $('#sbd').textContent = 'Opgeslagen'; };
  }
  if (section === 'gebruik') {
    [['aw', 'awake'], ['sc', 'scale'], ['mt', 'meta'], ['sd', 'sound']].forEach(([id, k]) => $('#' + id).onchange = e => { L[k] = e.target.checked; saveL(); tick(); });
  }
  if (section === 'toestellen') rawApi('/members').then(list => {
    $('#devs').innerHTML = list.map(m => `<div class="dev"><div><b>${esc(m.name)}</b> ${m.device === device ? '<span class="pill">Dit toestel</span>' : ''}${m.revoked ? '<span class="pill">Ingetrokken</span>' : ''}<small>${relTime(m.last_seen)}</small></div>${m.device === device || m.revoked ? '' : `<button class="sec danger" data-dv="${esc(m.device)}">Verwijderen</button>`}</div>`).join('') || '<p class="muted">Nog geen toestellen.</p>';
    app.querySelectorAll('[data-dv]').forEach(b => b.onclick = async () => { if (confirm('Dit toestel de toegang ontnemen?')) { await rawApi('/members/' + b.dataset.dv, { method: 'DELETE' }); again(); } });
  }).catch(e => { $('#devs').textContent = e.message; });
  if (section === 'beheer') {
    $('#leave').onclick = async () => { await rawApi('/members/' + device, { method: 'DELETE' }).catch(() => {}); delete localStorage.code; delete localStorage.person; location.href = '/'; };
    $('#conf').oninput = e => { $('#wipe').disabled = e.target.value.trim().toUpperCase() !== 'VERWIJDER'; };
    $('#wipe').onclick = async () => { await api('/household', { method: 'DELETE' }); const keep = { look: localStorage.look, lookCss: localStorage.lookCss, device }; localStorage.clear(); Object.entries(keep).forEach(([k, v]) => v && (localStorage[k] = v)); location.href = '/'; };
  }
}

// Live-sync: ververs elke 10s op Start, Kalender en Lijst, tenzij je iets aan het invullen bent
setInterval(() => { if (S.code && S.person && !S.sub && ['home', 'cal', 'shop'].includes(S.tab) && !document.activeElement?.matches('input,textarea,select')) render(); }, 10000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js');
applyLook();
start();
