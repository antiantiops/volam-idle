'use strict';
const assert = require('node:assert/strict');
const d = require('./do.js');
const shop = JSON.stringify(require('../assets/data/vat-pham.json').shops[37]);
const purchases = [['meleeweapon:31', 100], ['meleeweapon:32', 1500]];
assert.deepEqual((shop.match(/meleeweapon:(?:3[1-9]|40)\b/g) || []).sort(), purchases.map(([k]) => k));
assert.doesNotMatch(shop, /rangeweapon:(?:4[1-9]|50)\b/);

let h = {fac:13, facKey:'yangmen', lvl:90, attr:{str:200}, skills:{}, books:[], equip:{}, bag:[], gold:1600, uN:0};
d.chuan(h);
const buy = k => d.lam(h, {act:'mua', k, n:1}, 'qa|0');
function checkBag(count) {
  assert.equal(h.bag.length, count);
  for (const [k, price] of purchases.slice(0, count)) {
    const item = h.bag.find(i => i.k === k);
    assert.ok(item, `missing ${k}`);
    assert.deepEqual({s:item.s, d:item.d, m:item.m}, {s:2, d:[], m:1}, `expected white ${k}`);
    assert.ok(d.giaBan(item) < price, `resale too high: ${k}`);
  }
}
function rejected(k, message) {
  const before = structuredClone(h);
  assert.throws(() => buy(k), {code:400, message});
  assert.deepEqual(h, before, `rejected purchase changed state: ${k}`);
}
assert.equal(h.gold, 1600);
rejected('meleeweapon:33', 'Cửa hàng không bán món này');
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
checkBag(2);
rejected('meleeweapon:31', 'Ngân lượng không đủ');
console.log('Yangmen shop 37 QA passed');
