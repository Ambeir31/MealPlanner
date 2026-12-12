// Prijzen opzoeken op de websites van de winkels (best effort) met schatting door AI als terugval.
export const STORES: Record<string, { name: string; url: string }> = {
  colruyt: { name: 'Colruyt', url: 'https://www.colruyt.be/nl' },
  delhaize: { name: 'Delhaize', url: 'https://www.delhaize.be' },
  aldi: { name: 'Aldi', url: 'https://www.aldi.be' },
  ah: { name: 'Albert Heijn', url: 'https://www.ah.be' },
};
export type Found = { name: string; price: number; url?: string };

/** Zoekt in JSON-LD (Product/Offer) van een pagina naar de eerste prijs. */
export function priceFromHtml(html: string): number | null {
  for (const m of html.matchAll(/<script[^>]+application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    const t = m[1]; if (!/Offer|Product/.test(t)) continue;
    const p = t.match(/"price"\s*:\s*"?(\d+(?:[.,]\d{1,2})?)"?/);
    if (p) { const v = Number(p[1].replace(',', '.')); if (v > 0 && v < 200) return v; }
  }
  return null;
}

const UA = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Mobile Safari/537.36';
const timed = (u: string, init: RequestInit = {}) => fetch(u, { ...init, signal: AbortSignal.timeout(4500), headers: { 'user-agent': UA, ...(init.headers as any) } });

async function ah(term: string): Promise<Found | null> {
  const t = await (await timed('https://api.ah.nl/mobile-auth/v1/auth/token/anonymous', { method: 'POST', headers: { 'content-type': 'application/json', 'x-client-name': 'appie' }, body: JSON.stringify({ clientId: 'appie' }) })).json() as any;
  if (!t.access_token) return null;
  const r = await (await timed(`https://api.ah.nl/mobile-services/product/search/v2?sortOn=RELEVANCE&size=3&query=${encodeURIComponent(term)}`, { headers: { authorization: 'Bearer ' + t.access_token, 'x-client-name': 'appie' } })).json() as any;
  const p = r.products?.find((x: any) => (x.currentPrice ?? x.priceBeforeBonus) > 0);
  return p ? { name: String(p.title), price: p.currentPrice ?? p.priceBeforeBonus, url: p.webPath ? 'https://www.ah.be' + p.webPath : undefined } : null;
}
const SEARCH: Record<string, (q: string) => string> = {
  colruyt: q => `https://www.colruyt.be/nl/producten?searchTerm=${q}`,
  delhaize: q => `https://www.delhaize.be/nl/search?q=${q}`,
  aldi: q => `https://www.aldi.be/nl/zoeken.html?query=${q}`,
};
async function generic(store: string, term: string): Promise<Found | null> {
  const u = SEARCH[store]?.(encodeURIComponent(term)); if (!u) return null;
  const res = await timed(u); if (!res.ok) return null;
  const price = priceFromHtml(await res.text());
  return price ? { name: term, price, url: u } : null;
}
export async function lookup(store: string, term: string): Promise<Found | null> {
  try { return store === 'ah' ? await ah(term) : await generic(store, term); } catch { return null; }
}
