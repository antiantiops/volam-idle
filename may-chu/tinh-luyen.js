"use strict";

const { ORE_VALUES, sortedValueOdds } = require("./duc-do-tim");
const GEAR = [[/^ring:[1-9]\d*$/, 3], [/^amulet:[1-9]\d*$/, 4], [/^pendant:[1-9]\d*$/, 9]];
const VALUE = [50000, 100000, 120000, 150000, 180000, 240000, 500000];
const countMagic = (d) => (d || []).filter((line) => Array.isArray(line) && typeof line[0] === "string" && Number.isFinite(line[1])).length;

function act(h, { viec, uids }, NOI, rng = Math.random, preview = false) {
  const refine = viec === "luyenHuyenTinh", attribute = viec === "thangKhoangThuocTinh", fee = refine ? 1000 : 5000;
  const invalid = () => NOI.loi("Yêu cầu tinh luyện không hợp lệ");
  if ((!refine && viec !== "thangHuyenTinh" && !attribute) || !Array.isArray(uids) || uids.length !== 3 || !Number.isSafeInteger(h.uN) || h.uN < 0) invalid();
  const bag = new Map(h.bag.map((it) => [it.u, it]));
  const equipped = Object.values(h.equip || {}).filter(Boolean);
  if (bag.size !== h.bag.length) invalid();
  const selected = Array.from(uids, (u) => {
    const it = bag.get(u);
    if (!Number.isSafeInteger(u) || u <= 0 || !it || equipped.some((eq) => eq.u === u) ||
        it.het || it.kbhHet || it.tk || (it.kbh && it.kbh !== 2)) invalid();
    return it;
  });
  const need = new Map();
  for (const { u } of selected) need.set(u, (need.get(u) || 0) + 1);
  const kbh = selected.some((it) => it.kbh === 2) ? 2 : 0;
  let odds, attributeMagic;
  if (refine) {
    let sum = 0;
    for (const [i, it] of selected.entries()) {
      const def = NOI.BY.get(it.k), [key, type] = GEAR[i];
      if (!key.test(it.k) || def?.t !== type || def.gr !== "xanh" || it.loKham != null ||
          (it.n ?? 1) !== 1 || (it.d != null && !Array.isArray(it.d))) invalid();
      const v = VALUE[countMagic(it.d)];
      if (v == null) invalid();
      sum += v;
    }
    odds = sortedValueOdds(sum, ORE_VALUES);
  } else {
    const k = selected[0].k, m = (attribute ? /^ms:200:(115|136|137):([1-9])$/ : /^ms:147:([1-9])$/).exec(k), def = NOI.BY.get(k);
    const cap = attribute ? +m?.[2] : +m?.[1];
    if (!m || def?.ktc !== 1 || def.cap !== cap || selected.some((it) => it.k !== k)) invalid();
    for (const [u, n] of need) if (!Number.isSafeInteger(bag.get(u).n) || bag.get(u).n < n) invalid();
    const v = ORE_VALUES[def.cap - 1], next = ORE_VALUES[def.cap];
    if (attribute && (def.ptc !== 200 || def.magic !== +m[1] || def.cap > 9 || !next)) invalid();
    if (attribute) attributeMagic = +m[1];
    odds = Array(10).fill(0);
    odds[def.cap] = v / (next - 2 * v);
  }
  if (!Number.isSafeInteger(h.gold) || h.gold < fee) NOI.loi("Không đủ tiền tinh luyện");
  const staged = (consume) => h.bag.flatMap((it) => {
    const n = consume.get(it.u);
    if (!n) return [{ ...it }];
    return it.n > n ? [{ ...it, n: it.n - n }] : [];
  });
  const caps = odds.flatMap((p, i) => p > 0 ? [i + 1] : []);
  const output = (cap) => {
    const k = attribute ? `ms:200:${attributeMagic}:${cap}` : `ms:147:${cap}`;
    const def = NOI.BY.get(k);
    if (!def || def.cap !== cap || def.ktc !== 1 || (attribute && (def.ptc !== 200 || def.magic !== attributeMagic))) invalid();
    const draft = { bag: staged(need), uN: h.uN };
    NOI.themChong(draft, def, 1, kbh);
    if (draft.uN !== h.uN && (draft.uN > 2147483647 || bag.has(draft.uN) || equipped.some((eq) => eq.u === draft.uN))) invalid();
    return draft;
  };
  if (preview) {
    for (const cap of caps) output(cap);
    return { fee, odds, success: caps };
  }
  // Preflight even on a losing roll: confirmation must not charge if success cannot fit.
  const drafts = caps.map(output), roll = rng();
  if (!Number.isFinite(roll) || roll < 0 || roll > 1) invalid();
  let index = -1, accumulated = 0;
  if (refine) {
    index = caps.findIndex((cap) => roll <= (accumulated += odds[cap - 1]));
    if (index < 0) index = caps.length - 1;
  } else if (roll < odds[caps[0] - 1]) index = 0;
  const cap = caps[index] ?? null, draft = drafts[index];
  h.bag = draft ? draft.bag : staged(new Map([[uids[0], 1]]));
  if (draft) h.uN = draft.uN;
  h.gold -= fee;
  return { ok: cap ? 1 : 0, cap, msg: cap ? `Nhận ${attribute ? NOI.BY.get(`ms:200:${attributeMagic}:${cap}`).n : `Huyền Tinh Khoáng Thạch cấp ${cap}`}` : "Thăng cấp thất bại — mất 1 viên ở ô đầu và 5.000 lượng" };
}

module.exports = { act };
