/** Gedeelde instellingen van een huishouden (opgeslagen als JSON in households.prefs). */
export type Prefs = {
  people: number; meals: { breakfast: boolean; lunch: boolean; dinner: boolean; snack: boolean };
  diet: string[]; allergies: string; never: string[]; budget: number | null; fishDay: number | null; store: string;
};
export const DEFAULT_PREFS: Prefs = { people: 2, meals: { breakfast: false, lunch: true, dinner: true, snack: false }, diet: [], allergies: '', never: [], budget: null, fishDay: null, store: 'colruyt' };
export const STORE_IDS = ['colruyt', 'delhaize', 'aldi', 'ah'];
export const DIETS = ['vegetarisch', 'veganistisch', 'glutenvrij', 'lactosevrij', 'notenvrij', 'geen varkensvlees'];

const strList = (v: unknown, max: number, len: number) => (Array.isArray(v) ? v : []).map(x => String(x).trim().toLowerCase().slice(0, len)).filter(Boolean).slice(0, max);

/** Maakt van willekeurige invoer een veilige, volledige instellingenset. */
export function sanitizePrefs(raw: any, base: Prefs = DEFAULT_PREFS): Prefs {
  const r = raw && typeof raw === 'object' ? raw : {};
  const num = (v: unknown, lo: number, hi: number, fb: number | null) => { const n = Number(v); return v === null || v === '' || v === undefined || !Number.isFinite(n) ? fb : Math.min(hi, Math.max(lo, n)); };
  const meals = { ...base.meals };
  if (r.meals && typeof r.meals === 'object') for (const k of Object.keys(meals) as (keyof Prefs['meals'])[]) if (k in r.meals) meals[k] = !!r.meals[k];
  if (!Object.values(meals).some(Boolean)) meals.dinner = true; // minstens één maaltijd
  return {
    people: Math.round(num(r.people, 1, 20, base.people) ?? base.people),
    meals,
    diet: 'diet' in r ? strList(r.diet, 20, 30).filter(d => DIETS.includes(d)) : base.diet,
    allergies: 'allergies' in r ? String(r.allergies ?? '').slice(0, 300) : base.allergies,
    never: 'never' in r ? strList(r.never, 60, 40) : base.never,
    budget: 'budget' in r ? num(r.budget, 0, 100000, null) : base.budget,
    store: STORE_IDS.includes(r.store) ? r.store : base.store,
    fishDay: 'fishDay' in r ? (r.fishDay === null || r.fishDay === '' ? null : Math.round(num(r.fishDay, 0, 6, 0)!)) : base.fishDay,
  };
}
export const parsePrefs = (s: string | null | undefined) => { try { return sanitizePrefs(JSON.parse(s || '{}')); } catch { return DEFAULT_PREFS; } };

/** Tekst voor de AI over wat er niet in een recept mag. */
export function constraintText(p: Prefs): string {
  const parts: string[] = [];
  if (p.diet.length) parts.push(`dieet: ${p.diet.join(', ')}`);
  if (p.allergies.trim()) parts.push(`allergieën/intoleranties: ${p.allergies.trim()}`);
  if (p.never.length) parts.push(`nooit gebruiken: ${p.never.join(', ')}`);
  return parts.length ? `Houd strikt rekening met: ${parts.join('; ')}.` : '';
}
