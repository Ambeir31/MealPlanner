import test from 'node:test'; import assert from 'node:assert/strict';
import { priceFromHtml } from '../src/prices.ts'; import { parseEstimates } from '../src/ai.ts'; import { sanitizePrefs } from '../src/prefs.ts';
test('prijs uit JSON-LD', () => assert.equal(priceFromHtml('<script type="application/ld+json">{"@type":"Product","offers":{"@type":"Offer","price":"2,49"}}</script>'), 2.49));
test('geen JSON-LD, geen prijs', () => assert.equal(priceFromHtml('<p>"price": 3</p>'), null));
test('schattingen parsen', () => assert.deepEqual(parseEstimates('ok {"prijzen":[{"naam":"Kip","prijs":4.5},{"naam":"x","prijs":-1}]}'), { kip: 4.5 }));
test('winkelkeuze', () => { assert.equal(sanitizePrefs({ store: 'aldi' }).store, 'aldi'); assert.equal(sanitizePrefs({ store: 'foo' }).store, 'colruyt'); });
import { parseNutrition } from '../src/ai.ts'; import { esc, num, addDays, validDate, safeImage, sharedPage } from '../src/extras.ts';
test('voeding parsen', () => assert.deepEqual(parseNutrition('{"kcal": 540.4, "protein": 31}'), { kcal: 540, protein: 31 }));
test('voeding onzin', () => assert.deepEqual(parseNutrition('geen json'), { kcal: null, protein: null }));
test('hulp', () => { assert.equal(num('abc'), null); assert.equal(addDays('2026-12-30', 3), '2027-01-02'); assert.ok(validDate('2026-02-03')); assert.ok(!validDate('x')); assert.equal(esc('<a>'), '&lt;a&gt;'); });
test('veilige afbeelding', () => { assert.equal(safeImage('javascript:alert(1)'), ''); assert.equal(safeImage('data:image/svg+xml;base64,AAA'), ''); assert.ok(safeImage('data:image/jpeg;base64,AAAA')); });
test('gedeelde pagina escapet', () => { const h = sharedPage({ title: '<script>x</script>', ingredients: [{ name: '<b>', qty: 1 }], steps: '1. a', servings: 2 }, false); assert.ok(!h.includes('<script>x')); assert.ok(h.includes('&lt;b&gt;')); });
import { isTikTok } from '../src/importer.ts';
test('TikTok-links herkennen', () => {
  for (const u of ['https://www.tiktok.com/@a/video/123', 'https://vm.tiktok.com/ZMabc/', 'https://vt.tiktok.com/ZSabc/', 'https://tiktok.com/t/abc']) assert.ok(isTikTok(u), u);
  for (const u of ['http://www.tiktok.com/x', 'https://tiktok.com.evil.com/x', 'https://evil.com/tiktok.com', 'https://nottiktok.com/x', 'geen url']) assert.ok(!isTikTok(u), u);
});
