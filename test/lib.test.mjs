import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fmtQty, scaleQty, blockedBy, isFish, hasWord, onColor, shareText, relTime, PALETTE, kind, parseDurations, clock, dayTotals } from '../public/lib.js';

test('hoeveelheden netjes tonen', () => {
  assert.equal(fmtQty(1500, 'g'), '1,5 kg'); assert.equal(fmtQty(1500, 'g', 'basic'), '1500 g'); assert.equal(fmtQty(2, 'kg', 'basic'), '2000 g');
  assert.equal(fmtQty(750, 'ml'), '750 ml'); assert.equal(fmtQty(2500, 'ml'), '2,5 l'); assert.equal(fmtQty(0.25, 'el'), '0,25 el'); assert.equal(fmtQty(0, 'pot'), 'pot'); assert.equal(fmtQty(2, ''), '2');
});
test('schalen naar personen', () => { assert.equal(scaleQty(200, 2, 4), 400); assert.equal(scaleQty(300, 4, 2), 150); assert.equal(scaleQty(undefined, 2, 4), undefined); });
test('woord-begin matching', () => { assert.ok(hasWord('uien en look', 'ui')); assert.ok(!hasWord('vers fruit', 'ui')); assert.ok(hasWord('kipfilet', 'kip')); assert.ok(!hasWord('spekkoek', 'kip')); });
const r = (title, ings) => ({ title, main_ingredient: '', ingredients: ings.map(name => ({ name })) });
test('dieet, allergie en nooit-lijst', () => {
  const curry = r('Kip curry', ['kipfilet', 'rijst']);
  assert.equal(blockedBy(curry, { diet: [], never: [], allergies: '' }), '');
  assert.ok(blockedBy(curry, { diet: ['vegetarisch'] }));
  assert.ok(blockedBy(r('Pesto', ['pasta', 'pijnboompitten']), { diet: ['glutenvrij'] }));
  assert.equal(blockedBy(r('Salade', ['sla', 'walnoten']), { allergies: 'noten, schaaldieren' }), '');  // "noten" staat niet aan het begin van "walnoten"
  assert.ok(blockedBy(r('Koekjes', ['noten', 'bloem']), { allergies: 'noten' }));
  assert.equal(blockedBy(r('Soep', ['ui', 'koriander']), { never: ['koriander'] }), 'koriander');
});
test('visgerechten herkennen', () => { assert.ok(isFish(r('Zalm met rijst', ['zalmfilet']))); assert.ok(!isFish(r('Kip curry', ['kipfilet']))); });
test('leesbare tekstkleur', () => { assert.equal(onColor('#2f8f6b'), '#ffffff'); assert.equal(onColor('#5fd0a4'), '#0b1411'); for (const p of PALETTE) { assert.match(p.light, /^oklch\(/); assert.equal(onColor(p.light), '#ffffff'); assert.equal(onColor(p.dark), '#0b1411'); } });
test('lijst delen', () => {
  const t = shareText([{ dept: 'Groenten', items: [{ name: 'ui', qty: 2, unit: '', checked: false }, { name: 'prei', qty: 1, unit: '', checked: true }] }, { dept: 'Vlees', items: [{ name: 'kip', qty: 1200, unit: 'g', checked: false }] }]);
  assert.equal(t, 'Boodschappenlijst\n\nGroenten\n- 2 ui\n\nVlees\n- 1,2 kg kip');
});
test('relatieve tijd', () => { assert.equal(relTime(1000, 1000), 'zojuist'); assert.equal(relTime(0, 3 * 3600e3), '3 uur geleden'); });

test('tijden herkennen', () => {
  assert.deepEqual(parseDurations('Kook 20-25 minuten en rust 1 uur').map(d => d.secs), [1500, 3600]);
  assert.deepEqual(parseDurations('30 sec bakken, 1,5 uur sudderen').map(d => d.secs), [30, 5400]);
  assert.deepEqual(parseDurations('Voeg 2 uien en 500 g rijst toe, minuten later'), []);
});
test('klok', () => { assert.equal(clock(65), '1:05'); assert.equal(clock(3725), '1:02:05'); assert.equal(clock(-3), '0:00'); });
test('soort gerecht', () => { assert.equal(kind({ title: 'Kipcurry', ingredients: [] }), 'vlees'); assert.equal(kind({ title: 'Zalm met rijst', ingredients: [] }), 'vis'); assert.equal(kind({ title: 'Pasta pesto', ingredients: [] }), 'vegetarisch'); });
test('dagtotalen', () => assert.deepEqual(dayTotals([{ kcal: 500, protein: 30 }, { kcal: null }, { kcal: 300, protein: 10 }]), { kcal: 800, protein: 40, known: 2 }));
