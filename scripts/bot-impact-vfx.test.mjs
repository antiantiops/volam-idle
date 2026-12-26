import { it } from "node:test";
import assert from "node:assert/strict";
import { installVoCong } from "../src/game/vocong.js";

class World {}
installVoCong(World);

function fixture({ id = 321, range = false, colVanish = false, fall = null, target = true, tagged = true, impactSprite = "impact", vanishSprite = null, collideEvent = null, fe = null, life = 100, vanishEvent = null } = {}) {
  const mob = { alive: true, x: 2, y: 3 };
  const calls = { fx: [], end: [], collide: [], fire: [], area: [] };
  const skillDb = {};
  const world = Object.assign(Object.create(World.prototype), {
    P: { skillDb, vc: { sound: () => null, sk: () => collideEvent ? { ev: { collide: collideEvent } } : null } },
    map: { key: 'field' },
    vcDich: () => target ? [mob] : [],
    fire(skill, lv, opts) { calls.fire.push({ skill, lv, opts }); },
    misHit() { throw Error("unexpected damage"); },
    misArea() { throw Error("unexpected area damage"); },
    misSnd() {},
    vfxAt(spr, data, pos, z) { calls.fx.push({ spr, pos, z }); },
    evOf(_id, _lv, event) { return event === "collide" ? collideEvent : event === "vanish" ? vanishEvent : null; },
    evLv: () => 1,
  });
  const effect = (spr) => spr == null ? null : { spr };
  const projectileEffect = impactSprite == null ? null : { spr: impactSprite };
  const m = {
    src: { id, lv: 1, enemy: true, ao: true, goc: tagged ? { botLuyenFx: true } : null, k: { show: false }, root: id, depth: 0 },
    d: { id, move: 1, colVanish, colR: 1, life, range, a: [null, projectileEffect, effect(vanishSprite), effect(impactSprite)], b: [], snd: [], h: 0, explode: true },
    x: 0, y: 0, a: 0, speed: 0, life, t: 0, hit: new Map(), done: false,
    ...(fall ? { fall: { ...fall } } : {}),
  };
  world.misEnd = function (missile, vanish, impact) {
    calls.end.push({ vanish, impact });
    return World.prototype.misEnd.call(this, missile, vanish, impact);
  };
  world.misCollide = function (missile, targetMob) {
    calls.collide.push(targetMob);
    return World.prototype.misCollide.call(this, missile, targetMob);
  };
  m.src.fe = fe;
  return { world, m, mob, calls };
}

it("321, 328, and 192 visual projectiles collide once per target without damage or ending", () => {
  for (const id of [321, 328, 192]) {
    const { world, m, mob, calls } = fixture({ id, impactSprite: 7 });
    world.misStep(m, 1);
    world.misStep(m, 1);
    assert.deepEqual(calls.collide, [mob], `skill ${id}`);
    assert.equal(m.done, false, `skill ${id}`);
  }
});

it("339 still dispatches collide event", () => {
  const { world, m, mob, calls } = fixture({ id: 339, tagged: false, impactSprite: "impact", collideEvent: 340 });
  m.d.colR = 1;
  world.vcDich = () => [mob];
  world.misStep(m, 1);
  assert.equal(calls.collide.length, 1);
  assert.equal(calls.fire.length, 1);
  assert.equal(calls.fire[0].skill, 340);
  assert.equal(calls.fire[0].opts.tgt, mob);
});

it("362 falling impact uses one target sprite, while a miss keeps the explosion at ground", () => {
  const hit = fixture({ id: 362, colVanish: true, fall: { h: 1, v: -2, a: 0 }, impactSprite: "impact", vanishSprite: "impact", vanishEvent: 363 });
  hit.world.misStep(hit.m, 1);
  assert.equal(hit.calls.end.length, 1);
  assert.equal(hit.calls.end[0].impact, hit.mob);
  assert.deepEqual(hit.calls.fx.map((x) => x.spr), ["impact"]);

  const early = fixture({ id: 362, colVanish: true, fall: { h: 21, v: -2, a: 0 }, impactSprite: "impact", vanishSprite: "impact", vanishEvent: 363 });
  early.world.misStep(early.m, 1);
  assert.equal(early.calls.end[0].impact, early.mob);
  assert.deepEqual(early.calls.fx.map((x) => x.spr), ["impact"]);

  const miss = fixture({ id: 362, colVanish: true, fall: { h: 1, v: -2, a: 0 }, target: false, impactSprite: "impact", vanishSprite: "impact", vanishEvent: 363 });
  miss.world.misStep(miss.m, 1);
  assert.equal(miss.calls.end.length, 1);
  assert.equal(miss.calls.end[0].impact, undefined);
  for (const result of [hit, early, miss]) assert.deepEqual(result.calls.fire.map(({ skill, opts }) => [skill, opts.x, opts.y]), [[363, 0, 0]]);
  assert.deepEqual(miss.calls.fx.map((x) => x.spr), ["impact"]);
});

it("108 range projectile landing emits ground effect only", () => {
  const { world, m, calls } = fixture({ id: 108, range: true, colVanish: true, fall: { h: 1, v: -2, a: 0 }, vanishSprite: "impact" });
  world.misStep(m, 1);
  assert.equal(calls.end.length, 1);
  assert.equal(calls.end[0].impact, undefined);
  assert.deepEqual(calls.fx.map((x) => x.spr), ["impact"]);
  assert.equal(calls.area.length, 0);
});

it("ranged colVanish without vanish sprite uses one configured ground effect", () => {
  const { world, m, calls } = fixture({ id: 500, range: true, colVanish: true, target: true, impactSprite: "impact", vanishSprite: null });
  world.misStep(m, 1);
  assert.deepEqual(calls.fx.map((x) => x.spr), ["impact"]);
});

it("normal non-range colVanish keeps one normal impact sprite", () => {
  const { world, m, mob, calls } = fixture({ id: 500, colVanish: true, impactSprite: "impact", vanishSprite: "impact" });
  world.misStep(m, 1);
  assert.equal(calls.end.length, 1);
  assert.equal(calls.end[0].impact, undefined);
  assert.deepEqual(calls.fx.map((x) => x.spr), ["impact"]);
  assert.equal(calls.collide[0], mob);
});

it("untagged projectile preserves old collision path; unset effects invent no sprite", () => {
  const old = fixture({ id: 321, tagged: false, impactSprite: 7 });
  old.world.misStep(old.m, 1);
  assert.equal(old.calls.collide.length, 0);
  assert.equal(old.m.done, false);

  const empty = fixture({ id: 321, impactSprite: null, vanishSprite: null });
  empty.world.misStep(empty.m, 1);
  assert.equal(empty.calls.fx.length, 0);
});

it("fly event only fires when configured; actual hit and miss paths reach misHit", () => {
  const hit = fixture({ id: 500, impactSprite: "impact", fe: null });
  hit.m.src.ao = false; hit.m.x = hit.mob.x; hit.m.y = hit.mob.y; hit.m.d.move = 0; hit.world.vcDich = () => [hit.mob];
  assert.throws(() => hit.world.misStep(hit.m, 1), /unexpected damage/);

  const miss = fixture({ id: 500, target: false, impactSprite: "impact", fe: null, life: 1 });
  miss.m.src.ao = false; miss.m.d.move = 0; miss.m.t = 1;
  miss.world.misStep(miss.m, 1);
  assert.equal(miss.m.done, true);
  assert.equal(miss.calls.fire.length, 0);
});
