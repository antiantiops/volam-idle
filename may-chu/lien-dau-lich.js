const { vn, lucCua, sangNgay, hopLe } = require("./gio-vn");

const MAC_DINH_GIO = "20:00";
const MAC_DINH_PHUT = 15; // ponytail: preview default only; wire server config when integrating

function lich(now = Date.now(), { gio = MAC_DINH_GIO, phutBaoDanh = MAC_DINH_PHUT } = {}) {
  if (!Number.isFinite(now)) throw new RangeError("now khong hop le");
  if (!hopLe(gio)) throw new RangeError("gio khong hop le");
  if (!Number.isInteger(phutBaoDanh) || phutBaoDanh < 1 || phutBaoDanh > 60) {
    throw new RangeError("phutBaoDanh phai la so nguyen 1..60");
  }

  const ngay = vn(now).ngay;
  const ms = phutBaoDanh * 60000;

  for (const d of [-1, 0, 1]) {
    const ngaySuat = d === 0 ? ngay : sangNgay(ngay, d);
    const moLuc = lucCua(ngaySuat, gio);
    const khoaLuc = moLuc + ms;
    if (now < khoaLuc) {
      const trongKhung = now >= moLuc;
      const tiepTheo = trongKhung ? lucCua(sangNgay(ngaySuat, 1), gio) : moLuc;
      return {
        suat: trongKhung ? `${ngaySuat} ${gio}` : null,
        moLuc,
        khoaLuc,
        tiepTheo,
      };
    }
  }
}

module.exports = { lich, MAC_DINH_GIO, MAC_DINH_PHUT };
