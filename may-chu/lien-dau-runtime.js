"use strict";

const { buildThiDau } = require("./lien-dau-build.js");

const GIOI_HAN_LENH_MS = 50;
const HET_GIO_MS = 300_000;

function laNguoi(s) {
  return (
    !!s &&
    typeof s === "object" &&
    !Array.isArray(s) &&
    s.bot === undefined &&
    typeof s.taiKhoan === "string" &&
    s.taiKhoan.trim().length > 0 &&
    Number.isSafeInteger(s.o) &&
    s.o >= 0 &&
    typeof s.ten === "string" &&
    s.ten.trim().length > 0
  );
}

function laBot(s) {
  return (
    !!s &&
    typeof s === "object" &&
    !Array.isArray(s) &&
    s.bot === true &&
    s.taiKhoan === undefined &&
    s.o === undefined &&
    s.ten === undefined
  );
}

function timBen(doi, tk, o) {
  for (let i = 0; i < doi.length; i++) {
    const s = doi[i];
    if (!s.bot && s.taiKhoan === tk && s.o === o) return i;
  }
  return -1;
}

function taoRuntime({ duLieu, docNv, bang, dangChoi, taoTranNguoi, taoTranBot }) {
  if (
    !duLieu ||
    !duLieu.P ||
    !duLieu.P.chr ||
    typeof docNv !== "function" ||
    !bang ||
    typeof bang.ghi !== "function" ||
    typeof dangChoi !== "function" ||
    typeof taoTranNguoi !== "function" ||
    typeof taoTranBot !== "function"
  ) {
    throw new TypeError("duLieu, docNv, bang.ghi, dangChoi, taoTranNguoi, taoTranBot required");
  }

  const phongs = new Map();

  function ghiBang(p) {
    if (!p.canGhi || p.ghiDiem) return;
    try {
      const ok = bang.ghi({
        id: p.id,
        suat: p.suat,
        che: p.che,
        doi: p.doi.map((s) =>
          s.bot ? [{ bot: true }] : [{ taiKhoan: s.taiKhoan, o: s.o, ten: s.ten, facKey: s.facKey }]
        ),
        thang: p.thang,
      });
      if (ok === true) p.ghiDiem = true;
      else p.canGhi = false;
    } catch (err) {
      if (!p.daLogLoiGhi) {
        p.daLogLoiGhi = true;
        const msg = err && err.message ? err.message : String(err);
        console.error(`[lien-dau-runtime] ghiBang error room=${p.id}: ${msg}`);
      }
    }
  }

  function batDau(plan, t) {
    if (!plan || typeof plan !== "object" || Array.isArray(plan)) {
      throw new RangeError("invalid plan");
    }
    if (!Number.isFinite(t)) {
      throw new RangeError("invalid t");
    }
    const { id, suat, che, doi } = plan;
    if (typeof id !== "string" || id.length === 0 || phongs.has(id)) {
      throw new RangeError("invalid or duplicate room id");
    }
    if (che !== "bot1" && che !== "nguoi") {
      throw new RangeError("invalid che");
    }
    if (
      !Array.isArray(doi) ||
      doi.length !== 2 ||
      !Array.isArray(doi[0]) ||
      doi[0].length !== 1 ||
      !Array.isArray(doi[1]) ||
      doi[1].length !== 1
    ) {
      throw new RangeError("invalid doi shape");
    }
    const m0 = doi[0][0];
    const m1 = doi[1][0];
    if (!laNguoi(m0)) {
      throw new RangeError("invalid side 0");
    }
    if (che === "bot1" && !laBot(m1)) {
      throw new RangeError("invalid bot side 1");
    }
    if (che === "nguoi") {
      if (!laNguoi(m1)) {
        throw new RangeError("invalid side 1");
      }
      if (m0.taiKhoan === m1.taiKhoan) {
        throw new RangeError("duplicate account");
      }
    }

    const flatDoi = [m0, m1];
    const builds = [];
    const doiLuu = [];
    for (let i = 0; i < 2; i++) {
      const s = flatDoi[i];
      if (i === 1 && che === "bot1") {
        doiLuu.push({ bot: true });
        continue;
      }
      if (!dangChoi(s.taiKhoan, s.o, s.ten)) {
        throw new RangeError("player offline");
      }
      const h = docNv(s.taiKhoan, s.o);
      if (!h || typeof h !== "object" || (h.name ?? h.ten) !== s.ten) {
        throw new RangeError("character missing or name mismatch");
      }
      const build = buildThiDau(h, duLieu.P.chr);
      if (!build) {
        throw new RangeError("invalid build");
      }
      builds.push(build);
      doiLuu.push({ taiKhoan: s.taiKhoan, o: s.o, ten: s.ten, facKey: build.facKey });
    }

    const taoHinh = (b, bot) => {
      const looks = {};
      if (b.looks && typeof b.looks === "object" && !Array.isArray(b.looks)) {
        for (const [k, v] of Object.entries(b.looks)) {
          if (!["helm", "armor", "weapon", "horse", "mantle", "wing"].includes(k)) continue;
          if (Number.isSafeInteger(v) && v >= 0) {
            looks[k] = v;
          }
        }
      }
      return Object.freeze({
        sex: b.sex,
        series: b.series,
        facKey: typeof b.facKey === "string" ? b.facKey : "",
        lvl: b.lvl,
        looks: Object.freeze(looks),
        bot: Boolean(bot),
      });
    };
    const ctrl = che === "bot1" ? taoTranBot(duLieu, builds[0]) : taoTranNguoi(duLieu, [builds[0], builds[1]]);
    const hinh = Object.freeze([
      taoHinh(builds[0], false),
      taoHinh(che === "bot1" ? { ...builds[0], facKey: ctrl.botFacKey } : builds[1], che === "bot1"),
    ]);
    const xepHang = che === "bot1" && suat != null && suat === require("./lien-dau-lich").lich(t).suat
      && bang.datCho({ id, suat, ...doiLuu[0] });
    phongs.set(id, {
      id,
      suat: xepHang ? suat : null,
      che,
      doi: doiLuu,
      hinh,
      ctrl,
      batDauLuc: t,
      seq: [0, 0],
      lenhLuc: [-Infinity, -Infinity],
      daLenh: [false, false],
      xong: false,
      dong: false,
      thang: null,
      canGhi: false,
      ghiDiem: false,
      daLogLoiGhi: false,
    });
    return true;
  }

  function ketThuc(id) {
    const p = phongs.get(id);
    if (!p || p.dong) return false;
    if (p.xong && p.canGhi && !p.ghiDiem) {
      p.dong = true;
      return true;
    }
    return phongs.delete(id);
  }

  function lenh(id, tk, o, seq, a, now, onUong) {
    const p = phongs.get(id);
    if (!p || p.dong || p.xong) return false;
    const ben = timBen(p.doi, tk, o);
    if (ben < 0) return false;
    if (!Number.isSafeInteger(seq) || seq <= 0 || seq <= p.seq[ben]) return false;
    if (!Number.isFinite(now) || now - p.lenhLuc[ben] < GIOI_HAN_LENH_MS) return false;

    const ok = p.che === "bot1" ? p.ctrl.lenh(a, onUong) === true : p.ctrl.lenh(ben, a, onUong) === true;
    if (!ok) return false;

    p.seq[ben] = seq;
    p.lenhLuc[ben] = now;
    if (a.viec !== "uong") p.daLenh[ben] = true;
    return true;
  }

  function xem(id, tk, o) {
    const p = phongs.get(id);
    if (!p || p.dong) return null;
    const ben = timBen(p.doi, tk, o);
    if (ben < 0) return null;
    let dto;
    try {
      dto = p.ctrl.xem();
    } catch (err) {
      const msg = err && err.message ? err.message : String(err);
      console.error(`[lien-dau-runtime] xem error room=${id}: ${msg}`);
      phongs.delete(id);
      return null;
    }
    if (!dto || typeof dto !== "object" || Array.isArray(dto)) {
      console.error(`[lien-dau-runtime] xem error room=${id}: invalid dto`);
      phongs.delete(id);
      return null;
    }
    return {
      ...dto,
      hinh: p.hinh.map((h) => ({ ...h, looks: { ...h.looks } })),
      xong: p.xong,
      thang: p.thang,
      ben,
      suat: p.suat,
      ghiDiem: p.ghiDiem,
      canGhi: p.canGhi,
    };
  }

  function buoc(now) {
    for (const [id, p] of phongs) {
      if (p.dong) {
        if (p.canGhi && !p.ghiDiem) ghiBang(p);
        if (!p.canGhi || p.ghiDiem) phongs.delete(id);
        continue;
      }
      if (p.xong) {
        if (p.canGhi && !p.ghiDiem) ghiBang(p);
        continue;
      }

      let matKetNoi = false;
      for (const s of p.doi) {
        if (!s.bot && !dangChoi(s.taiKhoan, s.o, s.ten)) {
          matKetNoi = true;
          break;
        }
      }
      if (matKetNoi) {
        phongs.delete(id);
        continue;
      }

      if (Number.isFinite(now) && now - p.batDauLuc >= HET_GIO_MS) {
        p.xong = true;
        p.thang = null;
        p.canGhi = p.suat !== null && p.daLenh[0];
        if (p.canGhi) ghiBang(p);
        continue;
      }

      try {
        p.ctrl.buoc();
        const kq = p.ctrl.xem();
        if (kq && kq.xong) {
          p.xong = true;
          p.thang = kq.thang ?? null;
          const daThamGia = p.che === "bot1" ? p.daLenh[0] : p.daLenh[0] && p.daLenh[1];
          p.canGhi = p.suat !== null && daThamGia;
          if (p.canGhi) ghiBang(p);
        }
      } catch (err) {
        const msg = err && err.message ? err.message : String(err);
        console.error(`[lien-dau-runtime] buoc error room=${id}: ${msg}`);
        phongs.delete(id);
      }
    }
  }

  return { batDau, ketThuc, lenh, xem, buoc };
}

module.exports = { taoRuntime };
