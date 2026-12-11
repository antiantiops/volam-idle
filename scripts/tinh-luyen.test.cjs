"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const { act } = require("../may-chu/tinh-luyen"), { NOI } = require("../may-chu/do");
const { ORE_VALUES, sortedValueOdds } = require("../may-chu/duc-do-tim");
const refine = { viec: "luyenHuyenTinh", uids: [1, 2, 3] };
const upgrade = { viec: "thangHuyenTinh", uids: [1, 1, 1] };
const hero = (bag) => ({ gold: 10000, bag, equip: {}, uN: 100 });
const gear = () => hero(["ring:1", "amulet:1", "pendant:1"].map((k, i) => ({ k, u: i + 1, x: i * 2, y: 0, d: [] })));
const ore = (n, cap = 1, u = 1, x = 0) => ({ k: `ms:147:${cap}`, n, u, x, y: 0 });
const attributeOre = (n, magic = 115, level = 1, u = 1, x = 0) => ({ k: `ms:200:${magic}:${level}`, n, u, x, y: 0 });
const noRoll = () => { throw new Error("Unexpected RNG"); };
const reject = (h, body, rx = /không hợp lệ/i, preview = false) => {
  const before = structuredClone(h);
  assert.throws(() => act(h, body, NOI, noRoll, preview), rx);
  assert.deepEqual(h, before);
};
test("Luyện chỉ đếm dòng thực; preview thuần; roll tại mốc cộng dồn vẫn trúng cấp thấp", () => {
  const h = gear();
  h.bag[0].d = [null, ["a", 999], , ["b", 30], ["c", null]];
  h.bag[1].d = [["d", 1]]; h.bag[2].kbh = 2;
  const before = structuredClone(h), q = act(h, refine, NOI, noRoll, true);
  assert.equal(q.fee, 1000);
  assert.deepEqual(q.odds, sortedValueOdds(120000 + 100000 + 50000, ORE_VALUES));
  assert.deepEqual(h, before);
  const first = q.success[0], r = act(h, refine, NOI, () => q.odds[first - 1]);
  assert.equal(r.cap, first); assert.equal(h.gold, 9000);
  assert.deepEqual(h.bag, [{ ...ore(1, first, 101), kbh: 2 }]);
  const white = gear(); assert.equal(act(white, refine, NOI, () => 0).cap, 1);
});
test("Luyện từ chối sai loại, sai ô, trùng UID, đồ có lỗ và thiếu tiền", () => {
  const h = gear(); reject(h, { ...refine, uids: [2, 1, 3] });
  reject(h, { ...refine, uids: [1, 1, 3] });
  h.bag[2].k = "ring:2"; reject(h, refine);
  h.bag[2].k = "pendant:1"; h.bag[2].loKham = 1; reject(h, refine);
  delete h.bag[2].loKham; h.gold = 999; reject(h, refine, /Không đủ tiền/);
});
test("Thăng tới cấp 10, dùng hai chồng và dồn kết quả khóa không đổi tọa độ", () => {
  const h = hero([ore(2, 9), { ...ore(4, 9, 2, 1), kbh: 2 }, { ...ore(2, 10, 3, 2), kbh: 2 }]);
  const body = { ...upgrade, uids: [1, 2, 1] }, before = structuredClone(h);
  const q = act(h, body, NOI, noRoll, true);
  assert.deepEqual(q.success, [10]); assert.equal(q.fee, 5000); assert.deepEqual(h, before);
  assert.equal(act(h, body, NOI, () => 0).cap, 10);
  assert.deepEqual(h.bag, [{ ...before.bag[1], n: 3 }, { ...before.bag[2], n: 3 }]);
  assert.equal(h.gold, 5000); assert.equal(h.uN, before.uN);
});
test("Thăng đúng mốc thì trượt, mất viên ô đầu; cùng UID dùng đủ 3 viên", () => {
  const h = hero([ore(3), ore(2, 1, 2, 1)]), body = { ...upgrade, uids: [2, 1, 1] };
  const q = act(h, body, NOI, noRoll, true);
  assert.equal(q.odds[1], 1 / 3);
  assert.equal(act(h, body, NOI, () => 1 / 3).cap, null);
  assert.deepEqual(h.bag, [ore(3), ore(1, 1, 2, 1)]); assert.equal(h.gold, 5000);
  assert.equal(act(h, upgrade, NOI, () => 0).cap, 2);
  assert.deepEqual(h.bag, [ore(1, 1, 2, 1), ore(1, 2, 101)]);
});
test("Thăng khoáng thuộc tính dùng đúng tỷ lệ, phí, nguyên liệu và tên", () => {
  const percentages = [33.33, 40, 50, 60, 70, 80, 70, 60, 50];
  for (let level = 1; level <= 9; level++) {
    const h = hero([attributeOre(3, 115, level)]), body = { viec: "thangKhoangThuocTinh", uids: [1, 1, 1] };
    const q = act(h, body, NOI, noRoll, true);
    assert.equal(Math.round(q.odds[level] * 10000) / 100, percentages[level - 1]);
    assert.equal(q.fee, 5000);
    assert.deepEqual(q.success, [level + 1]);
    assert.deepEqual(h.bag, [attributeOre(3, 115, level)]);
    const failed = hero([attributeOre(3, 115, level)]), before = structuredClone(failed);
    assert.equal(act(failed, body, NOI, () => q.odds[level]).cap, null);
    assert.deepEqual(failed.bag, [attributeOre(2, 115, level)]);
    assert.equal(failed.gold, 5000);
    assert.equal(failed.uN, before.uN);
    const succeeded = hero([attributeOre(3, 115, level)]);
    const result = act(succeeded, body, NOI, () => 0);
    assert.equal(result.cap, level + 1);
    assert.match(result.msg, new RegExp(NOI.BY.get(`ms:200:115:${level + 1}`).n));
    assert.deepEqual(succeeded.bag, [attributeOre(1, 115, level + 1, 101)]);
    assert.equal(succeeded.gold, 5000);
    assert.equal(succeeded.uN, 101);
  }
  reject(hero([attributeOre(3, 115), attributeOre(1, 136, 1, 2)]), { viec: "thangKhoangThuocTinh", uids: [1, 1, 2] });
  reject(hero([attributeOre(3, 115), attributeOre(1, 115, 2, 2)]), { viec: "thangKhoangThuocTinh", uids: [1, 1, 2] });
  reject(hero([attributeOre(2)]), { viec: "thangKhoangThuocTinh", uids: [1, 1, 1] });
  reject(hero([attributeOre(3, 115, 10)]), { viec: "thangKhoangThuocTinh", uids: [1, 1, 1] });
});
test("Không đổi túi, tiền hay UID khi cấp tối đa, khác cấp, thiếu đá, trùng UID hoặc đầy túi", () => {
  reject(hero([ore(3, 10)]), upgrade);
  reject(hero([ore(3), ore(1, 2, 2)]), { ...upgrade, uids: [1, 1, 2] });
  reject(hero([ore(2)]), upgrade); reject(hero([ore(3), ore(1)]), upgrade);
  const collision = hero([ore(3)]); collision.equip.ring = { u: 101 }; reject(collision, upgrade);
  const full = hero([ore(4), ...Array.from({ length: 59 }, (_, i) => ({ ...ore(1, 3, i + 2, (i + 1) % 6), y: Math.floor((i + 1) / 6) }))]);
  reject(full, upgrade, /không đủ chỗ/i, true); reject(full, upgrade, /không đủ chỗ/i);
});
