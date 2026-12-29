'use strict';
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const DO = require(resolve('may-chu/do.js'));

DO.baiNay('qa', 53);
function hero(xu = 1000) {
  const books = [1780,1781,1782,1787,1783,1784];
  const skills = Object.fromEntries(books.map(id => [id, 1]));
  return {name:'test', sex:'m', fac:13, facKey:'yangmen', series:0, lvl:150,
    bag:[], uN:0, xu, skills, books, skMin:{...skills}, equip:{},
    attr:{str:0,dex:0,vit:0,eng:0}, slot:0, v:1, dpV:0, sachV:1};
}
function buy(h, id) {
  return DO.lam(h, {act:'muaKtc', k:`ms:${id}`, n:1}, 'qa', {admin:false});
}
function reject(id, xu) {
  const h = hero(xu);
  assert.throws(() => buy(h, id), `ms:${id} accepted at ${xu} Xu`);
  assert.equal(h.xu, xu);
  assert.deepEqual(h.bag, []);
  assert.equal(h.uN, 0);
}

for (const [id, price, target] of [[2424,150,1780], [2425,300,1782], [61501,360,1783]]) {
  const h = hero();
  const key = `ms:${id}`;
  buy(h, id);
  assert.equal(h.xu, 1000 - price, key);
  assert.equal(h.bag.length, 1, key);
  const item = h.bag[0];
  assert.equal(item.k, key);
  assert.equal(item.n, 1, key);
  assert.equal(item.kbh, 2, key);
  assert.ok(Number.isInteger(item.u) && item.u > 0, `${key}: missing uid`);

  const copy = JSON.parse(JSON.stringify(h));
  assert.equal(typeof DO.chuan(copy), 'boolean', key);
  assert.equal(copy.xu, 1000 - price, key);
  assert.deepEqual(copy.bag, h.bag, key);
  assert.equal(copy.skills[target], 1, key);
  DO.lam(copy, {act:'dung', u:copy.bag[0].u, chon:target}, 'qa', {admin:false});
  assert.deepEqual(copy.bag, [], key);
  assert.equal(copy.skills[target], 20, key);
  assert.equal(copy.xu, 1000 - price, key);
  reject(id, price - 1);
}
reject(61801, 1000);
