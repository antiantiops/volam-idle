"use strict";

const assert = require("node:assert/strict");
const { FEE, socketOdds, forge } = require("./duc-do-tim.js");

const catalog = new Map([
  ["armor:1", { gr: "xanh" }],
  ["ms:147:1", { ktc: 1, cap: 1 }],
  ["ms:147:2", { ktc: 1, cap: 2 }],
  ["ms:147:5", { ktc: 1, cap: 5 }],
]);
function setup({ gold = FEE, uN = 2, gear = {}, ore = {}, ore2 = null } = {}) {
  const h = { gold, uN, bag: [
    { k: "armor:1", s: "s", m: "m", x: "x", y: "y", d: ["old"], u: 1, ...gear },
    { k: "ms:147:1", n: 2, u: 2, ...ore },
    ...(ore2 ? [{ k: "ms:147:2", n: 2, u: 4, ...ore2 }] : []),
  ], equip: {} };
  return h;
}
const body = { u: 1, ores: [{ u: 2, n: 1 }] };
function snapshot(h) { return structuredClone(h); }
function rejectsUnchanged(change, overrides = {}) {
  const h = setup(overrides), before = snapshot(h);
  assert.throws(() => forge(h, change(body), catalog, () => 0.5), (e) => e.code === 400);
  assert.deepEqual(h, before);
}

// Boundary roll zero yields no socket: failed forge consumes gear, ore and fee.
{
  const h = setup();
  assert.equal(forge(h, body, catalog, () => 0).loKham, null);
  assert.equal(h.gold, 0);
  assert.equal(h.bag.some((it) => it.u === 1), false);
  assert.equal(h.bag.find((it) => it.u === 2).n, 1);
}
// Tier 2 ore gives one socket at roll 1; preserve gear fields except reset d and assign UID.
{
  const h = setup({ ore: { k: "ms:147:2" } });
  const result = forge(h, body, catalog, () => 1);
  assert.equal(result.loKham, 1);
  assert.equal(h.bag.find((it) => it.u === 1), undefined);
  assert.deepEqual(h.bag.find((it) => it.u === 3), { k: "armor:1", s: "s", m: "m", x: "x", y: "y", d: [], loKham: 1, u: 3 });
  assert.equal(h.bag.find((it) => it.u === 2).n, 1);
  assert.equal(h.gold, 0);
}
// Preview exposes exact odds and fee; must not mutate or consume RNG.
{
  const h = setup(), before = snapshot(h); let calls = 0;
  const result = forge(h, body, catalog, () => { calls++; return 0.5; }, true);
  assert.deepEqual(result, { odds: socketOdds(10000), fee: FEE });
  assert.deepEqual(h, before);
  assert.equal(calls, 0);
}
// New tier appends zero probability below 3,300,000; threshold guarantees six sockets.
{
  const below = socketOdds(3299999), at = socketOdds(3300000);
  assert.equal(below.length, 6);
  assert.deepEqual(below.slice(0, 5), socketOdds(3299999).slice(0, 5));
  assert.equal(below[5], 0);
  assert.deepEqual(socketOdds(1000000), [0, 0, 0, 0, 1, 0]);
  assert.deepEqual(at, [0, 0, 0, 0, 0, 1]);
  const h = setup({ ore: { k: "ms:147:5" }, ore2: { k: "ms:147:5" } });
  const sixSocketBody = { u: 1, ores: [{ u: 2, n: 1 }] };
  const quote = forge(h, sixSocketBody, catalog, () => 1, true);
  assert.equal(quote.odds.length, 6);
  assert.deepEqual(quote.odds, at);
  const result = forge(h, sixSocketBody, catalog, () => 1);
  assert.equal(result.loKham, 6);
  assert.equal(h.bag.find((it) => it.u === 3).loKham, 6);
}
// Every invalid request rejects with 400 and preserves full state.
rejectsUnchanged((b) => ({ ...b, ores: [{ u: 999, n: 1 }] }));
rejectsUnchanged((b) => ({ ...b, ores: [{ u: 2, n: 1 }, { u: 2, n: 1 }] }));
rejectsUnchanged((b) => b, { gear: { dt: true } });
rejectsUnchanged((b) => ({ ...b, ores: [{ u: 2, n: 0 }] }));
rejectsUnchanged((b) => b, { gold: FEE - 1 });
rejectsUnchanged((b) => ({ ...b, ores: [{ u: 2, n: 3 }] }));
{
  const h = setup(); h.equip.weapon = { u: 3 }; const before = snapshot(h);
  assert.throws(() => forge(h, body, catalog, () => 0.5), (e) => e.code === 400);
  assert.deepEqual(h, before);
}
// Replaying same request after successful mutation must reject without further changes.
{
  const h = setup({ ore: { k: "ms:147:2" } });
  forge(h, body, catalog, () => 1);
  const before = snapshot(h);
  assert.throws(() => forge(h, body, catalog, () => 1), (e) => e.code === 400);
  assert.deepEqual(h, before);
}
console.log("duc-do-tim regression: all checks passed");
