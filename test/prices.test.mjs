import test from 'node:test'; import assert from 'node:assert/strict';
import { priceFromHtml } from '../src/prices.ts'; import { parseEstimates } from '../src/ai.ts'; import { sanitizePrefs } from '../src/prefs.ts';
test('prijs uit JSON-LD', () => assert.equal(priceFromHtml('<script type="application/ld+json">{"@type":"Product","offers":{"@type":"Offer","price":"2,49"}}</script>'), 2.49));
test('geen JSON-LD, geen prijs', () => assert.equal(priceFromHtml('<p>"price": 3</p>'), null));
test('schattingen parsen', () => assert.deepEqual(parseEstimates('ok {"prijzen":[{"naam":"Kip","prijs":4.5},{"naam":"x","prijs":-1}]}'), { kip: 4.5 }));
test('winkelkeuze', () => { assert.equal(sanitizePrefs({ store: 'aldi' }).store, 'aldi'); assert.equal(sanitizePrefs({ store: 'foo' }).store, 'colruyt'); });
