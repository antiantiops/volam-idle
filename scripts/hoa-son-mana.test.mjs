import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { World } from '../src/game/world.js';
import { skillB } from '../src/game/vocong.js';
const require = createRequire(import.meta.url);
const doApi = require('../may-chu/do.js');
const db = JSON.parse(readFileSync(new URL('../assets/web/skill/skills.json', import.meta.url))).skills;
const potions = JSON.parse(readFileSync(new URL('../assets/data/thuoc.json', import.meta.url))).items;
const hero = (skills, facKey = 'huashan') => ({ lvl: 150, fac: 10, facKey, series: 2, skills, attr: {}, equip: {}, books: {}, skillDb: db });
function world(skills = {}, buffs = new Map(), facKey = 'huashan', mp = 0) {
  const h = hero(skills, facKey), p = { kind: 'hero', hp: 1000, hpMax: 1000, mp, mpMax: 255, act: 'stand', buffs, tkBua: [], t: 0, st: 0, stMax: 100, lifeRegen: 0, stRegen: 0, path: null, skBua: null };
  const w = Object.create(World.prototype);
  Object.assign(w, { hero: h, player: p, map: { an: () => false }, time: 0, mobs: [], giuYen: true, resting: false, auto: false,
    P: { skillDb: db, vc: { sk: () => ({}) } }, text() {}, setAct(q, act) { q.act = act; }, xoayVong() {}, vongCapNhat() {}, vongKiem() {}, refreshStats() {}, hoiK() { return 1; },
  });
  p.buaK = '';
  return w;
}
function tick(w, dt = 1 / 60) { w.updateHero(dt); w.vcUpdate(dt); }
function manaStats(w) {
  return skillB(w.hero, db, null, w.player.buffs, null, [], null).manaRegen;
}
const potion = potions['potion:8']; assert.deepEqual(potion.mp, [20, 25]);
const dt = 1 / 60;
for (const id of [0, 1349, 1364, 1369]) {
  const buffs = new Map();
  if (id === 1364 || id === 1369) {
    const attrs = Object.fromEntries(Object.entries(db[id].lv).map(([key, rows]) => [key, rows[19]]));
    buffs.set(id, { id, until: 99, attrs });
  }
  const w = world(id === 1349 ? { 1349: 20 } : {}, buffs);
  w.player.manaRegen = manaStats(w);
  assert.equal(w.drink(potion), true);
  w.updateHero(dt);
  assert.equal(w.player.mp, 20, `skill ${id}: potion reapplies 20 MP`);
  w.vcUpdate(dt);
  assert.equal(w.player.mp, 20, `skill ${id}: MP must survive same tick`);
  assert.equal(w.player.manaRegen, 0);
  w.player.mp = 250;
  assert.equal(w.drink(potion), true);
  tick(w, dt);
  assert.equal(w.player.mp, 255);
}
assert.deepEqual(db[1379].lv.manareplenish_v, Array.from({ length: 20 }, (_, i) => [1 + Math.floor(9 * i / 19), -1, 0]));
for (const [rank, rate] of [[1, 1], [20, 10]]) {
  const w = world({ 1379: rank });
  w.player.manaRegen = manaStats(w);
  assert.equal(w.player.manaRegen, rate);
  tick(w, dt); assert.equal(w.player.mp, rate * 2 * dt);
}
{
  const w = world({}, new Map(), 'kunlun', 20);
  w.hero.fac = 1;
  w.player.tkBua = [{ id: 7, lv: 1, until: 99 }];
  w.player.manaRegen = -2;
  tick(w, dt); assert.equal(w.player.mp, 20 - 2 * 2 * dt);
}
{
  const bag = [{ u: 42, k: 'potion:8', n: 1 }];
  assert.equal(doApi.uong({ bag }, [[42, 1]]), true); assert.deepEqual(bag, []);
}
console.log('hoa-son-mana: regen/buff/cap/faction/potion assertions passed');
