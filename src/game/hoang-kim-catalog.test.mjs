import assert from "node:assert/strict";
import { createRequire } from "node:module";
import test from "node:test";
import { ItemDB, SLOT_OF, canWear, equipStats } from "./itemdb.js";
import { itemTipHtml } from "./itemtip.js";

const require = createRequire(import.meta.url);
const h = require("./hoang-kim.json");

const IMPORTED = [
  { k: "hk:187", bo: "hiepCot", t: 2, lv: 40, sex: "m", str: 50, dex: 50, g: "armor", id: 11, appraisal: 1860000 },
  { k: "hk:188", bo: "hiepCot", t: 4, lv: 35, sex: "m", appraisal: 1870000 },
  { k: "hk:189", bo: "hiepCot", t: 3, lv: 45, sex: "m", appraisal: 1880000 },
  { k: "hk:190", bo: "hiepCot", t: 9, lv: 50, sex: "m", appraisal: 1890000 },
  { k: "hk:191", bo: "nhuTinh", t: 2, lv: 40, sex: "f", str: 50, dex: 50, g: "armor", id: 14, appraisal: 1900000 },
  { k: "hk:192", bo: "nhuTinh", t: 4, lv: 35, sex: "f", appraisal: 1910000 },
  { k: "hk:193", bo: "nhuTinh", t: 3, lv: 45, sex: "f", appraisal: 1920000 },
  { k: "hk:194", bo: "nhuTinh", t: 9, lv: 50, sex: "f", appraisal: 1930000 },
  { k: "hk:417", bo: "nhuTinh", t: 2, lv: 40, sex: "f", str: 50, dex: 50, g: "armor", id: 14, appraisal: null },
  { k: "hk:418", bo: "nhuTinh", t: 4, lv: 35, sex: "f", appraisal: null },
  { k: "hk:419", bo: "nhuTinh", t: 3, lv: 45, sex: "f", appraisal: null },
  { k: "hk:420", bo: "nhuTinh", t: 9, lv: 50, sex: "f", appraisal: null },
];
const ORIGINAL_9 = ["hk:217", "hk:218", "hk:219", "hk:220", "hk:399", "hk:400", "hk:401", "hk:402", "hk:403"];

function withCatalog(fn) {
  const prevBy = ItemDB.by;
  const prevGoc = ItemDB.goc;
  ItemDB.by = new Map(h.items.map((x) => [x.k, x]));
  ItemDB.goc = h.base;
  try {
    return fn();
  } finally {
    ItemDB.by = prevBy;
    ItemDB.goc = prevGoc;
  }
}

test("12 imported Hiệp Cốt & Nhu Tình native IDs, armor g/id, and 9-item original pool", () => {
  const byKey = new Map(h.items.map((x) => [x.k, x]));

  assert.equal(IMPORTED.length, 12);
  for (const spec of IMPORTED) {
    const item = byKey.get(spec.k);
    const base = h.base[spec.k];
    assert.ok(item, `missing item ${spec.k}`);
    assert.ok(base, `missing base ${spec.k}`);
    assert.equal(item.bo, spec.bo);
    assert.equal(item.t, spec.t);
    assert.equal(item.extGroup, undefined);
    assert.equal(item.extThresholds, undefined);
    assert.equal(base.appraisal, spec.appraisal);
    assert.ok(Array.isArray(base.native) && base.native.length === 60, `${spec.k} native row must have 60 cols`);
    assert.equal(base.native[0], item.n);
    assert.ok(Array.isArray(base.goldRanges) && base.goldRanges.length > 0);
    if (spec.g) {
      assert.equal(SLOT_OF[item.t], "Cloth");
      assert.equal(item.g, spec.g);
      assert.equal(item.id, spec.id);
    } else {
      assert.equal(item.g, undefined);
      assert.equal(item.id, undefined);
    }
  }

  const ungrouped = h.items.filter((x) => !x.bo).map((x) => x.k);
  assert.deepEqual(ungrouped, ORIGINAL_9);
  for (const spec of IMPORTED) {
    assert.ok(!ORIGINAL_9.includes(spec.k));
  }
});

test("canWear enforces level, sex, and str/dex requirements for all 12 items", () => {
  withCatalog(() => {
    for (const spec of IMPORTED) {
      const okHero = {
        lvl: spec.lv,
        sex: spec.sex,
        start: { str: spec.str || 10, dex: spec.dex || 10, vit: 10, eng: 10 },
        equip: {},
      };
      assert.equal(canWear(okHero, { k: spec.k }), true, `${spec.k} should pass when requirements met`);
      assert.equal(canWear({ ...okHero, lvl: spec.lv - 1 }, { k: spec.k }), false, `${spec.k} level gate`);
      assert.equal(
        canWear({ ...okHero, sex: spec.sex === "m" ? "f" : "m" }, { k: spec.k }),
        false,
        `${spec.k} sex gate`,
      );
      if (spec.str) {
        assert.equal(
          canWear({ ...okHero, start: { ...okHero.start, str: spec.str - 1 } }, { k: spec.k }),
          false,
          `${spec.k} str gate`,
        );
      }
      if (spec.dex) {
        assert.equal(
          canWear({ ...okHero, start: { ...okHero.start, dex: spec.dex - 1 } }, { k: spec.k }),
          false,
          `${spec.k} dex gate`,
        );
      }
    }
  });
});

test("hk:419 fixed energy_v applies intact and drops when broken (ben === 0)", () => {
  withCatalog(() => {
    const intact = equipStats({ equip: { Ring1: { k: "hk:419" } } }, false);
    assert.equal(intact.eng, 24);

    const broken = equipStats({ equip: { Ring1: { k: "hk:419", ben: 0 } } }, false);
    assert.equal(broken.eng, 0);
  });
});

test("tooltip renders signed range for hk:194 and fixed values for hk:420", () => {
  withCatalog(() => {
    const T = {
      colors: { White: [255, 255, 255] },
      magic: {
        lifemax_v: "Sinh lực tối đa: #d1+ điểm",
        physicsres_p: "Kháng vật lý: #d1+%",
        requirelevel: "Yêu cầu đẳng cấp: #d1-",
        requiresex: "Yêu cầu giới tính: #x1-",
      },
    };
    const hero = { lvl: 50, sex: "f", start: { str: 50, dex: 50, vit: 10, eng: 10 }, equip: {} };

    const html194 = itemTipHtml(T, { k: "hk:194" }, hero);
    assert.match(html194, /Sinh lực tối đa: -50 ~ \+50 điểm/);
    assert.match(html194, /Kháng vật lý: \+15 ~ \+25%/);

    const html420 = itemTipHtml(T, { k: "hk:420" }, hero);
    assert.match(html420, /Sinh lực tối đa: \+50 điểm/);
    assert.match(html420, /Kháng vật lý: \+25%/);
    assert.ok(!html420.includes("~"));
  });
});
