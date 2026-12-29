const { lich } = require("./lien-dau-lich");

const CHE_HOP_LE = new Set(["nguoi", "bot1", "bot2", "tuDong"]);
const HET_HAN_XEP_HANG_MS = 60000;
const HET_HAN_TU_DO_MS = 120000;
const CHO_TU_DO_BOT_MS = 20000;

function laChuoiHopLe(v) {
  return typeof v === "string" && v.trim().length > 0;
}

function laOHopLe(o) {
  return Number.isSafeInteger(o) && o >= 0;
}

function banSaoNguoi(muc) {
  return { taiKhoan: muc.taiKhoan, o: muc.o, ten: muc.ten };
}

function taoHang({ gio, phutBaoDanh } = {}) {
  const hang = new Map();

  function baoDanh(dauVao, now = Date.now()) {
    if (!Number.isFinite(now)) throw new RangeError("now khong hop le");
    if (!dauVao || typeof dauVao !== "object" || Array.isArray(dauVao)) {
      throw new TypeError("du lieu bao danh khong hop le");
    }

    const { taiKhoan, o, ten } = dauVao;
    const che = dauVao.che === undefined ? "tuDong" : dauVao.che;
    if (!laChuoiHopLe(taiKhoan)) throw new TypeError("taiKhoan khong hop le");
    if (!laOHopLe(o)) throw new TypeError("o khong hop le");
    if (!laChuoiHopLe(ten)) throw new TypeError("ten khong hop le");
    if (!CHE_HOP_LE.has(che)) throw new RangeError("che khong hop le");

    const tk = taiKhoan.trim();
    if (hang.has(tk)) throw new Error("taiKhoan da bao danh");

    const { suat, khoaLuc } = lich(now, { gio, phutBaoDanh });
    const muc = {
      taiKhoan: tk,
      o,
      ten: ten.trim(),
      che,
      suat,
      khoaLuc,
      dangKyLuc: now,
    };
    hang.set(tk, muc);

    return {
      taiKhoan: muc.taiKhoan,
      o: muc.o,
      ten: muc.ten,
      che: muc.che,
      suat: muc.suat,
      khoaLuc: muc.khoaLuc,
      dangKyLuc: muc.dangKyLuc,
    };
  }

  function huy(taiKhoan) {
    if (!laChuoiHopLe(taiKhoan)) throw new TypeError("taiKhoan khong hop le");
    return hang.delete(taiKhoan.trim());
  }

  function ghep(now = Date.now()) {
    if (!Number.isFinite(now)) throw new RangeError("now khong hop le");

    const nhom = new Map();
    for (const [tk, muc] of hang) {
      const hetHanLuc =
        muc.suat === null
          ? muc.dangKyLuc + HET_HAN_TU_DO_MS
          : muc.khoaLuc + HET_HAN_XEP_HANG_MS;
      if (now >= hetHanLuc) {
        hang.delete(tk);
        continue;
      }
      if (muc.che !== "bot1" && muc.suat !== null && now < muc.khoaLuc) continue;

      const khoaNhom = `${muc.che}\0${muc.suat ?? ""}`;
      let ds = nhom.get(khoaNhom);
      if (!ds) {
        ds = [];
        nhom.set(khoaNhom, ds);
      }
      ds.push(muc);
    }

    const ketQua = [];
    for (const ds of nhom.values()) {
      const { che, suat } = ds[0];
      if (che === "bot1") {
        for (const a of ds) {
          hang.delete(a.taiKhoan);
          ketQua.push({ che, suat, doi: [[banSaoNguoi(a)], [{ bot: true }]] });
        }
        continue;
      }
      if (che === "tuDong") {
        for (let i = 0; i + 1 < ds.length; i += 2) {
          const a = ds[i];
          const b = ds[i + 1];
          hang.delete(a.taiKhoan);
          hang.delete(b.taiKhoan);
          ketQua.push({
            che: "nguoi",
            suat,
            doi: [[banSaoNguoi(a)], [banSaoNguoi(b)]],
          });
        }
        if (ds.length % 2 === 1) {
          const a = ds[ds.length - 1];
          if (suat !== null || now >= a.dangKyLuc + CHO_TU_DO_BOT_MS) {
            hang.delete(a.taiKhoan);
            ketQua.push({
              che: "bot1",
              suat,
              doi: [[banSaoNguoi(a)], [{ bot: true }]],
            });
          }
        }
        continue;
      }
      for (let i = 0; i + 1 < ds.length; i += 2) {
        const a = ds[i];
        const b = ds[i + 1];
        hang.delete(a.taiKhoan);
        hang.delete(b.taiKhoan);
        const doi =
          che === "bot2"
            ? [[banSaoNguoi(a), { bot: true }], [banSaoNguoi(b), { bot: true }]]
            : [[banSaoNguoi(a)], [banSaoNguoi(b)]];
        ketQua.push({ che, suat, doi });
      }
    }
    return ketQua;
  }

  return { baoDanh, huy, ghep };
}

module.exports = { taoHang };
