"use strict";
const fs = require("fs");
const path = require("path");

const PHIEN_BAN = 1;
const CHE_HOP_LE = new Set(["nguoi", "bot1", "bot2"]);
const SUAT_RE = /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):[0-5]\d$/;

const DIEM_THANG = 3;
const DIEM_HOA = 1;
const DIEM_THUA = 0;

function laDoiTuong(v) {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v);
}

function laChuoiHopLe(v) {
  return typeof v === "string" && v.trim().length > 0;
}

function laOHopLe(o) {
  return (Number.isInteger(o) && o >= 0) || laChuoiHopLe(o);
}

function laSuatHopLe(suat) {
  if (typeof suat !== "string") return false;
  const m = SUAT_RE.exec(suat);
  if (!m) return false;
  const ngay = m[1];
  const ms = Date.parse(ngay + "T00:00:00Z");
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === ngay;
}

function chuanHoaThanhVien(tv) {
  if (!laDoiTuong(tv)) throw new TypeError("thanh vien khong hop le");
  if (tv.bot === true) {
    if (tv.taiKhoan !== undefined || tv.o !== undefined || tv.ten !== undefined) {
      throw new TypeError("bot khong duoc co thong tin nguoi choi");
    }
    return { loai: "bot", muc: { bot: true } };
  }
  if (tv.bot !== undefined) throw new TypeError("bot khong hop le");
  if (!laChuoiHopLe(tv.taiKhoan)) throw new TypeError("taiKhoan khong hop le");
  if (!laOHopLe(tv.o)) throw new TypeError("o khong hop le");
  if (!laChuoiHopLe(tv.ten)) throw new TypeError("ten khong hop le");
  return {
    loai: "nguoi",
    muc: {
      taiKhoan: tv.taiKhoan.trim(),
      o: typeof tv.o === "string" ? tv.o.trim() : tv.o,
      ten: tv.ten.trim(),
    },
  };
}

function chuanHoaDoi(che, doi) {
  if (!Array.isArray(doi) || doi.length !== 2) {
    throw new TypeError("doi phai gom 2 phe");
  }
  const tkDaCo = new Set();
  const doiChuan = [];
  const thongKe = [];

  for (let i = 0; i < 2; i++) {
    const phe = doi[i];
    if (!Array.isArray(phe)) throw new TypeError("phe khong hop le");
    const pheChuan = [];
    let nguoi = 0;
    let bot = 0;
    for (const tv of phe) {
      const c = chuanHoaThanhVien(tv);
      if (c.loai === "bot") {
        bot++;
      } else {
        if (tkDaCo.has(c.muc.taiKhoan)) {
          throw new RangeError("taiKhoan trung trong cung tran");
        }
        tkDaCo.add(c.muc.taiKhoan);
        nguoi++;
      }
      pheChuan.push(c.muc);
    }
    doiChuan.push(pheChuan);
    thongKe.push({ nguoi, bot, tong: pheChuan.length });
  }

  if (che === "nguoi") {
    if (thongKe[0].tong !== 1 || thongKe[1].tong !== 1 || thongKe[0].nguoi !== 1 || thongKe[1].nguoi !== 1) {
      throw new RangeError("che nguoi phai la 1v1 giua 2 nguoi");
    }
  } else if (che === "bot1") {
    const hopLe =
      thongKe[0].tong === 1 &&
      thongKe[1].tong === 1 &&
      thongKe[0].nguoi + thongKe[1].nguoi === 1 &&
      thongKe[0].bot + thongKe[1].bot === 1;
    if (!hopLe) {
      throw new RangeError("che bot1 phai la 1v1 giua 1 nguoi va 1 bot");
    }
  } else if (che === "bot2") {
    const hopLe =
      thongKe[0].tong === 2 &&
      thongKe[1].tong === 2 &&
      thongKe[0].nguoi === 1 &&
      thongKe[1].nguoi === 1 &&
      thongKe[0].bot === 1 &&
      thongKe[1].bot === 1;
    if (!hopLe) {
      throw new RangeError("che bot2 phai la 2v2 moi phe 1 nguoi va 1 bot");
    }
  }

  return doiChuan;
}

function chuanHoaKetQua(dauVao) {
  if (!laDoiTuong(dauVao)) throw new TypeError("ket qua tran khong hop le");
  const { id, suat, che, doi, thang } = dauVao;
  if (!laChuoiHopLe(id)) throw new TypeError("id khong hop le");
  if (!CHE_HOP_LE.has(che)) throw new RangeError("che khong hop le");
  if (thang !== 0 && thang !== 1 && thang !== null) {
    throw new RangeError("thang phai la 0, 1 hoac null");
  }
  if (suat !== null && !laSuatHopLe(suat)) {
    throw new RangeError("suat khong hop le");
  }
  const doiChuan = chuanHoaDoi(che, doi);
  return {
    id: id.trim(),
    suat,
    che,
    doi: doiChuan,
    thang,
  };
}

function congDiem(bang, banGhi) {
  for (let phe = 0; phe < 2; phe++) {
    for (const tv of banGhi.doi[phe]) {
      if (tv.bot === true) continue;
      const khoa = `${tv.taiKhoan}\0${tv.o}`;
      let hang = bang.get(khoa);
      if (!hang) {
        hang = { n: tv.ten, diem: 0, thang: 0, hoa: 0, thua: 0 };
        bang.set(khoa, hang);
      } else {
        hang.n = tv.ten;
      }
      if (banGhi.thang === null) {
        hang.hoa += 1;
        hang.diem += DIEM_HOA;
      } else if (banGhi.thang === phe) {
        hang.thang += 1;
        hang.diem += DIEM_THANG;
      } else {
        hang.thua += 1;
        hang.diem += DIEM_THUA;
      }
    }
  }
}

function docTep(tep) {
  let raw;
  try {
    raw = fs.readFileSync(tep, "utf8");
  } catch (err) {
    if (err && err.code === "ENOENT") return [];
    throw err;
  }
  const duLieu = JSON.parse(raw);
  if (!laDoiTuong(duLieu) || duLieu.v !== PHIEN_BAN || !Array.isArray(duLieu.tran)) {
    throw new Error("du lieu bang xep hang bi hong");
  }
  const daCo = new Set();
  const dsTran = [];
  for (const muc of duLieu.tran) {
    const chuan = chuanHoaKetQua(muc);
    if (chuan.suat === null || daCo.has(chuan.id)) {
      throw new Error("du lieu bang xep hang bi hong");
    }
    daCo.add(chuan.id);
    dsTran.push(chuan);
  }
  return dsTran;
}

function ghiTep(tep, dsTran) {
  fs.mkdirSync(path.dirname(tep), { recursive: true });
  const tmp = `${tep}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify({ v: PHIEN_BAN, tran: dsTran }), { mode: 0o600 });
    fs.chmodSync(tmp, 0o600);
    fs.renameSync(tmp, tep);
  } catch (err) {
    try { fs.unlinkSync(tmp); } catch {}
    throw err;
  }
}

function taoBang(tep) {
  if (typeof tep !== "string" || tep.length === 0 || tep.includes("\0") || !path.isAbsolute(tep)) {
    throw new TypeError("tep phai la duong dan tuyet doi hop le");
  }

  const dsTran = docTep(tep);
  const daGhi = new Set();
  const bang = new Map();
  for (const muc of dsTran) {
    daGhi.add(muc.id);
    congDiem(bang, muc);
  }

  function ghi(dauVao) {
    const banGhi = chuanHoaKetQua(dauVao);
    if (banGhi.suat === null) return false;
    if (daGhi.has(banGhi.id)) return false;

    const dsMoi = dsTran.concat([banGhi]);
    ghiTep(tep, dsMoi);

    dsTran.push(banGhi);
    daGhi.add(banGhi.id);
    congDiem(bang, banGhi);
    return true;
  }

  function ds() {
    return Array.from(bang.values(), (h) => ({
      n: h.n,
      diem: h.diem,
      thang: h.thang,
      hoa: h.hoa,
      thua: h.thua,
    })).sort((a, b) => {
      if (b.diem !== a.diem) return b.diem - a.diem;
      if (b.thang !== a.thang) return b.thang - a.thang;
      return a.n < b.n ? -1 : a.n > b.n ? 1 : 0;
    });
  }

  return { ghi, ds };
}

module.exports = { taoBang };
