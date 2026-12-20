const { taoHang } = require("./lien-dau-ghep");
const { taoPhong } = require("./lien-dau-phong");

const HET_HAN_XEP_HANG_MS = 60000;
const HET_HAN_TU_DO_MS = 120000;

function layGio(now) {
  const t = now === undefined ? Date.now() : now;
  if (!Number.isFinite(t)) throw new RangeError("now khong hop le");
  return t;
}

function chuanHoaTk(tk) {
  if (typeof tk !== "string" || tk.trim().length === 0) return null;
  return tk.trim();
}

function laOHopLe(o) {
  return Number.isSafeInteger(o) && o >= 0;
}

function taoCho(cfg = {}) {
  const hang = taoHang(cfg);
  const dangChoi = typeof cfg?.dangChoi === "function" ? cfg.dangChoi : null;
  const ketThuc = typeof cfg?.ketThuc === "function" ? cfg.ketThuc : null;
  const theoTk = new Map();
  const phongTheoId = new Map();

  function xoaPhong(id) {
    const roomRec = phongTheoId.get(id);
    if (!roomRec) return;
    phongTheoId.delete(id);
    for (const tk of roomRec.thanhVien) {
      if (theoTk.get(tk)?.id === id) theoTk.delete(tk);
    }
    if (ketThuc) ketThuc(id);
  }

  function donHetHan(t) {
    const daHetHan = [];
    for (const [id, roomRec] of phongTheoId) {
      if (roomRec.phong.hetHan(t).length > 0) {
        xoaPhong(id);
        daHetHan.push(id);
      }
    }
    for (const [tk, rec] of theoTk) {
      if (dangChoi && !dangChoi(tk, rec.o, rec.ten)) {
        if (rec.phong) {
          xoaPhong(rec.id);
          daHetHan.push(rec.id);
        } else {
          hang.huy(tk);
          theoTk.delete(tk);
        }
        continue;
      }
      if (rec.phong) continue;
      const han =
        rec.suat === null
          ? rec.dangKyLuc + HET_HAN_TU_DO_MS
          : rec.khoaLuc + HET_HAN_XEP_HANG_MS;
      if (t >= han) {
        hang.huy(tk);
        theoTk.delete(tk);
      }
    }
    return daHetHan;
  }

  function tick(now) {
    const t = layGio(now);
    const hetHan = donHetHan(t);
    const mo = [];

    for (const keHoach of hang.ghep(t)) {
      const phong = taoPhong({ batDau: cfg?.batDau });
      const gocNhin = phong.mo(keHoach, t);
      if (!gocNhin) {
        for (const nhom of keHoach.doi) {
          for (const m of nhom) {
            if (!m.bot) theoTk.delete(m.taiKhoan);
          }
        }
        continue;
      }

      const thanhVien = [];
      for (const nhom of keHoach.doi) {
        for (const m of nhom) {
          if (!m.bot) {
            thanhVien.push(m.taiKhoan);
            theoTk.set(m.taiKhoan, {
              o: m.o,
              ten: m.ten ?? theoTk.get(m.taiKhoan)?.ten,
              id: gocNhin.id,
              phong,
            });
          }
        }
      }
      phongTheoId.set(gocNhin.id, { id: gocNhin.id, phong, thanhVien });
      mo.push(gocNhin.id);
    }

    return { mo, hetHan };
  }

  function baoDanh(dauVao, now) {
    const t = layGio(now);
    if (!dauVao || typeof dauVao !== "object" || Array.isArray(dauVao)) {
      throw new TypeError("du lieu bao danh khong hop le");
    }
    const tk = chuanHoaTk(dauVao.taiKhoan);
    if (!tk) throw new TypeError("taiKhoan khong hop le");
    if (!laOHopLe(dauVao.o)) throw new TypeError("o khong hop le");

    donHetHan(t);
    if (theoTk.has(tk)) return null;

    const muc = hang.baoDanh(dauVao, t);
    theoTk.set(tk, {
      o: muc.o,
      ten: muc.ten,
      che: muc.che,
      suat: muc.suat,
      khoaLuc: muc.khoaLuc,
      dangKyLuc: muc.dangKyLuc,
      id: null,
      phong: null,
    });

    return {
      pha: "hang",
      ten: muc.ten,
      che: muc.che,
      suat: muc.suat,
      khoaLuc: muc.khoaLuc,
      dangKyLuc: muc.dangKyLuc,
    };
  }

  function xem(taiKhoan, o, now) {
    const t = layGio(now);
    const tk = chuanHoaTk(taiKhoan);
    if (!tk || !laOHopLe(o)) return null;

    tick(t);
    const rec = theoTk.get(tk);
    if (!rec || rec.o !== o) return null;
    if (rec.phong) return rec.phong.xem(tk, o, rec.id, t);

    return {
      pha: "hang",
      ten: rec.ten,
      che: rec.che,
      suat: rec.suat,
      khoaLuc: rec.khoaLuc,
      dangKyLuc: rec.dangKyLuc,
    };
  }

  function sanSang(taiKhoan, o, id, now) {
    const t = layGio(now);
    const tk = chuanHoaTk(taiKhoan);
    if (!tk || !laOHopLe(o) || typeof id !== "string" || !id) return null;

    donHetHan(t);
    const rec = theoTk.get(tk);
    if (!rec || rec.o !== o || !rec.phong || rec.id !== id) return null;
    return rec.phong.sanSang(tk, o, id, t);
  }

  function roi(taiKhoan, o, now) {
    const t = layGio(now);
    const tk = chuanHoaTk(taiKhoan);
    if (!tk || !laOHopLe(o)) return false;

    donHetHan(t);
    const rec = theoTk.get(tk);
    if (!rec || rec.o !== o) return false;

    if (rec.phong) {
      xoaPhong(rec.id);
      return true;
    }
    hang.huy(tk);
    theoTk.delete(tk);
    return true;
  }

  return { baoDanh, xem, sanSang, roi, tick };
}

module.exports = { taoCho };
