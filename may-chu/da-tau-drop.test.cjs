"use strict";

const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const DO_SRC = fs.readFileSync(path.join(__dirname, "do.js"), "utf8");
const DT_SRC = fs.readFileSync(path.join(__dirname, "da-tau.js"), "utf8");

function slice(src, from, to) {
  const a = src.indexOf(from);
  const b = src.indexOf(to, a);
  assert.ok(a >= 0 && b > a, `${from} -> ${to}`);
  return src.slice(a, b);
}

const DO_DROP_SLICE = slice(
  DO_SRC,
  "const RDC = {",
  "// bảng tỉ lệ MỖI CON"
);
const DO_NOI_LINE = DO_SRC.split("\n").find((l) => l.startsWith("const NOI = "));
assert.ok(DO_NOI_LINE && DO_NOI_LINE.includes("baiCoChi"), "do.js NOI must expose baiCoChi");

const DT_CORE_SLICE = slice(
  DT_SRC,
  "// ---------- chọn theo trọng số ----------",
  "// tl_taskprocess: sang nhiệm vụ kế"
);
const DT_LAM_SLICE = slice(DT_SRC, "function lam(h, b, key) {", "function buocTu(h, opt = {}) {");
const DT_AUTO_SLICE = slice(DT_SRC, "function buocTu(h, opt = {}) {", "// Mua vật phẩm");

function buildDo({ rdb, zones, mobs, by, boKhoiBangClient = [], tinhAnhMoi = 50 }) {
  const ZONES = new Map(zones.map((z) => [z.id, z]));
  const BY = new Map(Object.entries(by));
  const RDB = JSON.parse(JSON.stringify(rdb));
  const taBai = (Z) => (Z && RDB[Z.id] && RDB[Z.id].ta) || null;
  const ctx = {
    Object,
    Array,
    Set,
    Map,
    Math,
    CFG: { roiDacBiet: { boKhoiBangClient } },
    KTC: { items: {} },
    RDB,
    taBai,
    BY,
    ZONES,
    FARM: new Set(["chính", "phụ"]),
    MS: { mobs },
    QD: { tinhAnhMoi },
  };
  return vm.runInNewContext(`${DO_DROP_SLICE}\n({ RDB, baiCoChi, coRoiMon });`, ctx);
}

function buildDaTau({ zones, dt, baiCoChi, capVao = (z) => z.lo || 1 }) {
  const ZONES = new Map(zones.map((z) => [z.id, z]));
  const N = {
    ZONES,
    FARM: new Set(["chính", "phụ"]),
    capVao,
    baiCoChi,
    ngayVN: () => "2026-11-29",
    tien: (n) => `${n} lượng`,
    laTB: () => false,
    vaoTui: () => true,
  };
  const ctx = {
    Object,
    Array,
    Map,
    Set,
    Math,
    Date,
    N,
    DT: dt,
    CFG: { tamBo: [] },
    GH: 40,
    CAP_NHAN: 20,
    DO: { tenMon: (m) => m.k },
    ri: (a) => a,
    loi: (msg) => { throw new Error(msg); },
    linkKho: (D) => D.link || 1,
    ngayMoi: () => {},
    traNo: () => {},
    conNgay: () => true,
    tongNv: (D) => (D.lan | 0) + (D.chuoi | 0) * 20,
    tomTat: (h, D) => `loai=${D.loai}:bai=${D.bai}`,
    moDau: (h, D) => ({ say: { text: `bai=${D.bai}`, opts: [] } }),
    bangNv: (h, D) => ({ say: { text: `nv:${D.loai}:${D.bai}`, opts: [] } }),
    nhan: (h, D) => { D.link = 1; D.lan = 0; D.chuoi = 0; D.vong = 0; D.huy = 0; ctx.giao(h, D); return { say: { text: "nhan", opts: [] } }; },
    tiep: (h, D) => { D.lan = (D.lan | 0) + 1; },
    xong: (h, D) => { D.buoc = 2; return { tin: ["xong"] }; },
    xongNhanh: () => ({}),
    chon: () => ({}),
    chonO: () => 0,
    hoiHuy: () => ({}),
    huy: () => ({}),
    den: () => ({}),
    hoanPhu: () => ({}),
    oTrong: () => 20,
    hopMon: () => false,
    hangNpc: () => null,
    hangCua: () => null,
    khongLam: (h, D, opt, tin, ly) => ({ tiep: "dung", tin, ly }),
    tenDo: (k) => k,
    knThem: () => 0,
  };
  vm.runInNewContext(`${DT_CORE_SLICE}\n${DT_LAM_SLICE}\n${DT_AUTO_SLICE}\nthis.giao = giao; this.bai4 = bai4; this.suaBai4 = suaBai4; this.lam = lam; this.buocTu = buocTu;`, ctx);
  return ctx;
}

const DEFAULT_BY = {
  "ms:206": { k: "ms:206", n: "Thần bí đồ chí", chi: 1 },
  "ms:213": { k: "ms:213", n: "Thần Bí Lộ Chí", chi: 2 },
};

test("baiCoChi rejects map 152 missing RDB, non-spawned/excluded monsters, and filtered-out drops; accepts valid normal and elite", () => {
  const zones = [
    { id: 152, n: "Tuyết Báo Động tầng 8", kind: "chính", lo: 70, hi: 80, m: [401] },
    { id: 153, n: "Bãi lệch quái", kind: "chính", lo: 70, hi: 80, m: [401] },
    { id: 154, n: "Bãi đồ chí thường", kind: "chính", lo: 70, hi: 80, m: [401, 402] },
    { id: 155, n: "Bãi mật chí tinh anh", kind: "chính", lo: 70, hi: 80, m: [401] },
    { id: 156, n: "Bãi thuyền", kind: "chính", chiThuyen: 1, lo: 70, hi: 80, m: [401] },
    { id: 157, n: "Bãi bị lọc", kind: "chính", lo: 70, hi: 80, m: [401] },
    { id: 158, n: "Bãi 0 lượt", kind: "chính", lo: 70, hi: 80, m: [401] },
  ];
  const rdb = {
    // 152 intentionally absent (matches prod missing RDB entry)
    153: { q: { 999: [2, { "ms:206": 0.5 }] } }, // mob 999 not in zone.m
    154: { q: { 402: [1, { "ms:206": 0.2 }] } },
    155: { q: { 401: [1, { "ms:206": 0.2 }] }, ta: { luot: 2, bang: { "ms:213": 0.15 } } },
    156: { q: { 401: [1, { "ms:206": 0.5 }] } },
    157: { q: { 401: [1, { "ms:206": 0.5 }] } },
    158: { q: { 401: [0, { "ms:206": 0.5 }] }, ta: { luot: 0, bang: { "ms:213": 0.5 } } },
  };
  const mobs = { 401: { id: 401 }, 402: { id: 402 }, 999: { id: 999 } };

  const d1 = buildDo({ rdb, zones, mobs, by: DEFAULT_BY });
  assert.equal(d1.baiCoChi(152, 1), false);
  assert.equal(d1.baiCoChi(152, 2), false);
  assert.equal(d1.baiCoChi(153, 1), false);
  assert.equal(d1.baiCoChi(154, 1), true);
  assert.equal(d1.baiCoChi(154, 2), false);
  assert.equal(d1.baiCoChi(155, 1), true);
  assert.equal(d1.baiCoChi(155, 2), true);
  assert.equal(d1.baiCoChi(156, 1), false); // chiThuyen unreachable
  assert.equal(d1.baiCoChi(158, 1), false); // 0 rolls
  assert.equal(d1.baiCoChi(158, 2), false);

  // Excluded mob in MS.mobs -> not spawnable
  const dNoMob = buildDo({ rdb, zones, mobs: { 401: { id: 401 } }, by: DEFAULT_BY });
  assert.equal(dNoMob.baiCoChi(154, 1), false);

  // Post-filter RDB removes ms:206 when configured in boKhoiBangClient
  const dFiltered = buildDo({ rdb, zones, mobs, by: DEFAULT_BY, boKhoiBangClient: ["ms:206"] });
  assert.equal(dFiltered.baiCoChi(157, 1), false);
  assert.equal(dFiltered.baiCoChi(155, 2), true);

  // Elite disabled (tinhAnhMoi = 0) -> elite-only ms:213 unavailable
  const dNoTa = buildDo({ rdb, zones, mobs, by: DEFAULT_BY, tinhAnhMoi: 0 });
  assert.equal(dNoTa.baiCoChi(155, 2), false);
});

test("giao avoids impossible map 152, preserves valid preferred map, and falls back to eligible non-type-4 when no type-4 map exists", () => {
  const zones = [
    { id: 152, n: "Tuyết Báo Động tầng 8", kind: "chính", lo: 70, hi: 80, m: [401] },
    { id: 154, n: "Bãi đồ chí", kind: "chính", lo: 70, hi: 80, m: [401] },
    { id: 155, n: "Bãi mật chí", kind: "chính", lo: 70, hi: 80, m: [401] },
  ];
  const rdb = {
    154: { q: { 401: [1, { "ms:206": 0.2 }] } },
    155: { ta: { luot: 2, bang: { "ms:213": 0.2 } } },
  };
  const { baiCoChi } = buildDo({ rdb, zones, mobs: { 401: { id: 401 } }, by: DEFAULT_BY });

  const dt = {
    tiLe: [[0, 10, 0, 100, 0, 0]],
    nv: {
      2: [{ ten: "Nhẫn", r: [10] }],
      4: [{ map: 152, loai: 1, n: 3, r: [10] }],
    },
  };
  const app = buildDaTau({ zones, dt, baiCoChi });
  const h = { lvl: 75, bag: [] };
  const D = { link: 1, lan: 0, chuoi: 0, soNgay: 0 };
  app.giao(h, D, 4);
  assert.equal(D.loai, 4);
  assert.equal(D.bai, 154); // skipped 152, selected verified chi=1 map

  // Preferred map valid -> preserved
  const dtPref = {
    tiLe: [[0, 10, 0, 100, 0, 0]],
    nv: {
      2: [{ ten: "Nhẫn", r: [10] }],
      4: [{ map: 155, loai: 2, n: 2, r: [10] }],
    },
  };
  const appPref = buildDaTau({ zones, dt: dtPref, baiCoChi });
  const D2 = { link: 1, lan: 0, chuoi: 0, soNgay: 0 };
  appPref.giao(h, D2, 4);
  assert.equal(D2.loai, 4);
  assert.equal(D2.bai, 155);

  // No eligible map for type-4 at all -> falls back to eligible non-type-4 (loai=2)
  const dtNone = {
    tiLe: [[0, 10, 0, 100, 0, 0]],
    nv: {
      2: [{ ten: "Nhẫn", r: [10] }],
      4: [{ map: 152, loai: 2, n: 2, r: [10] }],
    },
  };
  const { baiCoChi: noChi2 } = buildDo({
    rdb: { 154: { q: { 401: [1, { "ms:206": 0.2 }] } } },
    zones: [zones[0], zones[1]],
    mobs: { 401: { id: 401 } },
    by: DEFAULT_BY,
  });
  const appFallback = buildDaTau({ zones: [zones[0], zones[1]], dt: dtNone, baiCoChi: noChi2 });
  const D3 = { link: 1, lan: 0, chuoi: 0, soNgay: 0 };
  appFallback.giao(h, D3, 4);
  assert.equal(D3.loai, 2);
  assert.equal(D3.bai, undefined);
});

test("NPC open and auto step repair stuck type-4 preserving progress/counters, handle no candidate safely, and leave valid/completed quests untouched", () => {
  const zones = [
    { id: 152, n: "Tuyết Báo Động tầng 8", kind: "chính", lo: 70, hi: 80, m: [401] },
    { id: 154, n: "Bãi đồ chí", kind: "chính", lo: 70, hi: 80, m: [401] },
  ];
  const rdb = { 154: { q: { 401: [1, { "ms:206": 0.2 }] } } };
  const { baiCoChi } = buildDo({ rdb, zones, mobs: { 401: { id: 401 } }, by: DEFAULT_BY });
  const dt = {
    tiLe: [[0, 10, 0, 100, 0, 0]],
    nv: {
      2: [{ ten: "Nhẫn", r: [10] }],
      4: [{ map: 152, loai: 1, n: 5, r: [10] }],
    },
  };
  const app = buildDaTau({ zones, dt, baiCoChi });

  // 1) Stuck on map 152 -> repaired on NPC open ("mo") preserving D.co/can/chi and counters
  const h1 = {
    lvl: 75,
    bag: [],
    daTau: { buoc: 1, loai: 4, dong: 0, bai: 152, chi: 1, can: 5, co: 2, soNgay: 7, huy: 3, lan: 9, chuoi: 2, link: 6, vong: 1 },
  };
  const rMo = app.lam(h1, { viec: "mo" }, "tk|0");
  assert.equal(h1.daTau.bai, 154);
  assert.equal(h1.daTau.co, 2);
  assert.equal(h1.daTau.can, 5);
  assert.equal(h1.daTau.chi, 1);
  assert.equal(h1.daTau.soNgay, 7);
  assert.equal(h1.daTau.huy, 3);
  assert.equal(h1.daTau.lan, 9);
  assert.equal(h1.daTau.chuoi, 2);
  assert.ok(rMo.tin && rMo.tin.some((t) => t.includes("Bãi đồ chí")));

  // 2) Stuck on map 152 -> repaired on auto step (buocTu) and returns "danh" with repaired bai
  const h2 = {
    lvl: 75,
    bag: [],
    daTau: { buoc: 1, loai: 4, dong: 0, bai: 152, chi: 1, can: 5, co: 3, soNgay: 4, huy: 1, lan: 5, chuoi: 0, link: 6 },
  };
  const rAuto = app.buocTu(h2, {});
  assert.equal(rAuto.tiep, "danh");
  assert.equal(rAuto.bai, 154);
  assert.equal(h2.daTau.bai, 154);
  assert.equal(h2.daTau.co, 3);
  assert.equal(h2.daTau.soNgay, 4);
  assert.equal(h2.daTau.huy, 1);

  // 3) No eligible candidate for chi=2 -> does NOT destroy partial progress; auto stops with explicit reason, NPC open reports explicit reason
  const h3 = {
    lvl: 75,
    bag: [],
    daTau: { buoc: 1, loai: 4, dong: 0, bai: 152, chi: 2, can: 4, co: 2, soNgay: 6, huy: 2, lan: 4, chuoi: 1, link: 6 },
  };
  const rAutoStuck = app.buocTu(h3, {});
  assert.equal(rAutoStuck.tiep, "dung");
  assert.ok(rAutoStuck.ly && rAutoStuck.ly.includes("Mật chí"));
  assert.equal(h3.daTau.bai, 152);
  assert.equal(h3.daTau.co, 2);
  assert.equal(h3.daTau.can, 4);
  assert.equal(h3.daTau.soNgay, 6);
  assert.equal(h3.daTau.huy, 2);

  const rMoStuck = app.lam(h3, { viec: "mo" }, "tk|0");
  assert.ok(rMoStuck.tin && rMoStuck.tin.some((t) => t.includes("Mật chí")));
  assert.equal(h3.daTau.co, 2);

  // 4) Already valid map -> untouched (no repair message)
  const hValid = {
    lvl: 75,
    bag: [],
    daTau: { buoc: 1, loai: 4, dong: 0, bai: 154, chi: 1, can: 5, co: 1, soNgay: 3, huy: 1, lan: 2 },
  };
  const rValidMo = app.lam(hValid, { viec: "mo" }, "tk|0");
  assert.equal(rValidMo.tin, undefined);
  assert.equal(hValid.daTau.bai, 154);

  // 5) Completed type-4 (co >= can) even on map 152 -> untouched, auto submits normally
  const hDone = {
    lvl: 75,
    bag: [],
    daTau: { buoc: 1, loai: 4, dong: 0, bai: 152, chi: 1, can: 5, co: 5, soNgay: 3, huy: 1, lan: 2 },
  };
  const rDoneMo = app.lam(hDone, { viec: "mo" }, "tk|0");
  assert.equal(rDoneMo.tin, undefined);
  assert.equal(hDone.daTau.bai, 152);
  const rDoneAuto = app.buocTu(hDone, {});
  assert.equal(rDoneAuto.tiep, "lai");
  assert.equal(hDone.daTau.buoc, 2);
});
