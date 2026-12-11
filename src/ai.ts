import { type Ingredient, guessDept } from './shopping.ts';

const PROMPT = `Je haalt een recept uit de aangeleverde tekst of afbeelding (bv. een Instagram-onderschrift of screenshot, vaak in het Nederlands of Engels).
Antwoord ENKEL met JSON in dit formaat, in het Nederlands:
{"title": string, "servings": number, "main_ingredient": string, "ingredients": [{"name": string, "qty": number|null, "unit": string|null}], "steps": string}
- units: g, kg, ml, l, el, tl, stuk, blik, teentje, ... (metrisch)
- steps: genummerde stappen gescheiden door nieuwe regels
- Staat er geen recept in, antwoord {"error": "geen recept gevonden"}.`;

export async function extractRecipe(apiKey: string, input: { text?: string; image?: string }) {
  const content: any[] = [];
  if (input.image) {
    const m = input.image.match(/^data:(image\/[\w+.-]+);base64,(.+)$/);
    if (!m) throw new Error('Ongeldige afbeelding');
    content.push({ type: 'image', source: { type: 'base64', media_type: m[1], data: m[2] } });
  }
  content.push({ type: 'text', text: `${PROMPT}\n\n${input.text ? 'Tekst:\n' + input.text : 'Zie afbeelding.'}` });
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'claude-sonnet-5-5', max_tokens: 2000, messages: [{ role: 'user', content }] }),
  });
  if (!res.ok) throw new Error(`AI-fout (${res.status})`);
  const data: any = await res.json();
  const txt: string = data.content?.find((c: any) => c.type === 'text')?.text ?? '';
  const j = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1));
  if (j.error) throw new Error('Geen recept gevonden in deze tekst/afbeelding.');
  const ingredients: Ingredient[] = (j.ingredients ?? []).map((i: any) => ({ name: String(i.name), qty: i.qty ?? undefined, unit: i.unit ?? undefined, dept: guessDept(String(i.name)) }));
  return { title: String(j.title || 'Recept'), servings: Number(j.servings) || 2, main_ingredient: String(j.main_ingredient || ''), ingredients, steps: String(j.steps || '') };
}
