// Publieke, alleen-lezen receptpagina (delen als link of pdf) en kleine hulpfuncties.
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const num = (v: unknown, max = 100000) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 && n < max ? n : null; };
export const addDays = (s: string, n: number) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export const validDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
export const safeImage = (s: unknown) => (typeof s === 'string' && /^(data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+|https:\/\/[^\s"'<>]+)$/.test(s) ? s : '');

export function sharedPage(r: any, print: boolean): string {
  const ing = (r.ingredients as any[]).map(i => `<li>${esc([i.qty ?? '', i.unit ?? '', i.name].join(' ').replace(/\s+/g, ' ').trim())}</li>`).join('');
  const steps = String(r.steps || '').split('\n').map(x => x.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean).map(x => `<li>${esc(x)}</li>`).join('');
  const img = safeImage(r.image), facts = [r.servings ? `${r.servings} personen` : '', r.minutes ? `${r.minutes} min` : '', r.difficulty || '', r.kcal ? `${r.kcal} kcal p.p.` : '', r.protein ? `${r.protein} g eiwit p.p.` : ''].filter(Boolean).map(esc).join(' · ');
  return `<!DOCTYPE html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(r.title)}</title>
<style>body{font:17px/1.5 -apple-system,system-ui,sans-serif;max-width:680px;margin:0 auto;padding:20px;color:#14201b}h1{margin:.2em 0}img{width:100%;max-height:340px;object-fit:cover;border-radius:16px}.f{color:#667}li{margin:.35em 0}footer{margin-top:32px;color:#889;font-size:.85rem}@media print{body{padding:0}img{max-height:240px}}</style></head>
<body>${img ? `<img src="${esc(img)}" alt="">` : ''}<h1>${esc(r.title)}</h1><p class="f">${facts}</p><h2>Ingrediënten</h2><ul>${ing}</ul><h2>Werkwijze</h2><ol>${steps}</ol>
${r.source_url ? `<p class="f">Bron: ${esc(r.source_url)}</p>` : ''}<footer>Gedeeld via MealPlanner</footer>${print ? '<script>addEventListener("load",()=>setTimeout(print,300))</script>' : ''}</body></html>`;
}
