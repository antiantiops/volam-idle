"use strict";

const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const THE_GIOI_PATH = path.resolve(__dirname, "../may-chu/the-gioi.js");
const THE_GIOI_SRC = fs.readFileSync(THE_GIOI_PATH, "utf8");

function loadTheGioi(initialRanking = []) {
  let ranking = initialRanking;
  let rankingErr = null;
  const stubs = {
    "./to-doi": { coMo: () => false, idCua: () => null, thanhVien: () => null },
    "./bang-hoi": { nhan: () => null, idCua: () => null },
    "./do": { NOI: { ZONES: new Map(), campPhai: () => 0 } },
    "./do.js": { NOI: { ZONES: new Map(), campPhai: () => 0 } },
    "./giao-dich": { co: () => 0 },
    "./vuot-ai": { cungCho: () => true },
    "./phi-phong-top": { ky: () => ({ id: "fixture-week" }) },
    "./xep-hang": {
      dsKhoa: () => {
        if (rankingErr) throw rankingErr;
        return ranking;
      },
    },
    "./tong-kim": { pheCua: () => null },
    "./loi-dai.js": { laSan: () => false, cpCua: () => null },
    "./ws": { nhan() {}, gomVt() {}, guiBai() {} },
  };
  const mod = { exports: {} };
  const ctx = {
    module: mod,
    exports: mod.exports,
    require(id) {
      if (Object.prototype.hasOwnProperty.call(stubs, id)) return stubs[id];
      throw new Error(`Unexpected require in test: ${id}`);
    },
    console: { ...console, error() {} },
    Date,
    Map,
    Set,
    Array,
    Object,
    Number,
    Math,
    setInterval: () => ({ unref() {} }),
  };
  vm.runInNewContext(THE_GIOI_SRC, ctx, { filename: THE_GIOI_PATH });
  return {
    nhip: mod.exports.nhip,
    setRanking(next) {
      rankingErr = null;
      ranking = next;
    },
    setRankingError(err) {
      rankingErr = err;
    },
  };
}

const mkTk = (ten, nv) => ({ ten, nv });
const mkNv = (name, lvl = 80) => ({ name, sex: "m", series: 0, fac: null, lvl });
const mkBody = (o, ts, extra = {}) => ({
  o,
  s: {
    zone: 53,
    lvl: 80,
    look: {},
    tr: [[ts, 100, 200, 0, "stand", 0, 1, 0]],
    hp: 100,
    mp: 100,
    ...extra,
  },
  tin: null,
});
const byName = (res) => new Map(res.ai.map((p) => [p.name, p]));

describe("may-chu/the-gioi.nhip hangCap (top 1/2/3)", () => {
  it("derives hangCap 1/2/3 from xep-hang.dsKhoa and omits rank 4+", () => {
    const { nhip } = loadTheGioi([
      { key: "acc1|0" },
      { key: "acc2|1" },
      { key: "acc3|0" },
      { key: "acc4|0" },
    ]);
    const viewer = mkTk("viewer", [mkNv("Viewer")]);
    const p1 = mkTk("acc1", [mkNv("TopOne", 150)]);
    const p2 = mkTk("acc2", [mkNv("AltZero", 50), mkNv("TopTwo", 140)]);
    const p3 = mkTk("acc3", [mkNv("TopThree", 130)]);
    const p4 = mkTk("acc4", [mkNv("RankFour", 120)]);

    nhip(p1, mkBody(0, 1000));
    nhip(p2, mkBody(1, 1000));
    nhip(p3, mkBody(0, 1000));
    nhip(p4, mkBody(0, 1000));

    const seen = byName(nhip(viewer, mkBody(0, 1000)));
    assert.equal(seen.get("TopOne").hangCap, 1);
    assert.equal(seen.get("TopTwo").hangCap, 2);
    assert.equal(seen.get("TopThree").hangCap, 3);
    assert.equal(Object.hasOwn(seen.get("RankFour"), "hangCap"), false);
  });

  it("updates hangCap on rank change, rank loss, and character slot switch", () => {
    const { nhip, setRanking } = loadTheGioi([
      { key: "acc1|0" },
      { key: "acc2|1" },
      { key: "acc3|0" },
      { key: "acc4|0" },
    ]);
    const viewer = mkTk("viewer", [mkNv("Viewer")]);
    const p1 = mkTk("acc1", [mkNv("TopOne", 150)]);
    const p2 = mkTk("acc2", [mkNv("AltZero", 50), mkNv("TopTwo", 140)]);
    const p3 = mkTk("acc3", [mkNv("TopThree", 130)]);
    const p4 = mkTk("acc4", [mkNv("RankFour", 120)]);

    nhip(p1, mkBody(0, 1000));
    nhip(p2, mkBody(1, 1000));
    nhip(p3, mkBody(0, 1000));
    nhip(p4, mkBody(0, 1000));

    setRanking([
      { key: "acc4|0" },
      { key: "acc1|0" },
      { key: "acc2|1" },
      { key: "acc3|0" },
    ]);

    const afterChange = byName(nhip(viewer, mkBody(0, 2000)));
    assert.equal(afterChange.get("RankFour").hangCap, 1);
    assert.equal(afterChange.get("TopOne").hangCap, 2);
    assert.equal(afterChange.get("TopTwo").hangCap, 3);
    assert.equal(Object.hasOwn(afterChange.get("TopThree"), "hangCap"), false);

    // Same account switches to unranked character slot 0 -> loses rank 3
    nhip(p2, mkBody(0, 3000));
    const afterSlotSwitch = byName(nhip(viewer, mkBody(0, 3000)));
    assert.equal(Object.hasOwn(afterSlotSwitch.get("AltZero"), "hangCap"), false);
  });

  it("ignores client-forged hangCap for unranked and lower-ranked players", () => {
    const { nhip } = loadTheGioi([
      { key: "acc1|0" },
      { key: "acc2|0" },
      { key: "acc3|0" },
    ]);
    const viewer = mkTk("viewer", [mkNv("Viewer")]);
    const spoof = mkTk("spoof", [mkNv("Forger", 10)]);
    const p3 = mkTk("acc3", [mkNv("RealThree", 120)]);

    nhip(spoof, mkBody(0, 1000, { hangCap: 1 }));
    nhip(p3, mkBody(0, 1000, { hangCap: 1 }));

    const seen = byName(nhip(viewer, mkBody(0, 1000)));
    assert.equal(Object.hasOwn(seen.get("Forger"), "hangCap"), false);
    assert.equal(seen.get("RealThree").hangCap, 3);
  });

  it("degrades safely without hangCap when xep-hang.dsKhoa throws", () => {
    const { nhip, setRankingError } = loadTheGioi();
    const viewer = mkTk("viewer", [mkNv("Viewer")]);
    const p1 = mkTk("acc1", [mkNv("TopOne", 150)]);

    nhip(p1, mkBody(0, 1000));
    setRankingError(new Error("ranking cache unavailable"));

    const seen = byName(nhip(viewer, mkBody(0, 2000)));
    assert.equal(seen.has("TopOne"), true);
    assert.equal(Object.hasOwn(seen.get("TopOne"), "hangCap"), false);
  });
});
