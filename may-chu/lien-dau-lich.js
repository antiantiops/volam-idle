const { vn, lucCua, sangNgay, hopLe } = require("./gio-vn");

const MAC_DINH_GIO = "18:00";
const MAC_DINH_PHUT = 15;
const HANG_NGAY = [MAC_DINH_GIO, "18:15", "18:30", "18:45"];
const CUOI_TUAN = [...HANG_NGAY, "21:00", "21:15", "21:30", "21:45"];

function lich(now = Date.now(), { gio, phutBaoDanh = MAC_DINH_PHUT } = {}) {
  if (!Number.isFinite(now)) throw new RangeError("now khong hop le");
  if (gio !== undefined && !hopLe(gio)) throw new RangeError("gio khong hop le");
  if (!Number.isInteger(phutBaoDanh) || phutBaoDanh < 1 || phutBaoDanh > 60) {
    throw new RangeError("phutBaoDanh phai la so nguyen 1..60");
  }

  const { ngay, thu } = vn(now);
  const macDinh = gio === undefined;
  const ms = (macDinh ? MAC_DINH_PHUT : phutBaoDanh) * 60000;
  let dangMo;
  // Từ ngày 28 đến ngày 1 tháng sau tối đa 4 ngày.
  for (let d = macDinh ? 0 : -1; d <= 4; d++) {
    const ngaySuat = sangNgay(ngay, d);
    if (macDinh && Number(ngaySuat.slice(8)) > 28) continue;
    const cuoiTuan = [5, 6, 0].includes((thu + d) % 7);
    const cacGio = !macDinh ? [gio] : cuoiTuan ? CUOI_TUAN : HANG_NGAY;
    for (const hm of cacGio) {
      const moLuc = lucCua(ngaySuat, hm);
      if (dangMo) return { ...dangMo, tiepTheo: moLuc };
      const khoaLuc = moLuc + ms;
      if (now < moLuc) return { suat: null, moLuc, khoaLuc, tiepTheo: moLuc };
      if (now < khoaLuc) dangMo = { suat: `${ngaySuat} ${hm}`, moLuc, khoaLuc };
    }
  }
}

module.exports = { lich, MAC_DINH_GIO, MAC_DINH_PHUT };
