import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validCode, randomCode } from '../src/code.ts';

test('geldige en ongeldige codes', () => {
  for (const c of ['123456', '000000', '123456789012']) assert.ok(validCode(c), c);
  for (const c of ['12345', '1234567890123', 'abc123', '12 3456', '', null, 123456]) assert.ok(!validCode(c), String(c));
});
test('willekeurige code is geldig', () => { for (let i = 0; i < 50; i++) assert.ok(validCode(randomCode())); });
