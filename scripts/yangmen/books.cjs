'use strict';
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const DO = require(resolve('may-chu/do.js'));

function hero(lvl, key, ids = [], rank = 1) {
  const levels = Object.fromEntries(ids.map(id => [id, rank]));
  return {name:'test', sex:'m', fac:13, facKey:'yangmen', series:0, lvl,
    bag:[{k:`ms:${key}`, u:1, n:1, x:0, y:0}], skills:{...levels}, books:[...ids], skMin:levels,
    equip:{}, attr:{str:0,dex:0,vit:0,eng:0}, slot:0, v:1, dpV:0, sachV:1};
}
function use(h, chon) {
  const action = {act:'dung', u:1};
  if (chon !== undefined) action.chon = chon;
  return DO.lam(h, action);
}
function state(h) { return [h.bag, h.skills, h.books, h.skMin]; }
function reject(h, id, label) {
  const before = structuredClone(state(h));
  assert.throws(() => use(h, id), label);
  assert.deepEqual(state(h), before, label);
}
for (const [key, lvl, ids, rank] of [
  [1125,120,[1782,1787],1], [61500,150,[1783,1784],1],
  [2424,90,[1780,1781],20], [2425,120,[1782,1787],20], [61501,150,[1783,1784],20]
]) {
  const learned = rank === 20 ? ids : [];
  if (rank === 20) {
    reject(hero(lvl,key), ids[0], `${key}: neither learned`);
    reject(hero(lvl,key,ids,20), ids[0], `${key}: both max`);
  }
  for (const id of ids) {
    const label = `ms:${key}/${id} at ${lvl}`;
    const h = hero(lvl,key,learned);
    const before = structuredClone(state(h));
    const menu = use(h);
    assert.ok(menu?.chon, `${label}: missing chon`);
    assert.deepEqual(state(h), before, `${label}: menu`);
    reject(h, 1891, `${label}: foreign hidden skill`);
    use(h,id);
    assert.equal(h.bag.length, 0, label);
    const other = ids.find(x => x !== id);
    for (const current of [h, JSON.parse(JSON.stringify(h))]) {
      if (current !== h) DO.chuan(current);
      assert.equal(current.skills[id], rank, label);
      assert.equal(current.skills[other] ?? 0, rank === 20 ? 1 : 0, label);
      assert.equal(current.bag.length, 0, label);
    }
  }
}
reject(hero(180,61800), undefined, 'ms:61800: no Yangmen skill at 180');
