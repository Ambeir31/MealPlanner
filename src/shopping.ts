export type Ingredient = { name: string; qty?: number; unit?: string; dept?: string };

const DEPTS: Record<string, string[]> = {
  'Groenten & fruit': ['ui', 'look', 'tomaat', 'paprika', 'wortel', 'courgette', 'aardappel', 'sla', 'spinazie', 'broccoli', 'champignon', 'citroen', 'appel', 'banaan', 'prei', 'bloemkool', 'komkommer', 'gember', 'peterselie', 'basilicum', 'koriander'],
  'Vlees & vis': ['kip', 'gehakt', 'spek', 'ham', 'worst', 'zalm', 'tonijn', 'garnaal', 'rund', 'varken', 'vis', 'biefstuk'],
  'Zuivel & eieren': ['melk', 'kaas', 'room', 'boter', 'yoghurt', 'ei', 'eieren', 'mozzarella', 'parmezaan', 'kookroom'],
  'Droge waren': ['rijst', 'pasta', 'spaghetti', 'bloem', 'suiker', 'linzen', 'bonen', 'noedels', 'couscous', 'haver', 'brood', 'tortilla'],
  'Sauzen & kruiden': ['curry', 'currysaus', 'sojasaus', 'olie', 'azijn', 'peper', 'zout', 'kruiden', 'paprikapoeder', 'komijn', 'tomatenpuree', 'bouillon', 'mosterd', 'ketchup', 'mayonaise', 'kokosmelk', 'passata'],
  'Diepvries': ['diepvries', 'ijs', 'erwten'],
};
// Volgorde waarin je door de winkel loopt (kan per winkel verschillen)
export const STORE_ORDER: Record<string, string[]> = {
  colruyt: ['Groenten & fruit', 'Zuivel & eieren', 'Vlees & vis', 'Droge waren', 'Sauzen & kruiden', 'Diepvries', 'Overig'],
  aldi: ['Groenten & fruit', 'Droge waren', 'Zuivel & eieren', 'Vlees & vis', 'Sauzen & kruiden', 'Diepvries', 'Overig'],
  ah: ['Groenten & fruit', 'Zuivel & eieren', 'Vlees & vis', 'Droge waren', 'Sauzen & kruiden', 'Diepvries', 'Overig'],
  delhaize: ['Groenten & fruit', 'Droge waren', 'Sauzen & kruiden', 'Vlees & vis', 'Zuivel & eieren', 'Diepvries', 'Overig'],
};

export function guessDept(name: string): string {
  const n = name.toLowerCase();
  for (const [dept, words] of Object.entries(DEPTS)) if (words.some(w => n === w || n.includes(w))) return dept;
  return 'Overig';
}

const UNIT_ALIAS: Record<string, string> = { gram: 'g', gr: 'g', kilo: 'kg', kilogram: 'kg', liter: 'l', milliliter: 'ml', eetlepel: 'el', theelepel: 'tl', stuks: 'stuk', stuk: 'stuk' };
export function normUnit(u?: string): string {
  const x = (u || '').trim().toLowerCase().replace(/\.$/, '');
  return UNIT_ALIAS[x] ?? x;
}

/** Tel ingrediënten van meerdere recepten samen (zelfde naam + eenheid), geschaald naar aantal personen. */
export function aggregate(items: { ingredients: Ingredient[]; scale: number }[]) {
  const map = new Map<string, { key: string; name: string; qty: number; unit: string; dept: string }>();
  for (const { ingredients, scale } of items) {
    for (const ing of ingredients) {
      const name = ing.name.trim().toLowerCase();
      if (!name) continue;
      let qty = (ing.qty ?? 0) * scale;
      let unit = normUnit(ing.unit);
      if (unit === 'kg') { qty *= 1000; unit = 'g'; }
      if (unit === 'l') { qty *= 1000; unit = 'ml'; }
      const key = `${name}|${unit}`;
      const cur = map.get(key);
      if (cur) cur.qty += qty;
      else map.set(key, { key, name, qty, unit, dept: ing.dept || guessDept(name) });
    }
  }
  return [...map.values()];
}

export function groupByDept(list: ReturnType<typeof aggregate>, store: string) {
  const order = STORE_ORDER[store] ?? STORE_ORDER.colruyt;
  const groups: Record<string, typeof list> = {};
  for (const it of list) (groups[it.dept] ??= []).push(it);
  return order.filter(d => groups[d]).map(d => ({ dept: d, items: groups[d].sort((a, b) => a.name.localeCompare(b.name)) }));
}
