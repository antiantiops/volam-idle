"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const mod = require("./lien-dau-tran-bot.js");
const taoTranBot = mod.taoTranBot || mod;

function makeRig() {
  const calls = { castAt: [], clickGround: [], clickMob: [] };
  let worldRef = null;
  let botRef = null;

  class FakeWorld {
    constructor() {
      this.player = { hp: 100, hpMax: 100, path: [[10, 20]], goal: { x: 10, y: 20 } };
      this.mobs = [];
      worldRef = this;
    }
    refreshStats() {}
    tkTaoBot(_arr, _mapData, x, y) {
      botRef = { id: 1, x, y, alive: true, hp: 100, B: { binh: 1, binhNl: 1, hoanT: 1 } };
      return botRef;
    }
    tkTocBot() {
      return { toc: "default" };
    }
    skLv(id) {
      return id === 101 ? 1 : 0;
    }
    castAt(id, target, x, y) {
      calls.castAt.push({ id, target, x, y });
      return true;
    }
    clickGround(x, y) {
      calls.clickGround.push({ x, y });
    }
    clickMob(m) {
      calls.clickMob.push(m);
    }
    update() {}
  }

  const map = { walkable: (x, y) => Number.isFinite(x) && Number.isFinite(y) };
  const tran = taoTranBot(
    { World: FakeWorld, map, zone: {}, P: {} },
    { facKey: "thieu-lam", sex: 1, lvl: 60 }
  );
  return { tran, calls, world: worldRef, bot: botRef };
}

test("learned skill dispatch uses null+ground coords vs authoritative bot target", () => {
  const { tran, calls, bot } = makeRig();

  assert.equal(tran.lenh({ viec: "chieu", id: 101, x: 300, y: 400 }), true);
  assert.equal(tran.lenh({ viec: "chieu", id: 101, dich: false, x: 320, y: 420 }), true);
  assert.equal(tran.lenh({ viec: "chieu", id: 101, dich: true }), true);
  assert.equal(tran.lenh({ viec: "chieu", id: 101, dich: true, x: 10, y: 20 }), true);
  assert.equal(tran.lenh({ viec: "chieu", id: 101 }), true);

  assert.deepEqual(calls.castAt, [
    { id: 101, target: null, x: 300, y: 400 },
    { id: 101, target: null, x: 320, y: 420 },
    { id: 101, target: bot, x: 1512, y: 1344 },
    { id: 101, target: bot, x: 1512, y: 1344 },
    { id: 101, target: bot, x: 1512, y: 1344 }
  ]);
});

test("invalid, nonfinite, partial, or unlearned skill commands are rejected", () => {
  const { tran, calls } = makeRig();

  const invalid = [
    { viec: "chieu", id: 101, x: 300 },
    { viec: "chieu", id: 101, y: 400 },
    { viec: "chieu", id: 101, x: Number.NaN, y: 400 },
    { viec: "chieu", id: 101, x: 300, y: Number.POSITIVE_INFINITY },
    { viec: "chieu", id: 101, x: 1e6 + 1, y: 400 },
    { viec: "chieu", id: 101, dich: false },
    { viec: "chieu", id: 101, dich: "true" },
    { viec: "chieu", id: 999, x: 300, y: 400 }
  ];

  for (const cmd of invalid) {
    assert.equal(tran.lenh(cmd), false);
  }
  assert.equal(calls.castAt.length, 0);
});

test("stop clears player movement when alive and rejects when dead", () => {
  const { tran, world } = makeRig();

  assert.equal(tran.lenh({ viec: "dung" }), true);
  assert.deepEqual(world.player.path, []);
  assert.equal(world.player.goal, null);

  world.player.hp = 0;
  world.player.path = [[5, 6]];
  world.player.goal = { x: 5, y: 6 };
  assert.equal(tran.lenh({ viec: "dung" }), false);
  assert.deepEqual(world.player.path, [[5, 6]]);
});
