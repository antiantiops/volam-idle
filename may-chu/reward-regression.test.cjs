"use strict";
const assert = require("node:assert/strict");
const { after, test } = require("node:test");
const { mkdtempSync, rmSync } = require("node:fs");
const { tmpdir } = require("node:os");
const { join } = require("node:path");

const dir = mkdtempSync(join(tmpdir(), "volam-reward-test-"));
process.env.VL_DU_LIEU = dir;
after(() => rmSync(dir, { recursive: true, force: true }));
const D = require("./do.js");
const zone = 3, mob = 5, level = 25; // Kiếm Các Tây Bắc

function hero(mask) {
  const h = { name: "Test EXP", lvl: level, series: 0, exp: 0, gold: 0, uN: 77,
    equip: { Ring1: { ben: 10, d: [["lucky_v", 12]] } }, bag: [] };
  if (mask) {
    h.bag.push({ k: "noelMatNaOngGia", u: 77, n: 1, x: 0, y: 0, het: Date.now() + 60000 });
    D.lam(h, { act: "mac", u: 77 });
    assert.equal(h.equip.Mask.k, "noelMatNaOngGia");
    assert.equal(h.equip.Mask.d, undefined);
  }
  return h;
}

for (const chung of [false, true]) {
  test(`EXP giết quái ${chung ? "chung" : "riêng"} không đổi khi đeo mặt nạ`, () => {
    const rewards = [false, true].map((mask) => {
      const h = hero(mask);
      const r = D.gietQuai(h, [[zone, mob, level, 0, 0, 0, 0]], {
        ten: `qa_exp_${Number(chung)}_${Number(mask)}`, chung, khongRoi: true, khongChia: true,
      });
      assert.equal(r.n, 1);
      assert.ok(r.kn > 0);
      assert.equal(h.exp, r.kn);
      assert.equal(r.roi.length, 0);
      assert.equal(r.nhan.length, 0);
      return r.kn;
    });
    assert.equal(rewards[0], rewards[1]);
  });
}

test("Ủy thác phát EXP khi đeo mặt nạ", () => {
  const h = hero(true);
  h.bch = 200;
  h.uyThac = { bai: zone, on: 1, toc: 300, lan: Date.now() - 180000 };
  const r = D.uyThacVe(h);
  assert.ok(r?.quai > 0 && r.kn > 0);
  assert.equal(h.exp, r.kn);
  assert.ok(h.bch < 200);
});
