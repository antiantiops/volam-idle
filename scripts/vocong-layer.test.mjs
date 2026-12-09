import test from 'node:test';
import assert from 'node:assert/strict';
import { installVoCong } from '../src/game/vocong.js';

const ground = ['85ab1f14c7', '79dbe98a8f', 'd2e55e8b52', 'd05551038f', '7802f9d66d', 'cf0dc5abaa', 'eff5130341', '50c0b48752', '99d2d7e4f4'];
const grounded = new Set(ground);

test('vocong ground effects render only in pass one; airborne and transient effects render in pass two', () => {
  const draws = [];
  const VC = {
    frames: () => 4,
    draw: (...args) => draws.push(args),
    M: { spr: Object.fromEntries(ground.map((spr) => [spr, { n: 4, interval: 50 }])) },
  };
  class WorldStub {}
  WorldStub.prototype.P = { vc: VC };
  installVoCong(WorldStub);

  const world = Object.create(WorldStub.prototype);
  world.P = { vc: VC };
  const ctx = {};
  const entities = ground.slice(0, 7).map((spr, i) => ({ t: 250, life: 1000, x: i, y: 20 + i, a: 0, z: 0, d: { h: 0, a: [{ spr, n: 4, interval: 1 }] } }));
  const missiles = ground.slice(7).map((spr, i) => ({ t: 250, life: 1000, x: 7 + i, y: 27 + i, a: 0, z: 0, d: { h: 0, a: [{ spr, n: 4, interval: 1 }] } }));
  const airborne = { t: 250, life: 1000, x: 30, y: 40, a: 0, z: 7, d: { h: 9, a: [{ spr: 'air', n: 4, interval: 1 }] } };
  const mixed = { t: 250, life: 1000, x: 31, y: 41, a: 0, z: 0, d: { h: 2, multi: true, a: [{ spr: ground[0], n: 4, interval: 1 }], b: [{ spr: 'secondary', n: 4, interval: 1 }] } };
  const negative = { t: -1, life: 1000, x: 32, y: 42, a: 0, d: { a: [{ spr: 'negative', n: 4 }] } };
  const transient = { t: 250, life: 1000, x: 34, y: 44, a: 0, z: 0, d: { h: 3, a: [{ spr: 'transient-ground', n: 4 }] } };
  const culled = { t: 250, life: 1000, x: 33, y: 43, a: 0, z: 0, d: { h: 4, a: [{ spr: 'culled', n: 4 }] } };
  world.mis = [...entities, ...missiles, airborne, mixed, transient, negative, culled];
  world.vfx = [{ k: 'explosion', n: 5, k0: 1, per: 100, t: 250, e: { x: 50, y: 60 }, h: 3 }];
  const bo = new Set([culled]);
  const originalDraw = VC.draw;
  VC.draw = (...args) => { if (!grounded.has(args[1]) || args[3] !== 31) draws.push(args); };

  world.vcDraw(ctx, bo, true);
  VC.draw = originalDraw;
  assert.deepEqual(draws, [...entities, ...missiles].map((m) => [ctx, m.d.a[0].spr, 1, m.x, m.y, 0]));
  draws.length = 0;
  world.vcDraw(ctx, bo, false);
  assert.deepEqual(draws, [
    [ctx, 'air', 1, 30, 40, 16],
    [ctx, 'secondary', 1, 31, 41, 2],
    [ctx, 'transient-ground', 1, 34, 44, 3],
    [ctx, 'explosion', 3, 50, 60, 3],
  ]);
});

test('real vfx entries and active missiles use matching ground-pass boundaries', () => {
  const draws = [];
  const frames = [['968b8365d5', 8, [6, 7]], ['89ea92f33c', 15, [0, 1, 2, 11, 12, 13, 14]]];
  const VC = {
    frames: () => 16,
    draw: (...args) => draws.push(args),
  };
  class WorldStub {}
  WorldStub.prototype.P = { vc: VC };
  installVoCong(WorldStub);

  const world = Object.create(WorldStub.prototype);
  world.P = { vc: VC };
  const ctx = {};
  const cases = frames.flatMap(([spr, n, ground]) => Array.from({ length: n }, (_, frame) => ({ spr, n, frame, ground: ground.includes(frame) })));
  world.mis = cases.map(({ spr, n, frame }) => ({ t: frame, life: n, x: 1, y: 2, a: 0, d: { h: 3, loop: true, a: [{ spr, n, interval: 1 }] } }));
  world.vfx = cases.map(({ spr, n, frame }) => ({ k: spr, n, per: 1, t: frame, e: { x: 4, y: 5 }, h: 6 }));
  const transient = { k: '50c0b48752', n: 12, k0: 1, per: 1, t: 1, e: { x: 40, y: 60 }, h: 7 };
  const culled = { ...transient, e: { x: 41, y: 61 } };
  world.vfx.push(transient, culled);

  for (const matDat of [true, false]) {
    world.vcDraw(ctx, new Set([culled]), matDat);
    const expected = cases.filter(({ ground }) => ground === matDat);
    assert.deepEqual(draws.splice(0), [
      ...expected.map(({ spr, frame }) => [ctx, spr, frame, 1, 2, 3]),
      ...expected.map(({ spr, frame }) => [ctx, spr, frame, 4, 5, 6]),
      ...(matDat ? [[ctx, '50c0b48752', 2, 40, 60, 7]] : []),
    ]);
  }
});
