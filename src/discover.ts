import { guessDept, type Ingredient } from './shopping.ts';

const NL_EN: Record<string, string> = {
  kip: 'chicken', kippen: 'chicken', rund: 'beef', rundvlees: 'beef', varken: 'pork', varkensvlees: 'pork', lam: 'lamb', gehakt: 'beef', vis: 'fish', zalm: 'salmon', tonijn: 'tuna', garnalen: 'prawns', garnaal: 'prawns',
  rijst: 'rice', pasta: 'pasta', aardappel: 'potato', aardappelen: 'potato', tomaat: 'tomato', ui: 'onion', look: 'garlic', paprika: 'pepper', champignons: 'mushrooms', spinazie: 'spinach', broccoli: 'broccoli',
  ei: 'egg', eieren: 'egg', kaas: 'cheese', soep: 'soup', taart: 'cake', salade: 'salad', stoofvlees: 'beef stew', lasagne: 'lasagne', curry: 'curry', pizza: 'pizza', burger: 'burger', pannenkoeken: 'pancakes', vegetarisch: 'vegetarian',
  worst: 'sausage', spek: 'bacon', bonen: 'beans', linzen: 'lentils', courgette: 'courgette', wortel: 'carrot', bloemkool: 'cauliflower', kokosmelk: 'coconut', chocolade: 'chocolate', appel: 'apple',
};
const en = (t: string) => t.trim().toLowerCase().split(/\s+/).map(w => NL_EN[w] ?? w).join(' ');

export async function searchOnline(q: string) {
  const terms = q.split(/[,;]+/).map(t => en(t)).filter(Boolean);
  if (!terms.length) return [];
  const get = async (u: string) => { try { return ((await (await fetch(u)).json()) as any).meals ?? []; } catch { return []; } };
  const base = 'https://www.themealdb.com/api/json/v1/1';
  const [byName, byIng] = await Promise.all([
    get(`${base}/search.php?s=${encodeURIComponent(terms.join(' '))}`),
    get(`${base}/filter.php?i=${encodeURIComponent(terms[0].replace(/\s+/g, '_'))}`),
  ]);
  const seen = new Set<string>(), out: { id: string; title: string; image: string; info: string }[] = [];
  for (const m of [...byName, ...byIng]) if (!seen.has(m.idMeal)) { seen.add(m.idMeal); out.push({ id: m.idMeal, title: m.strMeal, image: m.strMealThumb, info: [m.strCategory, m.strArea].filter(Boolean).join(' · ') }); }
  return out.slice(0, 12);
}

export async function fetchMeal(id: string) {
  if (!/^\d+$/.test(id)) throw new Error('Ongeldig recept');
  const m = (((await (await fetch(`https://www.themealdb.com/api/json/v1/1/lookup.php?i=${id}`)).json()) as any).meals ?? [])[0];
  if (!m) throw new Error('Recept niet gevonden');
  const ing: { name: string; measure: string }[] = [];
  for (let i = 1; i <= 20; i++) if (m[`strIngredient${i}`]?.trim()) ing.push({ name: m[`strIngredient${i}`].trim(), measure: (m[`strMeasure${i}`] ?? '').trim() });
  return { title: m.strMeal as string, image: m.strMealThumb as string, source: m.strSource || m.strYoutube || '', instructions: m.strInstructions as string, ingredients: ing };
}

export const mealToText = (m: Awaited<ReturnType<typeof fetchMeal>>) =>
  `Recept: ${m.title}\nIngrediënten (Engels, vertaal naar Nederlands en metrische eenheden):\n${m.ingredients.map(i => `- ${i.measure} ${i.name}`).join('\n')}\n\nBereiding:\n${m.instructions}`;

/** Terugval zonder AI: Engelse tekst ongewijzigd */
export function mealToRecipe(m: Awaited<ReturnType<typeof fetchMeal>>) {
  const ingredients: Ingredient[] = m.ingredients.map(i => ({ name: i.name.toLowerCase(), unit: i.measure || undefined, dept: guessDept(i.name) }));
  return { title: m.title, servings: 4, main_ingredient: '', ingredients, steps: m.instructions.replace(/\r/g, '').split(/\n+/).filter(Boolean).map((s, n) => `${n + 1}. ${s}`).join('\n'), image: m.image, source_url: m.source || null };
}
