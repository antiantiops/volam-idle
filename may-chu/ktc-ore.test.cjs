"use strict";

const assert = require("node:assert/strict");
const { FEE, forge } = require("./duc-do-tim.js");

for (const level of [5, 6]) {
  const catalog = new Map([
    ["armor:1", { gr: "xanh" }],
    [`ms:147:${level}`, { ktc: 1, cap: level }],
  ]);
  const seed = (lock = 2, oreLevel = level) => ({
    gold: FEE, uN: 2, equip: {},
    bag: [
      { k: "armor:1", u: 1 },
      { k: `ms:147:${oreLevel}`, n: 1, u: 2, ...(lock == null ? {} : { kbh: lock }) },
    ],
  });
  const h = seed();
  assert.equal(forge(h, { u: 1, ores: [{ u: 2, n: 1 }] }, catalog, () => 1).loKham, 6);
  assert.equal(h.bag.find((it) => it.u === 3).kbh, 2);
  for (const [lock, oreLevel] of [[1, level], [2, 7]]) {
    const invalid = seed(lock, oreLevel), before = structuredClone(invalid);
    assert.throws(() => forge(invalid, { u: 1, ores: [{ u: 2, n: 1 }] }, catalog, () => 1), { code: 400 });
    assert.deepEqual(invalid, before);
  }
}
console.log("ktc-ore: all checks passed");
