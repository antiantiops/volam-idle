import test from 'node:test';
import assert from 'node:assert/strict';
import { GameMap } from '../src/game/map.js';
import { World } from '../src/game/world.js';

const j = { gw: 112, gh: 224, cw: 24, ch: 12, obs: Buffer.alloc(3136).toString('base64') };
const mkMap = (key) => new GameMap(key, { w: 2688, h: 2688 }, j, null, null);

test('ld397 rack center blocked while 397 stays free', () => {
  const ld = mkMap('ld397');
  const base = mkMap('397');
  assert.equal(ld.walkable(1300, 936), false);
  assert.equal(ld.nhayQua(1300, 936), true);
  assert.equal(base.walkable(1300, 936), true);
  assert.equal(ld.walkable(1300, 880), true);
  assert.equal(ld.walkable(1300, 990), true);
});

test('ld397 blocks straight LOS and A* routes around rack', () => {
  const ld = mkMap('ld397');
  const base = mkMap('397');
  assert.equal(ld.clear(1300, 880, 1300, 990), false);
  assert.equal(base.clear(1300, 880, 1300, 990), true);

  const path = ld.path(1300, 880, 1300, 990);
  assert.ok(Array.isArray(path) && path.length > 1);
  assert.deepEqual(path[path.length - 1], [1300, 990]);
  let prev = [1300, 880];
  for (const pt of path) {
    assert.equal(ld.walkable(pt[0], pt[1]), true);
    assert.equal(ld.clear(prev[0], prev[1], pt[0], pt[1]), true);
    prev = pt;
  }
});

test('khinhCong jumps over rack and never lands on rack', () => {
  const ld = mkMap('ld397');
  const makeWorld = () => ({
    map: ld,
    player: { x: 1300, y: 880, hp: 100, st: 100, act: 'stand', t: 0, sit: false, jump: null, dash: null },
    riding: () => false,
    skMsg: () => {},
    sit: () => {},
    setAct: (p, act) => { p.act = act; },
  });

  const over = makeWorld();
  World.prototype.khinhCong.call(over, 1300, 990);
  assert.ok(over.player.jump);
  World.prototype.jumpTick.call(over, over.player, over.player.jump.dur);
  assert.equal(over.player.jump, null);
  assert.equal(ld.walkable(over.player.x, over.player.y), true);
  assert.ok(over.player.y > 960);

  const onRack = makeWorld();
  World.prototype.khinhCong.call(onRack, 1300, 936);
  assert.ok(onRack.player.jump);
  World.prototype.jumpTick.call(onRack, onRack.player, onRack.player.jump.dur);
  assert.equal(onRack.player.jump, null);
  assert.equal(ld.walkable(onRack.player.x, onRack.player.y), true);
  assert.ok(onRack.player.y < 936);
});

test('World.follow blocks snap across rack on ld397', () => {
  const ld = mkMap('ld397');
  const e = { x: 1300, y: 880, dir: 0 };
  const path = [[1300, 990]];
  const done = World.prototype.follow.call({ map: ld }, e, path, 500, 1);
  assert.equal(done, true);
  assert.equal(path.length, 0);
  assert.equal(e.x, 1300);
  assert.equal(e.y, 880);

  const e2 = { x: 1300, y: 880, dir: 0 };
  const path2 = [[1300, 990]];
  const done2 = World.prototype.follow.call({ map: ld }, e2, path2, 200, 1);
  assert.equal(done2, true);
  assert.equal(path2.length, 0);
  assert.equal(e2.x, 1300);
  assert.equal(e2.y, 880);

  const base = mkMap('397');
  const e3 = { x: 1300, y: 880, dir: 0 };
  const path3 = [[1300, 990]];
  World.prototype.follow.call({ map: base }, e3, path3, 500, 1);
  assert.equal(e3.y, 990);
});

test('misStep stops fast missile crossing rack on ld397', () => {
  const mkMis = () => ({
    d: { move: 1, a: [], h: 0 },
    t: 0,
    life: 100,
    x: 1300,
    y: 880,
    a: Math.PI / 2,
    speed: 220,
    hit: new Set(),
    done: false,
    src: { fe: null, enemy: true, id: 0, lv: 1, k: {} },
  });

  const ld = mkMap('ld397');
  const m1 = mkMis();
  World.prototype.misStep.call({ map: ld }, m1, 1);
  assert.equal(m1.done, true);

  const base = mkMap('397');
  const m2 = mkMis();
  World.prototype.misStep.call({ map: base, mobs: [], vcDich: World.prototype.vcDich }, m2, 1);
  assert.equal(m2.done, false);
});

test('vcDich filters out targets blocked by rack on ld397', () => {
  const ld = mkMap('ld397');
  const base = mkMap('397');
  const blocked = { x: 1300, y: 990, alive: true };
  const clear = { x: 1300, y: 900, alive: true };
  const mis = { x: 1300, y: 880, src: {} };

  assert.deepEqual(World.prototype.vcDich.call({ map: ld, mobs: [blocked, clear] }, mis), [clear]);
  assert.deepEqual(World.prototype.vcDich.call({ map: base, mobs: [blocked, clear] }, mis), [blocked, clear]);
});
