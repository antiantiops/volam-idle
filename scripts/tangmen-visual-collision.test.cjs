"use strict";
const { it } = require("node:test");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const path = require("node:path");

it("339 visual-only missile dispatches 340 once per nearby target without damage or ending", async () => {
  const { installVoCong } = await import(pathToFileURL(path.resolve(__dirname, "../src/game/vocong.js")).href);
  class World {}
  installVoCong(World);
  const target = { alive: true, x: 0, y: 0 };
  const childFires = [], hits = [];
  const world = Object.assign(Object.create(World.prototype), {
    P: { skillDb: {}, vc: { sk: (id) => id === 339 ? { ev: { collide: 340 } } : null } },
    map: { key: 'field' },
    vcDich: () => [target],
    fire(id, lv, opts) { childFires.push({ id, lv, ...opts }); },
    skDef: () => null,
    misHit(_m, e) { hits.push(e); }, misEnd() { throw Error("projectile ended"); },
    misSnd() {}, vfxAt() {},
  });
  const m = { src: { id: 339, lv: 20, enemy: true, ao: true, k: { show: false }, root: 339, depth: 0 },
    d: { move: 1, colVanish: false, colR: 1, life: 100, range: false, a: [], b: [], snd: [] },
    x: 0, y: 0, a: 0, speed: 0, t: 0, hit: new Map(), done: false };
  world.misStep(m, 1); world.misStep(m, 1);
  assert.equal(childFires.length, 1);
  assert.equal(childFires[0].id, 340);
  assert.equal(childFires[0].ao, true);
  assert.equal(childFires[0].lv, 20);
  assert.equal(childFires[0].tgt, target);
  assert.equal(hits.length, 0);
  assert.equal(m.done, false);
  const other = { ...m, src: { ...m.src, id: 338 }, hit: new Map() };
  childFires.length = 0;
  world.misStep(other, 1);
  assert.equal(childFires.length, 0);
});
