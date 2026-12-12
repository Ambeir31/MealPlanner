import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizePrefs, DEFAULT_PREFS, constraintText, parsePrefs } from '../src/prefs.ts';

test('standaardwaarden', () => { const p = sanitizePrefs({}); assert.equal(p.people, 2); assert.ok(p.meals.dinner && p.meals.lunch); });
test('aantal personen binnen grenzen', () => { assert.equal(sanitizePrefs({ people: 99 }).people, 20); assert.equal(sanitizePrefs({ people: 0 }).people, 1); assert.equal(sanitizePrefs({ people: 'x' }).people, 2); });
test('minstens één maaltijd', () => { const p = sanitizePrefs({ meals: { breakfast: false, lunch: false, dinner: false, snack: false } }); assert.ok(p.meals.dinner); });
test('dieet beperkt tot bekende waarden', () => { assert.deepEqual(sanitizePrefs({ diet: ['vegetarisch', 'rommel'] }).diet, ['vegetarisch']); });
test('nooit-lijst wordt opgeschoond', () => { assert.deepEqual(sanitizePrefs({ never: [' Koriander ', '', 'Olijven'] }).never, ['koriander', 'olijven']); });
test('visdag en budget', () => {
  assert.equal(sanitizePrefs({ fishDay: 4 }).fishDay, 4); assert.equal(sanitizePrefs({ fishDay: null }, { ...DEFAULT_PREFS, fishDay: 2 }).fishDay, null);
  assert.equal(sanitizePrefs({ budget: 80 }).budget, 80); assert.equal(sanitizePrefs({ budget: '' }).budget, null);
});
test('niet meegegeven velden blijven behouden', () => { const base = sanitizePrefs({ people: 4, never: ['ui'] }); const p = sanitizePrefs({ budget: 50 }, base); assert.equal(p.people, 4); assert.deepEqual(p.never, ['ui']); });
test('kapotte JSON valt terug op standaard', () => { assert.equal(parsePrefs('{kapot').people, 2); });
test('AI-beperkingen', () => { assert.match(constraintText(sanitizePrefs({ diet: ['vegetarisch'], allergies: 'noten', never: ['koriander'] })), /vegetarisch.*noten.*koriander/); assert.equal(constraintText(DEFAULT_PREFS), ''); });
