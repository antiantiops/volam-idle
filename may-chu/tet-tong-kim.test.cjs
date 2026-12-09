"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { runInNewContext } = require("node:vm");
const SK = require("./thang-su-kien");
const VN = 7 * 3600000;
const open = Date.UTC(2027, 0, 1) - VN;
const close = Date.UTC(2027, 1, 1) - VN;

// ponytail: run actual functions with local stubs until the checkout includes runtime assets.
function fromFile(file, name, next, deps) {
  const source = readFileSync(`${__dirname}/${file}`, "utf8");
  const start = source.indexOf(`function ${name}(`);
  const end = source.indexOf(next, start);
  assert.ok(start >= 0 && end > start);
  return runInNewContext(`(${source.slice(start, end).trim()})`, deps);
}

const item = { ...require("../src/game/thang-su-kien.json").tetHop, k: "tetHop" };
const BY = new Map([[item.k, item]]);
const noop = () => {};
function pay({ t = open, lvl = 50, diem = 1000, bat = true, phe = 0, full = false } = {}) {
  SK.cf({ bat, thang: 7, drop: { bat: false }, noelVer5: { bat: false } });
  const h = { name: "Test", lvl }, awards = [];
  const fn = fromFile("tong-kim.js", "traoThuong", "\n// anh 18/11 — nguồn sự kiện cho người không", {
    CF: { thuong: { ht: [0, 0] } }, D2: { docTk: () => ({ nv: [h] }), ghiTk: noop },
    GV: { VN, vn: () => ({ ngay: "test" }) }, N: { BY, lenCap: (hero) => { hero.lvl++; return 1; } },
    bdMon: () => [], DO: { tenMon: () => "", taoQua: (_, q) => { if (full) throw Error("full"); awards.push(q.mon[0]); } },
    require: () => SK, D: {}, TEN_PHE: ["a", "b"], vn: String, NK: () => ({ ghi: noop }),
  });
  fn({ tk: "x", o: 0, ten: h.name, diem, phe }, 0, [], 2, 1, t);
  return { h, awards };
}

test("Tống Kim Tết: điểm trận, cấp trước lên cấp, toggle và biên tháng VN", () => {
  for (const opts of [{ diem: 999 }, { lvl: 49 }, { t: open - 1 }, { t: close }, { bat: false }]) {
    assert.equal(pay(opts).awards.length, 0);
  }
  for (const [diem, n] of [[1000, 10], [2999, 10], [3000, 20]]) {
    for (const phe of [0, 1]) {
      const { awards } = pay({ diem, phe, t: diem === 3000 ? close - 1 : open });
      assert.deepEqual(JSON.parse(JSON.stringify(awards)), [{ k: "tetHop", n, het: close }]);
    }
  }
});

test("Túi đầy: giữ quà chờ, chỉ cấp trước hạn", () => {
  const { h, awards } = pay({ full: true, diem: 3000 });
  assert.equal(awards.length, 0);
  assert.equal(h.quaCho.length, 1);
  assert.match(h.tkTin.at(-1), /20 Túi Mừng Xuân đang chờ/);
  const q = h.quaCho[0];
  assert.equal(q.tk, 1);
  assert.equal(q.mon[0].het, close);
  for (const t of [close - 1, close]) {
    const target = {};
    const grant = fromFile("do.js", "taoQua", "\n// NOI:", {
      BY, loaiQua: () => "chong", KHONG_KHOA: new Set(), khoaCua: () => ({}),
      clamp: (x, min, max) => Math.min(max, Math.max(min, x)), donChong: noop,
      themChong: (hero, x, n, kbh, tk, kbhHet, het) => hero.bag.push({ k: x.k, n, het }),
      NKD: () => ({ hdNv: noop }), Date: { now: () => t },
    });
    const ds = grant(target, q);
    if (t < close) assert.deepEqual(JSON.parse(JSON.stringify(target.bag)), [{ k: "tetHop", n: 20, het: close }]);
    else { assert.equal(target.bag.length, 0); assert.match(ds[0], /đã hết hạn/); }
  }
});
