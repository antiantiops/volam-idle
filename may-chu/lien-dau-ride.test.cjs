const test = require('node:test');
const assert = require('node:assert/strict');
const { buildThiDau } = require('./lien-dau-build.js');
const chr = require('../assets/data/char.json');

test('buildThiDau preserves explicit rideOff true and clones looks', () => {
  const hero = { name: 'QA', lvl: 121, sex: 'm', series: 4, attr: {}, looks: { horse: 1 }, rideOff: true };
  const snap = buildThiDau(hero, chr);
  assert.equal(snap.rideOff, true);
  assert.deepEqual(hero.looks, { horse: 1 });
  assert.deepEqual(snap.looks, { horse: 1 });
  assert.notEqual(snap.looks, hero.looks);
});

test('buildThiDau defaults missing or false rideOff to false without mutating looks', () => {
  const missing = { name: 'QA', lvl: 121, sex: 'm', series: 4, attr: {}, looks: { horse: 1 } };
  const snapMissing = buildThiDau(missing, chr);
  assert.equal(snapMissing.rideOff, false);
  assert.deepEqual(missing.looks, { horse: 1 });
  assert.deepEqual(snapMissing.looks, { horse: 1 });

  const explicitFalse = { name: 'QA', lvl: 121, sex: 'm', series: 4, attr: {}, looks: { horse: 1 }, rideOff: false };
  const snapFalse = buildThiDau(explicitFalse, chr);
  assert.equal(snapFalse.rideOff, false);
  assert.deepEqual(explicitFalse.looks, { horse: 1 });
  assert.deepEqual(snapFalse.looks, { horse: 1 });
});
