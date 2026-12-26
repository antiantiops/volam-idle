import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { kindOf, lvAttrs } from '../src/game/vocong.js';

const require = createRequire(import.meta.url);
const DO = require('../may-chu/do.js');
const { skills: db } = require('../assets/web/skill/skills.json');
const hero = (lvl, skills = {}, fac = 10, facKey = 'huashan') => ({ lvl, skills, fac, facKey, series: 2, books: [], luyen: {} });

for (const [id, req] of [[1354,30],[1355,60],[1360,90],[1364,50],[1376,40],[1379,30]]) {
  assert.equal(db[id].req, req, `req ${id}`);
  for (const [lvl, rank] of [[req - 1, undefined], [req, id === 1360 ? 12 : 1]]) {
    const h = hero(lvl, { [id]: 12 });
    DO.hamChieu(h);
    assert.equal(h.skills[id], rank, `${id} at ${lvl}`);
  }
}
assert.ok(DO.laLuyen(1360));
assert.ok(!DO.laLuyen(1364));
assert.equal(DO.diemDaDung(hero(100, { 1360: 12, 1364: 17 })), 17);
for (const id of [1369, 1384]) {
  assert.equal(db[id].max, 26);
  const h = hero(150, { [id]: 99 });
  DO.hamChieu(h);
  assert.equal(h.skills[id], 26);
}

const start = hero(10);
DO.chuan(start);
assert.equal(start.skills[1370], 20);
assert.equal(DO.diemDaDung(start), 0);
for (const h of [hero(9), hero(100, {}, 1), hero(100, {}, 10, 'other')]) {
  DO.chuan(h);
  assert.equal(h.skills[1370], undefined);
}
const foreign = hero(100, { 1364: 17 }, 1, 'shaolin');
foreign.books.push(1364);
DO.chuan(foreign);
assert.equal(foreign.skMin?.[1364], undefined);
assert.equal(foreign.kyNangThem ?? 0, 0);

const old = hero(100, { 1364: 17 });
old.books.push(1364);
for (let i = 0; i < 2; i++) {
  DO.chuan(old);
  assert.equal(old.skills[1364], 17);
  assert.equal(old.skMin[1364], 17);
  assert.ok(!old.books.includes(1364));
  assert.equal(DO.diemDaDung(old), 0);
}
const parked = hero(75, { 1360: 12 });
DO.chuan(parked);
assert.equal(parked.skills[1360], undefined);
assert.equal(parked.luyen.hs1360, 12);
parked.lvl = 90;
DO.chuan(parked);
assert.equal(parked.skills[1360], 12);
assert.equal(parked.luyen.hs1360, undefined);

assert.deepEqual(lvAttrs(db[1364], 20).autoattackskill, [348948, 5400, 23050]);
assert.deepEqual(lvAttrs(db[1369], 20).autoattackskill, [350228, 10800, 23060]);
assert.equal(lvAttrs(db[1374], 20).addcoldmagic_v[0], 375);
assert.deepEqual(lvAttrs(db[1370], 20).addblockrate, [3, -1, 2]);
assert.equal(kindOf(db[1358], db), 'passive');
