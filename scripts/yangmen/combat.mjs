import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { installVoCong, VoCongPack } = await import(pathToFileURL(resolve('src/game/vocong.js')));
class World {}
installVoCong(World);
const vc = new VoCongPack('', require(resolve('assets/web/vocong/vocong.json')));
vc.warm = () => {};
const played = [];
const hero = Object.freeze({ fac: 13, facKey: 'yangmen', skills: Object.freeze({ 1787: 1, 1782: 1 }) });
const player = { x: 0, y: 0, mp: 100, buffs: new Map() };
const world = Object.assign(new World(), {
  time: 0, hero, player,
  P: {
    skillDb: require(resolve('assets/web/skill/skills.json')).skills,
    vc,
    audio: { play(path, volume) {
      played.push([path, volume]);
      assert(statSync(resolve('assets/web/sound/', path)).isFile(), path);
    } },
  },
  emit() {}, text() {}, refreshStats() {},
});
const casts = [];
const trigCast = world.trigCast;
world.trigCast = function (id, ...args) {
  casts.push(id);
  return trigCast.call(this, id, ...args);
};
const random = Math.random;
try {
  Math.random = () => 0;
  const starts = [[1771, 1799], [1774, 1790]];
  for (const [id] of starts) {
    world.fire(id, 1, { root: id, x: 0, y: 0, ao: true });
    assert.equal(player.buffs.size, 0, `replay ${id}`);
    world.fire(id, 1, { root: id, x: 0, y: 0, tkA: { ref: 'foreign' } });
    assert.equal(player.buffs.size, 0, `foreign replay ${id}`);
  }
  for (const [id, buff] of starts) {
    assert(!player.buffs.has(buff));
    world.fire(id, 1, { root: id, x: 0, y: 0, tkA: { ref: '' } });
    assert(player.buffs.has(buff), `own cast ${id} missing buff ${buff}`);
    player.buffs.clear();
  }
  for (const [id, buff] of starts) {
    assert(!player.buffs.has(buff));
    world.fire(id, 1, { root: id, x: 0, y: 0 });
    assert(player.buffs.has(buff), `fire ${id} missing buff ${buff}`);
  }
  world.trigAuto('autoattackskill');
  assert.deepEqual(casts.splice(0).sort(), [1789, 1795, 1804]);
  assert.equal(player.buffs.get(1795).attrs.skill_enhance[0], 10);
  world.trigAuto('autoattackskill');
  assert.deepEqual(casts, [], 'same tick');
  world.trigAuto('autoreplyskill');
  assert.deepEqual(casts.splice(0), [1791]);
  assert(player.buffs.has(1791));
  assert.equal(world.shieldTake(30), 0);
  assert.equal(player.mp, 90);

  world.time = 15;
  assert(player.buffs.get(1799).procUntil <= world.time);
  assert(player.buffs.get(1790).until <= world.time);
  player.trigCd = {};
  world.trigAuto('autoattackskill', null, 0);
  assert.deepEqual(casts, [1795], 'only learned passive 1787 after expiry');
  assert.equal(world.shieldTake(30), 30);
  assert.equal(player.mp, 90);
  console.log('Yangmen combat OK', { played });
} finally {
  Math.random = random;
}
