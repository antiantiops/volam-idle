"use strict";

const FEE = 10000;
const ORE_VALUES = Object.freeze([10000, 50000, 225000, 900000, 3300000, 11314000, 36770000, 126070000, 462250000, 1849000000]);
const VALUES = [50000, 200000, 300000, 500000, 1000000];
const NEAR = 0.95, FAR = 1 - NEAR;

// JX1 Ver5 itemvalue_header.lua:182–246; unfilled sockets have no magic value.
function sortedValueOdds(value, values) {
  const odds = values.map(() => 0);
  const hi = values.findIndex((v) => v > value), lo = hi - 1, last = values.length - 1;
  if (hi === 0) return odds;
  if (hi < 0) { odds[last] = 1; return odds; }
  const low = lo ? values[lo] * NEAR + values[lo - 1] * FAR : values[lo];
  const high = hi < last ? values[hi] * NEAR + values[hi + 1] * FAR : values[hi];
  const p = (high - value) / (high - low), q = 1 - p;
  odds[lo] = lo ? p * NEAR : p;
  if (lo) odds[lo - 1] = p * FAR;
  odds[hi] = hi < last ? q * NEAR : q;
  if (hi < last) odds[hi + 1] = q * FAR;
  return odds;
}

function socketOdds(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new RangeError("Invalid ore value");
  if (value >= ORE_VALUES[4]) return [0, 0, 0, 0, 0, 1];
  return [...sortedValueOdds(value, VALUES), 0];
}

function rollSockets(value, roll) {
  if (!Number.isFinite(roll) || roll < 0 || roll > 1) throw new RangeError("Invalid forge roll");
  let cumulative = 0;
  const index = socketOdds(value).findIndex((p) => {
    cumulative += p;
    return cumulative > 0 && roll <= cumulative;
  });
  return index < 0 ? null : index + 1;
}

function forge(h, body, catalog, rng = Math.random, preview = false) {
  const invalid = () => { const e = new Error("Yêu cầu đúc không hợp lệ"); e.code = 400; throw e; };
  if (!h || !Array.isArray(h.bag) || !Number.isSafeInteger(h.gold) || h.gold < 0 || !Number.isSafeInteger(h.uN) || h.uN < 0 || !body || typeof body !== "object" || Array.isArray(body) || !(catalog instanceof Map) || typeof rng !== "function") invalid();
  if (!Number.isSafeInteger(body.u) || body.u <= 0 || !Array.isArray(body.ores) || body.ores.length < 1 || body.ores.length > 8) invalid();
  const bag = h.bag, gear = bag.find((it) => it && it.u === body.u), allowed = /^(meleeweapon|rangeweapon|armor|helm|belt|boot|cuff):[1-9]\d*$/;
  if (!gear || typeof gear.k !== "string" || !allowed.test(gear.k) || gear.loKham != null || gear.dt || gear.het || gear.kbh || gear.tk || gear.pp || gear.vv) invalid();
  const def = catalog.get(gear.k);
  if (!def || def.gr !== "xanh") invalid();
  if (Object.values(h.equip || {}).some((it) => it && it.u === gear.u)) invalid();
  const chosen = new Map();
  let preserveLock = false;
  for (const sel of body.ores) {
    if (!sel || typeof sel !== "object" || Array.isArray(sel) || !Number.isSafeInteger(sel.u) || sel.u <= 0 || !Number.isSafeInteger(sel.n) || sel.n <= 0 || chosen.has(sel.u)) invalid();
    const ore = bag.find((it) => it && it.u === sel.u);
    if (!ore || !Number.isSafeInteger(ore.n) || sel.n > ore.n || ore.het || (ore.kbh && !(/^ms:147:[456]$/.test(ore.k) && ore.kbh === 2)) || ore.tk || ore.dt || ore.pp || ore.vv) invalid();
    const match = typeof ore.k === "string" && /^ms:147:(10|[1-9])$/.exec(ore.k);
    if (!match) invalid();
    const od = catalog.get(ore.k);
    const level = Number(match[1]);
    if (!od || od.ktc !== 1 || od.cap !== level) invalid();
    if (ore.kbh === 2) preserveLock = true;
    chosen.set(sel.u, { ore, n: sel.n, value: ORE_VALUES[Number(match[1]) - 1] });
  }
  let value = 0;
  for (const { n, value: v } of chosen.values()) { const add = n * v; if (!Number.isSafeInteger(add) || !Number.isSafeInteger(value + add)) invalid(); value += add; }
  if (value <= 0 || h.gold < FEE) invalid();
  if (h.uN >= Number.MAX_SAFE_INTEGER || bag.some((it) => it && it.u === h.uN + 1) || Object.values(h.equip || {}).some((it) => it && it.u === h.uN + 1)) invalid();
  if (preview === true) return { odds: socketOdds(value), fee: FEE };
  const sockets = rollSockets(value, rng());
  const nextBag = bag.map((it) => ({ ...it }));
  const nextGear = nextBag.find((it) => it.u === body.u);
  for (const [u, { n }] of chosen) {
    const ore = nextBag.find((it) => it.u === u);
    ore.n -= n;
  }
  const updated = nextBag.filter((it) => !chosen.has(it.u) || it.n > 0);
  if (sockets != null) {
    const i = updated.findIndex((it) => it.u === body.u);
    updated[i] = { k: nextGear.k, s: nextGear.s, m: nextGear.m, x: nextGear.x, y: nextGear.y, d: [], loKham: sockets, ...(preserveLock ? { kbh: 2 } : {}), u: h.uN + 1 };
  } else {
    const i = updated.findIndex((it) => it.u === body.u);
    if (i >= 0) updated.splice(i, 1);
  }
  h.gold -= FEE;
  h.bag = updated;
  if (sockets != null) h.uN += 1;
  return { ok: sockets == null ? 0 : 1, loKham: sockets, msg: sockets == null ? "Đúc thất bại — mất trang bị, khoáng và phí" : `Đúc thành công — ${sockets} lỗ khảm` };
}

module.exports = { FEE, ORE_VALUES, sortedValueOdds, socketOdds, rollSockets, forge };
