"use strict";

const assert = require("node:assert/strict");
const { distill } = require("./kham-tim-distill.js");
const { enchase } = require("./kham-tim-odds.js");

const catalog = new Map([
  ["meleeweapon:1", { gr: "xanh", t: 0, p: 0 }],
  ["ms:149", { ptc: 149, cap: 1, ktc: 1 }],
  ...Array.from({ length: 10 }, (_, i) => [`ms:200:115:${i + 1}`, { ptc: 200, magic: 115, cap: i + 1, kc: 1, ktc: 1 }]),
]);
const snapshot = (h) => structuredClone(h);
const distillSetup = () => ({ gold: 10000, uN: 2, bag: [
  { k: "meleeweapon:1", u: 1, s: 0, d: [["attackspeed_v", 10]], x: 3, y: 2 },
  { k: "ms:149", u: 2, n: 4 },
], equip: {} });
const enchaseSetup = (ore = "ms:200:115:10") => ({ gold: 20000, uN: 1, bag: [
  { k: "meleeweapon:1", u: 1, s: 4, loKham: 5, d: [], x: 3, y: 2, custom: "preserved" },
  { k: ore, u: 2, n: 1 },
], equip: {} });

// Preview stays pure and never rolls; valid distill consumes one raw and assigns new UID.
{
  const h = distillSetup(), before = snapshot(h); let calls = 0;
  assert.equal(distill(h, { u: 1, raw: 2 }, catalog, () => { calls++; return 0; }, true).fee, 5000);
  assert.deepEqual(h, before); assert.equal(calls, 0);
  assert.equal(distill(h, { u: 1, raw: 2 }, catalog, () => 0).ok, 1);
  assert.equal(h.gold, 5000); assert.equal(h.bag.find((it) => it.u === 2).n, 3);
  assert.equal(h.bag.find((it) => it.u === 3).k, "ms:200:115:3"); assert.equal(h.uN, 3);
  const after = snapshot(h);
  assert.throws(() => distill(h, { u: 1, raw: 2 }, catalog, () => 0), (e) => e.code === 400);
  assert.deepEqual(h, after);
}
// Unsupported first stat rejects even when later donor stat is supported.
{
  const h = distillSetup(); h.bag[0].d = [["unsupported", 1], ["attackspeed_v", 10]];
  const before = snapshot(h);
  assert.throws(() => distill(h, { u: 1, raw: 2 }, catalog, () => 0), (e) => e.code === 400);
  assert.deepEqual(h, before);
}
// Enchase preview is pure; success preserves gear fields and rejects replay.
{
  const h = enchaseSetup(), before = snapshot(h); let calls = 0;
  assert.equal(enchase(h, { u: 1, ore: 2 }, catalog, 10, () => { calls++; return 0; }, true).fee, 10000);
  assert.deepEqual(h, before); assert.equal(calls, 0);
  const result = enchase(h, { u: 1, ore: 2 }, catalog, 10, () => 0);
  assert.equal(result.ok, 1); assert.equal(result.value, 30); assert.equal(h.gold, 10000);
  assert.equal(h.bag.some((it) => it.u === 2), false);
  assert.deepEqual(h.bag.find((it) => it.u === 1), { k: "meleeweapon:1", u: 1, s: 4, loKham: 5, d: [["attackspeed_v", 30]], x: 3, y: 2, custom: "preserved" });
  const after = snapshot(h);
  assert.throws(() => enchase(h, { u: 1, ore: 2 }, catalog, 10, () => 0), (e) => e.code === 400);
  assert.deepEqual(h, after);
}
// Forced enchase failure consumes only ore and fee; gear remains unchanged.
{
  const h = enchaseSetup("ms:200:115:1"), gearBefore = snapshot(h.bag[0]);
  const result = enchase(h, { u: 1, ore: 2 }, catalog, 10, () => 0);
  assert.equal(result.ok, 0); assert.equal(result.value, null); assert.equal(h.gold, 10000);
  assert.equal(h.bag.length, 1); assert.deepEqual(h.bag[0], gearBefore);
}
// Six sockets retain 5-socket pricing and preserve six plus original fields.
{
  const five = enchaseSetup(), six = enchaseSetup(); six.bag[0].loKham = 6;
  const fiveQuote = enchase(snapshot(five), { u: 1, ore: 2 }, catalog, 10, () => 0, true);
  const sixQuote = enchase(snapshot(six), { u: 1, ore: 2 }, catalog, 10, () => 0, true);
  assert.deepEqual(sixQuote, fiveQuote);
  const result = enchase(six, { u: 1, ore: 2 }, catalog, 10, () => 0);
  assert.equal(result.ok, 1); assert.equal(result.value, 30); assert.equal(six.gold, 10000);
  assert.equal(six.bag.some((it) => it.u === 2), false);
  assert.deepEqual(six.bag.find((it) => it.u === 1), { ...five.bag[0], d: [["attackspeed_v", 30]], loKham: 6 });
}
// Bound gear (kbh:2) may be enhanced; preserve binding on success and failure.
{
  const h = enchaseSetup(); h.bag[0].kbh = 2; const before = snapshot(h); let calls = 0;
  assert.equal(enchase(h, { u: 1, ore: 2 }, catalog, 10, () => { calls++; return 0; }, true).fee, 10000);
  assert.deepEqual(h, before); assert.equal(calls, 0);
  const result = enchase(h, { u: 1, ore: 2 }, catalog, 10, () => { calls++; return 0; });
  assert.equal(result.ok, 1); assert.equal(h.gold, 10000); assert.equal(calls, 1);
  assert.equal(h.bag.some((it) => it.u === 2), false);
  assert.equal(h.bag.find((it) => it.u === 1).kbh, 2);
  const low = enchaseSetup("ms:200:115:1"); low.bag[0].kbh = 2; const gearBefore = snapshot(low.bag[0]);
  assert.equal(enchase(low, { u: 1, ore: 2 }, catalog, 10, () => 0).ok, 0);
  assert.equal(low.gold, 10000); assert.equal(low.bag.length, 1); assert.deepEqual(low.bag[0], gearBefore);
}
// Temporary binding is not valid for eligible gear; bound ore also rejects without mutation.
{
  const gear = enchaseSetup(); gear.bag[0].kbh = 1; const gearBefore = snapshot(gear);
  assert.throws(() => enchase(gear, { u: 1, ore: 2 }, catalog, 10, () => 0), (e) => e.code === 400);
  assert.deepEqual(gear, gearBefore);
  const ore = enchaseSetup(); ore.bag[1].kbh = 2; const oreBefore = snapshot(ore);
  assert.throws(() => enchase(ore, { u: 1, ore: 2 }, catalog, 10, () => 0), (e) => e.code === 400);
  assert.deepEqual(ore, oreBefore);
}
console.log("kham-tim regression: all checks passed");
