import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { installVoCong, VoCongPack } = await import(pathToFileURL(resolve('src/game/vocong.js')));
class World {}
installVoCong(World);
const vc = new VoCongPack('', require(resolve('assets/web/vocong/vocong.json')));
vc.warm = () => {};
const skillDb = require(resolve('assets/web/skill/skills.json')).skills;
const monster = { series: 0, def: 0, res: { phys: 40 }, curses: new Map() };
const src = { id: 1771, root: 1771, lv: 1 };
const random = Math.random;
try {
  Math.random = () => 0;
  for (const [rank, bypass, enhance] of [[1, 1, 10], [20, 10, 30], [25, 13, 30]]) {
    const hero = { fac: 13, facKey: 'yangmen', skills: { 1771: 1, 1787: rank } };
    const player = { x: 0, y: 0, mp: 10000, buffs: new Map(), ar: 1000, vsSeries: {}, elem: {}, skillEnhance: 0 };
    const world = Object.assign(new World(), {
      time: 0, hero, player, P: { vc, skillDb, audio: { play() {} } },
      emit() {}, text() {}, refreshStats() {},
    });
    // Hold global enhancement at zero to measure only the physical resistance lane.
    const hit = () => world.skDamage(world.skDef(1771), { physicsdamage_v: [1000, 0, 1000] }, src, monster).v;
    assert.equal(world.mobRes(monster, 'phys'), 40);
    const before = hit();
    assert.equal(before, 600);
    world.trigAuto('autoattackskill');
    const buff = player.buffs.get(1795);
    assert.ok(buff && Number.isFinite(buff.until) && buff.until > world.time, `1795 rank ${rank}`);
    assert.equal(buff.attrs.anti_physicsres_p[0], bypass);
    assert.equal(buff.attrs.skill_enhance[0], enhance);
    const during = hit();
    assert.equal(during, before + 10 * bypass);
    world.time = buff.until;
    const after = hit();
    assert.equal(after, before);
    console.log({ rank, bypass, enhance, before, during, after });
  }
} finally {
  Math.random = random;
}
