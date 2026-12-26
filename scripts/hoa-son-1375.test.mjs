import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { skillB, emptyB, mergeB, kindOf } from '../src/game/vocong.js';
import { heroStats, capChieu } from '../src/game/rules.js';
import { World } from '../src/game/world.js';

const require = createRequire(import.meta.url);
const { hamChieu } = require('../may-chu/do.js');
const db = JSON.parse(readFileSync(new URL('../assets/web/skill/skills.json', import.meta.url))).skills;
const chr = JSON.parse(readFileSync(new URL('../assets/data/char.json', import.meta.url)));

assert.equal(capChieu({ lvl: 19 }, db[1375], 1375), 0);
assert.equal(capChieu({ lvl: 20 }, db[1375], 1375), 1);
assert.equal(capChieu({ lvl: 39 }, db[1375], 1375), 20);
assert.equal(capChieu({ lvl: 90 }, db[1375], 1375), 20);

const player = { fac: 10, facKey: 'huashan', series: 2, sex: 'm', start: { str: 20, dex: 20, vit: 20, eng: 20 }, skills: { 1347: 1, 1372: 1 }, other: 7 };
for (const [level, expected] of [[20, 1], [39, 20]]) {
  const input = { ...player, lvl: level, skills: { 1375: 20 } };
  hamChieu(input, db);
  assert.equal(input.skills[1375], expected);
  const bonuses = skillB(input, db, -1);
  assert.equal(bonuses.skillEnhance, expected);
  if (expected === 20) assert.equal(bonuses.moveSpeed, 56);
}
const input19 = { ...player, lvl: 19, skills: { 1375: 20 } };
hamChieu(input19, db);
assert.equal(input19.skills[1375], undefined);
for (const invalid of [true, '2', 1.5]) {
  const input = { ...player, lvl: 39, skills: { 1375: invalid } };
  hamChieu(input, db);
  assert.equal(input.skills[1375], undefined);
}
const factionOne = { ...player, fac: 1, lvl: 39, skMin: { 1375: 20 }, skills: { 1375: 20 } };
hamChieu(factionOne, db);
assert.equal(factionOne.skills[1375], undefined);
const starter = { ...player, lvl: 39, skills: { 1347: 1, 1372: 1 } };
hamChieu(starter, db);
assert.deepEqual(starter.skills, { 1347: 1, 1372: 1 });

const equipped = mergeB(emptyB(), { dmg2mana: 5 });
assert.equal(equipped.dmg2mana, 5);

function mpAfterHit(rank, { damage = 100, hp = 200, mp = 0, miss = false } = {}) {
  const hero = {
    lvl: 39, fac: 10, facKey: 'huashan', series: 2, sex: 'm',
    start: { str: 20, dex: 20, vit: 20, eng: 20 },
    skills: rank == null ? {} : { 1375: rank },
  };
  const b = skillB(hero, db, -1);
  const stats = heroStats(hero, chr, mergeB(emptyB(), b));
  const dst = { ...stats, kind: 'hero', hp, hpMax: 200, mp, mpMax: 100, act: 'run' };
  const world = Object.create(World.prototype);
  Object.assign(world, { dev: {}, P: {}, hao: [0, 0], text() {}, deathPenalty() {}, player: dst });
  world.hit({ kind: 'mob' }, dst, { v: damage, miss });
  return dst.mp;
}

assert.equal(mpAfterHit(0), 0);
assert.equal(mpAfterHit(1), 0);
assert.equal(mpAfterHit(20), 0);
assert.equal(mpAfterHit(20, { mp: 96 }), 96);
assert.equal(mpAfterHit(20, { hp: 25 }), 0);
assert.equal(mpAfterHit(20, { damage: 0 }), 0);
assert.equal(mpAfterHit(20, { miss: true }), 0);
assert.equal(kindOf(db[1375], db), 'passive');
console.log('hoa-son-1375: all regression checks passed');
