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
    ingredients: (r.recipeIngredient || []).map((l: string) => parseIngredientLine(l)),
  };
}
