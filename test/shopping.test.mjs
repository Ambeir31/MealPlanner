import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregate, groupByDept } from '../src/shopping.ts';
import { parseIngredientLine } from '../src/importer.ts';

test('samentellen en kg->g omrekenen', () => {
  const l = aggregate([{ ingredients: [{ name: 'Kipfilet', qty: 0.5, unit: 'kg' }], scale: 1 }, { ingredients: [{ name: 'kipfilet', qty: 200, unit: 'g' }], scale: 1 }]);
  assert.equal(l.length, 1); assert.equal(l[0].qty, 700); assert.equal(l[0].dept, 'Vlees & vis');
});
test('schalen naar personen', () => {
  assert.equal(aggregate([{ ingredients: [{ name: 'rijst', qty: 100, unit: 'g' }], scale: 0.5 }])[0].qty, 50);
});
test('groeperen per afdeling in winkelvolgorde', () => {
  const g = groupByDept(aggregate([{ ingredients: [{ name: 'melk', qty: 1, unit: 'l' }, { name: 'ui', qty: 2 }], scale: 1 }]), 'colruyt');
  assert.deepEqual(g.map(x => x.dept), ['Groenten & fruit', 'Zuivel & eieren']);
});
test('ingrediëntlijn parsen', () => {
  const i = parseIngredientLine('400 g kipfilet'); assert.equal(i.qty, 400); assert.equal(i.unit, 'g'); assert.equal(i.name, 'kipfilet');
});
