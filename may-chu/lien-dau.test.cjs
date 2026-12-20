"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const { lich } = require("./lien-dau-lich");
const { taoHang } = require("./lien-dau-ghep");
const { taoBang } = require("./lien-dau-xep-hang");

const T_1959 = Date.parse("2026-12-20T19:59:59.999+07:00");
const T_2000 = Date.parse("2026-12-20T20:00:00.000+07:00");
const T_2014 = Date.parse("2026-12-20T20:14:59.999+07:00");
const T_2015 = Date.parse("2026-12-20T20:15:00.000+07:00");
const T_2016 = Date.parse("2026-12-20T20:15:30.000+07:00");

test("Asia/Ho_Chi_Minh inclusive 20:00 and exclusive 20:15", () => {
  assert.equal(lich(T_1959).suat, null);
  const at2000 = lich(T_2000);
  assert.equal(at2000.suat, "2026-12-20 20:00");
  assert.equal(at2000.moLuc, T_2000);
  assert.equal(at2000.khoaLuc, T_2015);
  assert.equal(lich(T_2014).suat, "2026-12-20 20:00");
  assert.equal(lich(T_2015).suat, null);
});

test("no mixing rank and practice, and no early ranking matches", () => {
  const hang = taoHang();
  hang.baoDanh({ taiKhoan: "tk_aa", o: 0, ten: "An", che: "nguoi" }, T_1959);
  hang.baoDanh({ taiKhoan: "tk_bb", o: 0, ten: "Binh", che: "nguoi" }, T_2000);
  hang.baoDanh({ taiKhoan: "tk_cc", o: 0, ten: "Chi", che: "nguoi" }, T_2014);

  assert.deepEqual(hang.ghep(T_2000), []);
  assert.deepEqual(hang.ghep(T_2014), []);

  const matches = hang.ghep(T_2015);
  assert.equal(matches.length, 1);
  assert.equal(matches[0].suat, "2026-12-20 20:00");
  assert.deepEqual(
    matches[0].doi.map((p) => p.map((m) => m.taiKhoan)),
    [["tk_bb"], ["tk_cc"]]
  );
});

test("exact PvP, bot1, and bot2 rosters", () => {
  const hang = taoHang();
  hang.baoDanh({ taiKhoan: "tk_aa", o: 0, ten: "An", che: "nguoi" }, T_2000);
  hang.baoDanh({ taiKhoan: "tk_bb", o: 0, ten: "Binh", che: "nguoi" }, T_2000);
  hang.baoDanh({ taiKhoan: "tk_cc", o: 0, ten: "Chi", che: "bot1" }, T_2000);
  hang.baoDanh({ taiKhoan: "tk_dd", o: 0, ten: "Dung", che: "bot2" }, T_2000);
  hang.baoDanh({ taiKhoan: "tk_ee", o: 0, ten: "Em", che: "bot2" }, T_2000);

  const matches = hang.ghep(T_2016);
  assert.equal(matches.length, 3);
  assert.deepEqual(matches[0], {
    che: "nguoi",
    suat: "2026-12-20 20:00",
    doi: [[{ taiKhoan: "tk_aa", o: 0, ten: "An" }], [{ taiKhoan: "tk_bb", o: 0, ten: "Binh" }]],
  });
  assert.deepEqual(matches[1], {
    che: "bot1",
    suat: "2026-12-20 20:00",
    doi: [[{ taiKhoan: "tk_cc", o: 0, ten: "Chi" }], [{ bot: true }]],
  });
  assert.deepEqual(matches[2], {
    che: "bot2",
    suat: "2026-12-20 20:00",
    doi: [
      [{ taiKhoan: "tk_dd", o: 0, ten: "Dung" }, { bot: true }],
      [{ taiKhoan: "tk_ee", o: 0, ten: "Em" }, { bot: true }],
    ],
  });
});

test("practice result not persisted, ranked duplicate ID ignored, reload hides account ID", (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lien-dau-test-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const tep = path.join(dir, "xep-hang.json");

  const bang = taoBang(tep);
  const practiceOk = bang.ghi({
    id: "tr_prac_1",
    suat: null,
    che: "nguoi",
    doi: [[{ taiKhoan: "tk_aa", o: 0, ten: "An" }], [{ taiKhoan: "tk_bb", o: 0, ten: "Binh" }]],
    thang: 0,
  });
  assert.equal(practiceOk, false);
  assert.equal(fs.existsSync(tep), false);
  assert.deepEqual(bang.ds(), []);

  const rankedTran = {
    id: "tr_rank_1",
    suat: "2026-12-20 20:00",
    che: "nguoi",
    doi: [[{ taiKhoan: "tk_aa", o: 0, ten: "An" }], [{ taiKhoan: "tk_bb", o: 0, ten: "Binh" }]],
    thang: 0,
  };
  assert.equal(bang.ghi(rankedTran), true);
  assert.equal(bang.ghi(rankedTran), false);

  const reloaded = taoBang(tep).ds();
  assert.deepEqual(reloaded, [
    { n: "An", diem: 3, thang: 1, hoa: 0, thua: 0 },
    { n: "Binh", diem: 0, thang: 0, hoa: 0, thua: 1 },
  ]);
  for (const row of reloaded) {
    assert.equal("taiKhoan" in row, false);
    assert.equal("o" in row, false);
  }
  assert.equal(JSON.stringify(reloaded).includes("tk_"), false);
});

test("lobby lifecycle: bot2 match, ready, cancel/requeue, and 30s expiry", () => {
  const { taoCho } = require("./lien-dau-cho");
  const cho = taoCho();
  const t0 = Date.parse("2026-12-20T19:00:00.000+07:00");

  assert.equal(cho.xem("tk_aa", 0, t0), null);

  assert.notEqual(cho.baoDanh({ taiKhoan: "tk_aa", o: 0, ten: "An", che: "bot2" }, t0), null);
  assert.equal(cho.baoDanh({ taiKhoan: "tk_aa", o: 0, ten: "An", che: "bot2" }, t0), null);
  assert.equal(cho.xem("tk_aa", 1, t0), null);
  assert.equal(cho.xem("tk_other", 0, t0), null);
  assert.notEqual(cho.xem("tk_aa", 0, t0), null);

  assert.notEqual(cho.baoDanh({ taiKhoan: "tk_bb", o: 0, ten: "Binh", che: "bot2" }, t0), null);
  cho.tick(t0);

  const vA = cho.xem("tk_aa", 0, t0);
  const vB = cho.xem("tk_bb", 0, t0);
  assert.notEqual(vA, null);
  assert.notEqual(vB, null);
  assert.equal(vA.id, vB.id);
  assert.equal(vA.che, "bot2");
  assert.equal(vA.suat, null);
  assert.equal(typeof vA.pha, "string");
  assert.notEqual(vA.ben, vB.ben);
  assert.equal(Array.isArray(vA.doi), true);
  assert.equal(vA.doi.length, 2);
  assert.equal("taiKhoan" in vA, false);
  assert.equal("o" in vA, false);
  assert.equal(JSON.stringify(vA).includes("tk_"), false);

  assert.equal(cho.baoDanh({ taiKhoan: "tk_aa", o: 0, ten: "An", che: "bot2" }, t0), null);
  assert.equal(cho.xem("tk_aa", 1, t0), null);
  assert.equal(cho.xem("tk_zz", 0, t0), null);
  assert.equal(cho.sanSang("tk_aa", 1, vA.id, t0), null);
  assert.equal(cho.sanSang("tk_zz", 0, vA.id, t0), null);
  assert.equal(cho.sanSang("tk_aa", 0, "wrong_id", t0), null);

  assert.notEqual(cho.sanSang("tk_aa", 0, vA.id, t0), null);
  assert.notEqual(cho.sanSang("tk_bb", 0, vA.id, t0), null);

  cho.roi("tk_aa", 0, t0);
  assert.equal(cho.xem("tk_aa", 0, t0), null);
  assert.equal(cho.xem("tk_bb", 0, t0), null);

  assert.notEqual(cho.baoDanh({ taiKhoan: "tk_aa", o: 0, ten: "An", che: "bot2" }, t0), null);
  assert.notEqual(cho.baoDanh({ taiKhoan: "tk_bb", o: 0, ten: "Binh", che: "bot2" }, t0), null);
  cho.tick(t0);

  const v2 = cho.xem("tk_aa", 0, t0);
  assert.notEqual(v2, null);
  cho.sanSang("tk_aa", 0, v2.id, t0 + 10_000);
  cho.tick(t0 + 30_001);
  assert.equal(cho.xem("tk_aa", 0, t0 + 30_001), null);
  assert.equal(cho.xem("tk_bb", 0, t0 + 30_001), null);
});

test("default queue favors 2 humans, waits 20s solo outside slot, keeps ranked separate and ranked bot fallback after close", () => {
  const hang = taoHang();

  hang.baoDanh({ taiKhoan: "tk_aa", o: 0, ten: "An" }, T_1959);
  hang.baoDanh({ taiKhoan: "tk_bb", o: 0, ten: "Binh" }, T_1959);
  const pvpPractice = hang.ghep(T_1959);
  assert.equal(pvpPractice.length, 1);
  assert.equal(pvpPractice[0].che, "nguoi");
  assert.equal(pvpPractice[0].suat, null);
  assert.deepEqual(
    pvpPractice[0].doi.map((p) => p.map((m) => m.taiKhoan)),
    [["tk_aa"], ["tk_bb"]]
  );

  hang.baoDanh({ taiKhoan: "tk_cc", o: 0, ten: "Chi" }, T_1959);
  assert.deepEqual(hang.ghep(T_1959 + 19_999), []);
  const soloPractice = hang.ghep(T_1959 + 20_000);
  assert.equal(soloPractice.length, 1);
  assert.equal(soloPractice[0].che, "bot1");
  assert.equal(soloPractice[0].suat, null);
  assert.deepEqual(soloPractice[0].doi, [[{ taiKhoan: "tk_cc", o: 0, ten: "Chi" }], [{ bot: true }]]);

  hang.baoDanh({ taiKhoan: "tk_dd", o: 0, ten: "Dung" }, T_1959);
  hang.baoDanh({ taiKhoan: "tk_ee", o: 0, ten: "Em" }, T_2000);
  assert.deepEqual(hang.ghep(T_2000), []);
  const [practiceBot] = hang.ghep(T_1959 + 20_000);
  assert.equal(practiceBot?.che, "bot1");
  assert.equal(practiceBot?.suat, null);
  assert.deepEqual(practiceBot?.doi, [[{ taiKhoan: "tk_dd", o: 0, ten: "Dung" }], [{ bot: true }]]);
  assert.deepEqual(hang.ghep(T_2014), []);

  const afterClose = hang.ghep(T_2015);
  assert.equal(afterClose.length, 1);
  const [rankedBot] = afterClose;
  assert.equal(rankedBot?.suat, "2026-12-20 20:00");
  assert.equal(rankedBot?.che, "bot1");
  assert.deepEqual(rankedBot?.doi, [[{ taiKhoan: "tk_ee", o: 0, ten: "Em" }], [{ bot: true }]]);
});
