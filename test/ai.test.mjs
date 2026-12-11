import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractRecipe } from '../src/ai.ts';

test('Workers AI-antwoord wordt omgezet naar recept', async () => {
  const env = { AI: { run: async () => ({ response: 'Hier:\n{"title":"Kip curry","servings":2,"main_ingredient":"kip","ingredients":[{"name":"kipfilet","qty":400,"unit":"g"}],"steps":"1. Bakken"}' }) } };
  const r = await extractRecipe(env, { text: 'kip curry' });
  assert.equal(r.title, 'Kip curry'); assert.equal(r.ingredients[0].dept, 'Vlees & vis');
});
test('slecht AI-antwoord geeft duidelijke fout', async () => {
  await assert.rejects(extractRecipe({ AI: { run: async () => ({ response: 'sorry' }) } }, { text: 'x' }), /bruikbaar/);
});
test('zonder AI een duidelijke fout', async () => { await assert.rejects(extractRecipe({}, { text: 'x' }), /niet ingesteld/); });
