"use strict";

const VU_HON = Object.freeze({
  id: 11, key: "wuhuntang", n: "Vũ Hồn", series: 3, camp: 3, campVi: "trung lập",
  rank: null, minLevel: 10, sex: "both", nhap: 1, enrollmentOnly: true,
  skills: Object.freeze([]), tiers: {}, books: {},
});

const positive = (n) => Number.isSafeInteger(n) && n > 0;
const record = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function reject(code, message) {
  const e = new Error(message);
  e.code = code;
  throw e;
}

function join(h, f, gan) {
  const vuHon = f === VU_HON;
  if (!record(f) || !Number.isInteger(f.id) || f.id < 11 || f.id > 14 ||
      typeof f.key !== "string" || !f.key.trim() ||
      !Number.isInteger(f.series) || f.series < 0 || f.series > 4 ||
      !positive(f.camp) || (!vuHon && !positive(f.rank)) || !positive(f.minLevel) ||
      !["m", "f", "both"].includes(f.sex) ||
      !Array.isArray(f.skills) || (!vuHon && !f.skills.length) || !Array.from(f.skills).every(positive)) {
    reject(500, "Cấu hình môn phái không hợp lệ");
  }
  if (!record(gan) || gan.ok !== true || gan.zone !== 53 || gan.role !== "nhap:" + f.id) {
    reject(403, "Không ở gần đúng người tiếp nhận nhập môn");
  }
  if (!record(h) || !["m", "f"].includes(h.sex) ||
      (f.sex !== "both" && h.sex !== f.sex) || !Number.isSafeInteger(h.lvl)) {
    reject(400, "Không đủ điều kiện nhập môn");
  }
  if (h.lvl < f.minLevel) {
    reject(400, vuHon ? "Cần đạt cấp 10 để gia nhập Vũ Hồn" : "Không đủ điều kiện nhập môn");
  }
  if (h.fac != null || (h.facKey != null && h.facKey !== "") ||
      (h.camp != null && h.camp !== 0) || h.doiPhai) {
    reject(409, "Nhân vật đã thuộc môn phái hoặc doanh trại");
  }
  if (h.series !== f.series) {
    reject(400, vuHon ? "Cần thuộc hệ Hỏa để gia nhập Vũ Hồn" : "Ngũ hành của nhân vật không phù hợp với môn phái");
  }
  return {
    ...h,
    fac: f.id,
    facKey: f.key,
    camp: f.camp,
    rank: f.rank,
    skills: {},
    dpV: (Number.isInteger(h.dpV) ? h.dpV : 0) + 1,
  };
}

module.exports = { join, VU_HON };
