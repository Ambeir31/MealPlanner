// Zuivere hulpfuncties (zonder pagina-afhankelijkheden), zodat ze getest kunnen worden.

// Paletten in OKLCH: elke kleur heeft dezelfde lichtheid (licht .55, donker .80), enkel de tint verschilt
const ok = (l, c, h) => `oklch(${l} ${c} ${h})`;
export const PALETTE = [['groen', 'Groen', 160, .13], ['turquoise', 'Turquoise', 205, .11], ['blauw', 'Blauw', 255, .16], ['indigo', 'Indigo', 280, .17],
  ['paars', 'Paars', 310, .17], ['roze', 'Roze', 355, .17], ['rood', 'Rood', 25, .18], ['grafiet', 'Grafiet', 240, .03]]
  .map(([id, name, h, c]) => ({ id, name, light: ok(.55, c, h), dark: ok(.8, Math.min(c, .15), h) }));

/** Leesbare tekstkleur (wit of donker) op een kleur in OKLCH (of hex). */
export function onColor(color) {
  const m = /^oklch\(\s*([\d.]+)/.exec(color);
  if (m) return +m[1] > 0.72 ? '#0b1411' : '#ffffff';
  const n = parseInt(color.replace('#', ''), 16), ch = [n >> 16, (n >> 8) & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2] > 0.4 ? '#0b1411' : '#ffffff';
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

export const MEAT = ['kip', 'rund', 'varken', 'gehakt', 'spek', 'ham', 'worst', 'lam', 'biefstuk', 'kalf', 'eend', 'kalkoen', 'chorizo', 'salami', 'bacon'];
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

/** Soort gerecht voor de statistieken: vlees, vis of vegetarisch. */
export const kind = r => (MEAT.some(w => hasWord(textOf(r), w)) ? 'vlees' : isFish(r) ? 'vis' : 'vegetarisch');

/** Tijden in een stap herkennen ("20-25 minuten", "1 uur", "30 sec") als seconden (bovengrens van een bereik). */
export function parseDurations(text) {
  const out = [], re = /(\d+(?:[.,]\d+)?)(?:\s*(?:-|tot)\s*(\d+(?:[.,]\d+)?))?\s*(uur|u|minuten|minuut|min|seconden|seconde|sec)(?![a-zà-ÿ])/gi;
  for (const m of String(text ?? '').matchAll(re)) {
    const v = parseFloat((m[2] || m[1]).replace(',', '.')), u = m[3].toLowerCase(), secs = Math.round(v * (u === 'uur' || u === 'u' ? 3600 : u.startsWith('sec') ? 1 : 60));
    if (secs > 0 && secs <= 86400) out.push({ secs, label: m[0].trim() });
  }
  return out;
}
export const clock = secs => { const s = Math.max(0, Math.round(secs)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };

/** Totalen (kcal en eiwit per persoon) van de geplande recepten van een dag. */
export const dayTotals = recipes => recipes.reduce((a, r) => ({ kcal: a.kcal + (r.kcal || 0), protein: a.protein + (r.protein || 0), known: a.known + (r.kcal ? 1 : 0) }), { kcal: 0, protein: 0, known: 0 });
