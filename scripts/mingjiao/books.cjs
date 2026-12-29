'use strict';
// Run from combined qa/ beside baseline/.
const assert = require('node:assert/strict');
const {resolve} = require('node:path');
const {lam, chuan} = require(resolve('may-chu/do.js'));
const file = 'assets/web/skill/skills.json';
const {factions} = require(resolve(file));
const baseline = require(resolve('../baseline', file)).factions;
const keys = 'shaolin tianwang tangmen wudu emei cuiyan gaibang tianren wudang kunlun huashan wuhuntang xiaoyao yangmen mingjiao'.split(' ');
const byId = [...factions].sort((a,b) => a.id - b.id);
// may-chu/lien-dau-du-lieu.js injects Hoa Son (10) outside the raw catalog.
assert.deepEqual(byId.map(f => [f.id,f.key]), keys.map((key,id) => [id,key]).filter(([id]) => id !== 10));
for (const f of byId.slice(0,-1)) {
  const old = baseline.find(b => b.id === f.id && b.key === f.key);
  assert.ok(old, `missing baseline: ${f.key}`);
  assert.deepEqual(f.books, old.books, f.key);
}
const mj = byId.at(-1);
assert.deepEqual(mj.books, {90:[1747,1758],120:[1759],150:[1761,1762]});

const item = key => ({k:`ms:${key}`,u:1,n:1,x:0,y:0});
function hero(f,lvl,key,ids = []) {
  const skills = Object.fromEntries(ids.map(id => [id,1]));
  return {name:'test',sex:'m',fac:f.id,facKey:f.key,series:f.series,lvl,
    bag:[item(key)],skills,books:[...ids],skMin:{...skills},luyen:{},
    equip:{},attr:{str:0,dex:0,vit:0,eng:0},slot:0,v:1,dpV:0,sachV:1};
}
const use = (h,chon) => lam(h,{act:'dung',u:1,chon},'qa|0');
const state = h => [h.bag,h.skills,h.books,h.skMin,h.luyen];
function reject(h,id,label) {
  const before = structuredClone(state(h));
  assert.throws(() => use(h,id),label);
  assert.deepEqual(state(h),before,label);
}
function consume(h,ids,id,rank,foreign) {
  const label = `${h.facKey}/${h.bag[0].k}/${id}`;
  const before = structuredClone(state(h));
  if (h.bag[0].k === 'ms:1125') {
    reject(h,foreign,label);
    assert.equal(use(h).kn,1,label);
  } else {
    assert.deepEqual(use(h).chon.map(([i]) => i),ids,label);
    assert.deepEqual(state(h),before,label);
    reject(h,foreign,label);
    use(h,id);
  }
  const saved = JSON.parse(JSON.stringify(h));
  chuan(saved);
  for (const current of [h,saved]) {
    assert.deepEqual(current.bag,[],label);
    for (const i of ids) {
      assert.equal(current.skills[i] ?? 0,i === id ? rank : (before[1][i] ?? 0),label);
    }
    if (h.fac === 14) assert.ok(current.books.includes(id),label);
  }
  saved.bag.push(item(before[0][0].k.slice(3)));
  reject(saved,id,`${label}: duplicate`);
  return saved;
}
for (const f of byId) {
  const ids = f.books[90];
  assert.ok(ids.length,f.key);
  for (const id of ids) {
    consume(hero(f,90,2424,ids),ids,id,20,f === mj ? 1780 : 1747);
  }
}
const hoaSon = {id:10,key:'huashan'};
const hoaSonIds = [1364,1382];
for (const id of hoaSonIds) {
  consume(hero(hoaSon,90,2424,hoaSonIds),hoaSonIds,id,20,1363);
}
for (const [lvl,learn,master,foreign] of [[120,1125,2425,1782],[150,61500,61501,1783]]) {
  const ids = mj.books[lvl];
  for (const id of ids) {
    reject(hero(mj,lvl,master),id,`unlearned ${id}`);
    const h = consume(hero(mj,lvl,learn),ids,id,1,foreign);
    h.bag = [item(master)];
    consume(h,[id],id,20,foreign);
  }
}
console.log('PASS ms:2424 all 15 factions; Mingjiao 120/150 learning and mastery');
