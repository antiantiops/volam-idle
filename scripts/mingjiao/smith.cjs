'use strict';
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const d = require(resolve('may-chu/do.js'));
const shop = JSON.stringify(require(resolve('assets/data/vat-pham.json')).shops[37]);
const weapons = [[1, 4, 100], [41, 0, 100], [2, 4, 1200], [42, 0, 1200]]
  .map(([id, s, price]) => ({ k: `meleeweapon:${id}`, s, price }));
let h = { fac: 14, facKey: 'mingjiao', series: 1, lvl: 90, attr: { str: 200 }, skills: {}, books: [], equip: {}, bag: [], gold: 2600, uN: 0 };
d.chuan(h);
const act = body => d.lam(h, body, 'qa|0');
const buy = k => act({ act: 'mua', k, n: 1 });
const bought = [];
function check(equipped) {
  assert.equal(h.gold, 0);
  if (!equipped) assert.ok(!h.equip.Weapon);
  assert.equal(h.bag.length, bought.length - Number(Boolean(equipped)));
  for (const expected of bought) {
    const item = expected === equipped ? h.equip.Weapon : h.bag.find(i => i.u === expected.u);
    assert.ok(item, `missing ${expected.k}`);
    const { k, s, u, d, m } = item;
    assert.deepEqual({ k, s, u, d, m }, expected);
  }
}
function roundTrip(equipped) {
  check(equipped);
  h = JSON.parse(JSON.stringify(h));
  d.chuan(h);
  check(equipped);
}
for (const { k, s, price } of weapons) {
  assert.match(shop, new RegExp(`${k}\\b`));
  const balance = h.gold;
  buy(k);
  assert.equal(h.gold, balance - price, k);
  const item = h.bag.find(i => i.k === k);
  assert.notEqual(item?.u, undefined, k);
  assert.ok(!bought.some(i => i.u === item.u), `duplicate ID: ${k}`);
  bought.push({ k, s, u: item.u, d: [], m: 1 });
}
roundTrip();
const before = structuredClone(h);
assert.throws(() => buy(weapons[0].k), { code: 400, message: 'Ngân lượng không đủ' });
assert.deepEqual(h, before);
for (const item of bought) {
  act({ act: 'mac', u: item.u, slot: 'Weapon' });
  roundTrip(item);
}
act({ act: 'thao', slot: 'Weapon' });
roundTrip();
console.log('Minh Giáo shop 37 sword and hammer QA passed');
