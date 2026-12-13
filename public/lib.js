// Zuivere hulpfuncties (zonder pagina-afhankelijkheden), zodat ze getest kunnen worden.

export const PALETTE = [
  { id: 'groen', name: 'Groen', light: 'oklch(0.58 0.105 164)', dark: 'oklch(0.78 0.122 165)' },
  { id: 'turquoise', name: 'Turquoise', light: 'oklch(0.57 0.093 202)', dark: 'oklch(0.81 0.112 200)' },
  { id: 'blauw', name: 'Blauw', light: 'oklch(0.56 0.178 260)', dark: 'oklch(0.74 0.136 262)' },
  { id: 'indigo', name: 'Indigo', light: 'oklch(0.52 0.198 281)', dark: 'oklch(0.74 0.142 286)' },
  { id: 'paars', name: 'Paars', light: 'oklch(0.58 0.196 309)', dark: 'oklch(0.78 0.148 307)' },
  { id: 'roze', name: 'Roze', light: 'oklch(0.61 0.187 360)', dark: 'oklch(0.78 0.142 358)' },
  { id: 'rood', name: 'Rood', light: 'oklch(0.59 0.178 28)', dark: 'oklch(0.76 0.139 26)' },
  { id: 'grafiet', name: 'Grafiet', light: 'oklch(0.39 0.023 238)', dark: 'oklch(0.84 0.013 237)' },
];

/** Leesbare tekstkleur (wit of donker) op een achtergrondkleur (hex of oklch()). */
export function onColor(hex) {
  const ok = /^oklch\(\s*([\d.]+)/.exec(hex);
  if (ok) return Number(ok[1]) > 0.74 ? '#0b1411' : '#ffffff';
  const n = parseInt(hex.replace('#', ''), 16), ch = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const L = 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  return L > 0.4 ? '#0b1411' : '#ffffff';
}

/** Hoeveelheid netjes tonen: 1500 g -> "1,5 kg" (auto) of altijd g/ml (basic). */
export function fmtQty(qty, unit = '', mode = 'auto') {
  let u = String(unit || '').trim(), q = Number(qty);
  if (!(q > 0)) return u;
  if (mode === 'auto') { if (u === 'g' && q >= 1000) { q /= 1000; u = 'kg'; } else if (u === 'ml' && q >= 1000) { q /= 1000; u = 'l'; } }
  else { if (u === 'kg') { q *= 1000; u = 'g'; } else if (u === 'l') { q *= 1000; u = 'ml'; } }
  const r = q >= 10 ? Math.round(q) : q >= 1 ? Math.round(q * 10) / 10 : Math.round(q * 100) / 100;
  return `${String(r).replace('.', ',')} ${u}`.trim();
}

/** Hoeveelheid herschalen van `from` naar `to` personen. */
export const scaleQty = (qty, from, to) => (qty > 0 && from > 0 ? (qty * to) / from : qty);

const MEAT = ['kip', 'rund', 'varken', 'gehakt', 'spek', 'ham', 'worst', 'lam', 'biefstuk', 'kalf', 'eend', 'kalkoen', 'chorizo', 'salami', 'bacon'];
export const FISH = ['vis', 'zalm', 'tonijn', 'kabeljauw', 'garnaal', 'garnalen', 'haring', 'makreel', 'forel', 'tong', 'schol', 'pangasius', 'mosselen', 'inktvis', 'kreeft', 'sardien', 'ansjovis', 'scampi', 'zeewolf', 'koolvis'];
export const DIET_WORDS = {
  vegetarisch: [...MEAT, ...FISH],
  veganistisch: [...MEAT, ...FISH, 'melk', 'kaas', 'ei', 'eieren', 'boter', 'room', 'yoghurt', 'honing', 'mozzarella', 'parmezaan', 'kookroom'],
  glutenvrij: ['bloem', 'pasta', 'spaghetti', 'brood', 'tarwe', 'couscous', 'tortilla', 'noedels', 'lasagne', 'macaroni', 'penne', 'paneermeel'],
  lactosevrij: ['melk', 'kaas', 'boter', 'room', 'yoghurt', 'mozzarella', 'parmezaan', 'kookroom', 'ijs'],
  notenvrij: ['noot', 'noten', 'pinda', 'amandel', 'walnoot', 'hazelnoot', 'cashew', 'pistache', 'pecan'],
  'geen varkensvlees': ['varken', 'spek', 'ham', 'worst', 'bacon', 'chorizo', 'salami'],
};

const norm = s => String(s ?? '').toLowerCase();
const esc = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Komt het woord (aan het begin van een woord, dus "ui" matcht "uien" maar niet "fruit") voor in de tekst? */
export const hasWord = (text, word) => !!word && new RegExp(`(^|[^a-zà-ÿ])${esc(norm(word).trim())}`).test(norm(text));
const textOf = r => [r.title, r.main_ingredient, ...(r.ingredients || []).map(i => i.name)].join(' | ');

/** Eerste woord dat een recept uitsluit door dieet, allergie of nooit-lijst, of '' als het mag. */
export function blockedBy(r, prefs) {
  const t = textOf(r), words = [...(prefs.never || []), ...String(prefs.allergies || '').split(/[,;\n]+/).map(w => w.trim()).filter(Boolean)];
  for (const d of prefs.diet || []) words.push(...(DIET_WORDS[d] || []));
  return words.find(w => hasWord(t, w)) || '';
}
export const isFish = r => FISH.some(w => hasWord(textOf(r), w));

/** Boodschappenlijst als tekst om te delen (alleen wat nog niet is afgevinkt). */
export function shareText(groups, mode = 'auto', title = 'Boodschappenlijst') {
  const out = [title];
  for (const g of groups) {
    const items = g.items.filter(i => !i.checked);
    if (!items.length) continue;
    out.push('', g.dept, ...items.map(i => `- ${[fmtQty(i.qty, i.unit, mode), i.name].filter(Boolean).join(' ')}`));
  }
  return out.join('\n');
}

export const relTime = (ts, now = Date.now()) => {
  const m = Math.round((now - ts) / 60000);
  return m < 2 ? 'zojuist' : m < 60 ? `${m} min geleden` : m < 1440 ? `${Math.round(m / 60)} uur geleden` : `${Math.round(m / 1440)} dagen geleden`;
};
