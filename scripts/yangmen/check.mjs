import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const root = pathToFileURL(`${process.cwd()}/`);
const require = createRequire(root);
const rules = await import(new URL('./src/game/rules.js', root));
const combat = await import(new URL('./src/game/vocong.js', root));
const { installVoCong, VoCongPack, suaVoCong, noiCapChieu } = { ...rules, ...combat };
const skills = require('./assets/web/skill/skills.json');
const skillDb = noiCapChieu(suaVoCong(skills.skills));
const vc = new VoCongPack('', require('./assets/web/vocong/vocong.json'));
vc.warm = () => {};
class World {}
installVoCong(World);
const hero = { fac: 13, facKey: 'yangmen', skills: {}, equip: {} };
const player = { x: 0, y: 0, hp: 73, hpMax: 137, mp: 100, buffs: new Map(), dmg: [1000, 1000], ar: 10000, vsSeries: {}, elem: {}, elemMagic: {} };
const world = Object.assign(new World(), {
  time: 0, hero, player, P: { skillDb, vc, audio: { play() {} } },
  xoayVong(){},vongCapNhat(){},vongKiem(){},riding(){return false}, mobs: [], missiles: [], fx: [], emit() {}, text() {}, refreshStats() {},
});

const frames = [];
vc.draw = (ctx, spr, frame) => { frames.push(frame); };
for (const [id, ms] of [[266, 40], [323, 20], [324, 30], [330, 56], [331, 40]]) {
  assert.ok(vc.st(id), `missing state ${id}`);
  world.vcStateList = () => [id];
  const n = id === 323 ? 17 : 20;
  for (let index = 1; index <= n; index++) {
    for (const delta of [-0.001, 0.001]) {
      world.time = (index + delta) * ms / 1000;
      frames.length = 0;
      world.vcDrawStates({}, player, true);
      world.vcDrawStates({}, player, false);
      assert.deepEqual(frames, [Math.floor(index + delta) % n], `state ${id} at ${world.time}s`);
    }
  }
}

rules.datLuyen(skillDb, skills.factions);
const tiers = [10, 10, 20, 20, 30, 40, 40, 50, 50, 60, 60, 70, 70, 70];
for (const [i, tier] of tiers.entries()) {
  const id = 1766 + i;
  const skill = skillDb[id];
  const cap = lvl => rules.capChieu({ fac: 13, lvl }, skill, id);
  assert.equal(skill.req, tier - 10, `skill ${id} req`);
  assert.equal(cap(tier - 1), 0, `skill ${id} before tier ${tier}`);
  assert.equal(cap(tier), Math.min(skill.max, 11), `skill ${id} at tier ${tier}`);
}
