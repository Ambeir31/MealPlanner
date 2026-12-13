import { type Ingredient, guessDept } from './shopping.ts';

const PROMPT = `Je haalt een recept uit de aangeleverde tekst of afbeelding (bv. een Instagram-onderschrift of screenshot, vaak in het Nederlands of Engels).
Antwoord ENKEL met JSON in dit formaat, in het Nederlands:
{"title": string, "servings": number, "minutes": number|null, "difficulty": "makkelijk"|"gemiddeld"|"moeilijk"|null, "main_ingredient": string, "ingredients": [{"name": string, "qty": number|null, "unit": string|null}], "steps": string}
- units: g, kg, ml, l, el, tl, stuk, blik, teentje, ... (metrisch)
- steps: genummerde stappen gescheiden door nieuwe regels
- Staat er geen recept in, antwoord {"error": "geen recept gevonden"}.`;

export interface AiEnv { ANTHROPIC_API_KEY?: string; AI?: { run(model: string, input: unknown): Promise<any> } }
export const aiAvailable = (env: AiEnv) => !!(env.ANTHROPIC_API_KEY || env.AI);

/** Gebruikt Anthropic als er een sleutel is, anders Cloudflare Workers AI (gratis laag). */
export async function extractRecipe(env: AiEnv, input: { text?: string; image?: string }) {
  const prompt = `${PROMPT}\n\n${input.text ? 'Tekst:\n' + input.text : 'Zie afbeelding.'}`;
  return parse(await ask(env, prompt, input.image));
}

const GEN_PROMPT = `Schrijf een volledig, realistisch recept voor 2 personen in het Nederlands (Belgische context, metrische eenheden, ingrediënten die je bij Colruyt of Delhaize vindt).
Antwoord ENKEL met JSON in dit formaat:
{"title": string, "servings": 2, "minutes": number, "difficulty": "makkelijk"|"gemiddeld"|"moeilijk", "kcal": number, "protein": number, "main_ingredient": string, "ingredients": [{"name": string, "qty": number|null, "unit": string|null}], "steps": string}
- steps: genummerde stappen gescheiden door nieuwe regels`;

export async function generateRecipe(env: AiEnv, query: string, constraints = '') {
  return parse(await ask(env, `${GEN_PROMPT}\n${constraints}\n\nGerecht: ${query.slice(0, 200)}`));
}

/** Schat calorieën en eiwitten per portie van een recept. */
export async function estimateNutrition(env: AiEnv, title: string, servings: number, ingredients: Ingredient[]): Promise<{ kcal: number | null; protein: number | null }> {
  const out = await ask(env, `Schat de voedingswaarde PER PORTIE van dit gerecht (${servings} porties). Antwoord ENKEL met JSON: {"kcal": number, "protein": number} (kcal en gram eiwit per portie).\nGerecht: ${title.slice(0, 100)}\nIngrediënten:\n${ingredients.slice(0, 40).map(i => `- ${[i.qty ?? '', i.unit ?? '', i.name].join(' ').trim()}`).join('\n')}`);
  return parseNutrition(out);
}
export function parseNutrition(txt: string) {
  const a = txt.indexOf('{'), b = txt.lastIndexOf('}'); if (a < 0 || b < a) return { kcal: null, protein: null };
  try { const j = JSON.parse(txt.slice(a, b + 1)); return { kcal: num(j.kcal, 5000), protein: num(j.protein, 500) }; } catch { return { kcal: null, protein: null }; }
}
const num = (v: unknown, max: number) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n > 0 && n < max ? n : null; };

/** Schat per product de prijs (euro, goedkoopste gangbare verpakking) in een Belgische supermarkt. */
export async function estimatePrices(env: AiEnv, names: string[], store: string): Promise<Record<string, number>> {
  const out = await ask(env, `Schat voor elk product de prijs in euro van de goedkoopste gangbare verpakking bij ${store} in België (2025). Antwoord ENKEL met JSON: {"prijzen":[{"naam":string,"prijs":number}]}\nProducten:\n${names.map(n => '- ' + n.slice(0, 60)).join('\n')}`);
  return parseEstimates(out);
}
export function parseEstimates(txt: string): Record<string, number> {
  const a = txt.indexOf('{'), b = txt.lastIndexOf('}'); if (a < 0 || b < a) return {};
  try { const j = JSON.parse(txt.slice(a, b + 1)); const r: Record<string, number> = {};
    for (const x of j.prijzen ?? []) { const p = Number(x.prijs); if (x.naam && p > 0 && p < 200) r[String(x.naam).toLowerCase().trim()] = Math.round(p * 100) / 100; } return r; } catch { return {}; }
}

async function ask(env: AiEnv, prompt: string, image?: string): Promise<string> {
  if (!aiAvailable(env)) throw new Error('AI is nog niet ingesteld.');
  if (image && !/^data:image\/[\w+.-]+;base64,.+$/.test(image)) throw new Error('Ongeldige afbeelding');
  return env.ANTHROPIC_API_KEY ? viaAnthropic(env.ANTHROPIC_API_KEY, prompt, image) : viaWorkersAi(env.AI!, prompt, image);
}

async function viaAnthropic(apiKey: string, prompt: string, image?: string): Promise<string> {
  const content: any[] = [];
  const m = image?.match(/^data:(image\/[\w+.-]+);base64,(.+)$/);
  if (m) content.push({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } });
  content.push({ type: 'text', text: prompt });
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 2000, messages: [{ role: 'user', content }] }),
  });
  if (!res.ok) throw new Error(`AI-fout (${res.status})`);
  const data: any = await res.json();
  return data.content?.find((c: any) => c.type === 'text')?.text ?? '';
}

async function viaWorkersAi(ai: NonNullable<AiEnv['AI']>, prompt: string, image?: string): Promise<string> {
  const model = image ? '@cf/meta/llama-4-scout-17b-16e-instruct' : '@cf/meta/llama-3.3-70b-instruct-fp8-fast';
  const content = image ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: image } }] : prompt;
  const out = await ai.run(model, { messages: [{ role: 'user', content }], max_tokens: 2000, temperature: 0.1 });
  const r = out?.response ?? out?.choices?.[0]?.message?.content ?? '';
  return typeof r === 'string' ? r : JSON.stringify(r);
}

function parse(txt: string) {
  const a = txt.indexOf('{'), b = txt.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('De AI gaf geen bruikbaar antwoord. Probeer opnieuw of tik het recept in.');
  let j: any;
  try { j = JSON.parse(txt.slice(a, b + 1)); } catch { throw new Error('De AI gaf geen bruikbaar antwoord. Probeer opnieuw of tik het recept in.'); }
  if (j.error) throw new Error('Geen recept gevonden in deze tekst/afbeelding.');
  const ingredients: Ingredient[] = (j.ingredients ?? []).map((i: any) => ({ name: String(i.name), qty: i.qty ?? undefined, unit: i.unit ?? undefined, dept: guessDept(String(i.name)) }));
  const minutes = Number(j.minutes) > 0 ? Math.round(Number(j.minutes)) : null, difficulty = ['makkelijk', 'gemiddeld', 'moeilijk'].includes(j.difficulty) ? String(j.difficulty) : null;
  return { title: String(j.title || 'Recept'), servings: Number(j.servings) || 2, minutes, difficulty, kcal: num(j.kcal, 5000), protein: num(j.protein, 500), main_ingredient: String(j.main_ingredient || ''), ingredients, steps: String(j.steps || '') };
}
