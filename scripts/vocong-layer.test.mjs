import test from 'node:test';
import assert from 'node:assert/strict';
import { installVoCong } from '../src/game/vocong.js';

const ground = ['85ab1f14c7', '79dbe98a8f', 'd2e55e8b52', 'd05551038f', '7802f9d66d', 'cf0dc5abaa', 'eff5130341'];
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
  const entities = ground.map((spr, i) => ({ t: 250, life: 1000, x: i, y: 20 + i, a: 0, z: 0, d: { h: 0, a: [{ spr, n: 4, interval: 1 }] } }));
  const airborne = { t: 250, life: 1000, x: 30, y: 40, a: 0, z: 7, d: { h: 9, a: [{ spr: 'air', n: 4, interval: 1 }] } };
  const mixed = { t: 250, life: 1000, x: 31, y: 41, a: 0, z: 0, d: { h: 2, multi: true, a: [{ spr: ground[0], n: 4, interval: 1 }], b: [{ spr: 'secondary', n: 4, interval: 1 }] } };
  const negative = { t: -1, life: 1000, x: 32, y: 42, a: 0, d: { a: [{ spr: 'negative', n: 4 }] } };
  const culled = { t: 250, life: 1000, x: 33, y: 43, a: 0, d: { a: [{ spr: 'culled', n: 4 }] } };
  world.mis = [...entities, airborne, mixed, negative, culled];
  world.vfx = [{ k: 'explosion', n: 5, k0: 1, per: 100, t: 250, e: { x: 50, y: 60 }, h: 3 }];
  const bo = new Set([culled]);
  const originalDraw = VC.draw;
  VC.draw = (...args) => { if (!grounded.has(args[1]) || args[3] !== 31) draws.push(args); };

  world.vcDraw(ctx, bo, true);
  VC.draw = originalDraw;
  assert.deepEqual(draws, entities.map((m, i) => [ctx, ground[i], 1, i, 20 + i, 0]));
  draws.length = 0;
  world.vcDraw(ctx, bo, false);
  assert.deepEqual(draws, [
    [ctx, 'air', 1, 30, 40, 16],
    [ctx, 'secondary', 1, 31, 41, 2],
    [ctx, 'explosion', 3, 50, 60, 3],
  ]);
});
