import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ItemDB } from "../src/game/itemdb.js";
import { itemTipHtml } from "../src/game/itemtip.js";
import { GameWindows } from "../src/game/windows.js";

const colors = Object.fromEntries(["White", "Green", "Gold", "Orange", "Red", "Metal", "Wood", "Water", "Fire", "Earth"].map((c) => [c, [255, 255, 255]]));
const T = { colors, magic: { bcold: "Sinh lực: #d1+" } };
const catalog = new Map();
const add = (k, x) => catalog.set(k, { n: k, ktc: 1, dung: null, ...x });
for (const slot of [1, 3, 5]) add(`raw:${slot}`, { htRaw: slot, htSeries: null, intro: "generic" });
add("ms:149", { htSeries: null, intro: "generic" });
for (const [slot, series] of [[2, 0], [4, 2], [6, 4]]) add(`raw:${slot}`, { htRaw: slot, htSeries: series, intro: "generic" });
const legacy = JSON.parse(readFileSync(new URL("../src/game/kham-tim-items.json", import.meta.url), "utf8"));
for (const [k, x] of Object.entries(legacy)) if (x.ptc === 200 && x.kc === 1) add(k, x);
add("stone", { htSlot: 4, htSeries: null, htStat: "bcold", intro: "stone intro" });
add("bound-stone", { htSlot: 2, htSeries: 3, htStat: "bcold", intro: "stone intro" });
add("other", { intro: "unrelated intro" });
ItemDB.by = catalog;
const tip = (k) => itemTipHtml(T, { k }, null);

it("describes each raw by actual slot and parity", () => {
  for (const slot of [1, 3, 5]) {
    assert.match(tip(`raw:${slot}`), new RegExp(`Lấy dòng ${slot} \\(hiện ${Math.ceil(slot / 2)}\\)`));
    assert.match(tip(`raw:${slot}`), /Nguyên liệu dùng cho mọi hệ\./);
  }
  for (const [slot, series] of [[2, "Kim"], [4, "Thủy"], [6, "Thổ"]]) {
    assert.match(tip(`raw:${slot}`), new RegExp(`Lấy dòng ${slot} \\(ẩn ${slot / 2}\\)`));
    assert.match(tip(`raw:${slot}`), new RegExp(`Trang bị phải cùng hệ ${series}\\.`));
  }
});

it("shows stone placement without broadening series limits", () => {
  const html = tip("stone");
  assert.match(html, /Khảm vào lỗ 4\./);
  assert.match(html, /Sinh lực:/);
  assert.match(html, /Đá cũ không có hệ; không dùng cho Khảm nạm\./);
  assert.doesNotMatch(html, /stone intro/);
  assert.doesNotMatch(html, /mọi hệ/);
  const bound = tip("bound-stone");
  assert.match(bound, /Khảm vào lỗ 2\./);
  assert.match(bound, /Trang bị phải cùng hệ Hỏa\./);
});

it("recognizes all legacy Huyền Thiết Khoáng definitions and uses khảm lỗ đầu guidance", () => {
  const entries = Object.entries(legacy).filter(([, x]) => x.ptc === 200 && x.kc === 1);
  assert.equal(entries.length, 30);
  for (const [k] of entries) {
    const rendered = tip(k);
    assert.match(rendered, /Dùng để khảm lỗ đầu vũ khí xanh đã đúc\./);
    assert.doesNotMatch(rendered, /Khảm lỗ/);
    const hint = GameWindows.prototype._ktcHint.call({ api: { hero: () => ({}) } }, { k, n: 1 }, ItemDB.item(k));
    assert.doesNotMatch(hint.join(" "), /Chưa dùng được/);
  }
  assert.match(tip("ms:200:115:5"), /Dùng để khảm lỗ đầu vũ khí xanh đã đúc\./);
});

it("does not dereference missing dung for raw and stone hints", () => {
  const hint = (k) => GameWindows.prototype._ktcHint.call({ api: { hero: () => ({}) } }, { k, n: 2 }, ItemDB.item(k));
  assert.match(tip("ms:149"), /Lấy dòng 1 \(hiện 1\)/);
  for (const k of ["ms:149", "raw:3", "stone"]) assert.deepEqual(hint(k), ["Có 2 món", "Bấm: cầm lên"]);
  assert.deepEqual(hint("other"), ["Có 2 món", "Chưa dùng được (game chưa có chức năng này)", "Bấm: cầm lên"]);
});

it("keeps normal KTC intro for unrelated item", () => {
  assert.match(tip("other"), /unrelated intro/);
});
