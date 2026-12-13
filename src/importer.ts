import { type Ingredient, guessDept } from './shopping.ts';

export function parseIngredientLine(line: string): Ingredient {
  const m = line.trim().match(/^([\d.,\/]+)?\s*(g|gr|gram|kg|kilo|ml|l|liter|el|tl|stuks?|blik(?:ken)?|teentjes?|bos(?:je)?)?\s*(.+)$/i);
  if (!m) return { name: line.trim() };
  let qty: number | undefined;
  if (m[1]) {
    const s = m[1].replace(',', '.');
    qty = s.includes('/') ? Number(s.split('/')[0]) / Number(s.split('/')[1]) : Number(s);
    if (Number.isNaN(qty)) qty = undefined;
  }
  const name = m[3].replace(/^(van|de|het|een)\s+/i, '').trim();
  return { name, qty, unit: m[2]?.toLowerCase(), dept: guessDept(name) };
}

/** Haalt een schema.org/Recipe uit een webpagina (JSON-LD). */
export async function importFromUrl(url: string) {
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (MealPlanner)' } });
  if (!res.ok) throw new Error(`Pagina ophalen mislukt (${res.status})`);
  const html = await res.text();
  const blocks = [...html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  for (const b of blocks) {
    try {
      const rec = findRecipe(JSON.parse(b));
      if (rec) return toRecipe(rec, url);
    } catch { /* volgende blok */ }
  }
  throw new Error('Geen recept gevonden op deze pagina. Probeer een screenshot of tik het in.');
}

function findRecipe(node: any): any {
  if (!node) return null;
  if (Array.isArray(node)) { for (const n of node) { const r = findRecipe(n); if (r) return r; } return null; }
  const t = node['@type'];
  if (t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'))) return node;
  return findRecipe(node['@graph']);
}

function toRecipe(r: any, url: string) {
  const steps = (Array.isArray(r.recipeInstructions) ? r.recipeInstructions : [r.recipeInstructions || ''])
    .flatMap((s: any) => (typeof s === 'string' ? [s] : s.itemListElement ? s.itemListElement.map((x: any) => x.text) : [s.text]))
    .filter(Boolean).map((s: string) => s.replace(/<[^>]+>/g, '').trim()).join('\n');
  const servings = parseInt(String(Array.isArray(r.recipeYield) ? r.recipeYield[0] : r.recipeYield || '2'), 10) || 2;
  return {
    title: String(r.name || 'Recept'), source_url: url, servings, steps,
    image: typeof r.image === 'string' ? r.image : Array.isArray(r.image) ? (typeof r.image[0] === 'string' ? r.image[0] : r.image[0]?.url) : r.image?.url,
    ingredients: (r.recipeIngredient || []).map((l: string) => parseIngredientLine(l)),
  };
}

/** Is dit een TikTok-link (ook de korte vm.tiktok.com / vt.tiktok.com)? Enkel https en echte TikTok-domeinen. */
export function isTikTok(url: string): boolean {
  try { const u = new URL(url); return u.protocol === 'https:' && (u.hostname === 'tiktok.com' || u.hostname.endsWith('.tiktok.com')); } catch { return false; }
}

/** Zet een (tijdelijke) afbeeldingslink om in een blijvende data-URL zodat de foto niet verloopt. */
export async function imageToDataUrl(url: string, max = 700_000): Promise<string> {
  try {
    if (!/^https:\/\//.test(url)) return '';
    const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (MealPlanner)' }, signal: AbortSignal.timeout(5000) });
    const type = res.headers.get('content-type') || '';
    if (!res.ok || !/^image\/(jpeg|png|webp)/.test(type)) return '';
    const buf = new Uint8Array(await res.arrayBuffer()); if (buf.length > max) return '';
    let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return `data:${type.split(';')[0]};base64,${btoa(bin)}`;
  } catch { return ''; }
}

/** TikTok: de officiële oEmbed geeft het onderschrift en de miniatuur van een video, zonder inloggen. */
export async function tiktokText(url: string): Promise<{ text: string; image: string }> {
  try {
    const res = await fetch('https://www.tiktok.com/oembed?url=' + encodeURIComponent(url), { headers: { 'user-agent': 'Mozilla/5.0 (MealPlanner)' }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) return { text: '', image: '' };
    const j: any = await res.json();
    return { text: [j.title, j.author_name ? `(door ${j.author_name})` : ''].filter(Boolean).join('\n').trim(), image: j.thumbnail_url ? await imageToDataUrl(String(j.thumbnail_url)) : '' };
  } catch { return { text: '', image: '' }; }
}

/** Platte tekst van een pagina: og:description / og:title / meta description (werkt vaak voor Instagram-onderschriften). */
export async function pageText(url: string): Promise<{ text: string; image: string }> {
  if (isTikTok(url)) return tiktokText(url);
  try {
    const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (MealPlanner)' } });
    const html = await res.text();
    const meta = (n: string) => html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]+content=["']([^"']*)["']`, 'i'))?.[1] ?? '';
    const dec = (s: string) => s.replace(/&quot;/g, '"').replace(/&#039;|&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
    return { text: dec([meta('og:title'), meta('og:description') || meta('description')].filter(Boolean).join('\n')).trim(), image: await imageToDataUrl(dec(meta('og:image'))) };
  } catch { return { text: '', image: '' }; }
}
