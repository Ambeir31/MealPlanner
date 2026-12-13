import { aggregate, groupByDept, type Ingredient } from './shopping.ts';
import { importFromUrl, pageText, isTikTok } from './importer.ts';
import { extractRecipe, generateRecipe, aiAvailable, estimatePrices, estimateNutrition, type AiEnv } from './ai.ts';
import { lookup, STORES } from './prices.ts';
import { validCode, randomCode, MAX_FAILS, BUCKET_MS } from './code.ts';
import { sanitizePrefs, parsePrefs, constraintText } from './prefs.ts';
import { sharedPage, num, addDays, validDate, safeImage } from './extras.ts';
import { searchOnline, fetchMeal, mealToText, mealToRecipe } from './discover.ts';

interface Env extends AiEnv { DB: D1Database; ASSETS: Fetcher }
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json' } });
const cleanLabels = (l: unknown) => (Array.isArray(l) ? l : []).map(x => String(x).trim().toLowerCase().slice(0, 24)).filter(Boolean).slice(0, 10);
const newCode = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    const sh = url.pathname.match(/^\/r\/([a-f0-9]{32})$/);
    if (sh) {
      const r: any = await env.DB.prepare('SELECT r.* FROM shares s JOIN recipes r ON r.id=s.recipe_id AND r.household=s.household WHERE s.token=?').bind(sh[1]).first();
      if (!r) return new Response('Dit gedeelde recept bestaat niet meer.', { status: 404 });
      return new Response(sharedPage({ ...r, ingredients: JSON.parse(r.ingredients) }, url.searchParams.has('print')), { headers: { 'content-type': 'text/html; charset=utf-8', 'referrer-policy': 'no-referrer' } });
    }
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try { return await route(req, url, env); }
    catch (e: any) { return json({ error: e.message || 'Fout' }, 500); }
  },
};

async function route(req: Request, url: URL, env: Env): Promise<Response> {
  const db = env.DB, path = url.pathname.replace(/^\/api/, ''), m = req.method;

  // Rem op raden: te veel foute pogingen vanaf hetzelfde IP-adres worden tijdelijk geblokkeerd
  const ip = req.headers.get('cf-connecting-ip') || 'lokaal', bucket = Math.floor(Date.now() / BUCKET_MS);
  const fails = ((await db.prepare('SELECT n FROM attempts WHERE ip=? AND bucket=?').bind(ip, bucket).first()) as any)?.n ?? 0;
  if (fails >= MAX_FAILS) return json({ error: 'Te veel foute pogingen. Probeer het over enkele minuten opnieuw.' }, 429);
  const fail = async (msg: string, status: number) => {
    await db.batch([
      db.prepare('INSERT INTO attempts (ip,bucket,n) VALUES (?,?,1) ON CONFLICT(ip,bucket) DO UPDATE SET n=n+1').bind(ip, bucket),
      db.prepare('DELETE FROM attempts WHERE bucket < ?').bind(bucket - 2),
    ]);
    return json({ error: msg }, status);
  };

  if (path === '/household' && m === 'POST') {
    const body: any = await req.json().catch(() => ({}));
    const code = body.code === undefined ? randomCode() : body.code;
    if (!validCode(code)) return json({ error: 'Kies een code van 6 tot 12 cijfers.' }, 400);
    if (await db.prepare('SELECT 1 FROM households WHERE code=?').bind(code).first()) return fail('Deze code is al in gebruik. Kies een andere.', 409);
    await db.prepare('INSERT INTO households (code, created) VALUES (?, ?)').bind(code, Date.now()).run();
    return json({ code });
  }
  if (path === '/household/join' && m === 'POST') {
    const { code } = (await req.json().catch(() => ({}))) as any;
    if (typeof code !== 'string' || !(await db.prepare('SELECT 1 FROM households WHERE code=?').bind(code.trim()).first())) return fail('Onbekende code.', 404);
    return json({ ok: true });
  }
  const hh = req.headers.get('x-household') || '';
  const dev = (req.headers.get('x-device') || '').slice(0, 64);
  const row: any = hh.length >= 6 ? await db.prepare('SELECT (SELECT revoked FROM members m WHERE m.household=h.code AND m.device=?) AS revoked FROM households h WHERE h.code=?').bind(dev, hh).first() : null;
  if (!row) return fail('Onbekende code', 401);
  if (row.revoked) return json({ error: 'Je toegang tot dit huishouden is ingetrokken.', revoked: true }, 401);

  if (path === '/household/code' && m === 'PUT') {
    const { code } = (await req.json().catch(() => ({}))) as any;
    if (!validCode(code)) return json({ error: 'Kies een code van 6 tot 12 cijfers.' }, 400);
    if (code === hh) return json({ code });
    if (await db.prepare('SELECT 1 FROM households WHERE code=?').bind(code).first()) return fail('Deze code is al in gebruik. Kies een andere.', 409);
    await db.batch([
      db.prepare('UPDATE households SET code=? WHERE code=?').bind(code, hh),
      db.prepare('UPDATE recipes SET household=? WHERE household=?').bind(code, hh),
      db.prepare('UPDATE plan SET household=? WHERE household=?').bind(code, hh),
      db.prepare('UPDATE checks SET household=? WHERE household=?').bind(code, hh),
      db.prepare('UPDATE members SET household=? WHERE household=?').bind(code, hh),
    ]);
    return json({ code });
  }
  if (path === '/household' && m === 'DELETE') {
    await db.batch([
      db.prepare('DELETE FROM ratings WHERE recipe_id IN (SELECT id FROM recipes WHERE household=?)').bind(hh),
      db.prepare('DELETE FROM recipes WHERE household=?').bind(hh),
      db.prepare('DELETE FROM plan WHERE household=?').bind(hh),
      db.prepare('DELETE FROM checks WHERE household=?').bind(hh),
      db.prepare('DELETE FROM members WHERE household=?').bind(hh),
      db.prepare('DELETE FROM households WHERE code=?').bind(hh),
    ]);
    return json({ ok: true });
  }

  if (path === '/prefs' && m === 'GET') return json(parsePrefs(((await db.prepare('SELECT prefs FROM households WHERE code=?').bind(hh).first()) as any)?.prefs));
  if (path === '/prefs' && m === 'PUT') {
    const cur = parsePrefs(((await db.prepare('SELECT prefs FROM households WHERE code=?').bind(hh).first()) as any)?.prefs);
    const next = sanitizePrefs(await req.json().catch(() => ({})), cur);
    await db.prepare('UPDATE households SET prefs=? WHERE code=?').bind(JSON.stringify(next), hh).run();
    return json(next);
  }
  if (path === '/members' && m === 'POST') {
    if (dev.length < 8) return json({ error: 'Toestel onbekend' }, 400);
    const { name } = (await req.json().catch(() => ({}))) as any;
    await db.prepare('INSERT INTO members (household,device,name,last_seen) VALUES (?,?,?,?) ON CONFLICT(household,device) DO UPDATE SET name=excluded.name, last_seen=excluded.last_seen').bind(hh, dev, String(name || 'Onbekend').slice(0, 40), Date.now()).run();
    return json({ ok: true });
  }
  if (path === '/members' && m === 'GET') {
    const { results } = await db.prepare('SELECT device,name,last_seen,revoked FROM members WHERE household=? ORDER BY last_seen DESC').bind(hh).all();
    return json(results.map((r: any) => ({ ...r, me: r.device === dev })));
  }
  const mem = path.match(/^\/members\/([\w-]{8,64})$/);
  if (mem && m === 'DELETE') {
    // Jezelf: je verlaat het huishouden. Een ander toestel: toegang intrekken.
    if (mem[1] === dev) await db.prepare('DELETE FROM members WHERE household=? AND device=?').bind(hh, dev).run();
    else await db.prepare('UPDATE members SET revoked=1 WHERE household=? AND device=?').bind(hh, mem[1]).run();
    return json({ ok: true });
  }

  if (path === '/recipes' && m === 'GET') {
    // Alles wat in het verleden gepland stond telt als gegeten
    const today = new Date().toISOString().slice(0, 10);
    await db.batch([
      db.prepare('UPDATE recipes SET eaten_count = eaten_count + (SELECT COUNT(*) FROM plan WHERE recipe_id=recipes.id AND household=? AND date<? AND eaten=0), last_eaten = COALESCE((SELECT MAX(date) FROM plan WHERE recipe_id=recipes.id AND household=? AND date<? AND eaten=0), last_eaten) WHERE household=?').bind(hh, today, hh, today, hh),
      db.prepare('UPDATE plan SET eaten=1 WHERE household=? AND date<? AND eaten=0 AND recipe_id IS NOT NULL').bind(hh, today),
    ]);
    const { results } = await db.prepare(`SELECT r.*, (SELECT json_group_object(person, stars) FROM ratings WHERE recipe_id=r.id) AS ratings FROM recipes r WHERE household=? ORDER BY title`).bind(hh).all();
    return json(results.map((r: any) => ({ ...r, ingredients: JSON.parse(r.ingredients), labels: JSON.parse(r.labels || '[]'), ratings: JSON.parse(r.ratings || '{}') })));
  }
  if (path === '/recipes' && m === 'POST') {
    const r: any = await req.json();
    const res = await db.prepare('INSERT INTO recipes (household,title,source_url,servings,ingredients,steps,main_ingredient,image,minutes,difficulty,labels,kcal,protein,created) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
      .bind(hh, r.title, r.source_url ?? null, r.servings ?? 2, JSON.stringify(r.ingredients ?? []), r.steps ?? '', (r.main_ingredient ?? '').toLowerCase(), r.image ?? null, r.minutes ?? null, r.difficulty ?? null, JSON.stringify(cleanLabels(r.labels)), num(r.kcal, 5000), num(r.protein, 500), Date.now()).run();
    return json({ id: res.meta.last_row_id });
  }
  if (path === '/recipes/import' && m === 'POST') {
    const { url, text, image } = (await req.json()) as any;
    if (!text && !image && url) {
      if (!isTikTok(url)) try { return json(await importFromUrl(url)); } catch (e: any) { if (!aiAvailable(env)) throw e; }
      // Geen gestructureerd recept: lees de tekst van de pagina (bv. Instagram-onderschrift) met AI
      const { text: t, image: pageImg } = await pageText(url);
      if (!t) throw new Error(isTikTok(url) ? 'Ik kan het onderschrift van deze TikTok niet ophalen. Plak het onderschrift zelf of upload een screenshot van het recept in de video.' : 'Ik kan de tekst van deze link niet lezen. Plak het onderschrift of upload een screenshot.');
      return json({ ...(await extractRecipe(env, { text: t })), source_url: url, image: pageImg || null });
    }
    if (!aiAvailable(env)) throw new Error('AI is nog niet ingesteld.');
    return json({ ...(await extractRecipe(env, { text, image })), source_url: url ?? null });
  }

  if (path === '/discover' && m === 'GET') return json(await searchOnline(url.searchParams.get('q') || ''));
  if (path === '/discover/import' && m === 'POST') {
    const meal = await fetchMeal(String(((await req.json()) as any).id));
    if (!aiAvailable(env)) return json(mealToRecipe(meal));
    try { return json({ ...(await extractRecipe(env, { text: mealToText(meal) })), image: meal.image, source_url: meal.source || null }); }
    catch { return json(mealToRecipe(meal)); }
  }
  if (path === '/ai/recipe' && m === 'POST') {
    const prefs = parsePrefs(((await db.prepare('SELECT prefs FROM households WHERE code=?').bind(hh).first()) as any)?.prefs);
    return json(await generateRecipe(env, String(((await req.json()) as any).query || ''), constraintText(prefs)));
  }

  if (path === '/ai/nutrition' && m === 'POST') {
    if (!aiAvailable(env)) throw new Error('AI is nog niet ingesteld.');
    const b: any = await req.json();
    return json(await estimateNutrition(env, String(b.title || ''), Number(b.servings) || 2, Array.isArray(b.ingredients) ? b.ingredients : []));
  }

  // Weken kopiëren en sjablonen (enkel lege plekken worden ingevuld, bestaande planning blijft)
  const applyRows = async (rows: { dow: number; slot: string; recipe_id: number | null; note: string }[], week: string) => {
    const stmt = db.prepare('INSERT INTO plan (household,date,slot,recipe_id,note) VALUES (?,?,?,?,?) ON CONFLICT(household,date,slot) DO NOTHING');
    const ok = rows.filter(r => r.dow >= 0 && r.dow < 7);
    if (ok.length) await db.batch(ok.map(r => stmt.bind(hh, addDays(week, r.dow), r.slot, r.recipe_id, r.note || '')));
    return ok.length;
  };
  const weekRows = async (from: string) => ((await db.prepare('SELECT date,slot,recipe_id,note FROM plan WHERE household=? AND date BETWEEN ? AND ? AND (recipe_id IS NOT NULL OR note != \'\')').bind(hh, from, addDays(from, 6)).all()).results as any[])
    .map(p => ({ dow: Math.round((Date.parse(p.date) - Date.parse(from)) / 864e5), slot: p.slot, recipe_id: p.recipe_id, note: p.note }));
  if (path === '/plan/copy' && m === 'POST') {
    const { from, to } = (await req.json()) as any; if (!validDate(from) || !validDate(to)) return json({ error: 'Ongeldige week' }, 400);
    return json({ copied: await applyRows(await weekRows(from), to) });
  }
  if (path === '/templates' && m === 'GET') return json(((await db.prepare('SELECT id,name,data FROM templates WHERE household=? ORDER BY id DESC').bind(hh).all()).results as any[]).map(t => ({ id: t.id, name: t.name, count: JSON.parse(t.data).length })));
  if (path === '/templates' && m === 'POST') {
    const { name, from } = (await req.json()) as any; if (!validDate(from)) return json({ error: 'Ongeldige week' }, 400);
    const rows = await weekRows(from); if (!rows.length) return json({ error: 'Deze week is nog leeg.' }, 400);
    await db.prepare('INSERT INTO templates (household,name,data,created) VALUES (?,?,?,?)').bind(hh, String(name || 'Standaardweek').slice(0, 40), JSON.stringify(rows), Date.now()).run();
    return json({ ok: true });
  }
  const tm = path.match(/^\/templates\/(\d+)(\/apply)?$/);
  if (tm && m === 'DELETE') { await db.prepare('DELETE FROM templates WHERE id=? AND household=?').bind(tm[1], hh).run(); return json({ ok: true }); }
  if (tm && tm[2] && m === 'POST') {
    const { week } = (await req.json()) as any; if (!validDate(week)) return json({ error: 'Ongeldige week' }, 400);
    const t: any = await db.prepare('SELECT data FROM templates WHERE id=? AND household=?').bind(tm[1], hh).first(); if (!t) return json({ error: 'Sjabloon niet gevonden' }, 404);
    // alleen recepten die nog bestaan
    const have = new Set(((await db.prepare('SELECT id FROM recipes WHERE household=?').bind(hh).all()).results as any[]).map(x => x.id));
    return json({ copied: await applyRows((JSON.parse(t.data) as any[]).filter(r => r.recipe_id == null || have.has(r.recipe_id)), week) });
  }

  let mm = path.match(/^\/recipes\/(\d+)$/);
  if (mm && m === 'PUT') {
    const r: any = await req.json();
    await db.prepare('UPDATE recipes SET title=?,source_url=?,servings=?,ingredients=?,steps=?,main_ingredient=?,image=?,minutes=?,difficulty=?,labels=?,kcal=?,protein=? WHERE id=? AND household=?')
      .bind(r.title, r.source_url ?? null, r.servings ?? 2, JSON.stringify(r.ingredients ?? []), r.steps ?? '', (r.main_ingredient ?? '').toLowerCase(), r.image ?? null, r.minutes ?? null, r.difficulty ?? null, JSON.stringify(cleanLabels(r.labels)), num(r.kcal, 5000), num(r.protein, 500), mm[1], hh).run();
    return json({ ok: true });
  }
  if (mm && m === 'DELETE') {
    await db.batch([db.prepare('DELETE FROM recipes WHERE id=? AND household=?').bind(mm[1], hh), db.prepare('DELETE FROM plan WHERE recipe_id=? AND household=?').bind(mm[1], hh)]);
    return json({ ok: true });
  }
  // Delen via link: een geheime, alleen-lezen pagina per recept
  mm = path.match(/^\/recipes\/(\d+)\/share$/);
  if (mm && (m === 'POST' || m === 'DELETE')) {
    if (!(await db.prepare('SELECT 1 FROM recipes WHERE id=? AND household=?').bind(mm[1], hh).first())) return json({ error: 'Recept niet gevonden' }, 404);
    if (m === 'DELETE') { await db.prepare('DELETE FROM shares WHERE recipe_id=? AND household=?').bind(mm[1], hh).run(); return json({ ok: true }); }
    let t: any = await db.prepare('SELECT token FROM shares WHERE recipe_id=? AND household=?').bind(mm[1], hh).first();
    if (!t) { const token = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''); await db.prepare('INSERT INTO shares (token,household,recipe_id,created) VALUES (?,?,?,?)').bind(token, hh, mm[1], Date.now()).run(); t = { token }; }
    return json({ token: t.token });
  }
  // Foto's van zelf gemaakte gerechten
  mm = path.match(/^\/recipes\/(\d+)\/cooked$/);
  if (mm && m === 'GET') return json((await db.prepare('SELECT id,date,photo,note,person FROM cooked WHERE household=? AND recipe_id=? ORDER BY date DESC, id DESC LIMIT 30').bind(hh, mm[1]).all()).results);
  if (mm && m === 'POST') {
    const b: any = await req.json(), photo = safeImage(b.photo);
    if (!validDate(b.date) || (!photo && !String(b.note || '').trim())) return json({ error: 'Voeg een foto of opmerking toe.' }, 400);
    if (photo.length > 900_000) return json({ error: 'Foto is te groot.' }, 413);
    if (!(await db.prepare('SELECT 1 FROM recipes WHERE id=? AND household=?').bind(mm[1], hh).first())) return json({ error: 'Recept niet gevonden' }, 404);
    await db.prepare('INSERT INTO cooked (household,recipe_id,date,photo,note,person,created) VALUES (?,?,?,?,?,?,?)').bind(hh, mm[1], b.date, photo || null, String(b.note || '').slice(0, 300), String(b.person || '').slice(0, 40), Date.now()).run();
    return json({ ok: true });
  }
  const cm = path.match(/^\/cooked\/(\d+)$/);
  if (cm && m === 'DELETE') { await db.prepare('DELETE FROM cooked WHERE id=? AND household=?').bind(cm[1], hh).run(); return json({ ok: true }); }
  mm = path.match(/^\/recipes\/(\d+)\/rate$/);
  if (mm && m === 'POST') {
    const { person, stars } = (await req.json()) as any;
    if (!(stars > 0)) await db.prepare('DELETE FROM ratings WHERE recipe_id=? AND person=?').bind(mm[1], person).run();
    else await db.prepare('INSERT INTO ratings (recipe_id,person,stars) VALUES (?,?,?) ON CONFLICT(recipe_id,person) DO UPDATE SET stars=excluded.stars').bind(mm[1], person, stars).run();
    return json({ ok: true });
  }

  if (path === '/plan' && m === 'GET') {
    const from = url.searchParams.get('from')!, to = url.searchParams.get('to')!;
    const { results } = await db.prepare('SELECT p.*, r.title, r.image FROM plan p LEFT JOIN recipes r ON r.id=p.recipe_id WHERE p.household=? AND date BETWEEN ? AND ?').bind(hh, from, to).all();
    return json(results);
  }
  if (path === '/plan' && m === 'PUT') {
    const { date, slot, recipe_id, note } = (await req.json()) as any;
    if (recipe_id == null && !note) await db.prepare('DELETE FROM plan WHERE household=? AND date=? AND slot=?').bind(hh, date, slot).run();
    else await db.prepare('INSERT INTO plan (household,date,slot,recipe_id,note) VALUES (?,?,?,?,?) ON CONFLICT(household,date,slot) DO UPDATE SET recipe_id=excluded.recipe_id, note=excluded.note').bind(hh, date, slot, recipe_id ?? null, note ?? '').run();
    return json({ ok: true });
  }
  // Een maaltijd naar een andere dag of plek verzetten; staat daar al iets, dan worden ze omgewisseld
  if (path === '/plan/move' && m === 'POST') {
    const b: any = await req.json(), SL = ['breakfast', 'lunch', 'dinner', 'snack'];
    if (!validDate(b.from?.date) || !validDate(b.to?.date) || !SL.includes(b.from?.slot) || !SL.includes(b.to?.slot)) return json({ error: 'Ongeldige plek' }, 400);
    if (b.from.date === b.to.date && b.from.slot === b.to.slot) return json({ ok: true, swapped: false });
    const get = (d: string, s: string) => db.prepare('SELECT recipe_id,note FROM plan WHERE household=? AND date=? AND slot=?').bind(hh, d, s).first() as Promise<any>;
    const a = await get(b.from.date, b.from.slot), t = await get(b.to.date, b.to.slot);
    if (!a) return json({ error: 'Deze maaltijd staat niet meer in de planning.' }, 404);
    const put = db.prepare('INSERT INTO plan (household,date,slot,recipe_id,note) VALUES (?,?,?,?,?) ON CONFLICT(household,date,slot) DO UPDATE SET recipe_id=excluded.recipe_id, note=excluded.note, eaten=0');
    const del = db.prepare('DELETE FROM plan WHERE household=? AND date=? AND slot=?');
    await db.batch([t ? put.bind(hh, b.from.date, b.from.slot, t.recipe_id, t.note || '') : del.bind(hh, b.from.date, b.from.slot), put.bind(hh, b.to.date, b.to.slot, a.recipe_id, a.note || '')]);
    return json({ ok: true, swapped: !!t });
  }
  if (path === '/plan/eaten' && m === 'POST') {
    const { date, slot } = (await req.json()) as any;
    const p: any = await db.prepare('SELECT recipe_id FROM plan WHERE household=? AND date=? AND slot=?').bind(hh, date, slot).first();
    if (p?.recipe_id) await db.prepare('UPDATE recipes SET eaten_count=eaten_count+1, last_eaten=? WHERE id=?').bind(date, p.recipe_id).run();
    return json({ ok: true });
  }

  if (path === '/shopping' && m === 'GET') {
    const from = url.searchParams.get('from')!, to = url.searchParams.get('to')!;
    const prefs = parsePrefs(((await db.prepare('SELECT prefs FROM households WHERE code=?').bind(hh).first()) as any)?.prefs), store = prefs.store;
    const { results } = await db.prepare('SELECT r.ingredients, r.servings FROM plan p JOIN recipes r ON r.id=p.recipe_id WHERE p.household=? AND p.date BETWEEN ? AND ? AND p.slot != \'lunch_leftover\'').bind(hh, from, to).all();
    const people = prefs.people;
    const list = aggregate(results.map((r: any) => ({ ingredients: JSON.parse(r.ingredients) as Ingredient[], scale: people / (r.servings || 2) })));
    const checks = (await db.prepare('SELECT key,checked FROM checks WHERE household=? AND week=?').bind(hh, from).all()).results as any[];
    const done = new Set(checks.filter(c => c.checked).map(c => c.key));
    const pr = new Map(((await db.prepare('SELECT key,price,source FROM prices WHERE household=? AND store=?').bind(hh, store).all()).results as any[]).map(x => [x.key, x]));
    return json({ store, groups: groupByDept(list, store).map(g => ({ ...g, items: g.items.map(i => ({ ...i, checked: done.has(i.key), price: pr.get(i.key)?.price ?? null, source: pr.get(i.key)?.source ?? null })) })) });
  }
  // Prijzen: zoek op de website van de winkel, anders een schatting door AI; handmatig aanpassen blijft altijd bewaard
  if (path === '/prices/refresh' && m === 'POST') {
    const { items } = (await req.json()) as any, store = parsePrefs(((await db.prepare('SELECT prefs FROM households WHERE code=?').bind(hh).first()) as any)?.prefs).store;
    const list: { key: string; name: string }[] = (Array.isArray(items) ? items : []).slice(0, 8).map((i: any) => ({ key: String(i.key).slice(0, 120), name: String(i.name).slice(0, 80) }));
    const have = new Map(((await db.prepare('SELECT key,source,ts FROM prices WHERE household=? AND store=?').bind(hh, store).all()).results as any[]).map(x => [x.key, x]));
    const todo = list.filter(i => { const h: any = have.get(i.key); return !h || (h.source !== 'manueel' && Date.now() - h.ts > 7 * 864e5); });
    const found = await Promise.all(todo.map(i => lookup(store, i.name)));
    const miss = todo.filter((_, n) => !found[n]);
    let est: Record<string, number> = {};
    if (miss.length && aiAvailable(env)) try { est = await estimatePrices(env, miss.map(i => i.name), STORES[store].name); } catch {}
    const put = db.prepare('INSERT INTO prices (household,store,key,name,price,source,url,ts) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(household,store,key) DO UPDATE SET name=excluded.name,price=excluded.price,source=excluded.source,url=excluded.url,ts=excluded.ts');
    const rows = todo.map((i, n) => found[n] ? put.bind(hh, store, i.key, found[n]!.name, found[n]!.price, 'winkel', found[n]!.url ?? null, Date.now()) : est[i.name.toLowerCase()] ? put.bind(hh, store, i.key, i.name, est[i.name.toLowerCase()], 'schatting', null, Date.now()) : null).filter(Boolean) as any[];
    if (rows.length) await db.batch(rows);
    return json({ looked: todo.length, saved: rows.length });
  }
  if (path === '/prices' && m === 'PUT') {
    const { key, price } = (await req.json()) as any, store = parsePrefs(((await db.prepare('SELECT prefs FROM households WHERE code=?').bind(hh).first()) as any)?.prefs).store, p = Number(price);
    if (price === null || price === '') await db.prepare('DELETE FROM prices WHERE household=? AND store=? AND key=?').bind(hh, store, String(key)).run();
    else if (p >= 0 && p < 1000) await db.prepare('INSERT INTO prices (household,store,key,name,price,source,ts) VALUES (?,?,?,?,?,?,?) ON CONFLICT(household,store,key) DO UPDATE SET price=excluded.price,source=\'manueel\',ts=excluded.ts').bind(hh, store, String(key), String(key).split('|')[0], Math.round(p * 100) / 100, 'manueel', Date.now()).run();
    else return json({ error: 'Ongeldige prijs' }, 400);
    return json({ ok: true });
  }
  if (path === '/shopping/check' && m === 'POST') {
    const { week, key, checked } = (await req.json()) as any;
    await db.prepare('INSERT INTO checks (household,week,key,checked) VALUES (?,?,?,?) ON CONFLICT(household,week,key) DO UPDATE SET checked=excluded.checked').bind(hh, week, key, checked ? 1 : 0).run();
    return json({ ok: true });
  }
  return json({ error: 'Niet gevonden' }, 404);
}
