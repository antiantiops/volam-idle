import assert from "node:assert/strict";
import { World } from "./world.js";
import { heroStats } from "./rules.js";

const skillDb = { 275: { style: 3, eqt: -2, lv: { lifemax_v: [[100, 0, 0]], lifemax_p: [[10, 0, 0]] } } };
const hero = { sex: "m", series: 0, lvl: 1, start: { str: 0, dex: 0, vit: 10, eng: 0 }, attr: {}, skills: { 275: 1 }, equip: {} };
const P = { skillDb, chr: { levelAdd: [{ LifePerVitality: 100, LifePerLevel: 0, ManaPerEnergy: 0, ManaPerLevel: 0, StaminaMaleBase: 0, StaminaMalePerLevel: 0, StaminaPerVitality: 0, fireres: 0, coldres: 0, lightingres: 0, poisonres: 0, physicres: 0 }] }, maps: { maps: {} }, maplist: { maps: {} } };
const map = { key: "test", w: 100, h: 100, randomSpot: () => [50, 50], walkable: () => true };
const zone = { id: 1, map: "test", jmo: 1, m: [] };
const world = (vc, vcOpen = true, db = skillDb) => {
  const w = Object.create(World.prototype);
  w.P = { ...P, vc, skillDb: db }; w.hero = hero; w.wk = -1; w.vcOpen = vcOpen; w.vongHan = new Map();
  w.tk = null; w.player = null; w.time = 0;
  w.vongDoi = () => []; w.vongMinh = () => []; w.tangIchDoi = () => ({ toc: 0, hoi: 0 });
  return w;
};
const hp = (w) => heroStats(hero, P.chr, w.bonus(new Map())).hpMax;
const withPackHp = hp(world({}));
const withoutPackHp = hp(world(null));
assert.equal(withoutPackHp, withPackHp);
assert.ok(withPackHp > 1000);
assert.equal(hp(world(null, false)), 1000, "closed faction suppresses passive skills");
assert.equal(hp(world(null, true, null)), 1000, "missing skill database suppresses passive skills");
