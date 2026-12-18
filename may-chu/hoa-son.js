"use strict";

const isHoaSon = (h) => !!h && (h.fac === 10 || h.fac === "10" || h.facKey === "huashan");

function join(h) {
  if (!h || typeof h !== "object" || Array.isArray(h)) {
    const e = new Error("Nhân vật không hợp lệ");
    e.code = 400;
    throw e;
  }
  if (h.sex !== "m" || !Number.isInteger(h.lvl) || h.lvl < 0) {
    const e = new Error("Không đủ điều kiện gia nhập Hoa Sơn");
    e.code = 400;
    throw e;
  }
  if (h.lvl < 10) {
    const e = new Error("Cấp độ tối thiểu để gia nhập Hoa Sơn là 10");
    e.code = 400;
    throw e;
  }
  if (h.fac != null ||
      (h.facKey != null && h.facKey !== "") ||
      (h.camp != null && h.camp !== 0) || h.doiPhai) {
    const e = new Error("Nhân vật đã thuộc môn phái hoặc doanh trại");
    e.code = 409;
    throw e;
  }
  return {
    ...h,
    fac: 10,
    facKey: "huashan",
    camp: 3,
    rank: 89,
    series: 2,
    skills: {},
    dpV: (Number.isInteger(h.dpV) ? h.dpV : 0) + 1,
  };
}

module.exports = { join, isHoaSon };
