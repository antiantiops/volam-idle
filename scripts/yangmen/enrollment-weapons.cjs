'use strict';
const assert = require('node:assert/strict');
const d = require('./do.js');
const shop = JSON.stringify(require('../assets/data/vat-pham.json').shops[37]);
const purchases = [
  ['meleeweapon:31', 100, 2], ['meleeweapon:32', 1500, 2],
  ['rangeweapon:31', 75, 2], ['rangeweapon:32', 201, 2],
  ['rangeweapon:41', 75, 0], ['rangeweapon:42', 201, 0],
];
assert.deepEqual((shop.match(/(?:meleeweapon:(?:3[1-9]|40)|rangeweapon:(?:3[1-9]|4\d|50))\b/g) || []).sort(), purchases.map(([k]) => k));

const total = purchases.reduce((sum, [, price]) => sum + price, 0);
let h = {fac:13, facKey:'yangmen', lvl:90, attr:{str:200}, skills:{}, books:[], equip:{}, bag:[], gold:total, uN:0};
d.chuan(h);
const buy = k => d.lam(h, {act:'mua', k, n:1}, 'qa|0');
function checkBag(count) {
  assert.equal(h.bag.length, count);
  for (const [k, price, s] of purchases.slice(0, count)) {
    const item = h.bag.find(i => i.k === k);
    assert.ok(item, `missing ${k}`);
    assert.deepEqual({s:item.s, d:item.d, m:item.m}, {s, d:[], m:1}, `expected white ${k}`);
    assert.ok(d.giaBan(item) < price, `resale too high: ${k}`);
  }
}
function rejected(k, message) {
  const before = structuredClone(h);
  assert.throws(() => buy(k), {code:400, message});
  assert.deepEqual(h, before, `rejected purchase changed state: ${k}`);
}
assert.equal(h.gold, total);
for (const k of ['meleeweapon:33', 'rangeweapon:33', 'rangeweapon:43']) {
  rejected(k, 'Cửa hàng không bán món này');
}
for (const [index, [k, price]] of purchases.entries()) {
  const balance = h.gold;
  buy(k);
  assert.equal(h.gold, balance - price, k);
  checkBag(index + 1);
}
assert.equal(h.gold, 0);
h = JSON.parse(JSON.stringify(h));
d.chuan(h);
assert.equal(h.gold, 0);
checkBag(purchases.length);
for (const [k] of purchases) rejected(k, 'Ngân lượng không đủ');

// Discover capacity through actual buys; bound loop if capacity enforcement disappears.
h.gold = 75 * 1000;
for (;;) {
  assert.ok(h.gold >= 75, 'bag accepted 1000 extra weapons');
  const before = structuredClone(h);
  try {
    buy('rangeweapon:31');
  } catch (err) {
    assert.deepEqual(h, before, 'full bag purchase changed state');
    assert.equal(err.code, 400);
    assert.match(err.message, /túi|hành trang|đầy/i);
    break;
  }
  assert.equal(h.gold, before.gold - 75);
  assert.equal(h.bag.length, before.bag.length + 1);
}
console.log('Yangmen shop 37 weapons QA passed');
