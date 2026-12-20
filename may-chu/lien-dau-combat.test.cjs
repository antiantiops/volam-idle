"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { napDuLieu } = require("./lien-dau-du-lieu.js");
const { taoTranBot } = require("./lien-dau-tran-bot.js");
const { taoTranNguoi } = require("./lien-dau-tran-nguoi.js");

const root = process.env.VL_LD_TEST_ROOT || path.resolve(__dirname, "..");
function taoBuild(P, name) {
  const st = (P.chr?.start || []).find((s) => s && s.series === 3 && s.sex === 0) || P.chr?.start?.[0] || {};
  return { start: st, name, facKey: "kunlun", series: 3, sex: 0, lvl: 121, rideOff: true, skills: { 372: 20, 171: 20, 178: 20 }, equip: { Weapon: { k: "meleeweapon:11" } }, attr: st.attr || { str: 200, dex: 200, vit: 200, eng: 200 } };
}
function timBinh(ItemDB, key) {
  for (const x of ItemDB.by.values()) {
    if (x && x.thuoc && Array.isArray(x[key]) && x[key][0] > 0) return x;
  }
  throw new Error("Missing potion " + key);
}

test("lien dau bot spell + potion and PvP potion flow", async () => {
  const ctx = await napDuLieu(root);
  const { ItemDB } = await import(pathToFileURL(path.resolve(root, "src/game/itemdb.js")).href);
  const pot = timBinh(ItemDB, "hp");
  const mpPot = timBinh(ItemDB, "mp");
  const tran = taoTranBot(ctx, taoBuild(ctx.P, "TestA"), 42);
  let s = tran.xem();
  for (let i = 0; i < 1000 && !s.xong && s.doi[1].spell?.id !== 372; i++) { tran.buoc(); s = tran.xem(); }
  assert.equal(s.doi[1].spell?.id, 372);
  assert.equal(s.doi[0].spell, null);
  for (let i = 0; i < 500 && !s.xong && s.doi[0].hp >= s.doi[0].hpMax; i++) { tran.buoc(); s = tran.xem(); }
  assert.ok(s.doi[0].hp < s.doi[0].hpMax, "player should observe damage");
  assert.equal(tran.lenh({ viec: "uong", u: 0 }), false);
  assert.equal(tran.lenh({ viec: "uong", u: 0 }, () => null), false);
  let calls = 0;
  const hpBefore = s.doi[0].hp;
  assert.equal(tran.lenh({ viec: "uong", u: 0 }, () => (++calls, pot)), true);
  assert.equal(calls, 1);
  let healed = false;
  for (let i = 0; i < 20 && !tran.xem().xong; i++) {
    tran.buoc();
    if (tran.xem().doi[0].hp > hpBefore) healed = true;
  }
  assert.ok(healed, "potion should heal player");
  for (let i = 0; i < 1500 && !tran.xem().xong; i++) tran.buoc();
  if (tran.xem().xong) {
    let postCalls = 0;
    assert.equal(tran.lenh({ viec: "uong", u: 0 }, () => (++postCalls, pot)), false);
    assert.equal(postCalls, 0);
  }
  const worlds = [];
  class CapWorld extends ctx.World { constructor(...a) { super(...a); worlds.push(this); } }
  const pvp = taoTranNguoi({ ...ctx, World: CapWorld }, [taoBuild(ctx.P, "P1"), taoBuild(ctx.P, "P2")]);
  assert.equal(worlds.length, 2);
  const p0 = worlds[0].player, p1 = worlds[1].player;
  p0.hp = Math.max(1, p0.hpMax - 100); p0.mp = Math.max(1, p0.mpMax - 100);
  const hp0 = p0.hp, mp0 = p0.mp, oppHp = p1.hp, oppMp = p1.mp;
  assert.equal(pvp.lenh(0, { viec: "uong", u: 0 }, () => null), false);
  let pvpCalls = 0;
  assert.equal(pvp.lenh(0, { viec: "uong", u: 0 }, () => (++pvpCalls, pot)), true);
  assert.equal(pvpCalls, 1);
  assert.equal(pvp.lenh(0, { viec: "uong", u: 1 }, () => mpPot), true);
  for (let i = 0; i < 20; i++) pvp.buoc();
  assert.ok(p0.hp > hp0 && p0.mp > mp0);
  assert.equal(p1.hp, oppHp);
  assert.equal(p1.mp, oppMp);
});
